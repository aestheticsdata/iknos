import { cn } from "@lib/utils";

const TONE = {
  /** The sealed register screen, and anything else that is a state rather than a failure. */
  warn: "border-l-amber-400",
  /** A request that failed. */
  error: "border-l-red-400",
  /** Arrived here having just succeeded elsewhere — registered, password reset. */
  ok: "border-l-cyan-400",
} as const;

/**
 * The banner above a form: a 2px coloured left edge on the chassis' own surface, never a filled
 * block. Colour identifies it at a glance without making a paragraph of text sit on a tinted
 * background, which at 10.5px is the difference between readable and not.
 *
 * `role="status"` rather than `alert`: all three are announced after an action the person just
 * took, and `alert` interrupts whatever the screen reader is saying to do it.
 *
 * The family and its member are set here rather than at the call sites: the banner renders on all
 * three forms, and two can stack on `/login` (a notice over a failure), both `role="status"` —
 * `data-tone` is what tells them apart, and a companion the component owns cannot be forgotten at
 * a call site. `...rest` reaches the `<div>` after them, so a form can add a companion of its own.
 */
export const AuthBanner = ({
  tone,
  title,
  children,
  ...rest
}: {
  tone: keyof typeof TONE;
  title: string;
  children?: React.ReactNode;
  // `title` is omitted from the div's own attributes: here it is the headline, not the native
  // tooltip, and it never reaches the element — see `Card`.
} & Omit<React.ComponentPropsWithRef<"div">, "title">) => (
  <div
    className={cn(
      // It arrives rather than appearing: a banner that is the answer to a submit is the one thing
      // on an auth screen that has to be noticed, and a mount between two frames is not noticed.
      "animate-in mb-4 flex flex-col gap-1 rounded-md border border-ink-800 border-l-2 bg-ink-950/60 px-2.75 py-2.25",
      TONE[tone],
    )}
    data-testid="auth-banner"
    data-tone={tone}
    role="status"
    {...rest}
  >
    <span className="text-label font-medium text-slate-50">{title}</span>
    {children ? <span className="text-row/hint text-slate-400">{children}</span> : null}
  </div>
);
