/** Finds any option by its name, by where it is or by one of its values. */
import { ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { useT, type MessageKey } from "../../../lib/i18n";
import { KINDS } from "../../../overlay/alerts";
import { isWearing, wear } from "../../../overlay/edit";
import { OPTIONS, type LookKey, type Spec } from "../../../overlay/options";
import { isUsed } from "../../../overlay/useful";
import { matters, Option, useWords, Wanted } from "./Options";
import { partsOf, plain, SECTIONS, type Part, type SectionId } from "./parts";
import { hasMore, MORE } from "./Sections";
import { READY, StyleCard } from "./Styles";
import { useStudio } from "./studio";

/** A search that finds more than this was too short to mean anything. */
const MOST = 24;
/** Words such as "de" and "do" are in every name. */
const SHORT = 2;

const wordsOf = (typed: string) => {
  const all = plain(typed).split(/\s+/).filter(Boolean);
  const long = all.filter((word) => word.length > SHORT);
  return long.length ? long : all;
};
const has = (text: string, words: readonly string[]) => {
  const plainText = plain(text);
  return words.every((word) => plainText.includes(word));
};

interface Found {
  section: SectionId;
  part: Part;
  /** Whether the part's own settings answer the search too. */
  more: boolean;
  /** Options, with whether only some of their values were asked for. */
  options: { id: LookKey; byValue: boolean }[];
}

function useFound(words: readonly string[]): Found[] {
  const t = useT();
  const studio = useStudio();
  const { labelOf, nameOf } = useWords();
  const { surface } = studio;
  const inValues = (id: LookKey) => {
    const spec: Spec = OPTIONS[id];
    return (
      spec.kind === "choice" &&
      spec.values.some((value) => has(nameOf(id, value), words))
    );
  };
  return SECTIONS[surface].flatMap((section) =>
    partsOf(section).flatMap((part): Found[] => {
      const title = `${t(`look.section.${section}`)} ${t(`look.part.${part.id}`)}`;
      const more =
        hasMore(part, studio) &&
        part.more!.labels.some((label: MessageKey) =>
          has(`${title} ${t(label)}`, words),
        );
      const options: Found["options"] = [];
      for (const id of part.keys) {
        if (!isUsed(id, surface)) continue;
        const byName = has(`${title} ${labelOf(id)}`, words);
        if (!byName && !inValues(id)) continue;
        // One that does nothing yet leads to the option that would make it do something.
        const useful = matters(id, studio)
          ? id
          : part.keys.find((other) => matters(other, studio));
        if (useful && !options.some((one) => one.id === useful))
          options.push({ id: useful, byValue: useful === id && !byName });
      }
      return more || options.length ? [{ section, part, more, options }] : [];
    }),
  );
}

export function SearchResults({ typed }: { typed: string }) {
  const t = useT();
  const studio = useStudio();
  const words = useMemo(() => wordsOf(typed), [typed]);
  const { settings, surface, save, play } = studio;
  const styles = [
    ...settings.overlaySavedLooks.map((style) => ({
      id: style.id,
      name: style.name,
      style,
    })),
    ...READY.map(({ id, style }) => ({
      id,
      name: t(`look.preset.${id}`),
      style,
    })),
  ].filter(({ name }) => has(name, words));
  const kinds =
    surface === "alerts"
      ? KINDS.filter((kind) => has(t(`look.kind.${kind}`), words))
      : [];
  const found = useFound(words);
  let left = MOST;
  if (!styles.length && !kinds.length && !found.length)
    return (
      <p role="status" className="text-sm text-ink-muted">
        {t("look.search.none")}
      </p>
    );
  return (
    <div className="flex flex-col gap-5">
      {kinds.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {kinds.map((kind) => (
            <li key={kind}>
              <Way onClick={() => studio.goToKind(kind)}>
                {t(`look.kind.${kind}`)}
              </Way>
            </li>
          ))}
        </ul>
      )}
      {styles.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {styles.map(({ id, name, style }) => (
            <StyleCard
              key={id}
              style={style}
              name={name}
              surface={surface}
              on={isWearing(settings, surface, style)}
              onPick={() => {
                save(wear(settings, surface, style, { keepApart: true }));
                play({ quiet: true });
              }}
            />
          ))}
        </div>
      )}
      {found.map(({ section, part, more, options }) => {
        if (left <= 0) return null;
        const Extra = more && MORE[part.id];
        const shown = options.slice(0, left);
        left -= shown.length + (Extra ? 1 : 0);
        return (
          <section key={part.id} className="flex flex-col gap-4">
            <Way
              // Without a control under it, this is all there is to press.
              quiet={!!Extra || shown.length > 0}
              onClick={() => studio.goTo(section, part.id)}
            >{`${t(`look.section.${section}`)} › ${t(`look.part.${part.id}`)}`}</Way>
            {Extra && <Extra />}
            {shown.map(({ id, byValue }) => (
              <Wanted
                key={id}
                value={byValue ? (name) => has(name, words) : null}
              >
                <Option id={id} />
              </Wanted>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function Way({
  quiet = false,
  onClick,
  children,
}: {
  quiet?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        quiet
          ? "flex items-center gap-1 self-start text-xs font-bold text-ink-muted hover:text-ink"
          : "flex min-h-10 w-full items-center gap-2 rounded-md bg-surface-2 px-2.5 text-left text-[13px] font-bold hover:bg-surface-3"
      }
    >
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight className="size-3.5 shrink-0" aria-hidden />
    </button>
  );
}
