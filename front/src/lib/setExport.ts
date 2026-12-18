import type { TestSetDetail } from "@lib/interfaces/testSetTypes";

/** `checkout-regressions.json`: the set's name, lower-cased, anything not a letter or digit dashed. */
export const exportFileName = (name: string): string =>
  `${
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "test-set"
  }.json`;

/** The set as the server served it, pretty-printed — what Export JSON downloads (IKN-136). */
export const exportJson = (detail: TestSetDetail): string => JSON.stringify(detail, null, 2);

/** Hands the browser a file built in memory; nothing goes back to the server. */
export const downloadJson = (detail: TestSetDetail): void => {
  const url = URL.createObjectURL(new Blob([exportJson(detail)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = exportFileName(detail.set.name);
  link.click();
  URL.revokeObjectURL(url);
};
