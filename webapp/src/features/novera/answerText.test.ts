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

import { describe, expect, it } from "vitest";
import { answerPlainText } from "./answerText";
import { messageTime } from "./messageTime";

describe("answerPlainText", () => {
  it("removes Novera's Markdown, keeping the words, list markers and line breaks", () => {
    const md = ["### Steps", "1. **Submit** the form", "   - see the [NDA Generator](/legal/nda)", "```", "code", "```"].join("\n");
    expect(answerPlainText(md)).toBe(["Steps", "1. Submit the form", "   - see the NDA Generator", "code"].join("\n"));
  });

  it("copies a code block's lines as written", () => {
    const md = ["Run:", "```", "# install dependencies", "**not bold** [not](a-link)", "```", "**Done**"].join("\n");
    expect(answerPlainText(md)).toBe(["Run:", "# install dependencies", "**not bold** [not](a-link)", "Done"].join("\n"));
  });

  it("keeps the indentation of an answer's first and last code lines", () => {
    const md = ["", "```", "    npm install", "      --save  ", "```", ""].join("\n");
    expect(answerPlainText(md)).toBe(["    npm install", "      --save  "].join("\n"));
  });

  it("removes bold that holds an asterisk, as the answer shows it", () => {
    expect(answerPlainText("The result is **2 * 3** here.")).toBe("The result is 2 * 3 here.");
  });

  it("a shorter fence inside a code block is copied as code, not taken as its end", () => {
    const md = ["````", "```", "# literal", "````", "**After**"].join("\n");
    expect(answerPlainText(md)).toBe(["```", "# literal", "After"].join("\n"));
  });
});

describe("messageTime", () => {
  const now = new Date(2026, 11, 4, 15, 0);
  // The expected text is built with the same Intl options messageTime uses, so the
  // test passes in any locale ("20 Nov", "Nov 20", "20 nov.", "20. Nov."…).
  const dayMonth = (d: Date) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(d);
  const dayMonthYear = (d: Date) =>
    new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(d);

  it("shows only the time for a message from today", () => {
    const today = new Date(2026, 11, 4, 9, 15);
    expect(messageTime(today.toISOString(), now)).not.toContain(dayMonth(today));
  });

  it("adds the date for an older message, and the year when it isn't this year", () => {
    const older = new Date(2026, 10, 20, 9, 15);
    expect(messageTime(older.toISOString(), now)).toContain(dayMonth(older));
    expect(messageTime(older.toISOString(), now)).not.toContain(dayMonthYear(older));
    const lastYear = new Date(2025, 11, 30, 9, 15);
    expect(messageTime(lastYear.toISOString(), now)).toContain(dayMonthYear(lastYear));
  });
});
