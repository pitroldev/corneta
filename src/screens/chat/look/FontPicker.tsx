import { Check, Search } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Input } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useT } from "../../../lib/i18n";
import { cn } from "../../../lib/utils";
import {
  FONT_GROUPS,
  FONTS,
  fontStack,
  isFont,
  loadFonts,
  localFont,
} from "../../../overlay/fonts";
import { plain } from "./parts";
import { PageHeader } from "./Styles";
import { useStudio, type KeyOf } from "./studio";

/** A computer may have hundreds; more than this waits for a click or a search. */
const FIRST = 24;

function Row({
  id,
  on,
  onPick,
  children,
}: {
  id: string;
  on: boolean;
  onPick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      data-on-brass={on ? "" : undefined}
      onClick={onPick}
      className={cn(
        "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left transition-colors",
        on
          ? "bg-brass text-brass-ink"
          : "bg-surface-2 text-ink hover:bg-surface-3",
      )}
    >
      <span
        className="min-w-0 flex-1 truncate py-1 text-xl leading-tight"
        style={{ fontFamily: fontStack(id) }}
      >
        {children}
      </span>
      {on && <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />}
    </button>
  );
}

function List({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      {title && (
        <h4 className="font-display text-base font-extrabold">{title}</h4>
      )}
      {children}
    </section>
  );
}

export function FontPicker({
  id,
  onBack,
}: {
  id: KeyOf<"font">;
  onBack: () => void;
}) {
  const t = useT();
  const { look, set } = useStudio();
  const [typed, setTyped] = useState("");
  const [all, setAll] = useState(false);
  const [installed, setInstalled] = useState<string[]>([]);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    loadFonts();
    search.current?.focus();
  }, []);
  useEffect(() => {
    let open = true;
    api
      .installedFonts()
      .then((names) => {
        if (open) setInstalled(names.filter((name) => isFont(localFont(name))));
      })
      // The ones that come with Corneta are still there to choose.
      .catch(() => {});
    return () => {
      open = false;
    };
  }, []);

  const base = id === "font";
  const wanted = plain(typed);
  const found = (name: string) => plain(name).includes(wanted);
  const row = (font: string, name: string) => (
    <Row
      key={font}
      id={font || (base ? "" : look.font)}
      on={look[id] === font}
      onPick={() => set({ [id]: font })}
    >
      {name}
    </Row>
  );
  const groups = FONT_GROUPS.map((group) => ({
    group,
    fonts: FONTS.filter((font) => font.group === group && found(font.name)),
  })).filter(({ fonts }) => fonts.length);
  const local = installed.filter(found);
  const first = all || wanted ? local : local.slice(0, FIRST);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader onBack={onBack}>
        <span className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
            aria-hidden
          />
          <Input
            ref={search}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={t("look.font.search")}
            aria-label={t("look.font.search")}
            className="h-9 pl-9"
          />
        </span>
      </PageHeader>
      {!wanted && (
        <List>{row("", t(base ? "look.font.base" : "look.font.same"))}</List>
      )}
      {groups.map(({ group, fonts }) => (
        <List key={group} title={t(`look.font.group.${group}`)}>
          {fonts.map((font) => row(font.id, font.name))}
        </List>
      ))}
      {local.length > 0 && (
        <List title={t("look.font.group.local")}>
          <p className="text-xs text-ink-muted">{t("look.font.local.note")}</p>
          {first.map((name) => row(localFont(name), name))}
          {first.length < local.length && (
            <Button size="sm" onClick={() => setAll(true)}>
              {t("look.font.more", { count: local.length - first.length })}
            </Button>
          )}
        </List>
      )}
      {!groups.length && !local.length && (
        <p className="text-sm text-ink-muted">{t("look.font.none")}</p>
      )}
    </div>
  );
}
