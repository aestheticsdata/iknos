/** A running container of a Compose project, as the spool follows it. */
export type FollowedContainer = {
  id: string;
  /** `<project>-<service>`, such as `cartwell-orders`: the same for every container that replaces it. */
  service: string;
};

/** A line of `docker logs --timestamps`: when Docker received it, and what the container wrote. */
export type StampedLine = { stamp: string; text: string };

/** By container id, the stamp of the last line written to the spool. */
export type LogCursors = Record<string, string>;

export type SpoolOptions = {
  /** The folder of the files, and of the cursors. */
  dir: string;
  /** Another program in tests. */
  docker?: string;
  /** A file past this size is set aside, and only one is kept aside. */
  maxBytes?: number;
  /** How long nothing is written before a file is set aside, so that the tailer has read its end. */
  settleMs?: number;
};
