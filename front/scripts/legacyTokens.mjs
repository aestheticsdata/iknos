/**
 * Fails when a class or variable of the retired design system comes back (IKN-138): the old
 * `chassis-*` / `work-*` colour ramps. Theme D's ink ramp and shadcn variables are the only source.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src", "styles"];
const PATTERN =
  /\b(?:chassis|work)-(?:text|border|surface|inset|accent|deep|raised|ground|warn|error|info|ok|scrollbar)\b/;

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const hits = ROOTS.flatMap(walk)
  .filter((path) => /\.(tsx?|css|mjs)$/.test(path))
  .flatMap((path) =>
    readFileSync(path, "utf8")
      .split("\n")
      .map((line, index) => ({ path, line: index + 1, text: line }))
      .filter(({ text }) => PATTERN.test(text)),
  );

for (const hit of hits) console.error(`${hit.path}:${hit.line}: ${hit.text.trim()}`);
if (hits.length > 0) {
  console.error(`\n${hits.length} use(s) of the retired chassis-/work- tokens — use theme D's ink ramp.`);
  process.exit(1);
}
