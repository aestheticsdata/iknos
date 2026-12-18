"use client";

import { Pending } from "@components/legacyUi/Pending";
import { useLogout } from "@lib/useLogout";
import { SHELL_TEXT } from "@text/shell";
import { LogOut } from "lucide-react";
import { useState } from "react";

/**
 * The foot of the sidebar (IKN-128): sign out. The session carries a user id and no name, so there
 * is no avatar to draw: the row says what the button does instead.
 */
export const ProfileRow = () => {
  const logout = useLogout();
  const [leaving, setLeaving] = useState(false);

  return (
    <button
      type="button"
      disabled={leaving}
      onClick={async () => {
        setLeaving(true);
        await logout();
      }}
      className="flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-left text-sm text-slate-300 transition-[color,background-color,opacity] duration-150 hover:bg-ink-850 hover:text-slate-200 disabled:opacity-50 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
      data-testid="logout"
    >
      <LogOut
        className="size-4 flex-none text-slate-400"
        aria-hidden="true"
      />
      <span className="group-data-[collapsible=icon]:sr-only">
        {leaving ? <Pending>{SHELL_TEXT.signingOut}</Pending> : SHELL_TEXT.signOut}
      </span>
    </button>
  );
};
