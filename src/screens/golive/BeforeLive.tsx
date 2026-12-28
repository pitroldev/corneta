import { useState, type RefObject } from "react";
import { Select } from "../../components/Select";
import { useI18n } from "../../lib/i18n";
import type { ObsNeed } from "../../lib/obsNeed";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { cn } from "../../lib/utils";
import { ActionBar } from "./ActionBar";
import { DestinationList } from "./DestinationList";
import { InfoFields } from "./InfoFields";
import { IdleNotices } from "./Notices";
import { Strip } from "./Strip";
import type { Dropped } from "./useDroppedLive";
import { useGoLive } from "./useGoLive";

/** All a live needs, on one screen: is it ready, what is it about, where does it go. */
export function BeforeLive({
  need,
  still,
  slim,
  mouseOnBar,
  onSetup,
}: {
  need: ObsNeed;
  still: Dropped;
  slim: boolean;
  mouseOnBar: RefObject<boolean>;
  onSetup: () => void;
}) {
  const { t } = useI18n();
  const live = useGoLive(need, still.dropped !== null, onSetup);
  const runUploadTest = useStore((s) => s.runUploadTest);
  const starting =
    useStore((s) => s.snapshot.state === "starting") || live.asked;
  // A rehearsal took the platforms and the internet too.
  const taken = useStore((s) => s.rehearsing) || starting;
  const [testing, setTesting] = useState(false);
  const test = async () => {
    setTesting(true);
    try {
      await runUploadTest();
    } catch {
      toast.error(t("golive.toast.uploadTestFailed"));
    } finally {
      setTesting(false);
    }
  };
  return (
    <div
      className={cn(
        "mx-auto flex min-h-full max-w-4xl flex-col",
        slim ? "gap-3" : "gap-5",
      )}
    >
      <Header slim={slim} locked={taken} />
      <Strip
        need={need}
        slim={slim}
        locked={taken}
        testing={testing}
        onTest={() => void test()}
        onSetup={onSetup}
      />
      <IdleNotices />
      <InfoFields disabled={starting} />
      <DestinationList slim={slim} locked={taken} />
      <div
        className={cn(
          "sticky bottom-0 z-10 mt-auto bg-bg",
          slim ? "pb-4 pt-1" : "pb-6 pt-1",
        )}
      >
        <ActionBar
          live={live}
          need={need}
          still={still}
          slim={slim}
          mouseOnBar={mouseOnBar}
          onSetup={onSetup}
        />
      </div>
    </div>
  );
}

/** Profiles only show up for who made a second one. */
function Header({ slim, locked }: { slim: boolean; locked: boolean }) {
  const { t } = useI18n();
  const profiles = useStore((s) => s.config!.profiles);
  const active = useStore((s) => s.config!.activeProfileId);
  const loadProfile = useStore((s) => s.loadProfile);
  const several = profiles.length > 1;
  return (
    <div
      className={cn(
        "flex h-9 items-center gap-3",
        slim && !several && "sr-only",
      )}
    >
      <h2
        tabIndex={-1}
        className={cn("flex-1", slim ? "text-2xl" : "text-3xl")}
      >
        {t("golive.header.title")}
      </h2>
      {several && (
        <label className="flex items-center gap-2 text-[13px] font-semibold text-ink-muted">
          <span aria-hidden>{t("golive.profile")}</span>
          <Select
            className="w-44"
            aria-label={t("golive.profile")}
            value={active}
            disabled={locked}
            options={profiles.map(({ id, name }) => ({
              value: id,
              label: name || t("platforms.profile.untitled"),
            }))}
            onChange={loadProfile}
          />
        </label>
      )}
    </div>
  );
}
