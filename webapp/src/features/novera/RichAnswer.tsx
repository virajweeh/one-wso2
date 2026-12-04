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

import type { ReactNode } from "react";
import { Box, Link, Typography } from "@wso2/oxygen-ui";
import { closesFence, opensFence } from "./answerText";

// Answer text is black (white in dark mode), matching the rest of the chat.
// The theme's text colour, readable on every One WSO2 theme and mode.
const BLACK = "text.primary";

/** A list item, and the indented bullets under it (shown as a list nested in the item). */
interface Item {
  text: string;
  sub: string[];
}

type Block =
  | { kind: "p"; text: string }
  | { kind: "ul"; items: Item[] }
  // `start` is the first item's own number: a list split by a sub-bullet or a
  // paragraph carries on from it ("2.") instead of restarting at 1.
  | { kind: "ol"; start: number; items: Item[] }
  | { kind: "h"; text: string }
  // A fenced ``` block, shown as written.
  | { kind: "code"; text: string };

const BULLET = /^\s*(?:[-*•]|•)\s+(.*)$/;
const NUMBERED = /^\s*(\d+)[.)]\s+(.*)$/;
// A line indented this much or more under a list item belongs to that item.
const INDENT = /^\s{2,}\S/;
const HEADING = /^\s*#{1,4}\s+(.*)$/;

const isList = (b: Block | undefined): b is Extract<Block, { kind: "ul" | "ol" }> =>
  b?.kind === "ul" || b?.kind === "ol";

// Splits Novera's plain-text answer into paragraphs, bullet and numbered
// lists, and headings. Novera is told to answer in clean bullet lists without
// markdown emphasis, but a stray "**bold**" or "### heading" is still shown
// tidily rather than as raw symbols.
function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  // Line breaks inside a paragraph are kept ("**Leave type:** Annual" then
  // "**Days:** 3" stay on two lines); the paragraph is shown with pre-line.
  const flushPara = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join("\n") });
    para = [];
  };
  let code: string[] | null = null;
  // The open block's fence length: only a fence at least as long closes it, so
  // a shorter one inside ("```" in a "````" block) is shown as code.
  let fence = 0;
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    // Inside a ``` block every line is kept as written, until the closing fence.
    if (code) {
      if (closesFence(raw, fence)) {
        blocks.push({ kind: "code", text: code.join("\n") });
        code = null;
      } else {
        code.push(raw);
      }
      continue;
    }
    const opened = opensFence(raw);
    if (opened) {
      flushPara();
      code = [];
      fence = opened;
      continue;
    }
    const line = raw.trimEnd();
    const bullet = BULLET.exec(line);
    const numbered = NUMBERED.exec(line);
    const heading = HEADING.exec(line);
    if (!line.trim()) {
      flushPara();
    } else if (heading) {
      flushPara();
      blocks.push({ kind: "h", text: heading[1] });
    } else if ((bullet || numbered) && INDENT.test(raw) && !para.length && isList(blocks[blocks.length - 1])) {
      // An indented bullet (or numbered line) under a list item is a sub-point
      // of that item: "1. Submit the form" then "   - attach the PDF".
      const last = blocks[blocks.length - 1] as Extract<Block, { kind: "ul" | "ol" }>;
      last.items[last.items.length - 1].sub.push(bullet ? bullet[1] : numbered![2]);
    } else if (bullet) {
      flushPara();
      const last = blocks[blocks.length - 1];
      if (last && last.kind === "ul") last.items.push({ text: bullet[1], sub: [] });
      else blocks.push({ kind: "ul", items: [{ text: bullet[1], sub: [] }] });
    } else if (numbered) {
      flushPara();
      const last = blocks[blocks.length - 1];
      if (last && last.kind === "ol") last.items.push({ text: numbered[2], sub: [] });
      else blocks.push({ kind: "ol", start: Number(numbered[1]), items: [{ text: numbered[2], sub: [] }] });
    } else if (INDENT.test(raw) && !para.length && isList(blocks[blocks.length - 1])) {
      // An indented line under a list item continues that item (or its last sub-point).
      const last = blocks[blocks.length - 1] as Extract<Block, { kind: "ul" | "ol" }>;
      const item = last.items[last.items.length - 1];
      if (item.sub.length) item.sub[item.sub.length - 1] += ` ${line.trim()}`;
      else item.text += ` ${line.trim()}`;
    } else {
      para.push(line.trim());
    }
  }
  if (code) blocks.push({ kind: "code", text: code.join("\n") });
  flushPara();
  return blocks;
}

// Only One WSO2 paths ("/me/leave"), never another site or a scheme.
const IN_APP_PATH = /^\/(?!\/)[A-Za-z0-9\-._~/?=&%]*$/;
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
// A **bold** span, which may hold a link.
const BOLD_SPAN = /\*\*(.+?)\*\*/g;

// "**bold**" → <strong>, and "[label](/path)" → an in-app link when
// `onOpenLink` is given and the target is a One WSO2 path. Everything else is
// plain text: no HTML is ever interpreted, so an answer can't inject markup,
// and a link to anywhere else stays plain text.
function inline(text: string, onOpenLink?: (path: string) => void): ReactNode[] {
  let key = 0;
  // Bold in plain text, e.g. a link's label: "**x**" → <strong>x</strong>.
  const boldText = (s: string): ReactNode[] =>
    s
      .split(/(\*\*[^*]+\*\*)/g)
      .flatMap<ReactNode>((part) =>
        part.startsWith("**") && part.endsWith("**") && part.length > 4
          ? [<strong key={key++}>{part.slice(2, -2)}</strong>]
          : part
            ? [part]
            : [],
      );
  // Links in a piece of text, with bold in the text between and in their labels.
  const links = (s: string): ReactNode[] => {
    const out: ReactNode[] = [];
    let last = 0;
    for (const m of s.matchAll(LINK)) {
      const [whole, label, target] = m;
      const at = m.index ?? 0;
      out.push(...boldText(s.slice(last, at)));
      if (onOpenLink && IN_APP_PATH.test(target)) {
        out.push(
          <Link
            key={key++}
            component="button"
            type="button"
            onClick={() => onOpenLink(target)}
            sx={{ fontWeight: 600, verticalAlign: "baseline", font: "inherit", color: "primary.main" }}
          >
            {boldText(label)}
          </Link>,
        );
      } else {
        out.push(...boldText(label));
      }
      last = at + whole.length;
    }
    out.push(...boldText(s.slice(last)));
    return out;
  };
  // Bold spans first, so a bold span that holds a link ("**see [Leave](/me/leave)**")
  // stays one span, with the link inside it, instead of showing its "**". A bold
  // span that would cut through a link ("[**Payroll**](/x)") is left to the link,
  // whose label keeps its own bold.
  const linkRanges = [...text.matchAll(LINK)].map((m) => [m.index ?? 0, (m.index ?? 0) + m[0].length]);
  const cutsALink = (start: number, end: number) =>
    linkRanges.some(([ls, le]) => (start > ls && start < le) || (end > ls && end < le));
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(BOLD_SPAN)) {
    const at = m.index ?? 0;
    if (cutsALink(at, at + m[0].length)) continue;
    out.push(...links(text.slice(last, at)));
    out.push(<strong key={key++}>{links(m[1])}</strong>);
    last = at + m[0].length;
  }
  out.push(...links(text.slice(last)));
  return out;
}

/** Renders a Novera answer with paragraphs, lists and headings. */
export default function RichAnswer({ text, onOpenLink }: { text: string; onOpenLink?: (path: string) => void }) {
  const blocks = toBlocks(text);
  return (
    // overflowWrap: a long URL or document ID in a list or heading wraps instead
    // of widening the column (paragraphs alone used to break words).
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1, overflowWrap: "anywhere", "& ul, & ol": { m: 0, pl: 2.5 } }}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "h":
            return (
              // A paragraph styled as a heading: subtitle2 would render an <h6> and
              // put skipped-level headings into the page outline.
              <Typography key={i} variant="subtitle2" component="p" sx={{ fontWeight: 700, color: BLACK }}>
                {inline(b.text, onOpenLink)}
              </Typography>
            );
          case "ul":
          case "ol":
            return (
              <Box key={i} component={b.kind} start={b.kind === "ol" ? b.start : undefined}>
                {b.items.map((item, j) => (
                  <Typography key={j} component="li" variant="body2" sx={{ mb: 0.5, lineHeight: 1.55, color: BLACK }}>
                    {inline(item.text, onOpenLink)}
                    {item.sub.length > 0 ? (
                      <Box component="ul" sx={{ mt: 0.5 }}>
                        {item.sub.map((s, k) => (
                          <Typography key={k} component="li" variant="body2" sx={{ mb: 0.25, lineHeight: 1.55, color: BLACK }}>
                            {inline(s, onOpenLink)}
                          </Typography>
                        ))}
                      </Box>
                    ) : null}
                  </Typography>
                ))}
              </Box>
            );
          case "code":
            return (
              <Box
                key={i}
                component="pre"
                sx={{ m: 0, p: 1.5, overflowX: "auto", overflowWrap: "normal", borderRadius: 1, bgcolor: "action.hover", fontSize: 12.5, color: BLACK }}
              >
                <code>{b.text}</code>
              </Box>
            );
          default:
            return (
              <Typography key={i} variant="body2" sx={{ lineHeight: 1.6, whiteSpace: "pre-line", color: BLACK }}>
                {inline(b.text, onOpenLink)}
              </Typography>
            );
        }
      })}
    </Box>
  );
}
