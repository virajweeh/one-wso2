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
import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const post = vi.fn();
let configured = true;
vi.mock("@api/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@api/http")>()),
  authedPost: (...args: unknown[]) => post(...args),
}));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "the-token" }));
vi.mock("@config/apiConfig", () => ({
  isNoveraConfigured: () => configured,
  noveraUrl: "https://novera.example",
  noveraUrls: { chat: "https://novera.example/chat" },
  noveraWebSocketEnabled: false,
  noveraWebSocketUrl: "",
}));

import { HttpError, RequestTimeoutError } from "@api/http";
import {
  CHAT_TIMEOUT_MS,
  isNoveraAvailable,
  NOVERA_CHANNEL,
  NOVERA_SIGN_IN,
  NOVERA_UNREACHABLE,
  noveraErrorText,
  useNoveraChat,
} from "./useNovera";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  post.mockReset();
  configured = true;
});
afterEach(() => vi.restoreAllMocks());

describe("useNoveraChat", () => {
  it("posts the question on One WSO2's channel, with the session and timezone, and returns the answer", async () => {
    post.mockResolvedValue({ response: "  Answer.  ", session_id: "s2", bucket: "LEGAL" });
    const { result } = renderHook(() => useNoveraChat(), { wrapper });
    const reply = await result.current.mutateAsync({ question: "Q?", sessionId: "s1" });
    expect(reply).toEqual({ answer: "Answer.", sessionId: "s2", outOfScope: false });
    const [url, token, body] = post.mock.calls[0];
    expect(url).toBe("https://novera.example/chat");
    expect(token).toBe("the-token");
    expect(body).toMatchObject({ message: "Q?", session_id: "s1", context: { channel: NOVERA_CHANNEL } });
    expect(typeof body.context.timezone).toBe("string");
    // A generous timeout, so one stuck request can't block Send for good.
    expect(post.mock.calls[0][4]).toEqual({ timeoutMs: CHAT_TIMEOUT_MS });
  });

  it("starts a new session without session_id, and flags an out-of-scope refusal", async () => {
    post.mockResolvedValue({ response: "I can't help with that.", session_id: 7, bucket: "OUT_OF_SCOPE" });
    const { result } = renderHook(() => useNoveraChat(), { wrapper });
    const reply = await result.current.mutateAsync({ question: "Q?" });
    expect(reply).toEqual({ answer: "I can't help with that.", sessionId: undefined, outOfScope: true });
    expect(post.mock.calls[0][2]).not.toHaveProperty("session_id");
  });

  it("an empty answer is an error", async () => {
    post.mockResolvedValue({ response: "   " });
    const { result } = renderHook(() => useNoveraChat(), { wrapper });
    await expect(result.current.mutateAsync({ question: "Q?" })).rejects.toThrow("Novera returned an empty answer.");
  });

  it("no answer at all is an error", async () => {
    post.mockResolvedValue(null);
    const { result } = renderHook(() => useNoveraChat(), { wrapper });
    await expect(result.current.mutateAsync({ question: "Q?" })).rejects.toThrow("empty answer");
  });

  it("leaves the timezone out when the browser can't give one", async () => {
    vi.spyOn(Intl, "DateTimeFormat").mockImplementation(() => {
      throw new Error("no Intl");
    });
    post.mockResolvedValue({ response: "Answer." });
    const { result } = renderHook(() => useNoveraChat(), { wrapper });
    await result.current.mutateAsync({ question: "Q?" });
    expect(post.mock.calls[0][2].context).toEqual({ channel: NOVERA_CHANNEL });
  });
});

describe("isNoveraAvailable", () => {
  it("is available when Novera is configured, without asking the server first", () => {
    // No /health check before a question: the platform's health probes cover it.
    const fetchMock = vi.spyOn(globalThis, "fetch");
    expect(isNoveraAvailable()).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is not available when Novera is not configured", () => {
    configured = false;
    expect(isNoveraAvailable()).toBe(false);
  });
});

describe("noveraErrorText: what the chat says when a question fails", () => {
  const url = "https://novera.example/chat";

  it("a gateway 5xx says Novera couldn't be reached, never the gateway's body", () => {
    const body = JSON.stringify({ message: "upstream connect error or disconnect/reset before headers" });
    expect(noveraErrorText(new HttpError(url, 503, body))).toBe(NOVERA_UNREACHABLE);
    expect(noveraErrorText(new HttpError(url, 502, "<html>Bad gateway</html>"))).toBe(NOVERA_UNREACHABLE);
  });

  it("a request that never got an answer (network, or a refusal without CORS headers) says the same", () => {
    expect(noveraErrorText(new TypeError("Failed to fetch"))).toBe(NOVERA_UNREACHABLE);
    expect(noveraErrorText(new TypeError("NetworkError when attempting to fetch resource."))).toBe(NOVERA_UNREACHABLE);
  });

  it("a 401 asks to sign in again, never the gateway's body", () => {
    const body = JSON.stringify({ message: "Invalid Credentials. Make sure you have provided the correct security credentials" });
    expect(noveraErrorText(new HttpError(url, 401, body))).toBe(NOVERA_SIGN_IN);
  });

  it("a timeout keeps its own text", () => {
    const timeout = new RequestTimeoutError(url, CHAT_TIMEOUT_MS);
    expect(noveraErrorText(timeout)).toBe(timeout.message);
  });

  it("anything else reads as before: the orchestrator's message, else a status-only message", () => {
    expect(noveraErrorText(new HttpError(url, 403, JSON.stringify({ message: "This channel can't use Novera." })))).toBe(
      "This channel can't use Novera.",
    );
    expect(noveraErrorText(new HttpError(url, 400, ""))).toBe("Something went wrong (HTTP 400).");
    expect(noveraErrorText(new Error("Novera returned an empty answer."))).toBe("Novera returned an empty answer.");
  });
});
