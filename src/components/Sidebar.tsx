import { memo, type ReactNode } from "react";
import {
  BarChart3,
  Info,
  Keyboard,
  MessageSquare,
  MonitorPlay,
  Radio,
  Settings,
  Sliders,
  Tv2,
  Users,
} from "lucide-react";
import { useKeyTips } from "../lib/keyTips";
import { shortcutLabel } from "../lib/shortcuts";
import { cn } from "../lib/utils";
import { useI18n, type MessageKey } from "../lib/i18n";
import { useStore } from "../lib/store";
import { useReadiness } from "../lib/useReadiness";
import { MESA_ENABLED } from "../lib/flags";
import { Mascot } from "./decor";
import { KeyCap } from "./Keys";
import { LiveCard, LiveTile } from "./SidebarLive";
import { Tooltip } from "./Tooltip";

export type Screen =
  | "platforms"
  | "overlays"
  | "encoding"
  | "golive"
  | "chat"
  | "mesa"
  | "reports"
  | "about"
  | "settings";

interface NavItem {
  id: Screen;
  labelKey: MessageKey;
  icon: typeof Radio;
  hintKey: MessageKey;
}

// Navigation IDs are stable internal routes; only translation keys are display copy.
const LIVE_NAV: NavItem[] = [
  {
    id: "golive",
    labelKey: "sidebar.nav.golive.label",
    icon: Radio,
    hintKey: "sidebar.nav.golive.hint",
  },
  {
    id: "chat",
    labelKey: "sidebar.nav.chat.label",
    icon: MessageSquare,
    hintKey: "sidebar.nav.chat.hint",
  },
  ...(MESA_ENABLED
    ? [
        {
          id: "mesa" as Screen,
          labelKey: "sidebar.nav.mesa.label" as MessageKey,
          icon: Users,
          hintKey: "sidebar.nav.mesa.hint" as MessageKey,
        },
      ]
    : []),
  {
    id: "reports",
    labelKey: "sidebar.nav.reports.label",
    icon: BarChart3,
    hintKey: "sidebar.nav.reports.hint",
  },
];

const PREPARE_NAV: NavItem[] = [
  {
    id: "platforms",
    labelKey: "sidebar.nav.platforms.label",
    icon: Tv2,
    hintKey: "sidebar.nav.platforms.hint",
  },
  {
    id: "overlays",
    labelKey: "sidebar.nav.overlays.label",
    icon: MonitorPlay,
    hintKey: "sidebar.nav.overlays.hint",
  },
  {
    id: "encoding",
    labelKey: "sidebar.nav.encoding.label",
    icon: Sliders,
    hintKey: "sidebar.nav.encoding.hint",
  },
];

type FooterItem = Pick<NavItem, "id" | "labelKey" | "icon">;
const SETTINGS: FooterItem = {
  id: "settings",
  labelKey: "sidebar.settings",
  icon: Settings,
};
const ABOUT: FooterItem = {
  id: "about",
  labelKey: "sidebar.about",
  icon: Info,
};
const FOOTER_NAV = [SETTINGS, ABOUT];

/** Visual order; App derives the Alt+N shortcuts from it. */
export const NAV_ORDER: Screen[] = [
  ...LIVE_NAV,
  ...PREPARE_NAV,
  ...FOOTER_NAV,
].map((item) => item.id);

const numberOf = (id: Screen) => NAV_ORDER.indexOf(id) + 1;
const shortcutOf = (id: Screen) => shortcutLabel(`Alt+${numberOf(id)}`);

interface SidebarProps {
  screen: Screen;
  onNavigate: (s: Screen) => void;
  onPreload?: (s: Screen) => void;
  onShortcuts: () => void;
}

/** While Alt is held, the number that opens the screen takes the place of its icon. */
function NumberKey({
  id,
  active,
  className,
}: {
  id: Screen;
  active: boolean;
  className: string;
}) {
  return (
    <KeyCap
      aria-hidden
      className={cn(
        "shrink-0 px-0 font-extrabold",
        active ? "bg-brass-ink text-brass" : "bg-ink text-night",
        className,
      )}
    >
      {numberOf(id)}
    </KeyCap>
  );
}

const FOOTER_LINE =
  "flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm font-semibold transition-colors";
const QUIET = "text-ink-faint hover:bg-surface-2 hover:text-ink-muted";

/** The slim menu keeps the same entries as icons, so the content gets the width back. */
export const Sidebar = memo(function Sidebar({
  slim = false,
  ...props
}: SidebarProps & { slim?: boolean }) {
  return slim ? <Rail {...props} /> : <Menu {...props} />;
});

function Menu({ screen, onNavigate, onPreload, onShortcuts }: SidebarProps) {
  const { t, tp } = useI18n();
  const keys = useKeyTips((s) => s.shown);
  const unseenReport = useStore((s) => s.unseenReport);
  const pending = useReadiness().pending.length;

  const item = (it: NavItem) => {
    const active = screen === it.id;
    const Icon = it.icon;
    const badge =
      it.id === "reports" && unseenReport && !active ? (
        <span className="ml-auto -rotate-3 rounded-sm bg-tomato px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-night">
          {t("sidebar.new")}
        </span>
      ) : it.id === "platforms" && pending > 0 ? (
        <span
          className={cn(
            "ml-auto shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide tabular-nums",
            active ? "bg-brass-ink/15 text-brass-ink" : "bg-warn/20 text-warn",
          )}
          title={tp("sidebar.pending", pending)}
        >
          <span aria-hidden>{pending}</span>
          <span className="sr-only">{tp("sidebar.pending", pending)}</span>
        </span>
      ) : (
        <span
          aria-hidden
          className={cn(
            "absolute top-2.5 right-2.5 hidden font-mono text-[10px] font-bold group-hover:inline group-focus-visible:inline",
            active ? "text-brass-ink/75" : "text-ink-faint",
          )}
        >
          {shortcutOf(it.id)}
        </span>
      );
    return (
      <button
        key={it.id}
        onClick={() => onNavigate(it.id)}
        onPointerEnter={() => onPreload?.(it.id)}
        onFocus={() => onPreload?.(it.id)}
        aria-current={active ? "page" : undefined}
        aria-keyshortcuts={`Alt+${numberOf(it.id)}`}
        data-on-brass={active ? "" : undefined}
        title={shortcutOf(it.id)}
        className={cn(
          "group relative flex items-center gap-3 rounded-md px-2.5 py-2 text-left transition",
          active
            ? "bg-brass text-brass-ink pop-brass"
            : "text-ink-muted hover:bg-surface-2 hover:text-ink",
        )}
      >
        {keys ? (
          <NumberKey id={it.id} active={active} className="size-7 text-lg" />
        ) : (
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-sm transition-colors",
              active
                ? "bg-brass-ink/15"
                : "bg-surface-2 group-hover:bg-surface-3",
            )}
          >
            <Icon className="size-4" strokeWidth={2.4} />
          </span>
        )}
        <span className="flex min-w-0 flex-col">
          <span className="font-display text-base font-bold leading-tight">
            {t(it.labelKey)}
          </span>
          <span
            className={cn(
              "truncate text-xs font-medium",
              active ? "text-brass-ink/75" : "text-ink-faint",
            )}
          >
            {t(it.hintKey)}
          </span>
        </span>
        {badge}
      </button>
    );
  };

  const footer = ({ id, labelKey, icon: Icon }: FooterItem) => (
    <button
      onClick={() => onNavigate(id)}
      onPointerEnter={() => onPreload?.(id)}
      onFocus={() => onPreload?.(id)}
      aria-current={screen === id ? "page" : undefined}
      aria-keyshortcuts={`Alt+${numberOf(id)}`}
      title={shortcutOf(id)}
      className={cn(
        FOOTER_LINE,
        "flex-1",
        screen === id ? "bg-surface-2 text-ink" : QUIET,
      )}
    >
      <span className="grid size-5 shrink-0 place-items-center">
        {keys ? (
          <NumberKey id={id} active={false} className="size-6 text-sm" />
        ) : (
          <Icon className="size-4" strokeWidth={2.3} />
        )}
      </span>
      {t(labelKey)}
    </button>
  );

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-border-soft bg-panel p-4">
      <div className="mb-5 flex items-center gap-3 px-1 pt-1">
        <div className="brand-tile grid size-11 place-items-center rounded-lg bg-brass text-brass-ink">
          <Mascot className="size-6" />
        </div>
        <div>
          <div className="font-display text-2xl font-extrabold leading-none">
            Corneta
          </div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-faint">
            multi-stream
          </div>
        </div>
      </div>

      <LiveCard onOpen={() => onNavigate("golive")} />

      <nav
        className="-mx-1 mt-5 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 pb-1"
        aria-label={t("sidebar.aria")}
      >
        <GroupLabel>{t("sidebar.group.live")}</GroupLabel>
        {LIVE_NAV.map(item)}
        <GroupLabel className="mt-4">{t("sidebar.group.prepare")}</GroupLabel>
        {PREPARE_NAV.map(item)}
      </nav>

      <div className="mt-auto flex flex-col gap-1 pt-3">
        {footer(SETTINGS)}
        <div className="flex gap-1">
          {footer(ABOUT)}
          <button
            onClick={onShortcuts}
            aria-haspopup="dialog"
            aria-keyshortcuts="?"
            className={cn(FOOTER_LINE, QUIET)}
          >
            <Keyboard className="mx-0.5 size-4" strokeWidth={2.3} />
            {t("components.shortcuts.title")}
          </button>
        </div>
      </div>
    </aside>
  );
}

function Rail({ screen, onNavigate, onPreload, onShortcuts }: SidebarProps) {
  const { t, tp } = useI18n();
  const keys = useKeyTips((s) => s.shown);
  const unseenReport = useStore((s) => s.unseenReport);
  const pending = useReadiness().pending.length;

  const item = ({ id, labelKey, icon: Icon }: FooterItem) => {
    const active = screen === id;
    const news =
      id === "reports" && unseenReport && !active
        ? t("sidebar.new")
        : id === "platforms" && pending > 0
          ? tp("sidebar.pending", pending)
          : null;
    return (
      <Tooltip
        key={id}
        side="right"
        content={
          <>
            {t(labelKey)}
            {news && ` · ${news}`}
            <span className="ml-2 font-mono text-ink-faint">
              {shortcutOf(id)}
            </span>
          </>
        }
      >
        <button
          onClick={() => onNavigate(id)}
          onPointerEnter={() => onPreload?.(id)}
          onFocus={() => onPreload?.(id)}
          aria-label={news ? `${t(labelKey)}: ${news}` : t(labelKey)}
          aria-current={active ? "page" : undefined}
          aria-keyshortcuts={`Alt+${numberOf(id)}`}
          data-on-brass={active ? "" : undefined}
          className={cn(
            "relative grid size-11 shrink-0 place-items-center rounded-md transition",
            active
              ? "bg-brass text-brass-ink pop-brass"
              : "text-ink-muted hover:bg-surface-2 hover:text-ink",
          )}
        >
          {keys ? (
            <NumberKey id={id} active={active} className="size-7 text-lg" />
          ) : (
            <Icon className="size-5" strokeWidth={2.3} />
          )}
          {news && (
            <span
              aria-hidden
              className={cn(
                "absolute right-1.5 top-1.5 size-2.5 rounded-full border-2 border-panel",
                id === "reports" ? "bg-tomato" : "bg-warn",
                active && "border-brass",
              )}
            />
          )}
        </button>
      </Tooltip>
    );
  };

  return (
    <aside className="flex w-16 shrink-0 flex-col items-center gap-2 border-r border-border-soft bg-panel py-3">
      <div className="brand-tile grid size-9 place-items-center rounded-lg bg-brass text-brass-ink [--brand-tile-shadow:3px]">
        <Mascot className="size-5" />
      </div>
      <LiveTile onOpen={() => onNavigate("golive")} />
      <nav
        className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto py-1 [scrollbar-width:none]"
        aria-label={t("sidebar.aria")}
      >
        {LIVE_NAV.map(item)}
        <span aria-hidden className="my-0.5 h-px w-8 shrink-0 bg-border-soft" />
        {PREPARE_NAV.map(item)}
      </nav>
      <div className="flex flex-col gap-1">
        {FOOTER_NAV.map(item)}
        <Tooltip
          side="right"
          content={
            <>
              {t("components.shortcuts.title")}
              <span className="ml-2 font-mono text-ink-faint">?</span>
            </>
          }
        >
          <button
            onClick={onShortcuts}
            aria-label={t("components.shortcuts.title")}
            aria-haspopup="dialog"
            aria-keyshortcuts="?"
            className="grid size-11 shrink-0 place-items-center rounded-md text-ink-muted transition hover:bg-surface-2 hover:text-ink [@media(max-height:599px)]:hidden"
          >
            <Keyboard className="size-5" strokeWidth={2.3} />
          </button>
        </Tooltip>
      </div>
    </aside>
  );
}

function GroupLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "px-2.5 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint",
        className,
      )}
    >
      {children}
    </div>
  );
}
