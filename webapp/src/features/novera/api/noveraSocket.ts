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

import { HttpError, RequestTimeoutError } from "@api/http";

// Novera over a WebSocket (the orchestrator's /chat/ws): the same question and
// answer as POST /chat, plus progress lines ("Searching policies…") while the
// answer is on its way, and no gateway request timeout.
//
// - The token goes in each chat frame: the browser WebSocket API cannot set an
//   Authorization header, and a token in the URL ends up in access logs.
// - One socket is kept open and reused; it is opened again on the next question
//   after it closes.
// - When the socket cannot be opened at all, askOverSocket throws
//   SocketUnavailableError and the caller sends the question over REST instead.
//   A socket that drops mid-answer is NOT retried: the question may already
//   have run (an action may have been taken), so the user is told to ask again.

/** The socket could not be opened; the question was not sent. */
export class SocketUnavailableError extends Error {
  constructor() {
    super("Novera's WebSocket could not be opened.");
    this.name = "SocketUnavailableError";
  }
}

/** The socket closed while an answer was on its way. Read as a network failure. */
export class SocketClosedError extends Error {
  constructor() {
    super("NetworkError: Novera's connection closed before the answer arrived.");
    this.name = "SocketClosedError";
  }
}

export interface SocketAnswer {
  response?: unknown;
  session_id?: unknown;
  bucket?: unknown;
}

interface Frame {
  type?: string;
  id?: string;
  text?: string;
  status_code?: number;
  [key: string]: unknown;
}

interface Pending {
  id: string;
  url: string;
  onStatus?: (text: string) => void;
  resolve: (answer: SocketAnswer) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

const OPEN_TIMEOUT_MS = 5_000;

/**
 * ws(s)://…/chat/ws for Novera. With an explicit WebSocket URL (a separate
 * wss:// endpoint) that one is used: its base, or the full …/chat/ws URL. Without
 * one it is derived from the Novera URL. Either may be absolute or relative to
 * this page; http(s) becomes ws(s), and an https page never gets plain ws://.
 */
export function socketUrlFor(noveraUrl: string, webSocketUrl?: string): string {
  const base = (webSocketUrl?.trim() || noveraUrl).replace(/\/+$/, "");
  const full = /\/chat\/ws$/.test(base) ? base : `${base}/chat/ws`;
  const url = new URL(full, window.location.href);
  if (url.protocol === "https:" || url.protocol === "wss:") url.protocol = "wss:";
  else url.protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

let socket: WebSocket | null = null;
let opening: Promise<WebSocket> | null = null;
let pending: Pending | null = null;

function settle(error: Error | null, answer?: SocketAnswer): void {
  const p = pending;
  if (!p) return;
  pending = null;
  clearTimeout(p.timer);
  if (error) p.reject(error);
  else p.resolve(answer ?? {});
}

function onFrame(event: MessageEvent): void {
  let frame: Frame;
  try {
    frame = JSON.parse(String(event.data)) as Frame;
  } catch {
    return;
  }
  const p = pending;
  if (!p || frame.id !== p.id) return; // a late frame from a question that already ended
  if (frame.type === "status" && typeof frame.text === "string") {
    p.onStatus?.(frame.text);
  } else if (frame.type === "final") {
    settle(null, { response: frame.response, session_id: frame.session_id, bucket: frame.bucket });
  } else if (frame.type === "error") {
    const status = typeof frame.status_code === "number" ? frame.status_code : 500;
    settle(new HttpError(p.url, status, JSON.stringify({ message: frame.response })));
  }
}

function open(url: string): Promise<WebSocket> {
  if (socket && socket.readyState === WebSocket.OPEN) return Promise.resolve(socket);
  if (opening) return opening;
  opening = new Promise<WebSocket>((resolve, reject) => {
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      reject(new SocketUnavailableError());
      return;
    }
    const timer = setTimeout(() => {
      ws.close();
      reject(new SocketUnavailableError());
    }, OPEN_TIMEOUT_MS);
    ws.onopen = () => {
      clearTimeout(timer);
      socket = ws;
      resolve(ws);
    };
    ws.onmessage = onFrame;
    ws.onerror = () => {
      clearTimeout(timer);
      reject(new SocketUnavailableError());
    };
    ws.onclose = () => {
      clearTimeout(timer);
      if (socket === ws) socket = null;
      reject(new SocketUnavailableError()); // no-op once opened
      settle(new SocketClosedError());
    };
  }).finally(() => {
    opening = null;
  });
  return opening;
}

let nextId = 0;

/**
 * Sends one question over the socket and resolves with the orchestrator's
 * answer body (the same shape as POST /chat's). Rejects with HttpError for an
 * error frame (401 → sign in again, 5xx → unreachable), RequestTimeoutError
 * after timeoutMs, SocketClosedError if the socket drops mid-answer, and
 * SocketUnavailableError (question not sent) if it cannot be opened.
 */
export async function askOverSocket(args: {
  noveraUrl: string;
  /** Novera's own WebSocket URL, when it has one (ONE_WSO2_NOVERA_WS_URL). */
  webSocketUrl?: string;
  token: string;
  body: Record<string, unknown>;
  onStatus?: (text: string) => void;
  timeoutMs: number;
}): Promise<SocketAnswer> {
  const url = socketUrlFor(args.noveraUrl, args.webSocketUrl);
  const ws = await open(url);
  if (pending) throw new HttpError(url, 409, JSON.stringify({ message: "Wait for the current answer." }));

  nextId += 1;
  const id = `q${nextId}`;
  return new Promise<SocketAnswer>((resolve, reject) => {
    pending = {
      id,
      url,
      onStatus: args.onStatus,
      resolve,
      reject,
      timer: setTimeout(() => settle(new RequestTimeoutError(url, args.timeoutMs)), args.timeoutMs),
    };
    try {
      ws.send(JSON.stringify({ type: "chat", id, token: args.token, ...args.body }));
    } catch {
      settle(new SocketClosedError());
    }
  });
}

/** Closes the shared socket (tests, sign-out). */
export function closeNoveraSocket(): void {
  settle(new SocketClosedError());
  socket?.close();
  socket = null;
  opening = null;
}
