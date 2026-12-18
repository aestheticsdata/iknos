import type { ScreenNoticeProps } from "@components/states/interfaces/stateTypes";

/** A whole-screen sentence in place of a screen that cannot answer yet — pick a service, mostly. */
export const ScreenNotice = ({ children }: ScreenNoticeProps) => (
  <div className="flex h-full items-center justify-center bg-ink-950 px-4 text-sm text-slate-400">
    <p data-testid="traces-notice">{children}</p>
  </div>
);
