"use client";

import { activeViewHref, SHELL_VIEWS } from "@components/shell/sidebar/shellViews";
import { useSelectedService } from "@lib/chassisState";
import { SHELL_TEXT } from "@text/shell";
import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";

/** Scope › view (IKN-128): the selected service or every service, then the screen. */
export const ShellBreadcrumb = () => {
  const [service] = useSelectedService();
  const href = activeViewHref(usePathname());
  const view = SHELL_VIEWS.find((v) => v.href === href);

  return (
    <nav
      aria-label={SHELL_TEXT.breadcrumbLabel}
      className="flex min-w-0 items-center gap-1.5 text-xs"
      data-testid="breadcrumb"
    >
      <span
        className="truncate text-slate-400"
        data-testid="breadcrumb-scope"
      >
        {service ?? SHELL_TEXT.allServices.toLowerCase()}
      </span>
      {view ? (
        <>
          <ChevronRight
            className="size-3 flex-none text-slate-600"
            aria-hidden="true"
          />
          <span className="truncate font-medium text-slate-200">{view.label}</span>
        </>
      ) : null}
    </nav>
  );
};
