"use client";

import { togglePin } from "@lib/sidebarServices";
import { useSyncExternalStore } from "react";

/**
 * The sidebar's pinned services (IKN-143), kept in `localStorage` so they survive a reload. One
 * module-level list and its listeners: every sidebar instance (rail, sheet) reads the same pins.
 */
const KEY = "iknos.pinned-services";
const NONE: string[] = [];
const listeners = new Set<() => void>();
let pins: string[] | null = null;

const read = (): string[] => {
  if (pins !== null) return pins;
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    pins = Array.isArray(raw) ? raw.filter((one): one is string => typeof one === "string") : [];
  } catch {
    pins = [];
  }
  return pins;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Pin or unpin `name`, persist, and tell every reader. */
export const togglePinned = (name: string): void => {
  pins = togglePin(read(), name);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(pins));
  } catch {
    // Private mode or a full quota: the pin still holds for this visit.
  }
  for (const listener of listeners) listener();
};

export const usePinnedServices = () => useSyncExternalStore(subscribe, read, () => NONE);
