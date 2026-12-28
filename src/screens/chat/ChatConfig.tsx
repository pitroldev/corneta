import { useRef, type ComponentProps } from "react";
import { X } from "lucide-react";
import * as RTabs from "@radix-ui/react-tabs";
import { Modal } from "../../components/Modal";
import { IconButton } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { cn } from "../../lib/utils";
import { AccountsTab } from "./AccountsTab";
import { AlertSourcesTab } from "./AlertSourcesTab";
import { ChannelsTab } from "./ChannelsTab";
import { CONFIG_TABS, type ConfigTab } from "./constants";
import { DisplayTab } from "./DisplayTab";

/** Everything about the chat that is set up once. */
export function ChatConfig({
  tab,
  onTab,
  onClose,
  ...display
}: {
  tab: ConfigTab;
  onTab: (tab: ConfigTab) => void;
  onClose: () => void;
} & ComponentProps<typeof DisplayTab>) {
  const t = useT();
  const opened = useRef<HTMLButtonElement>(null);
  return (
    <Modal
      title={t("chat.menu")}
      onClose={onClose}
      initialFocusRef={opened}
      // The scrollbar goes to the edge of the dialog instead of touching the text.
      className="max-w-2xl rounded-xl bg-surface p-5 pop [&>div]:-mr-5 [&>div]:pr-5"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xl">{t("chat.menu")}</h3>
        <IconButton label={t("encoding.close")} onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      </div>
      <RTabs.Root
        value={tab}
        onValueChange={(value) => onTab(value as ConfigTab)}
      >
        <RTabs.List className="mb-4 flex flex-wrap gap-2">
          {CONFIG_TABS.map(({ id, icon: Icon, labelKey }) => (
            <RTabs.Trigger
              key={id}
              ref={id === tab ? opened : undefined}
              value={id}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-md px-3.5 font-display text-sm font-bold transition-colors",
                "bg-surface-2 text-ink-muted hover:bg-surface-3 hover:text-ink",
                "data-[state=active]:bg-brass data-[state=active]:text-brass-ink",
              )}
            >
              <Icon className="size-4" strokeWidth={2.4} /> {t(labelKey)}
            </RTabs.Trigger>
          ))}
        </RTabs.List>
        <RTabs.Content value="canais">
          <ChannelsTab />
        </RTabs.Content>
        <RTabs.Content value="conta">
          <AccountsTab />
        </RTabs.Content>
        <RTabs.Content value="alertas">
          <AlertSourcesTab />
        </RTabs.Content>
        <RTabs.Content value="exibicao">
          <DisplayTab {...display} />
        </RTabs.Content>
      </RTabs.Root>
    </Modal>
  );
}
