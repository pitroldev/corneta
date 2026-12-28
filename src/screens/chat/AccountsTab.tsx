import { LegalLink } from "../../components/legal";
import { IS_TAURI } from "../../lib/api";
import { bold, useI18n } from "../../lib/i18n";
import { legalUrl } from "../../lib/legal";
import { useStore } from "../../lib/store";
import { ACCOUNT_UI, accountPanels } from "../../platforms/ui";
import { splitAt } from "./primitives";

/** The accounts that write and moderate. */
export function AccountsTab() {
  const { t, locale } = useI18n();
  const sources = useStore((s) => s.config?.settings.chatSources) ?? [];
  const chatLogin = useStore((s) => s.chatLogin);
  const brokerError = useStore((s) => s.oauthBrokerError);
  const accounts = accountPanels(sources, chatLogin);
  if (!IS_TAURI)
    return (
      <p className="text-sm text-ink-muted">{t("chat.account.desktopOnly")}</p>
    );
  if (accounts.length === 0)
    return (
      <p className="text-sm text-ink-muted">
        {bold(t, "chat.account.needChannel")}
      </p>
    );
  const [before, after] = splitAt(t("chat.account.privacy.text"), "{link}");
  return (
    <>
      {brokerError && (
        <p className="mb-2 rounded-md bg-warn/10 px-3 py-2 text-xs leading-relaxed text-ink-muted">
          {t("chat.account.brokerError", { error: brokerError })}
        </p>
      )}
      {/* Keep data-use disclosure visible during authorization. */}
      <p className="mb-2 text-xs leading-relaxed text-ink-faint">
        {before}
        <LegalLink href={legalUrl(locale, "privacy")}>
          {t("chat.account.privacy.link")}
        </LegalLink>
        {after}
      </p>
      <div className="flex flex-col gap-2">
        {accounts.map((id) => {
          const Panel = ACCOUNT_UI[id]?.AccountPanel;
          return Panel && <Panel key={id} />;
        })}
      </div>
      <p className="mt-3 text-xs text-ink-faint">
        {bold(t, "chat.account.footer")}
      </p>
    </>
  );
}
