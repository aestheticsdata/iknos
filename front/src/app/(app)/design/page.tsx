import { ThemeDShowcase } from "@components/design/ThemeDShowcase";

/** `/design` — theme D's tokens and components, and nothing else (IKN-138 retired the old system). */
export default function DesignPage() {
  return (
    <div className="ik-scroll h-full overflow-y-auto p-4">
      <ThemeDShowcase />
    </div>
  );
}
