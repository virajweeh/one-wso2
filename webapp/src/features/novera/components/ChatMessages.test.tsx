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

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ChatMessage } from "../noveraHistory";
import ChatMessages from "./ChatMessages";

const at = "2026-11-30T09:15:00Z";
const msg = (id: string, m: Partial<ChatMessage>): ChatMessage => ({ id, role: "novera", text: "", at, ...m });

function renderMessages(props: Partial<Parameters<typeof ChatMessages>[0]> = {}) {
  const onAsk = vi.fn();
  const onOpenLink = vi.fn();
  render(
    <ChatMessages
      messages={[]}
      available
      checking={false}
      busy={false}
      pending={false}
      onAsk={onAsk}
      onOpenLink={onOpenLink}
      {...props}
    />,
  );
  return { onAsk, onOpenLink };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Fixes only the date ("today" is 4 December 2026); timers stay real. */
const frozenIn2026 = () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 4, 15, 0));
};

describe("ChatMessages", () => {
  it("an empty chat greets and offers starter questions, which ask Novera", async () => {
    const { onAsk } = renderMessages();
    expect(screen.getByText("How can I help today?")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: /annual leave/ }));
    expect(onAsk).toHaveBeenCalledWith("I want to apply for annual leave");
  });

  it("starters are disabled while Novera is not available, which it says once it knows", () => {
    renderMessages({ available: false });
    expect(screen.getByText("Novera isn't available to you yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /annual leave/ })).toBeDisabled();
  });

  it("says nothing about availability while still checking", () => {
    renderMessages({ available: false, checking: true });
    expect(screen.queryByText("Novera isn't available to you yet.")).not.toBeInTheDocument();
  });

  it("shows questions, answers, refusals and errors, each in its own way", () => {
    renderMessages({
      messages: [
        msg("1", { role: "user", text: "Can I give a gift?" }),
        msg("2", { text: "Gifts need [approval](/legal)." }),
        msg("3", { text: "Out of scope.", outOfScope: true }),
        msg("4", { text: "Novera is unreachable.", error: true }),
      ],
    });
    expect(screen.getByText("Can I give a gift?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "approval" })).toBeInTheDocument();
    expect(screen.getByText("Out of scope.").closest(".MuiAlert-standardInfo")).not.toBeNull();
    expect(screen.getByText("Novera is unreachable.").closest(".MuiAlert-standardError")).not.toBeNull();
    // Saved notices are polite: reopening a chat must not announce old errors urgently.
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    // Only the answer can be copied.
    expect(screen.getAllByRole("button", { name: "Copy answer" })).toHaveLength(1);
    expect(screen.queryByText("How can I help today?")).not.toBeInTheDocument();
  });

  it("a refusal shows its links and Markdown like an answer", async () => {
    const { onOpenLink } = renderMessages({
      messages: [msg("1", { text: "I can't help with **leave** here; try the [Leave app](/me/leave).", outOfScope: true })],
    });
    expect(screen.queryByText(/\*\*/)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Leave app" }));
    expect(onOpenLink).toHaveBeenCalledWith("/me/leave");
  });

  it("shows when a refusal or error was said, with the date for an older one", () => {
    // "Today" is fixed in 2026: from 2027 a January 2026 message would also show its year.
    frozenIn2026();
    const at = "2026-01-15T09:15:00Z";
    renderMessages({
      messages: [msg("1", { text: "Out of scope.", outOfScope: true, at }), msg("2", { text: "Failed.", error: true, at })],
    });
    const date = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(new Date(at));
    const stamps = screen.getAllByText(/^Novera · /);
    expect(stamps).toHaveLength(2);
    stamps.forEach((s) => expect(s.textContent).toContain(date));
  });

  it("shows the date as well as the time for a message that isn't from today", () => {
    // "Today" is fixed in 2026: from 2027 a January 2026 message would also show its year.
    frozenIn2026();
    const at = "2026-01-15T09:15:00Z";
    renderMessages({ messages: [msg("1", { role: "user", text: "Old question", at })] });
    // Built with the same Intl options as the component, so any locale passes.
    const date = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(new Date(at));
    expect(screen.getByText(new RegExp(date.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))).toBeInTheDocument();
  });

  it("an in-app link in an answer opens the page", async () => {
    const { onOpenLink } = renderMessages({ messages: [msg("1", { text: "See [Legal](/legal)." })] });
    await userEvent.setup().click(screen.getByRole("button", { name: "Legal" }));
    expect(onOpenLink).toHaveBeenCalledWith("/legal");
  });

  // userEvent.setup() installs its own clipboard, so ours goes in after it.
  const withClipboard = (writeText: (text: string) => Promise<void>) => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    return user;
  };

  it("copies an answer as plain text, and says so briefly, to screen readers too", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const writeText = vi.fn(async () => {});
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
      renderMessages({ messages: [msg("1", { text: "**Submit** via the [NDA Generator](/legal/nda)." })] });
      const copy = screen.getByRole("button", { name: "Copy answer" });
      await user.click(copy);
      // No Markdown symbols in the pasted text.
      expect(writeText).toHaveBeenCalledWith("Submit via the NDA Generator.");
      // Announced in a polite live region, and shown in the tooltip.
      await waitFor(() => expect(screen.getAllByRole("status").some((s) => s.textContent === "Copied")).toBe(true));
      await user.hover(copy);
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Copied");
      // Back to "Copy answer" after 1.5 s, without waiting in real time.
      act(() => {
        vi.advanceTimersByTime(1500);
      });
      await waitFor(() => expect(screen.getByRole("tooltip")).toHaveTextContent("Copy answer"));
      expect(screen.getAllByRole("status").some((s) => s.textContent === "Copied")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a blocked clipboard says it couldn't copy, and logs the error type without the answer", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const writeText = vi.fn(async () => Promise.reject(new DOMException("denied", "NotAllowedError")));
    const user = withClipboard(writeText);
    renderMessages({ messages: [msg("1", { text: "The confidential answer." })] });
    await user.click(screen.getByRole("button", { name: "Copy answer" }));
    expect(writeText).toHaveBeenCalled();
    await waitFor(() => expect(screen.getAllByRole("status").some((s) => s.textContent === "Couldn't copy")).toBe(true));
    await user.hover(screen.getByRole("button", { name: "Copy answer" }));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Couldn't copy");
    expect(warn).toHaveBeenCalledWith("Novera: copying an answer failed", "NotAllowedError");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("confidential");
  });

  it("announces Thinking… in a live region that is always on the page", () => {
    const { rerender } = render(
      <ChatMessages messages={[msg("1", { role: "user", text: "Q?" })]} available checking={false} busy={false} pending={false} onAsk={vi.fn()} onOpenLink={vi.fn()} />,
    );
    // Present, and empty, before anything is pending: a region must exist before
    // its text changes for screen readers to announce the change.
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toBeEmptyDOMElement();

    rerender(
      <ChatMessages messages={[msg("1", { role: "user", text: "Q?" })]} available checking={false} busy pending onAsk={vi.fn()} onOpenLink={vi.fn()} />,
    );
    // The same region now holds the text; the dots are hidden from screen readers.
    expect(screen.getByRole("status")).toBe(status);
    expect(within(status).getByText("Thinking…")).toBeInTheDocument();
    expect(status.querySelector('[aria-hidden="true"]')).not.toBeNull();

    rerender(
      <ChatMessages messages={[msg("1", { role: "user", text: "Q?" })]} available checking={false} busy={false} pending={false} onAsk={vi.fn()} onOpenLink={vi.fn()} />,
    );
    expect(screen.queryByText("Thinking…")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBe(status);
  });
});
