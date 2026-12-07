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
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const post = vi.fn();
let configured = true;
// The real http module (fetchWithReauth included), with only authedPost stubbed.
vi.mock("@api/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@api/http")>()),
  authedPost: (...args: unknown[]) => post(...args),
}));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "the-token" }));
// The app's session machinery, which a /health 401 must never reach.
const noteUnauthorized = vi.fn();
const refreshAccessToken = vi.fn();
vi.mock("@api/tokenExpiry", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@api/tokenExpiry")>()),
  noteUnauthorized: (...args: unknown[]) => noteUnauthorized(...args),
}));
vi.mock("@api/authBridge", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@api/authBridge")>()),
  refreshAccessToken: (...args: unknown[]) => refreshAccessToken(...args),
}));
vi.mock("@config/apiConfig", () => ({
  isNoveraConfigured: () => configured,
  noveraUrls: { chat: "https://novera.example/chat", health: "https://novera.example/health" },
}));

import { CHAT_TIMEOUT_MS, NOVERA_CHANNEL, useNoveraAvailability, useNoveraChat } from "./useNovera";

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

describe("useNoveraAvailability", () => {
  it("is available when configured and /health answers, asked with the user's token", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("ok"));
    const { result } = renderHook(() => useNoveraAvailability(true), { wrapper });
    expect(result.current.checking).toBe(true);
    await waitFor(() => expect(result.current.available).toBe(true));
    // An API gateway answers 401 to a /health without a token.
    expect(fetchMock).toHaveBeenCalledWith("https://novera.example/health", {
      headers: { Authorization: "Bearer the-token" },
    });
  });

  it("is not available when /health fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("down", { status: 503 }));
    const { result } = renderHook(() => useNoveraAvailability(true), { wrapper });
    await waitFor(() => expect(result.current.checking).toBe(false), { timeout: 4000 });
    expect(result.current.available).toBe(false);
  });

  it("a 401 from the gateway only means not available: no session check, no token refresh", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 401 }));
    const { result } = renderHook(() => useNoveraAvailability(true), { wrapper });
    await waitFor(() => expect(result.current.checking).toBe(false), { timeout: 4000 });
    expect(result.current.available).toBe(false);
    // Not counted towards the app's "several backends refuse us" check, so it
    // can't start a refresh or the session-expired dialog.
    expect(noteUnauthorized).not.toHaveBeenCalled();
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it("asks nothing when Novera is not configured", () => {
    configured = false;
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const { result } = renderHook(() => useNoveraAvailability(true), { wrapper });
    expect(result.current).toEqual({ available: false, checking: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
