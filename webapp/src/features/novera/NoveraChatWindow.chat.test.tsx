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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import NoveraChatWindow from "./NoveraChatWindow";
import { NoveraHistoryProvider } from "./NoveraHistoryProvider";

// Novera's availability and answers, set per test.
const novera = vi.hoisted(() => ({
  available: true,
  ask: vi.fn(),
}));
vi.mock("./api/useNovera", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api/useNovera")>()),
  isNoveraAvailable: () => novera.available,
  useNoveraChat: () => ({ mutateAsync: novera.ask }),
}));

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

function renderChat(initial?: { question: string; nonce: number }, newChatRequest?: number) {
  const view = (init?: { question: string; nonce: number }, request?: number) => (
    <MemoryRouter initialEntries={["/novera"]}>
      <NoveraHistoryProvider>
        <Routes>
          <Route path="*" element={<><NoveraChatWindow initial={init} newChatRequest={request} /><Where /></>} />
        </Routes>
      </NoveraHistoryProvider>
    </MemoryRouter>
  );
  const result = render(view(initial, newChatRequest));
  return {
    ...result,
    rerenderWith: (init?: { question: string; nonce: number }) => result.rerender(view(init, newChatRequest)),
    requestNewChat: (request: number) => result.rerender(view(initial, request)),
  };
}

const composer = () => screen.getByRole("textbox", { name: "Message Novera" });

beforeEach(() => {
  localStorage.clear();
  novera.available = true;
  novera.ask.mockReset();
});

describe("NoveraChatWindow: a conversation", () => {
  it("asks, shows the answer, and sends follow-ups in the same session", async () => {
    novera.ask
      .mockResolvedValueOnce({ answer: "First answer.", sessionId: "s1", outOfScope: false })
      .mockResolvedValueOnce({ answer: "Second answer.", outOfScope: false });
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "First question{Enter}");
    expect(await screen.findByText("First answer.")).toBeInTheDocument();
    expect(novera.ask).toHaveBeenLastCalledWith(expect.objectContaining({ question: "First question", sessionId: undefined }));
    expect(screen.getByText("First question", { selector: "#novera-chat-title" })).toBeInTheDocument();

    await user.type(composer(), "Second question{Enter}");
    expect(await screen.findByText("Second answer.")).toBeInTheDocument();
    // The follow-up carries Novera's session; an answer without one keeps it.
    expect(novera.ask).toHaveBeenLastCalledWith(expect.objectContaining({ question: "Second question", sessionId: "s1" }));
  });

  it("when Novera can't be reached, the chat says so in plain words, not the browser's", async () => {
    novera.ask.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    renderChat();
    await userEvent.setup().type(composer(), "Hello{Enter}");
    expect(await screen.findByText("Novera couldn't be reached. Try again in a moment.")).toBeInTheDocument();
    expect(screen.queryByText("Failed to fetch")).not.toBeInTheDocument();
  });

  it("a failed request shows its error in the chat", async () => {
    novera.ask.mockRejectedValueOnce(new Error("Novera is down"));
    renderChat();
    await userEvent.setup().type(composer(), "Question{Enter}");
    expect(await screen.findByText(/Novera is down|went wrong|try again/i)).toBeInTheDocument();
  });

  it("an empty draft, or a second question while one is on its way, sends nothing", async () => {
    novera.ask.mockReturnValue(new Promise(() => {}));
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "   {Enter}");
    expect(novera.ask).not.toHaveBeenCalled();
    await user.type(composer(), "One{Enter}");
    await user.type(composer(), "Two{Enter}");
    expect(novera.ask).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Thinking…")).toBeInTheDocument();
  });

  it("a starter question starts a chat", async () => {
    novera.ask.mockResolvedValueOnce({ answer: "Here's how.", outOfScope: false });
    renderChat();
    await userEvent.setup().click(screen.getByRole("button", { name: /apply for a loan/ }));
    expect(await screen.findByText("Here's how.")).toBeInTheDocument();
  });

  it("a link in an answer opens that One WSO2 page", async () => {
    novera.ask.mockResolvedValueOnce({ answer: "Open [Leave](/me/leave).", outOfScope: false });
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "Leave?{Enter}");
    await user.click(await screen.findByRole("button", { name: "Leave" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/me/leave");
  });
});

describe("NoveraChatWindow: a question from the search", () => {
  it("asks it straight away, without waiting for a check", async () => {
    novera.ask.mockResolvedValue({ answer: "Answered.", outOfScope: false });
    renderChat({ question: "From the search", nonce: 1 });
    // Sent as the window opens: the question shows, then the answer.
    expect(novera.ask).toHaveBeenCalledWith(
      expect.objectContaining({ question: "From the search", sessionId: undefined }),
    );
    expect(await screen.findByText("Answered.")).toBeInTheDocument();
  });

  it("a question over the length limit waits in the composer instead of being sent", () => {
    renderChat({ question: "x".repeat(2100), nonce: 1 });
    expect(composer()).toHaveValue("x".repeat(2100));
    expect(novera.ask).not.toHaveBeenCalled();
    expect(screen.getByText(/too long to send/)).toBeInTheDocument();
  });

  it("when Novera isn't available, leaves the question in the composer", () => {
    novera.available = false;
    renderChat({ question: "From the search", nonce: 1 });
    expect(composer()).toHaveValue("From the search");
    expect(novera.ask).not.toHaveBeenCalled();
  });
});

describe("NoveraChatWindow: New chat and Delete chat", () => {
  it("New chat in the header starts a new chat and clears the draft", async () => {
    novera.ask.mockResolvedValue({ answer: "ok", outOfScope: false });
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "Leave question{Enter}");
    await screen.findByText("ok");
    await user.type(composer(), "unsent draft");
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.getByText("New chat", { selector: "#novera-chat-title" })).toBeInTheDocument();
    expect(composer()).toHaveValue("");
  });

  it("the side rail's New chat (newChatRequest) does the same", async () => {
    novera.ask.mockResolvedValue({ answer: "ok", outOfScope: false });
    const { requestNewChat } = renderChat(undefined, 0);
    const user = userEvent.setup();
    await user.type(composer(), "Leave question{Enter}");
    await screen.findByText("ok");
    await user.type(composer(), "unsent draft");
    requestNewChat(1);
    expect(screen.getByText("New chat", { selector: "#novera-chat-title" })).toBeInTheDocument();
    expect(composer()).toHaveValue("");
  });

  it("deletes the open chat, and Undo brings it back and reopens it", async () => {
    novera.ask.mockResolvedValue({ answer: "ok", outOfScope: false });
    renderChat();
    const user = userEvent.setup();
    await user.type(composer(), "Leave question{Enter}");
    await screen.findByText("ok");
    // No Delete chat on a new chat: there is nothing to delete.
    await user.click(screen.getByRole("button", { name: "Delete this chat" }));
    expect(screen.getByText("New chat", { selector: "#novera-chat-title" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete this chat" })).not.toBeInTheDocument();
    expect(screen.getByText("Chat deleted")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByText("Leave question", { selector: "#novera-chat-title" })).toBeInTheDocument();
    expect(screen.getByText("ok")).toBeInTheDocument();
  });
});
