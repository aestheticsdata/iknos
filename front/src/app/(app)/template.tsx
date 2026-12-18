import type { PropsWithChildren } from "react";

/**
 * Each screen arrives with a short rise and fade (IKN-146). A template, not the layout: Next
 * remounts it on every navigation, so the animation runs per screen and never on a poll.
 */
export default function ScreenTemplate({ children }: PropsWithChildren) {
  return <div className="h-full motion-safe:animate-screen">{children}</div>;
}
