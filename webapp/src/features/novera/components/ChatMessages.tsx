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

import { useState, type JSX } from "react";
import { Alert, Box, IconButton, Tooltip, Typography } from "@wso2/oxygen-ui";
import { CheckIcon, CopyIcon, FileTextIcon, GavelIcon, ScaleIcon, SparklesIcon } from "@wso2/oxygen-ui-icons-react";
import RichAnswer from "../RichAnswer";
import { answerPlainText } from "../answerText";
import { messageTime } from "../messageTime";
import type { ChatMessage } from "../noveraHistory";
import NoveraMark from "./NoveraMark";

// Theme tokens, so text stays readable on every One WSO2 theme and mode.
const TEXT = "text.primary";

/** The questions offered on an empty chat. */
const STARTERS: { icon: typeof ScaleIcon; text: string }[] = [
  { icon: SparklesIcon, text: "I want to apply for annual leave" },
  { icon: FileTextIcon, text: "How do I apply for a loan?" },
  { icon: ScaleIcon, text: "Which law governs an NDA with a UK company?" },
  { icon: GavelIcon, text: "Can I give a gift to a government official?" },
];

// Read by screen readers, not shown.
const VISUALLY_HIDDEN = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

// Decoration only: screen readers hear the "Thinking…" text next to it instead.
function TypingDots() {
  return (
    <Box
      aria-hidden
      sx={{
        display: "inline-flex",
        gap: 0.5,
        "@keyframes noveraDot": {
          "0%, 80%, 100%": { transform: "translateY(0)", opacity: 0.4 },
          "40%": { transform: "translateY(-4px)", opacity: 1 },
        },
        "& span": {
          width: 7,
          height: 7,
          borderRadius: "50%",
          bgcolor: "primary.main",
          animation: "noveraDot 1.2s infinite ease-in-out",
          // Still dots for people who ask their system for less motion.
          "@media (prefers-reduced-motion: reduce)": { animation: "none", opacity: 0.6 },
        },
        "& span:nth-of-type(2)": { animationDelay: ".15s" },
        "& span:nth-of-type(3)": { animationDelay: ".3s" },
      }}
    >
      <span />
      <span />
      <span />
    </Box>
  );
}

// Copies the answer as plain text (no Markdown symbols), and says "Copied" (or,
// when the browser refuses, "Couldn't copy") in a polite live region as well as
// the tooltip, so screen readers hear it too. A refusal is logged by its error
// type only, never with the answer.
function CopyButton({ text }: { text: string }): JSX.Element {
  const [result, setResult] = useState<"Copied" | "Couldn't copy" | null>(null);
  return (
    <>
      <Tooltip title={result ?? "Copy answer"}>
        <IconButton
          size="small"
          aria-label="Copy answer"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(answerPlainText(text));
              setResult("Copied");
            } catch (error) {
              const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : typeof error;
              console.warn("Novera: copying an answer failed", name);
              setResult("Couldn't copy");
            }
            setTimeout(() => setResult(null), 1500);
          }}
          sx={{ color: "text.secondary" }}
        >
          {result === "Copied" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
        </IconButton>
      </Tooltip>
      <Box component="span" role="status" sx={VISUALLY_HIDDEN}>
        {result ?? ""}
      </Box>
    </>
  );
}

/** An empty chat: a greeting and the starter questions. */
function Welcome({ disabled, onAsk }: { disabled: boolean; onAsk: (text: string) => void }) {
  return (
    <Box sx={{ my: "auto", py: 4 }}>
      <Box sx={{ textAlign: "center", mb: 3 }}>
        <Box sx={{ display: "flex", justifyContent: "center", mb: 2 }}>
          <NoveraMark size={52} glow />
        </Box>
        <Typography sx={{ fontSize: 24, fontWeight: 600, mb: 0.75, color: TEXT }}>How can I help today?</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 440, mx: "auto" }}>
          Ask me legal questions (NDAs, governing law, WSO2's policies), or about leave and loans and I'll point you to
          the right app.
        </Typography>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.25 }}>
        {STARTERS.map(({ icon: Icon, text }) => (
          <Box
            key={text}
            component="button"
            type="button"
            disabled={disabled}
            onClick={() => onAsk(text)}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              textAlign: "left",
              font: "inherit",
              fontSize: 13.5,
              color: TEXT,
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: 1,
              px: 1.5,
              py: 1.25,
              cursor: "pointer",
              transition: "border-color .15s, box-shadow .15s",
              "&:hover:not(:disabled)": { borderColor: "primary.main", boxShadow: "0 4px 14px rgba(255,115,0,.12)" },
              "&:disabled": { opacity: 0.5, cursor: "default" },
              "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineStyle: "solid" },
            }}
          >
            <Box
              sx={{
                display: "grid",
                placeItems: "center",
                width: 30,
                height: 30,
                borderRadius: 1,
                flexShrink: 0,
                color: "primary.main",
                bgcolor: "rgba(255,115,0,.1)",
              }}
            >
              <Icon size={16} />
            </Box>
            {text}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** One message: the user's question, Novera's answer, or a refusal or error notice. */
function Message({ message: m, onOpenLink }: { message: ChatMessage; onOpenLink: (path: string) => void }) {
  if (m.role === "user") {
    return (
      <Box sx={{ alignSelf: "flex-end", maxWidth: "80%" }}>
        <Box sx={{ bgcolor: "action.selected", color: TEXT, px: 2, py: 1.25, borderRadius: 1.5 }}>
          <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word", lineHeight: 1.6 }}>
            {m.text}
          </Typography>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "right", mt: 0.5 }}>
          {messageTime(m.at)}
        </Typography>
      </Box>
    );
  }
  if (m.error || m.outOfScope) {
    return (
      // role="status", not MUI's default "alert": reopening a saved chat must not
      // announce its old errors again, urgently. The text can hold Markdown and
      // links ("try the [Leave app](/me/leave)"), so it is rendered like an answer.
      <Box>
        <Alert severity={m.error ? "error" : "info"} role="status" sx={{ borderRadius: 1 }}>
          <RichAnswer text={m.text} onOpenLink={onOpenLink} />
        </Alert>
        {/* When it was said, like an answer: a saved notice from before today shows its date. */}
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
          Novera · {messageTime(m.at)}
        </Typography>
      </Box>
    );
  }
  return (
    <Box sx={{ display: "flex", gap: 1.5 }}>
      <Box sx={{ pt: 0.25 }}>
        <NoveraMark size={26} />
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <RichAnswer text={m.text} onOpenLink={onOpenLink} />
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.5 }}>
          <Typography variant="caption" color="text.secondary">
            Novera · {messageTime(m.at)}
          </Typography>
          <CopyButton text={m.text} />
        </Box>
      </Box>
    </Box>
  );
}

interface ChatMessagesProps {
  messages: readonly ChatMessage[];
  /** Novera is configured and up. */
  available: boolean;
  /** Still finding out whether it is. */
  checking: boolean;
  /** A question is on its way, in any chat. */
  busy: boolean;
  /** A question in this chat is waiting for its answer. */
  pending: boolean;
  /** Asks a starter question, in a new chat. */
  onAsk: (text: string) => void;
  /** Opens an in-app link from an answer. */
  onOpenLink: (path: string) => void;
}

/**
 * The conversation: a notice when Novera isn't available, the welcome and
 * starter questions on an empty chat, the messages, and "Thinking…" while an
 * answer is on its way.
 */
export default function ChatMessages({
  messages,
  available,
  checking,
  busy,
  pending,
  onAsk,
  onOpenLink,
}: ChatMessagesProps): JSX.Element {
  return (
    <Box
      sx={{ maxWidth: 760, mx: "auto", px: 3, py: 3, display: "flex", flexDirection: "column", gap: 2.5, minHeight: "100%" }}
    >
      {!checking && !available && (
        <Alert severity="info" sx={{ borderRadius: 1 }}>
          Novera isn&apos;t available to you yet.
        </Alert>
      )}
      {messages.length === 0 && <Welcome disabled={!available || busy} onAsk={onAsk} />}
      {messages.map((m) => (
        <Message key={m.id} message={m} onOpenLink={onOpenLink} />
      ))}
      {/* Always on the page, so screen readers announce "Thinking…" when it
          appears in it. A region that only appears together with its text is
          not announced by most screen readers, nor is a change to a label. */}
      <Box role="status" aria-live="polite">
        {pending && (
          <Box sx={{ display: "flex", gap: 1.5, alignItems: "center" }}>
            <NoveraMark size={26} />
            <TypingDots />
            <Typography variant="body2" color="text.secondary">
              Thinking…
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}
