"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { isDesktopMac } from "@/lib/download";

const subscribe = () => () => {};
const clientSnapshot = () => isDesktopMac(navigator);
const serverSnapshot = () => false;

export function MacDownloadVariant({
  mac,
  children,
}: {
  mac: ReactNode;
  children: ReactNode;
}) {
  const onMac = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  return onMac ? mac : children;
}
