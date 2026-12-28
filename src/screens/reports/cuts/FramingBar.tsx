import { RotateCcw, ScanFace, SlidersHorizontal } from "lucide-react";
import { Choice } from "../../../components/Choice";
import { Popup } from "../../../components/Popup";
import { Slider } from "../../../components/Slider";
import { Button } from "../../../components/ui";
import { editRegion, regionOf } from "../../../lib/export/framing";
import { useI18n, type MessageKey } from "../../../lib/i18n";
import {
  isSplit,
  SPLIT_RATIO,
  splitParts,
  ZOOM_MIN,
  type RegionId,
} from "../../../lib/reframe";
import type { Reframe } from "../../../lib/types";

const REGION: Record<RegionId, MessageKey> = {
  camera: "platforms.reframe.region.camera",
  main: "platforms.reframe.region.main",
};

/** Which pieces an upright cut has, and their sizes for whoever wants to touch them. */
export function FramingBar({
  framing,
  disabled,
  onFraming,
  onFind,
  onRestore,
}: {
  framing: Reframe;
  disabled: boolean;
  onFraming: (framing: Reframe) => void;
  /** Looks for the camera again. */
  onFind: () => void;
  /** Absent while nothing was arranged by hand. */
  onRestore?: () => void;
}) {
  const { t, fmt } = useI18n();
  const split = isSplit(framing);
  const { top, ratio } = splitParts(framing);

  const zoomOf = (id: RegionId) => {
    const floor = ZOOM_MIN[id];
    // To the right it gets closer, which is a smaller piece of the picture.
    const flip = (value: number) => floor + 1 - value;
    return (
      <Setting
        key={id}
        label={t("platforms.reframe.zoomOf", { region: t(REGION[id]) })}
        min={floor}
        max={1}
        step={0.01}
        value={flip(regionOf(framing, id).zoom)}
        format={(value) => `${fmt.dec(1 / flip(value), 1)}×`}
        onChange={(value) =>
          onFraming(editRegion(framing, id, { zoom: flip(value) }))
        }
      />
    );
  };

  return (
    <div className="flex h-10 shrink-0 items-end justify-between gap-2">
      <Choice
        label={t("platforms.reframe.layout.aria")}
        size="sm"
        className="flex-nowrap"
        value={split ? "split" : "single"}
        options={(["split", "single"] as const).map((value) => ({
          value,
          label: t(`platforms.reframe.layout.${value}`),
          disabled,
        }))}
        onChange={(layout) => {
          if ((layout === "split") !== split)
            onFraming({ ...framing, layout, top, splitRatio: ratio });
        }}
      />
      <Popup
        label={t("cut.adjust")}
        trigger={(props) => (
          <Button size="sm" disabled={disabled} {...props}>
            <SlidersHorizontal className="size-4" aria-hidden />
            {t("cut.adjust")}
          </Button>
        )}
      >
        {(close) => (
          <div className="flex flex-col gap-4">
            {split && zoomOf("camera")}
            {split && (
              <Setting
                label={t("platforms.reframe.split.ratio")}
                min={SPLIT_RATIO.min}
                max={SPLIT_RATIO.max}
                step={0.01}
                value={ratio}
                format={(value) => `${Math.round(value * 100)}%`}
                onChange={(splitRatio) => onFraming({ ...framing, splitRatio })}
              />
            )}
            {zoomOf("main")}
            <div className="flex flex-col items-start gap-1 border-t border-border-soft pt-3">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  close();
                  onFind();
                }}
              >
                <ScanFace className="size-4" aria-hidden />
                {t("cut.camera.find")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!onRestore}
                onClick={onRestore}
              >
                <RotateCcw className="size-4" aria-hidden />
                {t("cut.adjust.restore")}
              </Button>
            </div>
          </div>
        )}
      </Popup>
    </div>
  );
}

function Setting({
  label,
  value,
  format,
  onChange,
  ...bounds
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <p className="mb-2 flex justify-between text-[13px] font-semibold">
        {label}
        <span className="tabular-nums text-ink-muted">{format(value)}</span>
      </p>
      <Slider
        aria-label={label}
        showValue={false}
        value={value}
        formatValue={format}
        onPreview={(next) => {
          if (next !== null) onChange(next);
        }}
        onChange={onChange}
        {...bounds}
      />
    </div>
  );
}
