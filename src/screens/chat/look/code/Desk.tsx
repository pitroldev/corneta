/** Where the code is written, under what it draws. */
import * as RTabs from "@radix-ui/react-tabs";
import { Maximize2, Minimize2, TriangleAlert } from "lucide-react";
import { useMemo } from "react";
import { Button } from "../../../../components/ui";
import { useT } from "../../../../lib/i18n";
import { cn } from "../../../../lib/utils";
import {
  TABS_OF,
  textOf,
  withText,
  type Tab,
} from "../../../../overlay/code/edit";
import { readFields } from "../../../../overlay/code/fields";
import { slotsBy, styleSlots } from "../../../../overlay/code/slots";
import { THEME_WORDS } from "../../../../overlay/code/theme";
import type { Surface } from "../../../../overlay/look";
import type { CodeUse } from "../../../../overlay/saved";
import { useStudio } from "../studio";
import { CodeEditor } from "./CodeEditor";
import { ranProblems, readProblems, type Listed } from "./problems";
import type { Language, Words } from "./tokens";

const LANGUAGES: Record<Tab, Language> = {
  html: "html",
  css: "css",
  js: "js",
  fields: "json",
};

/** Which words between braces mean something in each text. */
function knownIn(
  use: CodeUse,
  surface: Surface,
  fields: string,
): Record<Tab, Words["known"]> {
  const none = () => false;
  if (use === "css") return { html: none, css: none, js: none, fields: none };
  if (use === "streamlabs") {
    const known = new Set([
      ...(THEME_WORDS[surface] ?? []),
      ...(readFields(fields) ?? []).map(({ key }) => key),
    ]);
    const has = (name: string) => known.has(name);
    return { html: has, css: has, js: has, fields: none };
  }
  const slots = slotsBy(surface);
  const styles: readonly string[] = styleSlots(surface);
  return {
    html: (name) => slots.has(name),
    css: (name) => styles.includes(slots.get(name) ?? ""),
    js: none,
    fields: none,
  };
}

export function Desk({ use }: { use: CodeUse }) {
  const t = useT();
  const { surface, writing } = useStudio();
  const { key, now, edit, tab, openTab, wide, setWide } = writing;
  const fields = use === "streamlabs" ? textOf(now, "fields") : "";
  const known = useMemo(
    () => knownIn(use, surface, fields),
    [use, surface, fields],
  );
  const words = useMemo(
    () => ({ known: known[tab], strict: use === "html" && tab === "html" }),
    [known, tab, use],
  );
  const problems = [
    ...readProblems(now, known.html),
    ...(use === "css" ? [] : ranProblems(writing.problems)),
  ];
  const wrong = problems.flatMap(({ tab: at, line }) =>
    at === tab && line ? line : [],
  );
  const name = (id: Tab) => t(`look.code.tab.${id}`);
  const goTo = ({ tab: at, line }: Listed) => {
    if (!at) return;
    openTab(at);
    // The editor of the other text is there once React is done with this.
    if (line) setTimeout(() => writing.editor.current?.goTo(line));
  };
  return (
    <RTabs.Root
      data-desk
      value={tab}
      onValueChange={(next) => openTab(next as Tab)}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-2">
        <RTabs.List className="flex rounded-md bg-surface-2">
          {TABS_OF[use].map((id) => (
            <RTabs.Trigger
              key={id}
              value={id}
              className="flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-bold text-ink-muted transition-colors hover:text-ink data-[state=active]:bg-surface-3 data-[state=active]:text-ink"
            >
              {name(id)}
              {problems.some(({ tab: at }) => at === id) && (
                <span className="size-2 rounded-full bg-bad" aria-hidden />
              )}
            </RTabs.Trigger>
          ))}
        </RTabs.List>
        <Button
          size="sm"
          variant="ghost"
          className="px-2"
          title={t(wide ? "look.code.narrow" : "look.code.wide")}
          onClick={() => setWide(!wide)}
        >
          {wide ? (
            <Minimize2 className="size-4" aria-hidden />
          ) : (
            <Maximize2 className="size-4" aria-hidden />
          )}
        </Button>
      </div>
      <RTabs.Content
        value={tab}
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col outline-none"
      >
        <CodeEditor
          key={`${key}-${use}-${tab}`}
          id={`${key}-${use}-${tab}`}
          ref={writing.editor}
          value={textOf(now, tab)}
          language={LANGUAGES[tab]}
          words={words}
          label={t("look.code.editor", { tab: name(tab) })}
          placeholder={t("look.code.empty")}
          wrong={wrong}
          places={writing.places}
          onChange={(text) => edit((code) => withText(code, tab, text))}
        />
      </RTabs.Content>
      {problems.length > 0 && (
        <ul
          aria-label={t("look.code.problems")}
          className="max-h-24 shrink-0 overflow-y-auto rounded-md bg-surface-2 py-1"
        >
          {problems.map((problem, i) => (
            <li key={i}>
              <button
                type="button"
                disabled={!problem.tab}
                onClick={() => goTo(problem)}
                className="flex w-full items-start gap-2 px-2.5 py-1 text-left text-xs enabled:hover:bg-surface-3"
              >
                <TriangleAlert
                  className={cn(
                    "mt-px size-3.5 shrink-0",
                    problem.kind === "missing" ? "text-warn" : "text-bad",
                  )}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 font-semibold wrap-anywhere">
                  {t(`look.code.problem.${problem.kind}`, {
                    text: problem.text ?? "",
                  })}
                </span>
                {problem.tab && (
                  <span className="shrink-0 text-ink-muted">
                    {problem.line
                      ? t("look.code.line", {
                          tab: name(problem.tab),
                          n: problem.line,
                        })
                      : name(problem.tab)}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </RTabs.Root>
  );
}
