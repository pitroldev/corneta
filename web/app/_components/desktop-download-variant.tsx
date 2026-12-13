"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { isDesktopLinux, isDesktopMac } from "@/lib/download";

const subscribe = () => () => {};
const clientSnapshot = () => {
  if (isDesktopMac(navigator)) return "mac";
  if (isDesktopLinux(navigator)) return "linux";
  return "default";
};
const serverSnapshot = () => "default";

export function DesktopDownloadVariant({
  mac,
  linux,
  children,
}: {
  mac: ReactNode;
  linux: ReactNode;
  children: ReactNode;
}) {
  const desktop = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  if (desktop === "mac") return mac;
  if (desktop === "linux") return linux;
  return children;
}
