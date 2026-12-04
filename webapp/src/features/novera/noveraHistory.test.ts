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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StrictMode, useEffect, useRef } from "react";
import { act, renderHook } from "@testing-library/react";
import { SIGNING_OUT_EVENT } from "@constants/appEvents";
import type { SubState } from "@hooks/useAsgardeoSub";
import {
  __resetForTests,
  clearNoveraHistory,
  groupByDay,
  isChat,
  isRecent,
  MAX_AGE_DAYS,
  MAX_MESSAGES,
  MAX_STORED_CHARS,
  newId,
  pruneExpiredHistory,
  titleFrom,
  useNoveraHistory,
  type Chat,
  type ChatMessage,
} from "./noveraHistory";

// The signed-in account, switchable per test.
let subState: SubState = { status: "ready", sub: "account-a" };
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: subState, retry: () => {} }) }));

// Chats used just now, so the age limit never drops them by accident.
const chat = (id: string, text: string, updatedAt = new Date().toISOString()): Chat => ({
  id,
  title: text,
  sessionId: `session-${id}`,
  messages: [{ id: `${id}-1`, role: "user", text, at: updatedAt }],
  updatedAt,
});
const DAY_MS = 86_400_000;

beforeEach(() => {
  localStorage.clear();
  subState = { status: "ready", sub: "account-a" };
  // A sign-out in an earlier test stops saving; each test starts signed in.
  __resetForTests();
});
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

const KEY_A = "one.novera.chats.v1.account-a";
const storedFor = (key = KEY_A): Chat[] => JSON.parse(localStorage.getItem(key) ?? "[]");
/** Another tab changed (or removed) this key: the `storage` event this tab receives. */
const otherTabWrote = (key: string | null, newValue: string | null) =>
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key, newValue }));
  });

describe("Novera chat history: per account, gone on sign-out", () => {
  it("another account on the same browser never loads the first account's chats", () => {
    const a = renderHook(() => useNoveraHistory());
    act(() => a.result.current.addChat(chat("1", "account A's question")));
    a.unmount();

    subState = { status: "ready", sub: "account-b" };
    const b = renderHook(() => useNoveraHistory());
    expect(b.result.current.chats).toEqual([]);
    b.unmount();

    subState = { status: "ready", sub: "account-a" };
    const again = renderHook(() => useNoveraHistory());
    expect(again.result.current.chats.map((c) => c.title)).toEqual(["account A's question"]);
  });

  it("switching account while mounted drops the previous account's chats", () => {
    const { result, rerender } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "account A's question")));
    subState = { status: "ready", sub: "account-b" };
    rerender();
    expect(result.current.chats).toEqual([]);
  });

  it("a deliberate sign-out removes every account's history from the browser", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "account A's question")));
    localStorage.setItem("one.novera.chats.v1.account-b", "[]");
    expect(localStorage.getItem("one.novera.chats.v1.account-a")).not.toBeNull();
    window.dispatchEvent(new CustomEvent(SIGNING_OUT_EVENT));
    expect(localStorage.getItem("one.novera.chats.v1.account-a")).toBeNull();
    expect(localStorage.getItem("one.novera.chats.v1.account-b")).toBeNull();
  });

  it("keeps a question asked before the account is known, and saves nothing until then", () => {
    subState = { status: "loading" };
    const { result, rerender } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "asked while signing in")));
    expect(localStorage.length).toBe(0);

    subState = { status: "ready", sub: "account-a" };
    rerender();
    expect(result.current.chats.map((c) => c.title)).toEqual(["asked while signing in"]);
    expect(localStorage.getItem("one.novera.chats.v1.account-a")).toContain("asked while signing in");
  });
});

describe("Novera chat history: stored records are validated", () => {
  const key = "one.novera.chats.v1.account-a";
  const good = chat("good", "a valid chat");

  it("drops malformed records and keeps the valid ones", () => {
    localStorage.setItem(
      key,
      JSON.stringify([
        { id: "broken" }, // no title, messages or updatedAt: would crash the chat when selected
        { ...good, id: "no-messages", messages: undefined },
        { ...good, id: "bad-date", updatedAt: "not a date" },
        { ...good, id: "bad-message", messages: [{ id: "m", role: "robot", text: "x", at: "2026-11-30T00:00:00Z" }] },
        { ...good, id: "bad-message-date", messages: [{ ...good.messages[0], at: "yesterday-ish" }] },
        null,
        "a string",
        good,
      ]),
    );
    const { result } = renderHook(() => useNoveraHistory());
    expect(result.current.chats.map((c) => c.id)).toEqual(["good"]);
  });

  it("treats a stored value that is not a list as no history", () => {
    localStorage.setItem(key, JSON.stringify({ id: "broken" }));
    const { result } = renderHook(() => useNoveraHistory());
    expect(result.current.chats).toEqual([]);
  });

  it("accepts a chat with its optional fields absent or well typed", () => {
    expect(isChat({ ...good, sessionId: undefined })).toBe(true);
    expect(isChat({ ...good, messages: [{ ...good.messages[0], outOfScope: true, error: false }] })).toBe(true);
    expect(isChat({ ...good, sessionId: 42 })).toBe(false);
    expect(isChat({ ...good, messages: [{ ...good.messages[0], error: "yes" }] })).toBe(false);
  });
});

describe("Novera chat history: kept short", () => {
  const stored = (): Chat[] => JSON.parse(localStorage.getItem("one.novera.chats.v1.account-a") ?? "[]");

  it(`drops chats untouched for more than ${MAX_AGE_DAYS} days when it loads`, () => {
    const old = chat("old", "old question", new Date(Date.now() - (MAX_AGE_DAYS + 1) * DAY_MS).toISOString());
    const recent = chat("recent", "recent question", new Date(Date.now() - (MAX_AGE_DAYS - 1) * DAY_MS).toISOString());
    localStorage.setItem("one.novera.chats.v1.account-a", JSON.stringify([recent, old]));
    const { result } = renderHook(() => useNoveraHistory());
    expect(result.current.chats.map((c) => c.id)).toEqual(["recent"]);
    // Removed from storage too, not only from the list shown.
    expect(storedFor().map((c) => c.id)).toEqual(["recent"]);
  });

  it("isRecent counts from the chat's last use", () => {
    const now = Date.parse("2026-11-30T00:00:00Z");
    expect(isRecent(chat("a", "q", new Date(now - MAX_AGE_DAYS * DAY_MS).toISOString()), now)).toBe(true);
    expect(isRecent(chat("b", "q", new Date(now - MAX_AGE_DAYS * DAY_MS - 1).toISOString()), now)).toBe(false);
  });

  it(`keeps only a chat's latest ${MAX_MESSAGES} messages`, () => {
    const { result } = renderHook(() => useNoveraHistory());
    const long = chat("long", "first");
    const at = long.updatedAt;
    long.messages = Array.from({ length: MAX_MESSAGES + 5 }, (_, i): ChatMessage => ({ id: `m${i}`, role: "user", text: `q${i}`, at }));
    act(() => result.current.addChat(long));
    const saved = stored()[0];
    expect(saved.messages).toHaveLength(MAX_MESSAGES);
    expect(saved.messages[0].id).toBe("m5");
    expect(saved.messages.at(-1)?.id).toBe(`m${MAX_MESSAGES + 4}`);
  });
});

describe("Novera chat history: editing", () => {
  it("updating a chat moves it to the top; an unknown chat is left alone", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "first")));
    act(() => result.current.addChat(chat("2", "second")));
    act(() => result.current.updateChat("1", (c) => ({ ...c, title: "first, edited" })));
    expect(result.current.chats.map((c) => c.title)).toEqual(["first, edited", "second"]);
    const before = result.current.chats;
    act(() => result.current.updateChat("missing", (c) => ({ ...c, title: "x" })));
    expect(result.current.chats).toEqual(before);
  });

  it("removes a chat", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "first")));
    act(() => result.current.addChat(chat("2", "second")));
    act(() => result.current.removeChat("1"));
    expect(result.current.chats.map((c) => c.id)).toEqual(["2"]);
  });

  it("keeps what was asked before the account was known, then adds the account's saved chats", () => {
    localStorage.setItem("one.novera.chats.v1.account-a", JSON.stringify([chat("saved", "saved question")]));
    subState = { status: "loading" } as SubState;
    const { result, rerender } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("early", "early question")));
    subState = { status: "ready", sub: "account-a" };
    rerender();
    expect(result.current.chats.map((c) => c.id)).toEqual(["early", "saved"]);
  });

  it("broken JSON under the key loads as no chats", () => {
    localStorage.setItem("one.novera.chats.v1.account-a", "{not json");
    const { result } = renderHook(() => useNoveraHistory());
    expect(result.current.chats).toEqual([]);
  });

  it("sign-out clears only Novera's keys", () => {
    localStorage.setItem("one.novera.chats.v1.account-a", "[]");
    localStorage.setItem("one.novera.chats.v1.account-b", "[]");
    localStorage.setItem("something.else", "kept");
    clearNoveraHistory();
    expect(localStorage.getItem("one.novera.chats.v1.account-a")).toBeNull();
    expect(localStorage.getItem("one.novera.chats.v1.account-b")).toBeNull();
    expect(localStorage.getItem("something.else")).toBe("kept");
  });
});

describe("Novera chat history: helpers", () => {
  it("newId is unique, with a fallback when crypto.randomUUID is missing", () => {
    expect(newId()).not.toBe(newId());
    const spy = vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
      throw new Error("insecure context");
    });
    try {
      expect(newId()).toMatch(/^\d+-[a-z0-9]+$/);
    } finally {
      spy.mockRestore();
    }
  });

  it("titleFrom makes one line, at most 60 characters", () => {
    expect(titleFrom("  How do I\n apply   for leave? ")).toBe("How do I apply for leave?");
    const long = "a".repeat(80);
    expect(titleFrom(long)).toBe(`${"a".repeat(57)}…`);
  });

  it("groupByDay sorts chats into Today, Yesterday, Previous 7 days and Older", () => {
    const now = new Date(2026, 10, 30, 12);
    const day = (d: number) => chat(`c${d}`, `${d}`, new Date(2026, 10, 30 - d, 9).toISOString());
    const groups = groupByDay([day(0), day(1), day(3), day(20)], now);
    expect(groups.map((g) => [g.label, g.chats.map((c) => c.id)])).toEqual([
      ["Today", ["c0"]],
      ["Yesterday", ["c1"]],
      ["Previous 7 days", ["c3"]],
      ["Older", ["c20"]],
    ]);
    expect(groupByDay([day(0)], now).map((g) => g.label)).toEqual(["Today"]);
    expect(groupByDay([day(0)]).length).toBe(1);
  });
});

describe("Novera chat history: sign-out and other tabs", () => {
  it("a sign-out in this tab empties the chats shown, and nothing is saved after it", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "before sign-out")));
    act(() => {
      window.dispatchEvent(new Event(SIGNING_OUT_EVENT));
    });
    expect(result.current.chats).toEqual([]);
    expect(localStorage.getItem(KEY_A)).toBeNull();
    // An answer arriving before the redirect must not write the history back.
    act(() => result.current.addChat(chat("2", "late answer")));
    expect(localStorage.getItem(KEY_A)).toBeNull();
  });

  it("a sign-out in another tab clears this tab too, so the old history is not written back", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("old", "old question")));
    // The other tab signed out: the key is gone, and this tab hears of it.
    localStorage.removeItem(KEY_A);
    otherTabWrote(KEY_A, null);
    expect(result.current.chats).toEqual([]);
    act(() => result.current.addChat(chat("new", "new question")));
    expect(storedFor().map((c) => c.id)).toEqual(["new"]);
  });

  it("storage cleared entirely in another tab (key null) clears this tab", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "question")));
    localStorage.clear();
    otherTabWrote(null, null);
    expect(result.current.chats).toEqual([]);
  });

  it("a chat saved in another tab is loaded here, not overwritten by this tab's older list", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("a", "from this tab")));
    const fromOtherTab = JSON.stringify([chat("b", "from the other tab"), chat("a", "from this tab")]);
    localStorage.setItem(KEY_A, fromOtherTab);
    otherTabWrote(KEY_A, fromOtherTab);
    expect(result.current.chats.map((c) => c.id)).toEqual(["b", "a"]);
    act(() => result.current.addChat(chat("c", "next question here")));
    expect(storedFor().map((c) => c.id)).toEqual(["c", "b", "a"]);
  });

  it("another account's key changing elsewhere is ignored", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("a", "mine")));
    otherTabWrote("one.novera.chats.v1.account-b", null);
    otherTabWrote("something.else", "x");
    expect(result.current.chats.map((c) => c.id)).toEqual(["a"]);
  });
});

describe("Novera chat history: storage limits", () => {
  it("stores at most 50 chats, the newest first", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => {
      for (let i = 1; i <= 51; i++) result.current.addChat(chat(`c${i}`, `question ${i}`));
    });
    const stored = storedFor();
    expect(stored).toHaveLength(50);
    expect(stored[0].id).toBe("c51");
    expect(stored.at(-1)?.id).toBe("c2");
  });

  it(`keeps the stored history under ${MAX_STORED_CHARS} characters, dropping the oldest chats`, () => {
    const { result } = renderHook(() => useNoveraHistory());
    const big = "x".repeat(MAX_STORED_CHARS / 4);
    act(() => {
      for (let i = 1; i <= 6; i++) result.current.addChat(chat(`big${i}`, big));
    });
    expect(localStorage.getItem(KEY_A)!.length).toBeLessThanOrEqual(MAX_STORED_CHARS);
    const stored = storedFor().map((c) => c.id);
    expect(stored[0]).toBe("big6");
    expect(stored).not.toContain("big1");
  });

  it("when the browser's storage is full, drops the oldest chats until it fits", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => {
      for (let i = 1; i <= 3; i++) result.current.addChat(chat(`c${i}`, `question ${i}`));
    });
    // From now on the browser accepts only one chat's worth.
    // (The test environment's localStorage is its own object, so it is spied on directly.)
    const realSetItem = localStorage.setItem.bind(localStorage);
    const oneChat = JSON.stringify([chat("c9", "question 9")]).length + 10;
    vi.spyOn(localStorage, "setItem").mockImplementation((key: string, value: string) => {
      if (value.length > oneChat) throw new DOMException("full", "QuotaExceededError");
      realSetItem(key, value);
    });
    act(() => result.current.addChat(chat("c4", "question 4")));
    expect(storedFor().map((c) => c.id)).toEqual(["c4"]);
  });

  it("a deleted chat does not come back when nothing can be saved any more", () => {
    localStorage.setItem(KEY_A, JSON.stringify([chat("keep", "keep"), chat("secret", "HR question")]));
    const { result } = renderHook(() => useNoveraHistory());
    const setItem = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => result.current.removeChat("secret"));
    expect(setItem).toHaveBeenCalled();
    // The stale copy is removed rather than left with the deleted chat in it.
    expect(localStorage.getItem(KEY_A) ?? "").not.toContain("secret");
  });

  it("drops expired chats from every account's history, and keys left empty", () => {
    const old = new Date(Date.now() - (MAX_AGE_DAYS + 1) * DAY_MS).toISOString();
    localStorage.setItem("one.novera.chats.v1.account-b", JSON.stringify([chat("b-old", "old", old)]));
    localStorage.setItem("one.novera.chats.v1.account-c", JSON.stringify([chat("c-old", "old", old), chat("c-new", "new")]));
    localStorage.setItem("something.else", JSON.stringify([chat("x", "not ours", old)]));
    pruneExpiredHistory();
    expect(localStorage.getItem("one.novera.chats.v1.account-b")).toBeNull();
    expect(storedFor("one.novera.chats.v1.account-c").map((c) => c.id)).toEqual(["c-new"]);
    expect(localStorage.getItem("something.else")).not.toBeNull();
  });
});

describe("Novera chat history: switching accounts while mounted", () => {
  it("what was typed after one account signed out is not saved under the next account", () => {
    const { result, rerender } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("a1", "account A")));
    subState = { status: "loading" } as SubState;
    rerender();
    act(() => result.current.addChat(chat("gap", "typed while no account was known")));
    subState = { status: "ready", sub: "account-b" };
    rerender();
    expect(result.current.chats.map((c) => c.id)).not.toContain("gap");
    expect(localStorage.getItem("one.novera.chats.v1.account-b") ?? "").not.toContain("gap");
  });
});

describe("Novera chat history: tabs racing, and storage failures", () => {
  it("two tabs saving before seeing each other's events keep both chats", () => {
    // Same browser storage, no storage events between them (they would be queued).
    const tabA = renderHook(() => useNoveraHistory());
    const tabB = renderHook(() => useNoveraHistory());
    act(() => tabA.result.current.addChat(chat("a", "from tab A")));
    act(() => tabB.result.current.addChat(chat("b", "from tab B")));
    expect(storedFor().map((c) => c.id).sort()).toEqual(["a", "b"]);
    expect(tabB.result.current.chats.map((c) => c.id).sort()).toEqual(["a", "b"]);
  });

  it("a removal event arriving after this tab saved a new chat keeps that chat", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("new", "saved here just now")));
    // Another tab removed the key earlier; its event is only delivered now.
    otherTabWrote(KEY_A, null);
    expect(result.current.chats.map((c) => c.id)).toEqual(["new"]);
    expect(storedFor().map((c) => c.id)).toEqual(["new"]);
  });

  it("a delete in one tab isn't undone by another tab's next change", () => {
    const tabA = renderHook(() => useNoveraHistory());
    const tabB = renderHook(() => useNoveraHistory());
    act(() => tabA.result.current.addChat(chat("x", "to delete")));
    act(() => tabB.result.current.addChat(chat("y", "kept")));
    act(() => tabA.result.current.removeChat("x"));
    // Tab B never heard of the delete, and changes something.
    act(() => tabB.result.current.updateChat("y", (c) => ({ ...c, title: "kept, edited" })));
    expect(storedFor().map((c) => c.id)).toEqual(["y"]);
  });

  it("a broken account key doesn't stop the others being pruned, and is removed", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const old = new Date(Date.now() - (MAX_AGE_DAYS + 1) * DAY_MS).toISOString();
    localStorage.setItem("one.novera.chats.v1.account-a", "{not json");
    localStorage.setItem("one.novera.chats.v1.account-b", JSON.stringify([chat("b-old", "old", old), chat("b-new", "new")]));
    pruneExpiredHistory();
    expect(localStorage.getItem("one.novera.chats.v1.account-a")).toBeNull();
    expect(storedFor("one.novera.chats.v1.account-b").map((c) => c.id)).toEqual(["b-new"]);
    expect(warn).toHaveBeenCalledWith("Novera history: pruning an account failed", "SyntaxError");
  });

  it("logs a save that fails for good, without chat content or the account id", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() => useNoveraHistory());
    vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    vi.spyOn(localStorage, "removeItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    act(() => result.current.addChat(chat("secret", "my HR question")));
    // The last failure is the removal (nothing fitted), logged by its error name.
    expect(warn).toHaveBeenCalledWith("Novera history: saving failed", "SecurityError");
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain("HR question");
    expect(logged).not.toContain("account-a");
  });

  it("keeps working from memory when storage can't be read", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() => useNoveraHistory());
    vi.spyOn(localStorage, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    act(() => result.current.addChat(chat("1", "first")));
    act(() => result.current.addChat(chat("2", "second")));
    expect(result.current.chats.map((c) => c.id)).toEqual(["2", "1"]);
  });
});

describe("Novera chat history: one tab, two pages", () => {
  it("a save by one page shows in another open in the same tab", () => {
    const closing = renderHook(() => useNoveraHistory());
    const reopened = renderHook(() => useNoveraHistory());
    act(() => closing.result.current.addChat(chat("a", "asked, then Novera was closed")));
    closing.unmount();
    expect(reopened.result.current.chats.map((c) => c.id)).toEqual(["a"]);
  });
});

describe("Novera chat history in StrictMode (as the app runs in development)", () => {
  it("keeps a chat added in the page's first effects, when React runs the effects again", () => {
    // The search's question is sent in the chat window's first effects. StrictMode
    // then runs every effect again, and saving the account's history a second
    // time, from the first render's empty list, would wipe that chat.
    const { result } = renderHook(
      () => {
        const history = useNoveraHistory();
        const asked = useRef(false);
        useEffect(() => {
          if (asked.current) return;
          asked.current = true;
          history.addChat(chat("a", "handed over by the search"));
          // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the window asks once
        }, []);
        return history;
      },
      { wrapper: StrictMode },
    );
    expect(result.current.chats.map((c) => c.id)).toEqual(["a"]);
    expect(localStorage.getItem(KEY_A)).toContain("handed over by the search");
  });
});

describe("Novera chat history: storage full, and the account becoming known", () => {
  const storageFull = () =>
    vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

  it("keeps the open chat, and its answer, when storage is full", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() => useNoveraHistory());
    storageFull();
    act(() => result.current.addChat(chat("a", "asked while storage is full")));
    // The answer arrives: it must find its chat, though storage has none.
    act(() =>
      result.current.updateChat("a", (c) => ({
        ...c,
        messages: [...c.messages, { id: "a-2", role: "novera", text: "the answer", at: new Date().toISOString() }],
      })),
    );
    expect(result.current.chats.map((c) => c.id)).toEqual(["a"]);
    expect(result.current.chats[0].messages.map((m) => m.text)).toEqual(["asked while storage is full", "the answer"]);
  });

  it("once storage is full, another tab's change doesn't wipe this tab's chats", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() => useNoveraHistory());
    storageFull();
    act(() => result.current.addChat(chat("a", "kept in memory")));
    otherTabWrote(KEY_A, null);
    expect(result.current.chats.map((c) => c.id)).toEqual(["a"]);
  });

  it("logs once when storage is full and every chat had to be dropped, though removing the key worked", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() => useNoveraHistory());
    storageFull();
    act(() => result.current.addChat(chat("a", "my HR question")));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith("Novera history: saving failed", "QuotaExceededError");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("HR question");
  });

  it("saves a chat asked before the account was known without overwriting another tab's newer save", () => {
    subState = { status: "loading" };
    const { result, rerender } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("early", "asked before sign-in finished")));
    // Meanwhile another tab saved a chat for this account.
    localStorage.setItem(KEY_A, JSON.stringify([chat("other-tab", "saved by another tab")]));
    subState = { status: "ready", sub: "account-a" };
    rerender();
    expect(storedFor().map((c) => c.id).sort()).toEqual(["early", "other-tab"]);
    expect(result.current.chats.map((c) => c.id).sort()).toEqual(["early", "other-tab"]);
  });

  it("writes nothing when the account becomes known and nothing was asked before", () => {
    localStorage.setItem(KEY_A, JSON.stringify([chat("a", "saved earlier")]));
    const setItem = vi.spyOn(localStorage, "setItem");
    const removeItem = vi.spyOn(localStorage, "removeItem");
    renderHook(() => useNoveraHistory(), { wrapper: StrictMode });
    expect(setItem).not.toHaveBeenCalled();
    expect(removeItem).not.toHaveBeenCalled();
  });
});
