/** The section for who wants to go further than the options: their own CSS, their own HTML, or a theme. */
import {
  ClipboardPaste,
  CodeXml,
  Equal,
  FileAudio,
  FolderOpen,
  ImagePlus,
  Megaphone,
  Paintbrush,
  ShieldAlert,
  Undo2,
} from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Select } from "../../../../components/Select";
import { Button } from "../../../../components/ui";
import { api } from "../../../../lib/api";
import { useI18n, useT, type MessageKey } from "../../../../lib/i18n";
import { toast } from "../../../../lib/toast";
import type { AlertKind } from "../../../../lib/types";
import { useCounters } from "../../../../lib/useCounters";
import { cn, errMsg } from "../../../../lib/utils";
import { KINDS } from "../../../../overlay/alerts";
import { sameCode, withText, type Tab } from "../../../../overlay/code/edit";
import { USES } from "../../../../overlay/code/options";
import {
  SLOTS,
  slotName,
  styleSlots,
  type SlotId,
} from "../../../../overlay/code/slots";
import { THEME } from "../../../../overlay/code/theme";
import { isEmptyLook, type Surface } from "../../../../overlay/look";
import { mediaKind } from "../../../../overlay/media";
import { keepFile } from "../../../../overlay/rules";
import type { CodePage, OwnCode } from "../../../../overlay/saved";
import { lookOf } from "../../../../overlay/settings";
import { wordsIn } from "../../../../overlay/words";
import { Chip, Chips, Field, Group } from "../controls";
import { useStudio } from "../studio";
import { ThemeFields, ThemeMotion, ThemeSize } from "./Fields";
import { ACCEPTED, NotATheme, readFiles } from "./files";
import { has, PARTS_OF, RECIPES, toggled, written } from "./recipes";
import { pageFrom, SCRIPTS, STARTERS } from "./starters";

export function CodeSection() {
  const { surface, writing } = useStudio();
  return (
    <>
      <Group>
        {surface === "alerts" && <Whose />}
        <Ways />
      </Group>
      {writing.use === "css" && <CssHelp />}
      {writing.use === "html" && <HtmlHelp />}
      {writing.use === "streamlabs" && <ThemeHelp />}
    </>
  );
}

/** Every alert, or one kind of them. */
function Whose() {
  const t = useT();
  const { kind, editKind, play, writing } = useStudio();
  const own = (id: AlertKind) => writing.codes[`alerts.${id}`]?.use;
  const options = [
    { value: "all", label: t("look.code.for.all") },
    ...KINDS.map((id) => {
      const use = own(id);
      const name = t(`look.kind.${id}`);
      return {
        value: id,
        label: use ? `${name}: ${t(`look.code.use.${use}`)}` : name,
      };
    }),
  ];
  return (
    <Field label={t("look.code.for")}>
      <Select
        size="sm"
        value={kind ?? "all"}
        options={options}
        onChange={(next) => {
          if (next !== "all") return editKind(next as AlertKind);
          editKind(null);
          // One that has code of its own would not show what is being written.
          const usual = (["tip", ...KINDS] as const).find((id) => !own(id));
          play({ kind: usual, big: false, quiet: true });
        }}
        aria-label={t("look.code.for")}
      />
    </Field>
  );
}

type Way = NonNullable<OwnCode["use"]> | "same";
const WAY_ICONS: Record<Way, typeof Equal> = {
  same: Equal,
  none: Megaphone,
  css: Paintbrush,
  html: CodeXml,
  streamlabs: ClipboardPaste,
};

/** Who draws the overlay. */
function Ways() {
  const t = useT();
  const { surface, kind, writing } = useStudio();
  const pages = useStarters();
  const now: Way = writing.now.use ?? (kind ? "same" : "none");
  const ways: readonly Way[] = kind
    ? [
        "same",
        // Only says something where the others use code.
        ...(writing.codes.alerts?.use || now === "none"
          ? (["none"] as const)
          : []),
        "html",
        "streamlabs",
      ]
    : ["none", ...USES[surface]];
  const pick = (way: Way) =>
    writing.edit((code) => ({
      ...code,
      use: way === "same" || (way === "none" && !kind) ? undefined : way,
      ...(way === "html" &&
        !code.html?.html?.trim() && { html: pages[0]!.page }),
    }));
  return (
    <div
      role="group"
      aria-label={t("look.code.use")}
      className="flex flex-col gap-1.5"
    >
      {ways.map((way) => {
        const Icon = WAY_ICONS[way];
        const on = way === now;
        return (
          <button
            key={way}
            type="button"
            aria-pressed={on}
            onClick={() => pick(way)}
            className={cn(
              "flex min-h-12 w-full items-center gap-2.5 rounded-md border-2 bg-surface-2 px-2.5 py-1 text-left transition-colors",
              on ? "border-brass" : "border-transparent hover:border-brass/60",
            )}
          >
            <span
              data-on-brass={on ? "" : undefined}
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-md",
                on ? "bg-brass text-brass-ink" : "bg-surface-3 text-ink-muted",
              )}
            >
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-bold">
                {t(`look.code.use.${way}`)}
              </span>
              <span className="block text-xs leading-snug text-ink-muted">
                {t(`look.code.use.${way}.about`)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function useStarters() {
  const { t, locale } = useI18n();
  const { surface } = useStudio();
  return useMemo(
    () =>
      STARTERS[surface].map((starter) => ({
        id: starter.id,
        page: pageFrom(starter, surface, locale, (text) =>
          t(`look.code.text.${text}`),
        ),
      })),
    [surface, locale, t],
  );
}

const samePage = (a: CodePage | undefined, b: CodePage) =>
  sameCode({ html: a }, { html: b });

function HtmlHelp() {
  const t = useT();
  const { writing } = useStudio();
  const { now, mine, swap, tab } = writing;
  const pages = useStarters();
  const on = pages.find(({ page }) => samePage(now.html, page));
  return (
    <>
      <Group>
        <Field label={t("look.code.starters")}>
          <Chips
            options={pages.map(({ id }) => ({
              value: id,
              label: t(`look.code.starter.${id}`),
            }))}
            value={on?.id}
            onPick={(id) =>
              swap(
                pages.find((page) => page.id === id)!.page,
                on ? mine : now.html,
              )
            }
          />
          {mine && (
            <Button size="sm" onClick={() => swap(mine)}>
              <Undo2 className="size-4" aria-hidden />
              {t("look.code.starters.undo")}
            </Button>
          )}
        </Field>
      </Group>
      <Group>
        {tab === "js" ? <Script /> : <MagicWords tab={tab} />}
        <OwnFiles sounds={tab !== "css"} />
      </Group>
      <Trust />
    </>
  );
}

const ROW =
  "flex min-h-8 w-full items-center gap-2 rounded-md px-1.5 text-left hover:bg-surface-2";
const TOKEN =
  "shrink-0 rounded-sm bg-surface-2 px-1.5 py-0.5 font-mono text-xs font-bold text-brass-text";
/** Keeps the cursor of the editor where it is, for what is written there. */
const stay = {
  onPointerDown: (e: { preventDefault(): void }) => e.preventDefault(),
};

function MagicWords({ tab }: { tab: Tab }) {
  const { t, locale } = useI18n();
  const { surface, writing } = useStudio();
  const styles = tab === "css";
  const about = (id: SlotId): MessageKey => {
    if (id === "platform" && styles) return "look.code.word.platform.css";
    if (id === "color" && surface === "alerts")
      return "look.code.word.color.alerts";
    if (id === "name" && surface === "counter")
      return "look.code.word.name.counter";
    return `look.code.word.${id}`;
  };
  return (
    <Field label={t("look.code.words")}>
      <p className="text-xs text-ink-muted">{t("look.code.words.about")}</p>
      <ul>
        {(styles ? styleSlots(surface) : SLOTS[surface]).map((id) => {
          const word = `{${slotName(id, locale)}}`;
          return (
            <li key={id}>
              <button
                type="button"
                {...stay}
                onClick={() => writing.editor.current?.insert(word)}
                className={ROW}
              >
                <code className={TOKEN}>{word}</code>
                <span className="min-w-0 flex-1 truncate text-xs text-ink-muted">
                  {t(about(id))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Field>
  );
}

function Script() {
  const t = useT();
  const { surface, writing } = useStudio();
  return (
    <Field label={t("look.code.event")}>
      <p className="text-xs text-ink-muted">{t("look.code.event.about")}</p>
      <Button
        size="sm"
        {...stay}
        onClick={() => writing.editor.current?.append(SCRIPTS[surface])}
      >
        <CodeXml className="size-4" aria-hidden />
        {t("look.code.event.add")}
      </Button>
    </Field>
  );
}

function CssHelp() {
  const { t, locale } = useI18n();
  const { surface, settings, writing } = useStudio();
  const [counter] = useCounters();
  const { css = "" } = writing.now;
  const name =
    counter?.name ?? wordsIn(locale)("overlay.sample.counter.deaths");
  const parts = Object.entries(PARTS_OF[surface]).filter(
    // Without a style, the background is the box itself.
    ([id]) => id !== "fill" || !isEmptyLook(lookOf(settings, surface)),
  );
  return (
    <>
      <Group>
        <Field label={t("look.code.recipes")}>
          <div className="flex flex-wrap gap-1.5">
            {RECIPES[surface].map((recipe) => {
              const code = written(
                recipe,
                (id) => t(`look.code.note.${id}`),
                name,
              );
              return (
                <Chip
                  key={recipe.id}
                  on={has(css, code)}
                  onClick={() =>
                    writing.edit((now) =>
                      withText(now, "css", toggled(now.css ?? "", code)),
                    )
                  }
                >
                  {t(`look.code.recipe.${recipe.id}`)}
                </Chip>
              );
            })}
          </div>
        </Field>
      </Group>
      <Group>
        <Field label={t("look.code.parts")}>
          <ul>
            {parts.map(([id, selector]) => (
              <li key={id}>
                <button
                  type="button"
                  {...stay}
                  onClick={() =>
                    writing.editor.current?.append(`${selector} {\n  `, "\n}\n")
                  }
                  className={ROW}
                >
                  <span className="min-w-0 flex-1 truncate text-xs text-ink-muted">
                    {t(`look.code.part.${id}` as MessageKey)}
                  </span>
                  <code className={TOKEN}>{selector}</code>
                </button>
              </li>
            ))}
          </ul>
        </Field>
        <OwnFiles sounds={false} />
      </Group>
      <Trust />
    </>
  );
}

/** What names a file of the streamer in each text. */
function addressIn(file: string, tab: Tab): string {
  const address = `/media/${file}`;
  if (tab === "css") return `url("${address}")`;
  if (tab !== "html") return `"${address}"`;
  switch (mediaKind(file)) {
    case "video":
      return `<video src="${address}" autoplay loop muted></video>`;
    case "audio":
      return `<audio src="${address}" autoplay></audio>`;
    default:
      return `<img src="${address}" alt="">`;
  }
}

function OwnFiles({ sounds }: { sounds: boolean }) {
  const t = useT();
  const { settings, save, writing } = useStudio();
  const [asking, setAsking] = useState<"image" | "sound" | null>(null);
  const pick = async (what: "image" | "sound") => {
    setAsking(what);
    try {
      const own = await api.overlayMediaPick(what === "sound");
      if (!own) return;
      save({ overlayMedia: keepFile(settings, own) });
      writing.editor.current?.insert(addressIn(own.file, writing.tab));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setAsking(null);
    }
  };
  const button = (what: "image" | "sound", Icon: typeof ImagePlus) => (
    <Button
      size="sm"
      {...stay}
      loading={asking === what}
      onClick={() => void pick(what)}
    >
      {asking !== what && <Icon className="size-4" aria-hidden />}
      {t(`look.code.${what}`)}
    </Button>
  );
  return (
    <div className="flex flex-col gap-1.5">
      {button("image", ImagePlus)}
      {sounds && button("sound", FileAudio)}
    </div>
  );
}

/** What each of them is called on Streamlabs, whatever the language there. */
const WIDGETS: Partial<Record<Surface, string>> = {
  chat: "Chat Box",
  alerts: "Alert Box",
};

function ThemeHelp() {
  const t = useT();
  const { surface, writing, air } = useStudio();
  const input = useRef<HTMLInputElement>(null);
  const put = (texts: Partial<Record<Tab, string>>) => {
    writing.edit((code) => ({
      ...code,
      streamlabs: { ...code.streamlabs, ...texts },
    }));
    const [first] = Object.keys(texts) as Tab[];
    if (first) writing.openTab(first);
  };
  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const field = e.target;
    const files = [...(field.files ?? [])];
    // The same files can be chosen twice in a row.
    field.value = "";
    if (!files.length) return;
    try {
      put(await readFiles(files));
    } catch (error) {
      toast.error(
        error instanceof NotATheme
          ? t(`look.code.files.${error.why}`, { name: error.file })
          : errMsg(error),
      );
    }
  };
  const { html, css, js } = writing.now.streamlabs ?? {};
  return (
    <>
      <Group>
        <ol className="flex flex-col gap-2">
          {([1, 2, 3] as const).map((n) => (
            <li key={n} className="flex items-start gap-2.5 text-[13px]">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface-3 text-xs font-bold">
                {n}
              </span>
              <span className="min-w-0 flex-1 leading-snug">
                {n === 3 && air
                  ? t("look.code.step.air")
                  : t(`look.code.step.${n}`, {
                      widget: WIDGETS[surface] ?? "",
                    })}
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-1.5">
          <input
            ref={input}
            type="file"
            multiple
            accept={ACCEPTED}
            hidden
            onChange={(e) => void open(e)}
          />
          <Button size="sm" onClick={() => input.current?.click()}>
            <FolderOpen className="size-4" aria-hidden />
            {t("look.code.files")}
          </Button>
          {![html, css, js].some((text) => text?.trim()) && (
            <Button size="sm" onClick={() => put({ ...THEME[surface] })}>
              <CodeXml className="size-4" aria-hidden />
              {t("look.code.model")}
            </Button>
          )}
        </div>
      </Group>
      <ThemeFields />
      <ThemeSize />
      {surface === "alerts" && <ThemeMotion />}
      <Trust />
    </>
  );
}

/** What somebody else wrote also runs here. */
function Trust() {
  const t = useT();
  return (
    <p className="flex items-center gap-2 pt-4 text-xs text-ink-muted">
      <ShieldAlert className="size-4 shrink-0" aria-hidden />
      {t("look.code.trust")}
    </p>
  );
}

/** Stays under the section: nothing here reaches OBS before somebody says so. */
export function CodeActions({ className }: { className?: string }) {
  const t = useT();
  const { surface, writing, air } = useStudio();
  const { dirty, use, apply, discard } = writing;
  if (!dirty && (!use || air)) return null;
  return (
    <div className={cn("flex gap-2", className)}>
      <Button size="sm" disabled={!dirty} onClick={() => discard(surface)}>
        {t("look.code.discard")}
      </Button>
      {/* Otherwise the code goes on air together with everything else that waits. */}
      {!air && (
        <Button
          size="sm"
          variant="primary"
          className="flex-1"
          disabled={!dirty}
          onClick={() => {
            if (!apply(surface)) toast.error(t("look.code.problem.large"));
          }}
        >
          {t(dirty ? "look.code.apply" : "look.code.applied")}
        </Button>
      )}
    </div>
  );
}
