// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

import { useEffect, useRef, useState, type JSX } from "react";
import { Box, Button, IconButton, Snackbar, Tooltip, Typography } from "@wso2/oxygen-ui";
import { PlusIcon, Trash2Icon } from "@wso2/oxygen-ui-icons-react";
import { useNavigate } from "react-router";
import { isNoveraAvailable, noveraErrorText, useNoveraChat } from "./api/useNovera";
import ChatMessages from "./components/ChatMessages";
import Composer, { MAX_QUESTION_LENGTH } from "./components/Composer";
import { newId, titleFrom, type Chat, type ChatMessage } from "./noveraHistory";
import { useSharedNoveraHistory } from "./noveraHistoryContext";

interface NoveraChatWindowProps {
  /**
   * A question from the search, asked in a new chat as the window opens. Paired
   * with a nonce so asking the same question twice still starts a new chat.
   */
  initial?: { question: string; nonce: number };
  /**
   * The open chat, when the page keeps it (in the URL, so Back and bookmarks
   * return to it), with the way to change it. Without these the window keeps
   * the open chat itself.
   */
  chatId?: string | null;
  onChatChange?: (id: string | null) => void;
  /**
   * Starts a new chat each time it changes, exactly as the header's New chat
   * does (the draft is cleared too): for the side rail's New chat, which only
   * navigates while this window stays mounted.
   */
  newChatRequest?: number;
}

// Read by screen readers, not shown.
const VISUALLY_HIDDEN = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

/**
 * Novera's chat, on the /novera page (NoveraPage): the conversation with the
 * composer at the bottom, filling its parent (which must be position: relative).
 * Novera is an app like any other: One WSO2's top bar and side rail stay, and the
 * rail lists New chat and the saved chats (useNoveraRail). It is part of the
 * page, not a dialog, so the top bar and rail stay usable with a screen reader
 * and the keyboard. You leave it like any other app; there is no close button.
 * Chats are kept in this browser (noveraHistory.ts), shared with the rail
 * (NoveraHistoryProvider).
 *
 * Questions go straight to the Novera agent (the agent orchestrator) with the
 * user's token, on One WSO2's channel (useNovera.ts). The agent routes each
 * question itself; nothing here depends on another One WSO2 app's backend.
 * When Novera is not configured or not up, the chat says so and the composer
 * is disabled.
 */
export default function NoveraChatWindow({
  initial,
  chatId,
  onChatChange,
  newChatRequest,
}: NoveraChatWindowProps): JSX.Element {
  const navigate = useNavigate();
  const available = isNoveraAvailable();
  const ask = useNoveraChat();
  const { chats, addChat, updateChat, removeChat } = useSharedNoveraHistory();

  // The open chat: the page's (from the URL) when it keeps it, else our own.
  // An id that isn't in this account's history simply opens New chat.
  const [ownChatId, setOwnChatId] = useState<string | null>(null);
  const currentId = onChatChange ? (chatId ?? null) : ownChatId;
  const setCurrentId = onChatChange ?? setOwnChatId;
  const [pendingChatId, setPendingChatId] = useState<string | null>(null);
  // The latest progress line for the pending question ("Searching policies…"), over the WebSocket.
  const [progressText, setProgressText] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  // The chat deleted last, offered back by "Undo" for a few seconds.
  const [deleted, setDeleted] = useState<Chat | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const handledNonce = useRef<number | null>(null);

  const current = chats.find((c) => c.id === currentId) ?? null;
  const busy = pendingChatId !== null;

  // To the newest message: as messages arrive, and when another chat is opened
  // (two chats can have the same number of messages).
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [currentId, current?.messages.length, pendingChatId]);

  // Screen readers hear a new answer (or error) as it arrives in the open chat,
  // not the whole conversation each time another chat is opened.
  const last = current?.messages.at(-1);
  const [announced, setAnnounced] = useState({ chatId: currentId, lastId: last?.id, text: "" });
  if (announced.chatId !== currentId) {
    setAnnounced({ chatId: currentId, lastId: last?.id, text: "" });
  } else if (announced.lastId !== last?.id) {
    const text = last?.role === "novera" ? (last.error ? "Novera couldn't answer." : "Novera answered.") : "";
    setAnnounced({ chatId: currentId, lastId: last?.id, text });
  }

  const message = (m: Omit<ChatMessage, "id" | "at">): ChatMessage => ({
    ...m,
    id: newId(),
    at: new Date().toISOString(),
  });

  const send = (text: string, chatId: string | null = currentId) => {
    const question = text.trim();
    if (!question || question.length > MAX_QUESTION_LENGTH || busy || !available) return;
    setDraft("");

    let id = chatId;
    let sessionId: string | undefined;
    if (!id || !chats.some((c) => c.id === id)) {
      id = newId();
      const chat: Chat = {
        id,
        title: titleFrom(question),
        messages: [message({ role: "user", text: question })],
        updatedAt: new Date().toISOString(),
      };
      addChat(chat);
      setCurrentId(id);
    } else {
      sessionId = chats.find((c) => c.id === id)?.sessionId;
      updateChat(id, (c) => ({ ...c, messages: [...c.messages, message({ role: "user", text: question })] }));
    }

    const target = id;
    setPendingChatId(target);
    setProgressText(null);
    // The answer is taken from the request's own promise (mutateAsync), not from
    // callbacks passed to mutate(). TanStack Query calls mutate()'s callbacks only
    // while this component is subscribed to the request. A question handed in
    // from the search is sent while the window first mounts, and in StrictMode
    // (development) React unsubscribes and resubscribes right then: TanStack
    // detaches the request from this component and never re-attaches it, so the
    // answer arrived but onSuccess/onSettled never ran and "Thinking…" stayed
    // forever. The promise always settles.
    ask
      .mutateAsync({ question, sessionId, onStatus: setProgressText })
      .then((res) =>
        updateChat(target, (c) => ({
          ...c,
          sessionId: res.sessionId ?? c.sessionId,
          messages: [...c.messages, message({ role: "novera", text: res.answer, outOfScope: res.outOfScope })],
        })),
      )
      .catch((err: unknown) =>
        updateChat(target, (c) => ({
          ...c,
          messages: [...c.messages, message({ role: "novera", text: noveraErrorText(err), error: true })],
        })),
      )
      .finally(() => {
        setPendingChatId(null);
        setProgressText(null);
      });
  };

  // A question from the search starts a new chat as the window opens. When
  // Novera isn't configured, it waits in the composer.
  useEffect(() => {
    if (!initial || handledNonce.current === initial.nonce) return;
    handledNonce.current = initial.nonce;
    setCurrentId(null);
    // A question over the limit waits in the composer, where its counter says why.
    if (available && !busy && initial.question.trim().length <= MAX_QUESTION_LENGTH) {
      send(initial.question, null);
    } else {
      setDraft(initial.question);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs per new question
  }, [initial, available]);

  useEffect(() => {
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [currentId]);

  const newChat = () => {
    setCurrentId(null);
    setDraft("");
    inputRef.current?.focus();
  };

  // The side rail's New chat (see newChatRequest): the same as the header's.
  const handledNewChat = useRef(newChatRequest);
  useEffect(() => {
    if (newChatRequest === undefined || handledNewChat.current === newChatRequest) return;
    handledNewChat.current = newChatRequest;
    newChat();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs per request
  }, [newChatRequest]);

  const deleteChat = (chat: Chat) => {
    setDeleted(chat);
    removeChat(chat.id);
    setCurrentId(null);
    inputRef.current?.focus();
  };

  return (
    <Box
      component="section"
      // Always named "Novera" (the hidden label below); the open chat's title describes it.
      aria-labelledby="novera-label"
      aria-describedby="novera-chat-title"
      sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", overflow: "hidden", bgcolor: "background.paper" }}
    >
      <Box component="span" id="novera-label" sx={VISUALLY_HIDDEN}>
        Novera
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, py: 1.25, borderBottom: 1, borderColor: "divider" }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography id="novera-chat-title" noWrap sx={{ fontWeight: 600, fontSize: 15 }}>
            {current?.title ?? "New chat"}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
            Novera — Choreo Labs&apos; digital assistant
          </Typography>
        </Box>
        <Tooltip title="New chat">
          <IconButton size="small" aria-label="New chat" onClick={newChat}>
            <PlusIcon size={17} />
          </IconButton>
        </Tooltip>
        {current && (
          <Tooltip title="Delete chat">
            {/* A span, so the tooltip still has an element to anchor to while
                the button is disabled. */}
            <span>
              <IconButton
                size="small"
                aria-label="Delete this chat"
                // Not while its answer is on its way: the answer would have no chat to go to.
                disabled={pendingChatId === current.id}
                onClick={() => deleteChat(current)}
              >
                <Trash2Icon size={17} />
              </IconButton>
            </span>
          </Tooltip>
        )}
      </Box>

      <Box ref={listRef} data-testid="novera-messages" sx={{ flex: 1, overflowY: "auto" }}>
        <ChatMessages
          messages={current?.messages ?? []}
          available={available}
          busy={busy}
          pending={busy && pendingChatId === current?.id}
          pendingText={progressText ?? undefined}
          onAsk={(text) => send(text, null)}
          // A link in an answer ("Open the Leave app") opens that One WSO2 page,
          // which replaces the chat; the chat keeps its place for next time.
          onOpenLink={(path) => navigate(path)}
        />
      </Box>

      <Box role="status" sx={VISUALLY_HIDDEN}>
        {announced.text}
      </Box>

      <Composer
        inputRef={inputRef}
        draft={draft}
        onDraftChange={setDraft}
        onSend={() => send(draft)}
        available={available}
        busy={busy}
        newChat={!current || current.messages.length === 0}
      />

      <Snackbar
        // A new key per deleted chat restarts the timer: a second delete gets its
        // own 6 seconds of Undo, not what was left of the first one's.
        key={deleted?.id}
        open={deleted !== null}
        autoHideDuration={6000}
        onClose={(_event, reason) => {
          if (reason !== "clickaway") setDeleted(null);
        }}
        message="Chat deleted"
        action={
          <Button
            size="small"
            onClick={() => {
              if (deleted) {
                addChat(deleted);
                setCurrentId(deleted.id);
              }
              setDeleted(null);
            }}
          >
            Undo
          </Button>
        }
      />
    </Box>
  );
}
