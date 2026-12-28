import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useQuality } from "../components/QualityModes";
import { Button, EmptyState } from "../components/ui";
import { useT } from "../lib/i18n";
import { encodingAfter, type Fix } from "../lib/quality";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import { scrollIntoViewRespectingMotion } from "../lib/utils";
import { Numbers } from "./encoding/Numbers";
import { QualityTable } from "./encoding/QualityTable";
import { Verdict } from "./encoding/Verdict";

const ObsQualityGuide = lazy(() =>
  import("../components/ObsQualityGuide").then((m) => ({
    default: m.ObsQualityGuide,
  })),
);

export function EncodingScreen() {
  const t = useT();
  const setMode = useStore((s) => s.setMode);
  const updateTarget = useStore((s) => s.updateTarget);
  const requestNavigate = useStore((s) => s.requestNavigate);
  const runUploadTest = useStore((s) => s.runUploadTest);
  const obs = useStore((s) => s.obs);
  const runObsCheck = useStore((s) => s.runObsCheck);
  const { config, left, planned, source, comparison, ready } = useQuality();
  const [numbers, setNumbers] = useState(false);
  const [guide, setGuide] = useState(false);
  const [measuring, setMeasuring] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (obs === null) void runObsCheck();
  }, [obs, runObsCheck]);

  if (!comparison || !config) return null;
  const { mode } = config;

  const measure = async () => {
    setMeasuring(true);
    try {
      await runUploadTest();
    } catch {
      toast.error(t("encoding.upload.measure.error"));
    } finally {
      setMeasuring(false);
    }
  };
  const settle = (fix: Fix) => {
    for (const target of [
      ...(fix.redo ?? []),
      ...(fix.lower ?? []),
      ...(fix.save?.targets ?? []),
    ])
      updateTarget(target.id, {
        encoding: encodingAfter(target, fix, source),
      });
    if (fix.mode) setMode(fix.mode);
  };
  const openNumbers = () => {
    setNumbers(true);
    scrollIntoViewRespectingMotion(toggle.current, "start");
    toggle.current?.focus({ preventScroll: true });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Verdict
        config={config}
        comparison={comparison}
        source={source}
        ready={ready}
        onFix={settle}
        onGuide={() => setGuide(true)}
        onTuning={openNumbers}
      />
      {planned && (
        <p className="-mt-3 mb-4 text-sm text-ink-muted">
          {t("encoding.planned")}{" "}
          <button
            type="button"
            onClick={() => requestNavigate("platforms")}
            className="font-bold text-brass-text hover:underline"
          >
            {t("chat.action.connect")}
          </button>
        </p>
      )}
      {comparison.rows.length === 0 && (
        <EmptyState
          className="mb-5"
          title={t("encoding.empty.title")}
          action={
            <Button
              variant="primary"
              onClick={() => requestNavigate("platforms")}
            >
              {t("encoding.empty.cta")}
            </Button>
          }
        >
          {t("encoding.empty.body")}
        </EmptyState>
      )}
      <QualityTable
        mode={mode}
        left={left}
        comparison={comparison}
        source={source}
        ready={ready}
        measuring={measuring}
        onMeasure={() => void measure()}
      />
      <Numbers
        mode={mode}
        comparison={comparison}
        source={source}
        open={numbers}
        toggle={toggle}
        onToggle={() => setNumbers(!numbers)}
        onGuide={() => setGuide(true)}
        measuring={measuring}
        onMeasure={() => void measure()}
      />
      {guide && (
        <Suspense fallback={null}>
          <ObsQualityGuide onClose={() => setGuide(false)} />
        </Suspense>
      )}
    </div>
  );
}
