import { Crop, Layers } from "lucide-react";
import { useT } from "../lib/i18n";
import type { CropRegion } from "../lib/reframe";
import { cn } from "../lib/utils";
import { GhostScene, OutsideShade } from "./CropStage";

export interface RailScene {
  name: string;
  /** What the vertical shows of it. */
  regions: CropRegion[];
  /** It has a crop of its own. */
  own: boolean;
  picture?: string;
}

/** Picks which scene is being framed; null is the crop every other scene shares. */
export function SceneRail({
  scenes,
  selected,
  onSelect,
  hint,
}: {
  scenes: RailScene[];
  selected: string | null;
  onSelect: (scene: string | null) => void;
  hint?: string;
}) {
  const t = useT();
  return (
    // A short window leaves a scrollbar beside the scenes.
    <div className="relative w-30 shrink-0 [@media(max-height:640px)]:w-32">
      {/* Out of the flow, so a long list scrolls instead of stretching the dialog. */}
      <div
        role="group"
        aria-label={t("platforms.reframe.scenes.aria")}
        className="absolute inset-0 flex flex-col gap-2 overflow-y-auto overscroll-contain"
      >
        <button
          type="button"
          aria-pressed={selected === null}
          onClick={() => onSelect(null)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-md border-2 px-1.5 py-1.5 text-left text-[11px] font-bold leading-tight transition-colors",
            selected === null
              ? "border-brass bg-brass/15 text-ink"
              : "border-border-soft bg-surface-2 text-ink-muted hover:text-ink",
          )}
        >
          <Layers className="size-3.5 shrink-0 text-brass" aria-hidden />
          {t("platforms.reframe.scenes.shared")}
        </button>
        {scenes.map((scene) => (
          <button
            key={scene.name}
            type="button"
            aria-pressed={selected === scene.name}
            onClick={() => onSelect(scene.name)}
            className={cn(
              "flex shrink-0 flex-col overflow-hidden rounded-md border-2 bg-surface-2 text-left transition-colors",
              selected === scene.name
                ? "border-brass text-ink"
                : "border-border-soft text-ink-muted hover:text-ink",
            )}
          >
            <span
              className="relative block aspect-video w-full overflow-hidden bg-cover"
              style={
                scene.picture
                  ? { backgroundImage: `url("${scene.picture}")` }
                  : undefined
              }
            >
              {!scene.picture && <GhostScene />}
              <OutsideShade regions={scene.regions} />
              {scene.regions.map((r) => (
                <span
                  key={r.id}
                  className={cn(
                    "absolute rounded-[2px] border",
                    !scene.own && "border-dashed",
                    r.id === "camera" ? "border-ok" : "border-brass",
                  )}
                  style={{
                    left: `${r.left * 100}%`,
                    top: `${r.top * 100}%`,
                    width: `${r.w * 100}%`,
                    height: `${r.h * 100}%`,
                  }}
                />
              ))}
            </span>
            <span className="flex w-full items-center gap-1 px-1.5 py-1 text-[11px] font-bold leading-tight">
              <span className="min-w-0 flex-1 truncate">{scene.name}</span>
              {scene.own && (
                <Crop
                  className="size-3 shrink-0 text-brass"
                  strokeWidth={2.6}
                  role="img"
                  aria-label={t("platforms.reframe.scenes.own")}
                />
              )}
            </span>
          </button>
        ))}
        {hint && <p className="text-xs text-ink-faint">{hint}</p>}
      </div>
    </div>
  );
}
