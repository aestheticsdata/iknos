/**
 * The host selector's state (IKN-128, `ANSWERS.md` §6), as the `hosts` query parameter: a comma
 * list of the hosts picked, absent for every host — the merged view, the default. Pure, so the
 * parse and the toggle are tested without a router.
 */

/** The hosts named in the parameter, deduplicated, in the order they were picked. */
export const parseHosts = (raw: string | null): string[] =>
  raw === null
    ? []
    : [
        ...new Set(
          raw
            .split(",")
            .map((h) => h.trim())
            .filter(Boolean),
        ),
      ];

/** The parameter for a selection: `null` (removed) for every host. */
export const serializeHosts = (hosts: readonly string[]): string | null =>
  hosts.length === 0 ? null : hosts.join(",");

/**
 * One host checked or unchecked. Unchecking the last one goes back to every host, and checking
 * every known host is the same as checking none — both are the merged view, written as no
 * parameter, so a link never carries a filter that filters nothing.
 */
export const toggleHost = (selected: readonly string[], host: string, known: readonly string[]): string[] => {
  const next = selected.includes(host) ? selected.filter((h) => h !== host) : [...selected, host];
  return known.length > 0 && known.every((h) => next.includes(h)) ? [] : next;
};

/** Whether a host is in view: every host is, when none is picked. */
export const hostInScope = (selected: readonly string[], host: string) =>
  selected.length === 0 || selected.includes(host);
