/** A small editor of code: colours, line numbers and the keys people expect. */
import {
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { isComposing } from "../../../../lib/composing";
import { cn } from "../../../../lib/utils";
import { linesOf, type Ink, type Language, type Words } from "./tokens";

export interface CodeEditorHandle {
  /** Writes where the cursor is, which ends between the two. */
  insert(before: string, after?: string): void;
  /** Writes in lines of its own at the end. */
  append(before: string, after?: string): void;
  goTo(line: number): void;
}

/** Where somebody was in a text, for when they come back to it. */
interface Place {
  top: number;
  left: number;
  start: number;
  end: number;
}
export type Places = Map<string, Place>;

/** Pixels; the lines are placed by hand, so the drawing and the field have to agree. */
const LINE = 19;
const PAD = 8;
/** Lines drawn outside the view, for a quick scroll not to show it empty. */
const AHEAD = 6;
/** A theme squeezed in one line has more pieces than are worth colouring. */
const MOST = 400;
const STEP = "  ";

const INKS: Record<Ink, string> = {
  comment: "text-ink-faint",
  string: "text-[#a5dca0]",
  tag: "text-[#ff9d7d]",
  name: "text-[#92c8ff]",
  number: "text-[#e5c27a]",
  keyword: "text-[#d9b0ff]",
  word: "bg-brass/20 text-brass",
  typo: "text-bad underline decoration-bad decoration-wavy underline-offset-4",
};
const TEXT =
  "whitespace-pre font-mono text-[13px] leading-[19px] [font-variant-ligatures:none] [tab-size:2]";

const lineAt = (text: string, at: number) => text.lastIndexOf("\n", at - 1) + 1;

export function CodeEditor({
  id,
  value,
  language,
  words,
  label,
  placeholder,
  wrong,
  places,
  onChange,
  ref,
}: {
  /** Which text this is, among the ones with a place to come back to. */
  id: string;
  value: string;
  language: Language;
  words: Words;
  label: string;
  placeholder?: string;
  /** Lines that something is wrong with. */
  wrong?: readonly number[];
  places: Places;
  onChange: (text: string) => void;
  ref?: Ref<CodeEditorHandle>;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [view, setView] = useState({ top: 0, left: 0, height: 0 });
  const lines = useMemo(
    () => linesOf(value, language, words),
    [value, language, words],
  );

  useLayoutEffect(() => {
    const area = field.current!;
    const look = () =>
      setView({
        top: area.scrollTop,
        left: area.scrollLeft,
        height: area.clientHeight,
      });
    const last = places.get(id);
    if (last) {
      area.setSelectionRange(last.start, last.end);
      area.scrollTo(last.left, last.top);
    }
    const watcher = new ResizeObserver(look);
    watcher.observe(area);
    area.addEventListener("scroll", look, { passive: true });
    look();
    return () => {
      places.set(id, {
        top: area.scrollTop,
        left: area.scrollLeft,
        start: area.selectionStart,
        end: area.selectionEnd,
      });
      watcher.disconnect();
      area.removeEventListener("scroll", look);
    };
  }, [id, places]);

  /** As if it had been typed, so the browser's own undo takes it back. */
  const write = (text: string) => {
    const area = field.current!;
    area.focus();
    if (document.execCommand("insertText", false, text)) return;
    area.setRangeText(text, area.selectionStart, area.selectionEnd, "end");
    area.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const insert = (before: string, after = "") => {
    write(before + after);
    const area = field.current!;
    const at = area.selectionStart - after.length;
    area.setSelectionRange(at, at);
  };
  const show = (line: number) => {
    const area = field.current!;
    area.scrollTop = (line - 1) * LINE + PAD - area.clientHeight / 2;
  };
  useImperativeHandle(ref, () => ({
    insert,
    append(before, after) {
      const area = field.current!;
      const text = area.value;
      const gap = !text.trim() ? "" : text.endsWith("\n") ? "\n" : "\n\n";
      area.setSelectionRange(text.length, text.length);
      insert(gap + before, after);
      show(area.value.slice(0, area.selectionStart).split("\n").length);
      area.scrollLeft = 0;
    },
    goTo(line) {
      const area = field.current!;
      const all = area.value.split("\n");
      const at = Math.min(line, all.length) - 1;
      const start = all.slice(0, at).join("\n").length + (at ? 1 : 0);
      area.focus();
      area.setSelectionRange(start, start + all[at]!.length);
      show(at + 1);
    },
  }));

  /** Moves the chosen lines in or out by one step. */
  const shift = (out: boolean) => {
    const area = field.current!;
    const { selectionStart: from, selectionEnd: to, value: text } = area;
    const start = lineAt(text, from);
    // The line where a selection ends without taking anything of it stays as it is.
    const reach = to > from && text[to - 1] === "\n" ? to - 1 : to;
    const next = text.indexOf("\n", reach);
    const end = next < 0 ? text.length : next;
    const before = text.slice(start, end);
    const after = before
      .split("\n")
      .map((line) => (out ? line.replace(/^(?: {1,2}|\t)/, "") : STEP + line))
      .join("\n");
    if (after === before) return;
    area.setSelectionRange(start, end);
    write(after);
    if (from === to) {
      const at = Math.max(start, from + after.length - before.length);
      area.setSelectionRange(at, at);
    } else area.setSelectionRange(start, start + after.length);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (isComposing(e.nativeEvent)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const { selectionStart: from, selectionEnd: to } = e.currentTarget;
    if (e.key === "Tab") {
      e.preventDefault();
      if (e.shiftKey || value.slice(from, to).includes("\n")) shift(e.shiftKey);
      else write(STEP);
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const line = value.slice(lineAt(value, from), from);
      const indent = /^[ \t]*/.exec(line)![0];
      const opens = /[{[(]\s*$/.test(line);
      const closes = opens && /^[ \t]*[}\])]/.test(value.slice(to));
      insert(
        `\n${indent}${opens ? STEP : ""}`,
        closes ? `\n${indent}` : undefined,
      );
    }
  };

  const first = Math.max(0, Math.floor((view.top - PAD) / LINE) - AHEAD);
  const shown = lines.slice(
    first,
    Math.ceil((view.top + view.height) / LINE) + AHEAD,
  );
  const gutter = `${String(lines.length).length + 3}ch`;
  const down = first * LINE + PAD - view.top;
  return (
    <div
      className={cn(
        TEXT,
        "relative min-h-0 flex-1 overflow-hidden rounded-md border-2 border-border bg-night text-ink focus-within:border-brass",
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ left: gutter }}
      >
        <pre
          className={TEXT}
          style={{ transform: `translate(${-view.left}px,${down}px)` }}
        >
          {shown.map((pieces, i) => (
            <div key={first + i} className="h-[19px]">
              {pieces.length > MOST
                ? pieces.map(({ text }) => text).join("")
                : pieces.map(({ text, ink }, at) =>
                    ink ? (
                      <span key={at} className={INKS[ink]}>
                        {text}
                      </span>
                    ) : (
                      text
                    ),
                  )}
            </div>
          ))}
        </pre>
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden pr-[1ch] text-right text-ink-faint"
        style={{ width: gutter }}
      >
        <div style={{ transform: `translateY(${down}px)` }}>
          {shown.map((_, i) => {
            const line = first + i + 1;
            return (
              <div
                key={line}
                className={cn(
                  "h-[19px] opacity-60",
                  wrong?.includes(line) &&
                    "bg-bad font-bold text-night opacity-100",
                )}
              >
                {line}
              </div>
            );
          })}
        </div>
      </div>
      <textarea
        ref={field}
        value={value}
        wrap="off"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        aria-label={label}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        className={cn(
          TEXT,
          "absolute inset-0 size-full resize-none overflow-auto bg-transparent py-2 pr-2 text-transparent caret-ink outline-none selection:bg-brass/35 selection:text-transparent placeholder:text-ink-faint [&::-webkit-scrollbar-corner]:bg-transparent",
        )}
        style={{ paddingLeft: gutter }}
      />
    </div>
  );
}
