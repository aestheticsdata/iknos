"use client";

import { ServiceRow } from "@components/shell/sidebar/ServiceRow";
import { serviceKind } from "@lib/serviceGroups";
import { SHELL_TEXT } from "@text/shell";

import type { PinnedServicesProps } from "@components/shell/interfaces/shellTypes";

/** The Pinned section (IKN-143): the services pinned by right-click, flat, above every group. */
export const PinnedServices = ({ services, selected, onSelect }: PinnedServicesProps) =>
  services.length === 0 ? null : (
    <li className="animate-fade">
      <p className="px-1 pb-0.5 font-mono text-section tracking-wider text-slate-500 uppercase">{SHELL_TEXT.pinned}</p>
      <ul className="flex flex-col gap-px">
        {services.map((service) => (
          <ServiceRow
            key={service.name}
            item={{ service, label: service.name, kind: serviceKind(service) }}
            selected={selected === service.name}
            onSelect={onSelect}
            pinned
          />
        ))}
      </ul>
    </li>
  );
