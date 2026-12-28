import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  Pencil,
  ShieldCheck,
} from "lucide-react";
import { Mascot } from "../../components/decor";
import { api } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { continueOnGitHub, issueText, useTellUs } from "../../lib/tellUs";
import { toast } from "../../lib/toast";
import { cn } from "../../lib/utils";

/** Where the streamer says what broke or is missing, without looking for where to say it. */
export function TellUs() {
  const t = useT();
  const open = useTellUs((s) => s.open);
  const button = useRef<HTMLButtonElement>(null);
  const [left, setLeft] = useState(false);
  useEffect(() => {
    if (left && !open) button.current?.focus({ preventScroll: true });
  }, [left, open]);
  return (
    <section
      data-on-brass=""
      aria-label={t("about.tell.title")}
      className="rounded-lg bg-brass p-5 text-brass-ink pop-brass"
    >
      <div className="flex flex-wrap items-center gap-4">
        <span className="brand-tile grid size-14 shrink-0 -rotate-6 place-items-center rounded-lg bg-brass-ink text-brass">
          <Mascot className="size-8" />
        </span>
        <h3 className="min-w-56 flex-1 text-balance text-2xl leading-tight">
          {t("about.tell.title")}
        </h3>
        {!open && (
          <Dark
            ref={button}
            className="h-12 px-5 text-base"
            onClick={() => useTellUs.setState({ open: true })}
          >
            <Pencil className="size-4" aria-hidden />
            {t("about.tell.open")}
          </Dark>
        )}
      </div>
      {open && (
        <TellForm
          onClose={() => {
            setLeft(true);
            useTellUs.setState({ open: false, sent: null });
          }}
        />
      )}
    </section>
  );
}

/** What goes along, exactly as it is sent; null while it loads. */
function useSummary(): string | null {
  const [summary, setSummary] = useState<string | null>(null);
  useEffect(() => {
    let here = true;
    const show = (text: string) => here && setSummary(text);
    api.supportSummary().then(show, () => show(`Corneta ${__APP_VERSION__}`));
    return () => {
      here = false;
    };
  }, []);
  return summary;
}

function TellForm({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { what, sent } = useTellUs();
  const summary = useSummary();
  const [seen, setSeen] = useState(false);
  const [copied, setCopied] = useState(false);
  const field = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const answer = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const draft = area.current;
    (draft ?? answer.current)?.focus({ preventScroll: true });
    // A draft goes on from where it stopped.
    draft?.setSelectionRange(draft.value.length, draft.value.length);
  }, [sent]);
  const empty = !what.trim() || summary === null;
  const send = () =>
    continueOnGitHub(summary!).catch(() =>
      toast.error(t("about.tell.copyFailed")),
    );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(issueText(what, summary!));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      toast.error(t("about.tell.copyFailed"));
    }
  };
  const copyButton = (
    <Plain disabled={empty} onClick={() => void copy()}>
      {copied ? (
        <Check className="size-4" strokeWidth={3} aria-hidden />
      ) : (
        <Copy className="size-4" aria-hidden />
      )}
      {t(copied ? "components.ui.copied" : "about.tell.copy")}
    </Plain>
  );

  if (sent)
    return (
      <div className="mt-4">
        <p
          ref={answer}
          tabIndex={-1}
          role="status"
          className="text-base font-bold outline-none"
        >
          {t(
            sent === "filled"
              ? "about.tell.sent.filled"
              : "about.tell.sent.copied",
          )}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <Plain onClick={() => void send()}>
            {t("about.tell.again")}
            <ArrowUpRight className="size-4" aria-hidden />
          </Plain>
          {copyButton}
          <Dark
            onClick={() => {
              useTellUs.setState({ what: "" });
              onClose();
            }}
          >
            {t("about.tell.done")}
          </Dark>
        </div>
      </div>
    );

  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!empty) void send();
      }}
    >
      <label htmlFor={field} className="text-[15px] font-bold">
        {t("about.tell.what")}
      </label>
      <textarea
        id={field}
        ref={area}
        rows={4}
        value={what}
        onChange={(event) => useTellUs.setState({ what: event.target.value })}
        onKeyDown={(event) => event.key === "Escape" && onClose()}
        placeholder={t("about.tell.placeholder")}
        className="mt-1.5 block w-full resize-y rounded-md bg-bg p-3 text-[15px] leading-relaxed text-ink outline-none placeholder:text-ink-faint"
      />
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
        <ShieldCheck className="size-[18px] shrink-0" aria-hidden />
        {t("about.tell.summary")}
        <button
          type="button"
          aria-expanded={seen}
          onClick={() => setSeen(!seen)}
          className="min-h-6 underline decoration-2 underline-offset-2"
        >
          {t(seen ? "about.tell.hide" : "about.tell.see")}
        </button>
      </p>
      {seen && (
        <pre
          data-selectable
          className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-bg p-3 font-mono text-xs leading-relaxed text-ink"
        >
          {summary}
        </pre>
      )}
      <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold">
        <Eye className="size-[18px] shrink-0" aria-hidden />
        {t("about.tell.public")}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <Plain onClick={onClose}>{t("about.tell.cancel")}</Plain>
        {copyButton}
        <Dark type="submit" disabled={empty}>
          {t("about.tell.send")}
          <ArrowUpRight className="size-4" aria-hidden />
        </Dark>
      </div>
    </form>
  );
}

type ButtonProps = ComponentProps<"button">;
const ON_BRASS =
  "inline-flex h-10 shrink-0 items-center gap-2 rounded-md px-4 font-display text-sm font-bold transition-opacity disabled:cursor-not-allowed disabled:opacity-40";

/** The way forward on a brass surface, where the brass button would not show. */
const Dark = ({ className, ...rest }: ButtonProps) => (
  <button
    type="button"
    className={cn(
      ON_BRASS,
      "bg-brass-ink text-brass enabled:hover:opacity-85",
      className,
    )}
    {...rest}
  />
);

const Plain = ({ className, ...rest }: ButtonProps) => (
  <button
    type="button"
    className={cn(ON_BRASS, "enabled:hover:bg-brass-ink/10", className)}
    {...rest}
  />
);
