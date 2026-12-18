import { Spinner } from "@components/ui/spinner";
import { cn } from "@lib/utils";

import type { LoadingNoteProps } from "@components/states/interfaces/stateTypes";

/**
 * A word for something still in flight, with shadcn's spinner before it (IKN-57's mark, on theme D).
 *
 * The spinner is `aria-hidden`: the word is the message and is real text; the spinner is motion
 * and worth no syllable. It paints in the ink it inherits, so it is right inside a solid button too.
 * No `aria-busy` here — that belongs on the region in flux, not on the sentence announcing it.
 */
export const LoadingNote = ({ children, className }: LoadingNoteProps) => (
  <span className={cn("inline-flex items-center gap-1.5", className)}>
    <Spinner
      role="presentation"
      aria-hidden="true"
      aria-label={undefined}
      className="size-3"
    />
    {children}
  </span>
);
