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
import { HttpError, RequestTimeoutError } from "@api/http";
import { isNetworkFailure } from "@api/errors";
import {
  askOverSocket,
  closeNoveraSocket,
  SocketClosedError,
  SocketUnavailableError,
  socketUrlFor,
} from "./noveraSocket";

class FakeSocket {
  static OPEN = 1;
  static instances: FakeSocket[] = [];
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.instances.push(this);
  }
  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
  // test helpers
  accept() {
    this.readyState = 1;
    this.onopen?.();
  }
  push(frame: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(frame) });
  }
  lastId(): string {
    return String(this.sent[this.sent.length - 1].id);
  }
}

const body = { message: "Can I give a gift?", context: { channel: "onewso2_web" } };
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  FakeSocket.instances = [];
  vi.stubGlobal("WebSocket", FakeSocket);
});

afterEach(() => {
  closeNoveraSocket();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("socketUrlFor", () => {
  it("turns the Novera URL into its ws(s) /chat/ws URL", () => {
    expect(socketUrlFor("https://gw.example/agent-orchestrator/")).toBe("wss://gw.example/agent-orchestrator/chat/ws");
    expect(socketUrlFor("http://localhost:8000")).toBe("ws://localhost:8000/chat/ws");
  });

  it("uses a separate WebSocket endpoint when one is configured", () => {
    const rest = "https://gw.example/agent-orchestrator";
    // The endpoint's base: /chat/ws is added.
    expect(socketUrlFor(rest, "wss://ws-gw.example/agent-orchestrator-ws/")).toBe(
      "wss://ws-gw.example/agent-orchestrator-ws/chat/ws",
    );
    // The full URL: used as it is.
    expect(socketUrlFor(rest, "wss://ws-gw.example/ws/chat/ws")).toBe("wss://ws-gw.example/ws/chat/ws");
    // An https base becomes wss.
    expect(socketUrlFor(rest, "https://ws-gw.example/o")).toBe("wss://ws-gw.example/o/chat/ws");
    // Blank means derive it from the Novera URL.
    expect(socketUrlFor(rest, "  ")).toBe("wss://gw.example/agent-orchestrator/chat/ws");
  });

  it("connects to the configured WebSocket endpoint", async () => {
    const answer = askOverSocket({
      noveraUrl: "https://gw.example/o",
      webSocketUrl: "wss://ws-gw.example/o-ws",
      token: "t",
      body,
      timeoutMs: 10_000,
    });
    const ws = FakeSocket.instances[0];
    expect(ws.url).toBe("wss://ws-gw.example/o-ws/chat/ws");
    ws.accept();
    await flush();
    ws.push({ type: "final", id: ws.lastId(), response: "ok" });
    await expect(answer).resolves.toMatchObject({ response: "ok" });
  });
});

describe("askOverSocket", () => {
  it("sends the token in the frame, reports progress, and resolves with the answer", async () => {
    const onStatus = vi.fn();
    const answer = askOverSocket({ noveraUrl: "https://gw.example/o", token: "tok", body, onStatus, timeoutMs: 10_000 });
    const ws = FakeSocket.instances[0];
    expect(ws.url).toBe("wss://gw.example/o/chat/ws");
    ws.accept();
    await flush();
    expect(ws.sent[0]).toMatchObject({ type: "chat", token: "tok", message: "Can I give a gift?" });
    const id = ws.lastId();
    ws.push({ type: "status", id, text: "Searching policies…" });
    ws.push({ type: "status", id: "someone-else", text: "ignored" });
    ws.push({ type: "final", id, response: "Answer.", session_id: "s-1", bucket: "Legal" });
    await expect(answer).resolves.toEqual({ response: "Answer.", session_id: "s-1", bucket: "Legal" });
    expect(onStatus).toHaveBeenCalledTimes(1);
    expect(onStatus).toHaveBeenCalledWith("Searching policies…");
  });

  it("reuses the open socket for the next question", async () => {
    const first = askOverSocket({ noveraUrl: "http://o", token: "t", body, timeoutMs: 10_000 });
    const ws = FakeSocket.instances[0];
    ws.accept();
    await flush();
    ws.push({ type: "final", id: ws.lastId(), response: "1" });
    await first;
    const second = askOverSocket({ noveraUrl: "http://o", token: "t", body, timeoutMs: 10_000 });
    await flush();
    ws.push({ type: "final", id: ws.lastId(), response: "2" });
    await expect(second).resolves.toMatchObject({ response: "2" });
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it("turns an error frame into an HttpError with its status and message", async () => {
    const answer = askOverSocket({ noveraUrl: "http://o", token: "t", body, timeoutMs: 10_000 });
    const ws = FakeSocket.instances[0];
    ws.accept();
    await flush();
    ws.push({ type: "error", id: ws.lastId(), status_code: 401, response: "Your session has expired." });
    const err = await answer.catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(401);
  });

  it("throws SocketUnavailableError when the socket can't be opened (caller falls back to REST)", async () => {
    const answer = askOverSocket({ noveraUrl: "http://o", token: "t", body, timeoutMs: 10_000 });
    FakeSocket.instances[0].onerror?.();
    await expect(answer).rejects.toBeInstanceOf(SocketUnavailableError);
  });

  it("fails as a network error when the socket drops mid-answer, without resending", async () => {
    const answer = askOverSocket({ noveraUrl: "http://o", token: "t", body, timeoutMs: 10_000 });
    const ws = FakeSocket.instances[0];
    ws.accept();
    await flush();
    ws.close();
    const err = await answer.catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SocketClosedError);
    expect(isNetworkFailure(err)).toBe(true);
    expect(ws.sent).toHaveLength(1);
  });

  it("times out an answer that never comes", async () => {
    vi.useFakeTimers();
    const answer = askOverSocket({ noveraUrl: "http://o", token: "t", body, timeoutMs: 1_000 });
    const ws = FakeSocket.instances[0];
    ws.accept();
    await vi.advanceTimersByTimeAsync(0);
    const result = answer.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await result).toBeInstanceOf(RequestTimeoutError);
  });
});
