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

import { useCallback, useEffect, useRef, useState } from "react";
import { SIGNING_OUT_EVENT } from "@constants/appEvents";
import { useAsgardeoSub } from "@hooks/useAsgardeoSub";

/** One chat bubble. */
export interface ChatMessage {
  id: string;
  role: "user" | "novera";
  text: string;
  /** ISO 8601. */
  at: string;
  /** Novera refused the question as outside what it may answer here. */
  outOfScope?: boolean;
  /** The question failed; text is the user-facing reason. */
  error?: boolean;
}

/** One conversation in the history sidebar. */
export interface Chat {
  id: string;
  title: string;
  /** Novera's session, sent back with follow-ups. */
  sessionId?: string;
  messages: ChatMessage[];
  /** ISO 8601. */
  updatedAt: string;
}

// The history lives in this browser only: a convenience, like a remembered
// tab, not a record. It can come back empty (private window, cleared site
// data), and the chat works the same without it.
//
// It is kept per account (the signed-in user's `sub`) and removed on sign-out,
// so the next person on this browser never sees someone else's conversations
// or Novera sessions. Per account covers a sign-in after a session simply ran
// out; the sign-out wipe covers a deliberate sign-out, as pinnedStore.ts and
// leadership360LocalDraft.ts do for their own per-browser state.
const KEY_PREFIX = "one.novera.chats.v1";
const keyFor = (sub: string) => `${KEY_PREFIX}.${sub}`;
const MAX_CHATS = 50;
// Answers can hold HR or legal content, and stay in this browser until a
// deliberate sign-out (a session that simply expires leaves them). So the
// history is kept short: chats untouched for MAX_AGE_DAYS are dropped, each chat
// keeps only its latest MAX_MESSAGES messages, and the whole account's history
// stays under MAX_STORED_CHARS. localStorage holds about 5 MB for the whole One
// WSO2 site (pinned items, drafts…); 50 long chats could fill it, after which
// every save on the site fails.
export const MAX_AGE_DAYS = 30;
export const MAX_MESSAGES = 100;
export const MAX_STORED_CHARS = 1_000_000;
const DAY_MS = 86_400_000;

// Storage failures are logged with what failed and the error's type only: never
// a chat, a question or an account id.
function warn(operation: string, error: unknown) {
  const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : typeof error;
  console.warn(`Novera history: ${operation} failed`, name);
}

/** The keys of every account's Novera history in this browser. */
function historyKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key?.startsWith(`${KEY_PREFIX}.`)) keys.push(key);
  }
  return keys;
}

// Fired in this tab after the history is saved. The browser's `storage` event
// reaches only the OTHER tabs; this one tells any Novera page open in this tab,
// e.g. one reopened while an answer from before was still on its way, to read
// the saved history again.
const HISTORY_SAVED_EVENT = "novera:history-saved";

// Set by a deliberate sign-out: from then on nothing is saved again, so an
// answer arriving between the sign-out and the redirect (or a chat still open
// in this tab) cannot write the history back after it was deleted.
let signedOut = false;

/** Removes every account's Novera history from this browser. */
export function clearNoveraHistory(): void {
  signedOut = true;
  try {
    historyKeys().forEach((key) => window.localStorage.removeItem(key));
  } catch (error) {
    warn("clearing on sign-out", error);
  }
}

/**
 * Drops chats older than MAX_AGE_DAYS from every account's history, and the
 * keys left empty. Run once when Novera loads: an account whose session simply
 * expired never opens Novera again, so its own load never prunes its key.
 */
export function pruneExpiredHistory(now = Date.now()): void {
  let keys: string[];
  try {
    keys = historyKeys();
  } catch (error) {
    warn("listing for pruning", error);
    return;
  }
  // One account at a time: a broken key must not stop the others being pruned.
  for (const key of keys) pruneKey(key, now);
}

/**
 * Drops one account's expired chats, reading its list from storage now and
 * writing only when something expired, so it never overwrites a newer save.
 */
function pruneKey(key: string, now = Date.now()): void {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return;
    const parsed: unknown = JSON.parse(raw);
    const kept = Array.isArray(parsed) ? parsed.filter(isChat).filter((c) => isRecent(c, now)) : [];
    if (kept.length === 0) window.localStorage.removeItem(key);
    else if (Array.isArray(parsed) && kept.length !== parsed.length) window.localStorage.setItem(key, JSON.stringify(kept));
  } catch (error) {
    // Not JSON: nothing in it can be shown, so it goes.
    warn("pruning an account", error);
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* storage blocked: already logged */
    }
  }
}

/** Only for tests: forget a sign-out seen by an earlier test. */
export function __resetForTests(): void {
  signedOut = false;
}

// A deliberate sign-out removes the history (and stops further saves).
// Registered at module load, as pinnedStore.ts does, so it fires wherever
// sign-out is triggered from; the event is never dispatched by a silent re-auth.
if (typeof window !== "undefined") {
  window.addEventListener(SIGNING_OUT_EVENT, clearNoveraHistory);
}

// Stored history is input like any other: another build, a browser extension
// or a hand edit can leave anything under the key. Each record is checked in
// full before the chat may render it; a record that fails is dropped and the
// valid ones are kept. A chat with no `messages` array, for one, would otherwise
// crash the chat window the moment it is selected.

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isTimestamp = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));
const isOptional = (v: unknown, type: "string" | "boolean") => v === undefined || typeof v === type;

/** A complete, well-formed ChatMessage. */
export function isChatMessage(v: unknown): v is ChatMessage {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    (v.role === "user" || v.role === "novera") &&
    typeof v.text === "string" &&
    isTimestamp(v.at) &&
    isOptional(v.outOfScope, "boolean") &&
    isOptional(v.error, "boolean")
  );
}

/** A complete, well-formed Chat: every field, and every message in it. */
export function isChat(v: unknown): v is Chat {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    typeof v.title === "string" &&
    isOptional(v.sessionId, "string") &&
    Array.isArray(v.messages) &&
    v.messages.every(isChatMessage) &&
    isTimestamp(v.updatedAt)
  );
}

/** Whether a chat was last used within MAX_AGE_DAYS of `now`. */
export function isRecent(chat: Chat, now = Date.now()): boolean {
  return now - Date.parse(chat.updatedAt) <= MAX_AGE_DAYS * DAY_MS;
}

/** The chat with only its latest MAX_MESSAGES messages. */
export function trimMessages(chat: Chat): Chat {
  return chat.messages.length > MAX_MESSAGES ? { ...chat, messages: chat.messages.slice(-MAX_MESSAGES) } : chat;
}

// Expired chats of every account, dropped once when Novera loads (see pruneExpiredHistory).
if (typeof window !== "undefined") pruneExpiredHistory();

/**
 * The account's chats as stored: [] when there are none (or none valid), null
 * when storage can't be read at all (blocked), so callers keep what they have.
 */
function load(sub: string): Chat[] | null {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(keyFor(sub));
  } catch (error) {
    warn("reading", error);
    return null;
  }
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isChat).filter((c) => isRecent(c)) : [];
  } catch (error) {
    warn("parsing", error);
    return [];
  }
}

/**
 * Saves the account's chats, newest first: at most MAX_CHATS, each trimmed to
 * MAX_MESSAGES, and only as many as fit in MAX_STORED_CHARS. When the browser
 * still refuses (storage full with other data), the oldest chats are dropped
 * until it accepts. If none fit, the key is removed rather than left as it was:
 * a stale copy would bring back a chat the user had just deleted.
 */
function save(sub: string, chats: Chat[]): boolean {
  // After a sign-out nothing is saved, on purpose: not a failure.
  if (signedOut) return true;
  const key = keyFor(sub);
  let list = chats.slice(0, MAX_CHATS).map(trimMessages);
  let json = JSON.stringify(list);
  while (list.length > 0 && json.length > MAX_STORED_CHARS) {
    list = list.slice(0, -1);
    json = JSON.stringify(list);
  }
  // The browser's last error, if any: a save that had to drop chats (or all of
  // them) is logged once, whether or not the last attempt worked.
  let failure: unknown;
  for (;;) {
    try {
      if (list.length === 0) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, json);
      window.dispatchEvent(new CustomEvent(HISTORY_SAVED_EVENT, { detail: key }));
      if (failure === undefined) return true;
      warn("saving", failure);
      return false;
    } catch (error) {
      // Blocked, or full (QuotaExceededError): try again without the oldest chat.
      failure = error;
      if (list.length === 0) {
        warn("saving", failure);
        return false;
      }
      list = list.slice(0, -1);
      json = JSON.stringify(list);
    }
  }
}

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

/** The first question, trimmed to a sidebar-sized title. */
export function titleFrom(question: string): string {
  const oneLine = question.replace(/\s+/g, " ").trim();
  return oneLine.length > 60 ? `${oneLine.slice(0, 57)}…` : oneLine;
}

// The saved conversations of the signed-in account, newest first.
export function useNoveraHistory() {
  const { state } = useAsgardeoSub();
  const sub = state.status === "ready" ? state.sub : null;

  // The chats in memory, whose they are, and whether an account was ever known
  // here. Nothing is read or saved until the account is known; until then the
  // chat still works, from memory only.
  // `pending`: chats asked before the account was known, still to be added to
  // its saved history. `memoryOnly`: a save failed (storage full or blocked), so
  // this tab keeps its chats in memory from then on (see setChats).
  const [history, setHistory] = useState<{
    sub: string | null;
    chats: Chat[];
    everKnown: boolean;
    pending: Chat[];
    memoryOnly: boolean;
  }>(() => ({
    sub,
    chats: sub ? (load(sub) ?? []) : [],
    everKnown: sub !== null,
    pending: [],
    memoryOnly: false,
  }));

  // The account changed (set while rendering, as React recommends for state
  // that follows a value). The account becoming known for the first time keeps
  // what was said meanwhile, so a question asked before then is not lost. Any
  // later change (signed out, or another account) starts from that account's
  // own history only: what was typed while no account was known could belong to
  // either.
  if (history.sub !== sub) {
    const kept = history.sub === null && !history.everKnown ? history.chats : [];
    setHistory({
      sub,
      chats: sub ? [...kept, ...(load(sub) ?? [])] : [],
      everKnown: history.everKnown || sub !== null,
      pending: sub ? kept : [],
      memoryOnly: false,
    });
  }

  const chats = history.chats;

  // A sign-out in this tab empties the chats shown, as well as the storage.
  // Another tab's change to this account's history (the `storage` event fires
  // only in the OTHER tabs) is read back from storage, never inferred from the
  // event: events are queued, so a removal can arrive after this tab saved a new
  // chat, and storage then holds that newer list. A removal with no later save
  // reads back as no chats.
  useEffect(() => {
    if (!sub) return;
    const clear = () => setHistory((h) => ({ ...h, chats: [] }));
    // Once memory-only, storage no longer holds this tab's chats, so it isn't read back.
    const reload = () => setHistory((h) => (h.memoryOnly ? h : { ...h, chats: load(sub) ?? h.chats }));
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === keyFor(sub)) reload();
    };
    // A save in this tab: by this page, or by one that has closed since (an
    // answer that arrived after Novera was closed is saved, and shows here).
    const onSaved = (e: Event) => {
      if ((e as CustomEvent<string>).detail === keyFor(sub)) reload();
    };
    window.addEventListener(SIGNING_OUT_EVENT, clear);
    window.addEventListener("storage", onStorage);
    window.addEventListener(HISTORY_SAVED_EVENT, onSaved);
    return () => {
      window.removeEventListener(SIGNING_OUT_EVENT, clear);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(HISTORY_SAVED_EVENT, onSaved);
    };
  }, [sub]);

  // Each change is applied to the list in storage, the latest any tab saved, not
  // to this tab's copy, then saved and shown. So a chat another tab saved a
  // moment ago, whose storage event hasn't arrived yet, is never overwritten.
  // Until the account is known (or if storage can't be read), the change applies
  // to the chats in memory.
  //
  // When a save fails (storage full or blocked), storage no longer holds what
  // this tab shows: the next change would read a list without the open chat,
  // and its answer would be lost. So from then on this tab works from memory
  // only, for the rest of the session: it neither saves (which could bring back
  // a chat another tab deleted) nor reads storage back.
  const owner = history.sub;
  const memoryOnly = history.memoryOnly;
  const setChats = useCallback(
    (change: (list: Chat[]) => Chat[]) => {
      const stored = owner && !memoryOnly ? load(owner) : null;
      if (owner && stored) {
        const next = change(stored);
        const saved = save(owner, next);
        setHistory((h) => (h.sub === owner ? { ...h, chats: next, memoryOnly: h.memoryOnly || !saved } : h));
      } else {
        setHistory((h) => ({ ...h, chats: change(h.chats) }));
      }
    },
    [owner, memoryOnly],
  );

  // Once the account is known: its expired chats are dropped from storage, and
  // the chats asked before then (already shown, see above) are saved to it. Both
  // read the list in storage now and write only when something changes, so a
  // newer save by another tab is never overwritten. Each pending list is saved
  // once (the ref survives React's second effect run in StrictMode), and a chat
  // already in storage isn't added again.
  const pending = history.pending;
  const added = useRef<Chat[] | null>(null);
  useEffect(() => {
    if (!owner) return;
    pruneKey(keyFor(owner));
    if (pending.length === 0 || added.current === pending) return;
    added.current = pending;
    const stored = load(owner);
    const missing = stored ? pending.filter((p) => !stored.some((c) => c.id === p.id)) : [];
    if (stored && missing.length > 0) save(owner, [...missing, ...stored]);
  }, [owner, pending]);

  /** Applies `change` to one chat and moves it to the top. */
  const updateChat = useCallback((id: string, change: (c: Chat) => Chat) => {
    setChats((list) => {
      const found = list.find((c) => c.id === id);
      if (!found) return list;
      const next = { ...change(found), updatedAt: new Date().toISOString() };
      return [next, ...list.filter((c) => c.id !== id)];
    });
  }, [setChats]);

  const addChat = useCallback((chat: Chat) => setChats((list) => [chat, ...list]), [setChats]);

  const removeChat = useCallback(
    (id: string) => setChats((list) => list.filter((c) => c.id !== id)),
    [setChats],
  );

  return { chats, addChat, updateChat, removeChat };
}

/** Sidebar groups: Today, Yesterday, Previous 7 days, Older. */
export function groupByDay(chats: Chat[], now = new Date()): { label: string; chats: Chat[] }[] {
  // Calendar days, not 24-hour steps: a daylight-saving day is 23 or 25 hours.
  const daysAgo = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n).getTime();
  const startOfToday = daysAgo(0);
  const startOfYesterday = daysAgo(1);
  const startOfWeek = daysAgo(7);
  const groups: Record<string, Chat[]> = { Today: [], Yesterday: [], "Previous 7 days": [], Older: [] };
  for (const c of chats) {
    const t = new Date(c.updatedAt).getTime();
    if (t >= startOfToday) groups.Today.push(c);
    else if (t >= startOfYesterday) groups.Yesterday.push(c);
    else if (t >= startOfWeek) groups["Previous 7 days"].push(c);
    else groups.Older.push(c);
  }
  return Object.entries(groups)
    .filter(([, list]) => list.length > 0)
    .map(([label, list]) => ({ label, chats: list }));
}
