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

/**
 * Novera's answer as plain text, for Copy: the Markdown Novera writes in is
 * removed so the pasted text has no stray symbols. "**Submit**" → "Submit",
 * "[NDA Generator](/legal/nda)" → "NDA Generator", "### Steps" → "Steps", and
 * ``` fences go. List markers ("1.", "-") and line breaks are kept.
 */
export function answerPlainText(markdown: string): string {
  // The open code block's fence length (0: not in one).
  let fence = 0;
  const lines: string[] = [];
  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (fence) {
      if (closesFence(line, fence)) fence = 0;
      // Inside a code block every line is copied as written ("# install", "**x**", "```").
      else lines.push(line);
      continue;
    }
    const opened = opensFence(line);
    if (opened) {
      fence = opened;
      continue;
    }
    // Outside code: the same bold rule as the answer ("**2 * 3**" → "2 * 3").
    lines.push(
      line
        .replace(/^(\s*)#{1,4}\s+/, "$1")
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1")
        .replace(/\*\*(.+?)\*\*/g, "$1"),
    );
  }
  // Blank lines at the start and end go; spaces don't, so a code block's
  // indentation is copied as it is.
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.join("\n");
}

/**
 * A line that opens a code block: three or more backticks, then an optional
 * language. Returns the number of backticks (0 when it doesn't open one).
 */
export function opensFence(line: string): number {
  return /^\s*(`{3,})[^`]*$/.exec(line)?.[1].length ?? 0;
}

/**
 * Whether `line` closes a block opened with `length` backticks: at least as
 * many backticks and nothing else, so a shorter fence inside stays code.
 */
export function closesFence(line: string, length: number): boolean {
  const m = /^\s*(`{3,})\s*$/.exec(line);
  return m !== null && m[1].length >= length;
}
