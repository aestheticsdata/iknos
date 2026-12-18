"use client";

import { IssueDetailPanel } from "@components/issues/detail/IssueDetailPanel";
import { Sheet, SheetContent, SheetTitle } from "@components/ui/sheet";
import { useOpenIssue } from "@lib/issueState";
import { ROUTES } from "@lib/routes";
import { useMinWidth } from "@src/hooks/useMinWidth";
import { ISSUES_TEXT } from "@text/issues";
import { usePathname } from "next/navigation";

/** From this width the issues screen draws the panel beside its table instead (IKN-133). */
export const ISSUE_PANEL_INLINE_PX = 1024;

/**
 * The issue panel as a sheet, mounted once on the chassis (IKN-133, replacing the modal):
 * `?issue=` opens it from every view — the rail panel, `⌘I` on a log row, the issues table on a
 * narrow window. On the issues screen at 1024 px and wider the panel sits beside the table, so the
 * sheet stays closed there. Under 768 px the sheet is full width.
 */
export const IssueOverlay = () => {
  const [fingerprint, setFingerprint] = useOpenIssue();
  const pathname = usePathname().replace(/\/$/, "");
  const wide = useMinWidth(ISSUE_PANEL_INLINE_PX);
  const inline = pathname === ROUTES.issues && wide;

  return (
    <Sheet
      open={fingerprint !== null && !inline}
      onOpenChange={(open) => {
        if (!open) setFingerprint(null);
      }}
    >
      <SheetContent
        side="right"
        className="w-full gap-0 border-ink-800 bg-ink-900 p-0 sm:max-w-panel-wide [&>button]:hidden"
      >
        <SheetTitle className="sr-only">{ISSUES_TEXT.title}</SheetTitle>
        {fingerprint !== null && (
          <IssueDetailPanel
            fingerprint={fingerprint}
            onClose={() => setFingerprint(null)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
};
