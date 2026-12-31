import type { PropsWithChildren } from "react";
import { Modal, Text, View } from "react-native";

import { PrimaryButton } from "@/components/ui";

/** Centered sheet for forms and confirmations — the mobile analogue of the
 *  web Dialog/AlertDialog (Ivy Emerald & Warm Stone: surface card, hairline
 *  border, scrim over the canvas). */
export function Dialog({
  visible,
  title,
  description,
  onClose,
  children,
}: PropsWithChildren<{
  visible: boolean;
  title: string;
  description?: string;
  onClose: () => void;
}>) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-ink-primary/40 px-5">
        <View className="w-full max-w-sm gap-4 rounded-2xl border border-hairline bg-surface p-5 dark:border-dark-border dark:bg-dark-surface">
          <View className="gap-1">
            <Text className="text-lg font-bold tracking-tight text-ink-primary dark:text-dark-ink-primary">
              {title}
            </Text>
            {description ? (
              <Text className="text-sm leading-5 text-ink-secondary dark:text-dark-ink-secondary">
                {description}
              </Text>
            ) : null}
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

/** Confirmation sheet (web AlertDialog parity): cancel + destructive-or-
 *  primary confirm, with an inline error while pending. */
export function ConfirmDialog({
  visible,
  title,
  description,
  confirmLabel,
  destructive = false,
  busy = false,
  error = null,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog visible={visible} title={title} description={description} onClose={onClose}>
      {error ? (
        <Text className="text-sm text-status-absent-text dark:text-status-absent-dark-text">
          {error}
        </Text>
      ) : null}
      <View className="flex-row justify-end gap-2">
        <PrimaryButton variant="outline" label="Cancel" onPress={onClose} disabled={busy} />
        <PrimaryButton
          variant={destructive ? "danger" : "primary"}
          label={confirmLabel}
          onPress={onConfirm}
          loading={busy}
        />
      </View>
    </Dialog>
  );
}