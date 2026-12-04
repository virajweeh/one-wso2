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
import { useState } from "react";
import { fireEvent, render, screen, getDefaultNormalizer } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Composer, { MAX_QUESTION_LENGTH } from "./Composer";

function Harness({
  available = true,
  busy = false,
  checking = false,
  newChat = false,
  initialDraft = "",
  onSend = vi.fn(),
}: {
  available?: boolean;
  busy?: boolean;
  checking?: boolean;
  newChat?: boolean;
  initialDraft?: string;
  onSend?: () => void;
}) {
  const [draft, setDraft] = useState(initialDraft);
  return (
    <Composer
      inputRef={null}
      draft={draft}
      onDraftChange={setDraft}
      onSend={onSend}
      available={available}
      busy={busy}
      checking={checking}
      newChat={newChat}
    />
  );
}

/** A touch screen (or not), as the browser reports it. */
const setTouch = (touch: boolean) => {
  window.matchMedia = ((media: string) => ({
    matches: touch && media.includes("pointer: coarse"),
    media,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
};

describe("Composer", () => {
  it("Enter sends; Shift+Enter adds a line", async () => {
    const onSend = vi.fn();
    render(<Harness onSend={onSend} />);
    const user = userEvent.setup();
    const field = screen.getByRole("textbox", { name: "Message Novera" });
    await user.type(field, "line one{Shift>}{Enter}{/Shift}line two");
    expect(onSend).not.toHaveBeenCalled();
    expect(field).toHaveValue("line one\nline two");
    await user.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("Enter that accepts an IME conversion doesn't send the half-typed text", async () => {
    const onSend = vi.fn();
    render(<Harness onSend={onSend} />);
    const field = screen.getByRole("textbox", { name: "Message Novera" });
    await userEvent.setup().type(field, "にほんご");
    // Chrome: Enter while composing. Safari: keyCode 229.
    fireEvent.keyDown(field, { key: "Enter", isComposing: true });
    fireEvent.keyDown(field, { key: "Enter", keyCode: 229 });
    expect(onSend).not.toHaveBeenCalled();
    // Once the conversion is accepted, Enter sends as usual.
    fireEvent.keyDown(field, { key: "Enter", keyCode: 13 });
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("Send sends, and is disabled while the text is empty", async () => {
    const onSend = vi.fn();
    render(<Harness onSend={onSend} />);
    const user = userEvent.setup();
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: "Message Novera" }), "Q?");
    await user.click(send);
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("Send is disabled while a question is on its way", async () => {
    render(<Harness busy />);
    await userEvent.setup().type(screen.getByRole("textbox", { name: "Message Novera" }), "Q?");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("Enter sends nothing while a question is on its way, or with only spaces", async () => {
    const onSend = vi.fn();
    const { unmount } = render(<Harness busy onSend={onSend} />);
    const user = userEvent.setup();
    await user.type(screen.getByRole("textbox", { name: "Message Novera" }), "Q?{Enter}");
    expect(onSend).not.toHaveBeenCalled();
    unmount();

    render(<Harness onSend={onSend} />);
    await user.type(screen.getByRole("textbox", { name: "Message Novera" }), "   {Enter}");
    expect(onSend).not.toHaveBeenCalled();
  });

  it("the form's submit follows the same rule", () => {
    const onSend = vi.fn();
    render(<Harness busy onSend={onSend} />);
    fireEvent.submit(screen.getByRole("textbox", { name: "Message Novera" }).closest("form") as HTMLFormElement);
    expect(onSend).not.toHaveBeenCalled();
  });

  it("is disabled, and says so, while Novera is not available", () => {
    render(<Harness available={false} />);
    const field = screen.getByRole("textbox", { name: "Message Novera" });
    expect(field).toBeDisabled();
    expect(field).toHaveAttribute("placeholder", "Novera is not available");
  });

  it(`takes at most ${MAX_QUESTION_LENGTH} characters`, () => {
    render(<Harness />);
    expect(screen.getByRole("textbox", { name: "Message Novera" })).toHaveAttribute("maxlength", String(MAX_QUESTION_LENGTH));
  });

  describe("what it says", () => {
    it("says it is connecting while Novera's availability is being checked", () => {
      render(<Harness available={false} checking />);
      expect(screen.getByRole("textbox", { name: "Message Novera" })).toHaveAttribute("placeholder", "Connecting to Novera…");
    });

    it("asks on a new chat, and replies in a chat that has messages", () => {
      const { unmount } = render(<Harness newChat />);
      expect(screen.getByRole("textbox", { name: "Message Novera" })).toHaveAttribute("placeholder", "Ask Novera…");
      unmount();
      render(<Harness />);
      expect(screen.getByRole("textbox", { name: "Message Novera" })).toHaveAttribute("placeholder", "Reply to Novera…");
    });
  });

  describe("the length limit", () => {
    // The counter's numbers as the component formats them (toLocaleString), then
    // normalised as Testing Library normalises the page's text: in French the
    // thousands are grouped with a narrow no-break space ("1 850").
    const normalize = getDefaultNormalizer();
    const counter = (n: number, suffix = "") => normalize(`${n.toLocaleString()} / ${(2000).toLocaleString()}${suffix}`);
    const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    it("shows a counter near the limit, and none for a short question", () => {
      const { unmount } = render(<Harness initialDraft="short" />);
      expect(screen.queryByText(new RegExp(escape(normalize(`/ ${(2000).toLocaleString()}`))))).not.toBeInTheDocument();
      unmount();
      render(<Harness initialDraft={"x".repeat(1850)} />);
      // Numbers formatted as the component formats them, so any locale passes.
      expect(screen.getByText(counter(1850))).toBeInTheDocument();
    });

    it("a question over the limit (set from code) can't be sent, and the counter says why", async () => {
      const onSend = vi.fn();
      render(<Harness initialDraft={"x".repeat(2100)} onSend={onSend} />);
      expect(screen.getByText(counter(2100, " — too long to send"))).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
      screen.getByRole("textbox", { name: "Message Novera" }).focus();
      await userEvent.setup().keyboard("{Enter}");
      expect(onSend).not.toHaveBeenCalled();
    });
  });

  describe("on a touch screen", () => {
    afterEach(() => {
      delete (window as { matchMedia?: unknown }).matchMedia;
    });

    it("Enter adds a line, Send sends, and the Shift+Enter hint is hidden", async () => {
      setTouch(true);
      const onSend = vi.fn();
      render(<Harness onSend={onSend} />);
      const user = userEvent.setup();
      const field = screen.getByRole("textbox", { name: "Message Novera" });
      await user.type(field, "line one{Enter}line two");
      expect(onSend).not.toHaveBeenCalled();
      expect(field).toHaveValue("line one\nline two");
      expect(screen.queryByText(/Shift\+Enter/)).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Send" }));
      expect(onSend).toHaveBeenCalledTimes(1);
    });

    it("with a keyboard and mouse, the hint is shown", () => {
      setTouch(false);
      render(<Harness />);
      expect(screen.getByText(/Enter to send · Shift\+Enter for a new line/)).toBeInTheDocument();
    });
  });
});
