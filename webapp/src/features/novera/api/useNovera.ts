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

import { useMutation, useQuery } from "@tanstack/react-query";
import { authedPost } from "@api/http";
import { isNoveraConfigured, noveraUrls } from "@config/apiConfig";
import { useAccessToken } from "@hooks/useAccessToken";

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
    mutationFn: async ({ question, sessionId }) => {
      const token = await getAccessToken();
      const timezone = viewerTimezone();
      const data = await authedPost<{ response?: unknown; session_id?: unknown; bucket?: unknown } | null>(
        noveraUrls.chat,
        token,
        {
          message: question,
          ...(sessionId ? { session_id: sessionId } : {}),
          context: { channel: NOVERA_CHANNEL, ...(timezone ? { timezone } : {}) },
        },
        undefined,
        // A generous limit, so one stuck request can't block Send for good: it
        // ends with the usual "didn't answer in time" error, shown in the chat.
        { timeoutMs: CHAT_TIMEOUT_MS },
      );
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

// Whether Novera is configured and up (GET /health), so the chat can say so
// instead of failing on the first question. Sent with the user's token, as the
// chat is: behind an API gateway (Choreo) every path, /health included, needs
// one, and without it the check fails with 401 and Novera reads as unavailable.
//
// Only a reachability check, so a plain fetch, not fetchWithReauth: a 401 here
// just means "not available". It is never counted towards the app's session
// check (noteUnauthorized), so it can't start a token refresh or the
// session-expired dialog; it runs as Novera opens, without the user asking.
export function useNoveraAvailability(enabled: boolean) {
  const configured = isNoveraConfigured();
  const getAccessToken = useAccessToken();
  const health = useQuery({
    queryKey: ["novera", "health"],
    enabled: enabled && configured,
    queryFn: async () => {
      const res = await fetch(noveraUrls.health, {
        headers: { Authorization: `Bearer ${await getAccessToken()}` },
      });
      if (!res.ok) throw new Error(`Novera health check failed (${res.status})`);
      return true;
    },
    staleTime: 60_000,
    retry: 1,
  });
  return {
    available: configured && health.data === true,
    checking: configured && health.isLoading,
  };
}
