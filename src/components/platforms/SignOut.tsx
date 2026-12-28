import { useI18n } from "../../lib/i18n";
import { announceSignOut } from "../../lib/signOut";
import { useStore } from "../../lib/store";
import type { AccountPlatform } from "../../platforms";
import { useAccountAction } from "../../screens/chat/useAccountAction";
import { Button } from "../ui";

export function SignOut({ account }: { account: AccountPlatform }) {
  const { t, locale } = useI18n();
  const accountLogout = useStore((s) => s.accountLogout);
  const { busy, run } = useAccountAction();
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={busy}
      onClick={() =>
        void run(async () =>
          announceSignOut(account, await accountLogout(account), { t, locale }),
        )
      }
    >
      {t("platforms.account.out")}
    </Button>
  );
}
