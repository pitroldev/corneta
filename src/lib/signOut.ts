import { accountProvider } from "../platforms";
import type { SignOutOutcome } from "./api";
import type { I18n } from "./i18n";
import { toast } from "./toast";

/** Say where the access ended: only the platform can confirm its own side. */
export function announceSignOut(
  id: string,
  { remoteRevoke }: SignOutOutcome,
  { t, locale }: Pick<I18n, "t" | "locale">,
): void {
  const provider = accountProvider(id);
  if (!provider) return;
  if (remoteRevoke === "confirmed")
    toast.success(
      t("chat.loginrow.signout.confirmed", {
        platform: locale === "pt-BR" ? provider.pt.on : provider.name,
      }),
    );
  else
    toast.info(
      t("chat.loginrow.signout.unconfirmed", { label: provider.name }),
    );
}
