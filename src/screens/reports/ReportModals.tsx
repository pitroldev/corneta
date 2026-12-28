import { OptionCheck } from "../../components/OptionCheck";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  Braces,
  Check,
  ChevronDown,
  FileText,
  Plus,
  RefreshCw,
  Table2,
  X,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Modal } from "../../components/Modal";
import { Button, IconButton, Input } from "../../components/ui";
import { api } from "../../lib/api";
import { CORNETA_FACE, posterLook } from "../../lib/channelLook";
import type { DownloadFormat } from "../../lib/export/selected";
import type { useReportDetailData } from "./useReportDetailData";
import { fileStamp, I18nProvider, useI18n } from "../../lib/i18n";
import { openYourLook } from "../../lib/lookDraft";
import {
  bestFirst,
  isExtra,
  liveFacts,
  posterOf,
  titleOf,
  usualFacts,
  type Fact,
} from "../../lib/livePoster";
import { drawLivePoster } from "../../lib/recap";
import type { ReportAnalysis } from "../../lib/report";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { LiveSummary, SessionData } from "../../lib/types";
import { cn, errMsg } from "../../lib/utils";
import { Part, PILL, PosterModal } from "./PosterModal";
import { useMomentPhoto } from "./useMomentPhoto";

/** The image of a live to post. It can open from any screen, so it brings its own texts. */
export function RecapModal(props: {
  data: SessionData;
  analysis: ReportAnalysis;
  onClose: () => void;
}) {
  const { locale } = useI18n();
  return (
    <I18nProvider language={locale} scope="reports">
      <LiveImage {...props} />
    </I18nProvider>
  );
}

/** The title and the games of a live are only in its summary. */
function useSummary(id: string): LiveSummary | null | undefined {
  const { t } = useI18n();
  const [summary, setSummary] = useState<LiveSummary | null>();
  useEffect(() => {
    let alive = true;
    void api
      .listLives(t)
      .then((lives) => lives.find((live) => live.id === id) ?? null)
      .catch(() => null)
      .then((found) => alive && setSummary(found));
    return () => {
      alive = false;
    };
  }, [id, t]);
  return summary;
}

type Shown = Fact | "photo" | "moment";

function LiveImage({
  data,
  analysis,
  onClose,
}: ComponentProps<typeof RecapModal>) {
  const i18n = useI18n();
  const { t } = i18n;
  const { id, startedAt, platforms } = data.meta;
  const { highlights } = analysis;
  const look = useStore(
    useShallow((s) =>
      s.config
        ? posterLook(s.config.settings, s.chatLogin)
        : { ...CORNETA_FACE, name: "" },
    ),
  );
  const summary = useSummary(id);
  const facts = useMemo(() => liveFacts(data, analysis), [data, analysis]);
  const best = useMemo(() => bestFirst(highlights)[0], [highlights]);
  const [shown, setShown] = useState<ReadonlySet<Shown>>(
    () => new Set([...usualFacts(facts), "photo"]),
  );
  const [more, setMore] = useState(false);
  const [typed, setTyped] = useState<string>();
  const { photo, another } = useMomentPhoto(
    data,
    highlights,
    shown.has("photo"),
  );
  const name = titleOf(summary, startedAt, i18n);
  const title = typed?.trim() || name;
  const poster = useMemo(
    () =>
      summary !== undefined &&
      posterOf(
        {
          startedAt,
          platforms,
          summary,
          title,
          facts: facts.filter(({ id }) => shown.has(id)),
          moment: shown.has("moment") ? best?.reason : undefined,
          photo: shown.has("photo") ? photo : undefined,
        },
        i18n,
      ),
    [startedAt, platforms, summary, title, facts, best, shown, photo, i18n],
  );
  const draw = useCallback<ComponentProps<typeof PosterModal>["draw"]>(
    (context, worn, shape) => {
      if (poster) drawLivePoster(context, poster, worn, shape);
    },
    [poster],
  );

  const option = (one: Shown, label: string) => {
    const on = shown.has(one);
    return (
      <button
        key={one}
        type="button"
        aria-pressed={on}
        data-on-brass={on ? "" : undefined}
        onClick={() =>
          setShown(
            new Set(
              on ? [...shown].filter((id) => id !== one) : [...shown, one],
            ),
          )
        }
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors",
          PILL,
          on
            ? "bg-brass text-brass-ink"
            : "bg-surface-3 text-ink-muted hover:text-ink",
        )}
      >
        {on && <Check className="size-4" aria-hidden />}
        {label}
      </button>
    );
  };
  const numbers = (extra: boolean) =>
    facts
      .filter(({ id }) => isExtra(id) === extra)
      .map(({ id }) => option(id, t(`reports.recap.fact.${id}`)));

  return (
    <PosterModal
      heading={t("reports.recap.heading")}
      preview={t("reports.recap.preview", { title })}
      file={`${t("reports.file.live")}-${fileStamp(startedAt)}.png`}
      look={look}
      draw={draw}
      pending={!poster || poster.photo === null}
      onClose={onClose}
    >
      <Part label={t("reports.recap.shows")}>
        {numbers(false)}
        {photo !== undefined && option("photo", t("reports.recap.photo"))}
        {another && shown.has("photo") && (
          <IconButton
            label={t("reports.recap.photo.other")}
            onClick={another}
            className="bg-surface-3 text-ink-muted hover:text-ink [@media(max-height:640px)]:size-8"
          >
            <RefreshCw className="size-4" aria-hidden />
          </IconButton>
        )}
        {!look.name && (
          <Button
            size="sm"
            variant="ghost"
            className={PILL}
            onClick={() => {
              onClose();
              openYourLook();
            }}
          >
            <Plus className="size-4" aria-hidden />
            {t("reports.recap.addName")}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className={PILL}
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          {t("reports.recap.more")}
          <ChevronDown
            className={cn("size-4 transition-transform", more && "rotate-180")}
            aria-hidden
          />
        </Button>
        {more && (
          <div className="flex w-full flex-wrap gap-2 empty:hidden">
            {numbers(true)}
            {best && option("moment", t("reports.recap.moment"))}
          </div>
        )}
      </Part>
      {more && (
        <Part label={t("reports.recap.live.title")}>
          <Input
            aria-label={t("reports.recap.live.title")}
            maxLength={140}
            placeholder={name}
            value={typed ?? name}
            onChange={(event) => setTyped(event.target.value)}
          />
        </Part>
      )}
    </PosterModal>
  );
}

export function DownloadModal({
  exportReport,
  onClose,
}: {
  exportReport: ReturnType<typeof useReportDetailData>["exportReport"];
  onClose: () => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const firstFormat = useRef<HTMLButtonElement>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  useEffect(
    () => () => {
      active.current = false;
    },
    [],
  );
  const download = async (format: DownloadFormat) => {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    try {
      const file = await exportReport(format, anonymous);
      if (active.current && (await api.saveTextFile(file)) && active.current) {
        toast.success(t("reports.download.saved"));
        onClose();
      }
    } catch (error) {
      if (active.current)
        toast.error(t("reports.download.error", { err: errMsg(error) }));
    } finally {
      if (active.current) setBusy(false);
      active.current = false;
    }
  };

  const options: [DownloadFormat, ReactNode, string, string][] = [
    [
      "html",
      <FileText key="html" className="size-4" />,
      t("reports.download.html.label"),
      t("reports.download.html.desc"),
    ],
    [
      "csv",
      <Table2 key="csv" className="size-4" />,
      t("reports.download.csv.label"),
      t("reports.download.csv.desc"),
    ],
    [
      "json",
      <Braces key="json" className="size-4" />,
      t("reports.download.json.label"),
      t("reports.download.json.desc"),
    ],
  ];

  return (
    <Modal
      title={t("reports.download.modal.name")}
      initialFocusRef={firstFormat}
      onClose={onClose}
      className="max-w-md rounded-xl bg-surface p-5 pop"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xl">{t("reports.download.modal.name")}</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          aria-label={t("encoding.close")}
          title={t("encoding.close")}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="flex flex-col gap-2">
        {options.map(([format, icon, title, description], index) => (
          <button
            key={format}
            ref={index === 0 ? firstFormat : undefined}
            disabled={busy}
            onClick={() => void download(format)}
            className="flex items-start gap-3 rounded-lg border-2 border-border bg-surface-2 px-3 py-2.5 text-left transition-colors hover:border-brass disabled:opacity-50"
          >
            <span className="mt-0.5 text-brass">{icon}</span>
            <span className="flex-1">
              <span className="block font-display font-bold">{title}</span>
              <span className="mt-0.5 block text-xs text-ink-muted">
                {description}
              </span>
            </span>
          </button>
        ))}
      </div>
      <OptionCheck
        checked={anonymous}
        onToggle={() => setAnonymous((value) => !value)}
        title={t("reports.download.anon.title")}
        desc={t("reports.download.anon.desc")}
      />
    </Modal>
  );
}
