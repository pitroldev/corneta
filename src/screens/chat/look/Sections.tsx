import {
  BellRing,
  CodeXml,
  Dices,
  LayoutPanelLeft,
  MessageSquareText,
  Move,
  PaintBucket,
  Palette,
  PartyPopper,
  RotateCcw,
  ShieldCheck,
  Shapes,
  Sticker,
  SwatchBook,
  Type,
  UserRound,
  Volume2,
  Zap,
} from "lucide-react";
import type { ComponentType } from "react";
import { Button } from "../../../components/ui";
import { useT } from "../../../lib/i18n";
import { codedWhole } from "../../../overlay/code/edit";
import { redraw } from "../../../overlay/surprise";
import { AlertsSection } from "./Alerts";
import { CodeSection } from "./code/CodeSection";
import { ColorsSection } from "./Colors";
import { ChangedMark, Fold } from "./controls";
import {
  BadgeSwitch,
  HiddenPeople,
  LetterSize,
  PlatformSwitch,
} from "./Message";
import { matters, Options, Summary, useWords } from "./Options";
import {
  DRAWN,
  ELSEWHERE,
  partsOf,
  whereIs,
  type Part,
  type PartId,
  type SectionId,
} from "./parts";
import { Duration, FadeAfter, PlacePicker, PlaceName } from "./Place";
import { SoundSection } from "./Sounds";
import { useStudio, type Studio } from "./studio";

export const SECTION_ICONS: Record<SectionId, typeof Type> = {
  styles: SwatchBook,
  alerts: BellRing,
  sound: Volume2,
  colors: Palette,
  fill: PaintBucket,
  letters: Type,
  name: UserRound,
  shape: Shapes,
  decor: Sticker,
  place: Move,
  build: LayoutPanelLeft,
  message: MessageSquareText,
  people: ShieldCheck,
  motion: Zap,
  party: PartyPopper,
  code: CodeXml,
};

/** Settings that sit next to the options of a part. */
export const MORE: Partial<Record<PartId, ComponentType>> = {
  font: LetterSize,
  where: PlacePicker,
  time: Duration,
  mark: PlatformSwitch,
  badges: BadgeSwitch,
  hide: HiddenPeople,
  leave: FadeAfter,
};
const nothing = () => null;
/** What the title of a part answers for when it is not its first option. */
const SAYS: Partial<Record<PartId, ComponentType>> = {
  where: PlaceName,
  hide: nothing,
  time: nothing,
  words: nothing,
};

export function PartBody({ part }: { part: Part }) {
  const studio = useStudio();
  const Extra = hasMore(part, studio) && MORE[part.id];
  return (
    <>
      {Extra && <Extra />}
      <Options of={part.keys} />
    </>
  );
}

type Now = Pick<Studio, "look" | "surface" | "settings">;

/** Whether the settings that a part keeps outside the look mean something on this overlay. */
export const hasMore = (
  { more }: Part,
  { surface, settings }: Omit<Now, "look">,
): boolean =>
  !!more?.on.includes(surface) &&
  !(more.drawn && codedWhole(settings.overlayCode, surface));

/** The parts of a section that have something to change on this overlay. */
const partsNow = (section: SectionId, now: Now): readonly Part[] =>
  partsOf(section).filter(
    (part) => hasMore(part, now) || part.keys.some((id) => matters(id, now)),
  );

/** Sections that are not made of parts and always have something. */
const OWN: readonly SectionId[] = ["alerts", "sound"];
export const hasWork = (section: SectionId, now: Now): boolean =>
  OWN.includes(section) || partsNow(section, now).length > 0;

function Parts({ section }: { section: SectionId }) {
  const t = useT();
  const studio = useStudio();
  const parts = partsNow(section, studio);
  if (parts.length === 1)
    return (
      <div className="flex flex-col gap-4">
        <PartBody part={parts[0]!} />
      </div>
    );
  const chosen = studio.openPart(section);
  const open = chosen === undefined ? parts[0]?.id : chosen;
  return parts.map((part) => {
    const Says = SAYS[part.id];
    const first = part.keys.find((id) => matters(id, studio));
    return (
      <Fold
        key={part.id}
        title={t(`look.part.${part.id}`)}
        value={Says ? <Says /> : first && <Summary id={first} />}
        changed={part.keys.some((id) => id in studio.own)}
        open={part.id === open}
        onToggle={() =>
          studio.togglePart(section, part.id === open ? null : part.id)
        }
      >
        <PartBody part={part} />
      </Fold>
    );
  });
}

/** Shapes without a background have nothing to paint. */
function Fill() {
  const t = useT();
  const { look, set } = useStudio();
  if (look.shape !== "none" && look.shape !== "line")
    return <Parts section="fill" />;
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-ink-muted">{t("look.fill.off")}</p>
      <Button size="sm" onClick={() => set({ shape: "box" })}>
        {t("look.fill.on")}
      </Button>
    </div>
  );
}

/** What moves is mostly beside the thing it moves, so the animations also lead there. */
function Motion() {
  const t = useT();
  const studio = useStudio();
  const { labelOf } = useWords();
  const others = ELSEWHERE.flatMap((id) => {
    const place = matters(id, studio) && whereIs(id, studio.surface);
    return place ? [{ id, ...place }] : [];
  });
  return (
    <>
      <Parts section="motion" />
      {others.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-4">
          <h4 className="font-display text-sm font-extrabold">
            {t("look.elsewhere")}
          </h4>
          <ul className="flex flex-col gap-1.5">
            {others.map(({ id, section, part }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => studio.goTo(section, part)}
                  className="flex min-h-9 w-full items-center gap-2 rounded-md bg-surface-2 px-2.5 text-left text-[13px] font-bold hover:bg-surface-3"
                >
                  <span className="min-w-0 flex-1 truncate">{labelOf(id)}</span>
                  {id in studio.own && (
                    <ChangedMark label={t("look.alert.changed")} />
                  )}
                  <span className="flex max-w-28 text-xs text-ink-muted">
                    <Summary id={id} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

const BODIES: Partial<Record<SectionId, ComponentType>> = {
  alerts: AlertsSection,
  sound: SoundSection,
  colors: ColorsSection,
  fill: Fill,
  motion: Motion,
  code: CodeSection,
};

export function SectionBody({ section }: { section: SectionId }) {
  const Body = BODIES[section];
  return Body ? <Body /> : <Parts section={section} />;
}

/** Stays under a section: another draw of all of it, and the way back. */
export function SectionActions({ section }: { section: SectionId }) {
  const t = useT();
  const { settings, surface, own, save, reset, play } = useStudio();
  const keys = partsOf(section).flatMap((part) => part.keys);
  if (!keys.length) return null;
  const changed = keys.filter((id) => id in own);
  return (
    <div className="flex gap-2 border-t-2 border-border-soft bg-surface px-4 py-3">
      {DRAWN.includes(section) && (
        <Button
          size="sm"
          className="flex-1 px-2 text-xs font-bold"
          onClick={() => {
            save(redraw(settings, surface, keys));
            play({ quiet: true });
          }}
        >
          <Dices className="size-4" aria-hidden />
          {t("look.part.draw")}
        </Button>
      )}
      <Button
        size="sm"
        className="flex-1 px-2 text-xs font-bold"
        disabled={!changed.length}
        onClick={() => reset(changed)}
      >
        <RotateCcw className="size-4" aria-hidden />
        {t("look.part.reset")}
      </Button>
    </div>
  );
}
