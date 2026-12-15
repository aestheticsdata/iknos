"use client";

import { useHostList } from "@lib/useHost";
import { HOST_TEXT } from "@text/host";
import { HostBadge } from "./HostBadge";

/**
 * A badge per machine of the fleet (IKN-122): the one Iknos runs on first, then every host whose
 * collector sampled in the last day. Before the list answers, one neutral placeholder chip, as the
 * single badge showed `host` before its first poll.
 */
export const HostBadges = () => {
  const list = useHostList();
  const hosts = list.data?.hosts ?? [];

  if (hosts.length === 0) {
    return (
      <span className="rounded-chip border border-chassis-border-strong px-1.5 py-0.5 text-kicker tracking-kicker text-chassis-text-muted">
        {HOST_TEXT.pendingLabel}
      </span>
    );
  }

  return (
    <span className="flex animate-fade items-center gap-1.5">
      {hosts.map((host) => (
        <HostBadge
          key={host}
          host={host}
        />
      ))}
    </span>
  );
};
