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

import { useMutation } from "@tanstack/react-query";
import { authedPost, HttpError, humanizeHttpError, RequestTimeoutError } from "@api/http";
import { isNetworkFailure } from "@api/errors";
import { isNoveraConfigured, noveraUrl, noveraUrls, noveraWebSocketEnabled, noveraWebSocketUrl } from "@config/apiConfig";
import { useAccessToken } from "@hooks/useAccessToken";
import { askOverSocket, SocketUnavailableError, type SocketAnswer } from "./noveraSocket";

// Novera talks to the agent orchestrator directly, with the user's token, on
// One WSO2's channel. The orchestrator's channel config decides what Novera may
// do on `onewso2_web`, and the orchestrator calls each domain's MCP (Legal,
// People Ops…) itself; the webapp knows none of them.
//
// The token is the user's One WSO2 access token, and the orchestrator forwards
// it to those MCPs. That boundary is under security review before the `novera`
// preview flag may be turned on anywhere (see docs/specs/novera.md, "Auth").
export const NOVERA_CHANNEL = "onewso2_web";

/** How long a question may take before it fails with a timeout error. */
export const CHAT_TIMEOUT_MS = 120_000;

/** The same limit over the WebSocket, where no gateway cuts the request short. */
export const SOCKET_TIMEOUT_MS = 300_000;

/** The orchestrator's bucket when it refuses a question as out of scope. */
const OUT_OF_SCOPE = "OUT_OF_SCOPE";

export interface NoveraReply {
  answer: string;
  /** Novera's session; send it back with follow-ups. */
  sessionId?: string;
  /** Novera refused the question as outside what it may answer here. */
  outOfScope: boolean;
}

export interface NoveraQuestion {
  question: string;
  sessionId?: string;
  /** Progress lines while the answer is on its way (WebSocket only). */
  onStatus?: (text: string) => void;
}

/** The viewer's IANA timezone, so Novera reads dates ("next Monday") correctly. */
function viewerTimezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

// Sends one message to Novera. Not retried: each attempt is a full model call,
// and the user can simply ask again.
export function useNoveraChat() {
  const getAccessToken = useAccessToken();
  return useMutation<NoveraReply, Error, NoveraQuestion>({
    retry: false,
    mutationFn: async ({ question, sessionId, onStatus }) => {
      const token = await getAccessToken();
      const timezone = viewerTimezone();
      const body = {
        message: question,
        ...(sessionId ? { session_id: sessionId } : {}),
        context: { channel: NOVERA_CHANNEL, ...(timezone ? { timezone } : {}) },
      };
      let data: SocketAnswer | null = null;
      let sent = false;
      if (noveraWebSocketEnabled) {
        try {
          data = await askOverSocket({
            noveraUrl,
            webSocketUrl: noveraWebSocketUrl || undefined,
            token,
            body,
            onStatus,
            timeoutMs: SOCKET_TIMEOUT_MS,
          });
          sent = true;
        } catch (err) {
          // Only a socket that never opened falls back: the question wasn't sent.
          if (!(err instanceof SocketUnavailableError)) throw err;
        }
      }
      if (!sent) {
        data = await authedPost<SocketAnswer | null>(
          noveraUrls.chat,
          token,
          body,
          undefined,
          // A generous limit, so one stuck request can't block Send for good: it
          // ends with the usual "didn't answer in time" error, shown in the chat.
          { timeoutMs: CHAT_TIMEOUT_MS },
        );
      }
      const answer = typeof data?.response === "string" ? data.response.trim() : "";
      if (!answer) throw new Error("Novera returned an empty answer.");
      return {
        answer,
        sessionId: typeof data?.session_id === "string" && data.session_id ? data.session_id : undefined,
        outOfScope: data?.bucket === OUT_OF_SCOPE,
      };
    },
  });
}

// Whether Novera is configured (ONE_WSO2_NOVERA_URL is set). No health check
// before a question: the platform's health probes keep an instance that isn't
// running out of service, and a question that fails anyway shows its error in
// the chat (noveraErrorText). Checking first only delayed every question by a
// round trip to the gateway.
export function isNoveraAvailable(): boolean {
  return isNoveraConfigured();
}

/**
 * What the chat says when a question fails. With no check before a question,
 * this is how a user learns Novera is down, so it is never a gateway's body or
 * the browser's own words ("Failed to fetch"):
 * - not reached (network, CORS-less refusal) or a 5xx: try again in a moment;
 * - 401: sign in again;
 * - a timeout keeps its own text ("…did not answer within 120 seconds…");
 * - anything else as before (humanizeHttpError: a `message` from the
 *   orchestrator, else "Something went wrong (HTTP n)").
 */
export const NOVERA_UNREACHABLE = "Novera couldn't be reached. Try again in a moment.";
export const NOVERA_SIGN_IN = "Novera couldn't confirm your sign-in. Refresh the page, sign in if asked, and try again.";

export function noveraErrorText(error: unknown): string {
  if (error instanceof RequestTimeoutError) return error.message;
  if (isNetworkFailure(error)) return NOVERA_UNREACHABLE;
  if (error instanceof HttpError) {
    if (error.status === 401) return NOVERA_SIGN_IN;
    if (error.status >= 500) return NOVERA_UNREACHABLE;
  }
  return humanizeHttpError(error);
}
