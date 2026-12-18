import { ShowcaseCharts } from "@components/design/ShowcaseCharts";
import { ShowcaseControls } from "@components/design/ShowcaseControls";
import { ShowcaseStates } from "@components/design/ShowcaseStates";

/**
 * Theme D on the workshop page (IKN-127): the shadcn components, the chart kit and the shared
 * states, on the `ink-950` ground the new screens use. The legacy gallery stays below it until
 * IKN-138.
 */
export const ThemeDShowcase = () => (
  <section className="flex flex-col gap-6 bg-background p-6 font-sans text-foreground">
    <header className="flex flex-col gap-1">
      <h1 className="font-display text-2xl font-semibold">Theme D — Signal × Instrument</h1>
      <p className="text-sm text-slate-400">shadcn/ui, the Recharts kit and the shared states.</p>
    </header>
    <ShowcaseControls />
    <ShowcaseCharts />
    <ShowcaseStates />
  </section>
);
