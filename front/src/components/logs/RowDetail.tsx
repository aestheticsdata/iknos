"use client";

import { Button } from "@components/legacyUi/Button";
import { Modal } from "@components/legacyUi/Modal";
import { MODAL_SIZE } from "@components/legacyUi/modalSize";
import { Pending } from "@components/legacyUi/Pending";
import {
  SURFACE_BORDER,
  SURFACE_INSET_BG,
  SURFACE_TEXT,
  SURFACE_TEXT_DIM,
  SURFACE_TEXT_MUTED,
  TONE_TEXT,
} from "@components/legacyUi/surface";
import { Tooltip } from "@components/legacyUi/Tooltip";
import { WhoisAnswer } from "@components/logs/whois/WhoisAnswer";
import { WhoisButton } from "@components/logs/whois/WhoisButton";
import { formatDuration } from "@lib/duration";
import { severityOf, userAgentOf } from "@lib/logTypes";
import { useWhois } from "@lib/useWhois";
import { cn } from "@lib/utils";
import { fullInstant } from "@lib/zone";
import { useZone } from "@lib/zoneState";
import { LOGS_TEXT } from "@text/logs";

import type { LogRow } from "@lib/logTypes";
import type { LogDetailState } from "@lib/useLogDetail";

/** The pane's rows, by the key the copy is filed under — `data-field`'s value, never its label. */
type DetailFieldKey = keyof typeof LOGS_TEXT.detailFields;

/**
 * The log line's detail, in a modal — IKN-60.
 *
 * Was `LogTable`'s in-place `RowDetail`, a second `<tr>` that pushed every row below it. IKN-53
 * built the fade-and-scale gesture this now reuses and, at the time, named the row as one of the
 * two things deliberately kept out of it — "a row unfolding is the same surface getting taller",
 * not something arriving on top of the page. This ticket is that row asking for the other reading:
 * the same content, the same fetch, now surfaced the way the trace timeline already is.
 *
 * **`LogRow` still carries no `attrs`, and that is still the point.** IKN-19 leaves it out of the
 * list payload deliberately, because two hundred rows of arbitrary JSON is a payload nobody reads
 * and everybody pays for. IKN-58 added the per-row fetch (`GET /api/logs/entry/:id`) that lands in
 * `state.detail`, and the two panes below stopped being redundant — the left one is the event as
 * the API has it, `attrs` included, rather than the list row re-serialised.
 *
 * Until it arrives — and forever, for a live-tail row that has no id to fetch by — the pane still
 * renders what the line genuinely carries and nothing else. No invented keys, no empty `attrs: {}`,
 * and no `—` beside a label for a field this event does not have.
 *
 * For an error the right pane is headed `stack` and leads with the message unclipped and
 * pre-wrapped, because a pino-serialised error folds `err.stack` into exactly that field. That is
 * the row showing what it has, not this file claiming a stack exists.
 *
 * **Mounted for the whole session, like `TraceTimeline`.** `open` is derived from `row` rather than
 * kept as a state of its own, so the element survives its own close — a `<dialog>` returns focus to
 * whichever row opened it, and a node torn down in the same frame would take that with it. `Modal`
 * already latches the last real content while it leaves (IKN-53), so `row` going back to `null` the
 * instant the panel closes never blanks the card mid-exit.
 *
 * `title`/`tag` deliberately do not use the message: it is exactly the one field on a `LogRow` with
 * no length bound, and `Modal`'s header has no `truncate` of its own to fall back on. The full
 * instant is what the row's own time cell already uses to say "which line" (its `title` attribute),
 * so reusing it here costs nothing new to read.
 */
export const RowDetail = ({
  row,
  state,
  onClose,
  onOpenTrace,
  onOpenIssue,
  onCopy,
  onCopyText,
}: {
  row: LogRow | null;
  /** The panel's fetch for this row: `detail` is null while it is in flight, and for a live row. */
  state: LogDetailState;
  onClose: () => void;
  onOpenTrace: (traceId: string) => void;
  /** `⌘I`'s destination, reached by a button because the shortcut is dead inside a modal. */
  onOpenIssue: (row: LogRow) => void;
  onCopy: (row: LogRow) => void;
  /** One value to the clipboard, with the panel's toast — the address's copy control below. */
  onCopyText: (text: string) => void;
}) => {
  const { tz, abbrev } = useZone();
  const { detail, loading: detailLoading, error: detailError } = state;

  const isError = row !== null && severityOf(row.level) === "error";
  const traceId = row?.traceId ?? null;
  // Lifted for the same reason as `traceId`: TypeScript widens a property back to `string | null`
  // inside a closure, and the copy handler below is exactly such a closure.
  const clientIp = detail?.clientIp ?? null;
  // Asked only from the button beside the address — IKN-73. Re-keyed when the row changes, so the
  // last line's answer never sits under this line's address.
  const whois = useWhois(clientIp);
  // `user_agent.original` is a key and not a path — see `userAgentOf`, which is where that is
  // spelled out and tested, because reaching for it as a path finds `undefined` every time.
  const agent = userAgentOf(detail?.attrs);

  return (
    <Modal
      open={row !== null}
      onClose={onClose}
      // This panel has nothing a stray click could cost — see `Modal`'s own doc for the default
      // this opts out of, and why it is an opt-in rather than the other way round.
      closeOnBackdropClick
      // Two panes of JSON side by side need more than 560px — see `size` in `Modal`'s own doc.
      size={MODAL_SIZE.wide}
      testId="row-detail"
      tag={row?.service ?? ""}
      title={row !== null ? fullInstant(row.ts, tz) : ""}
      actions={
        row !== null && (
          <>
            {/* Close is an action here too, even with the backdrop click above: `Modal` still draws
                no control of its own beyond the `esc` hint, and a reader on a keyboard alone — or
                who never discovers the backdrop is clickable — still needs something to aim
                `Enter` at. Same reasoning as `TraceTimeline`. */}
            <Button
              variant="quiet"
              onClick={onClose}
              data-testid="row-detail-close"
            >
              {LOGS_TEXT.close}
            </Button>
            {traceId !== null && (
              <Button
                variant="quiet"
                onClick={() => onOpenTrace(traceId)}
                data-testid="row-detail-trace"
              >
                {LOGS_TEXT.openTrace}
              </Button>
            )}
            {/* The slot this footer has held open since it was written, filled by IKN-14.
                `⌘I` is the shortcut for it and cannot reach here — every non-`esc` key is dead
                while a modal is open, and since IKN-60 this panel *is* a modal.

                Shown for every line rather than only for errors, and never disabled: whether the
                line was grouped is a lookup, not something a `LogRow` carries, and a control greyed
                out on a guess reads as a permission problem or a broken build. It answers in words
                when there is no issue behind the line. */}
            <Button
              variant="quiet"
              onClick={() => onOpenIssue(row)}
              data-testid="row-detail-issue"
            >
              {LOGS_TEXT.openIssue}
            </Button>
            {/* Writes the clipboard — its own name, so nothing aimed at `close` can land here. */}
            <Button
              variant="quiet"
              onClick={() => onCopy(detail ?? row)}
              data-testid="row-detail-copy"
            >
              {LOGS_TEXT.copyRow}
            </Button>
          </>
        )
      }
    >
      {row !== null && (
        /* One column below `rail`, where the rail has already folded and two panes of JSON side by
           side would each be too narrow to hold a line of it. */
        <div className="grid grid-cols-1 gap-3 rail:grid-cols-2">
          {/* The two panes are named by what they hold, not by their heading — the right one reads
              `context` or `stack` by severity, and the left one grows `· utc` with the zone. */}
          <section
            data-testid="detail-pane"
            data-pane="event"
          >
            <PaneHeading>{LOGS_TEXT.rawEvent(abbrev)}</PaneHeading>
            {/*
             * The event serialised — the same object `copy NDJSON` puts on the clipboard, pretty
             * printed, which is why both read `detail ?? row` rather than one of them keeping a
             * second copy. Before the fetch answers (and forever, for a live row) that is the list
             * row itself, which is genuinely all the client has.
             *
             * Capped rather than left to grow: `attrs` is arbitrary and a serialised `err.stack`
             * is not small, so without a ceiling one line's event could be taller than the modal
             * a `<dialog>` is height-limited to in the first place.
             *
             * The ceiling is twice what it was in the row — IKN-60's QA. 16rem was sized for a pane
             * wedged between two log lines, where every pixel it took pushed the stream down; in a
             * modal that argument is gone and all it bought was a scrollbar on an ordinary request
             * line. `min()` against the viewport because the modal is centred and a fixed 32rem card
             * on a laptop in a browser with three toolbars is a card whose footer is off screen.
             *
             * Its `ts` stays UTC when the column above has been switched to a local zone, and that
             * is the point rather than an oversight: this is what the API said and what `jq` will
             * read, so converting it would make the pane a paraphrase of the event instead of the
             * event. The heading carries the `· utc` that says so whenever the two differ.
             */}
            <pre
              className={cn(
                // `ik-scroll-x`, not `ik-scroll`: the vertical variant's `overscroll-behavior:
                // none` would eat every wheel event the pointer spends over it, which matters less
                // inside a modal than it did over the stream but is still the wrong default for a
                // pane that scrolls sideways.
                "ik-scroll-x max-h-[min(32rem,58vh)] overflow-auto rounded-chip border p-2 text-row leading-hint",
                SURFACE_BORDER.chassis,
                SURFACE_INSET_BG.chassis,
                SURFACE_TEXT_MUTED.chassis,
              )}
              data-testid="detail-raw"
            >
              {JSON.stringify(detail ?? row, null, 2)}
            </pre>
          </section>

          <section
            data-testid="detail-pane"
            data-pane="context"
          >
            <PaneHeading>{isError ? LOGS_TEXT.stack : LOGS_TEXT.context}</PaneHeading>
            <div className={cn("rounded-chip border p-2", SURFACE_BORDER.chassis, SURFACE_INSET_BG.chassis)}>
              {isError && (
                <pre className={cn("mb-2 text-row leading-hint whitespace-pre-wrap", TONE_TEXT.chassis.error)}>
                  {row.message}
                </pre>
              )}
              {/*
               * Every pair the row genuinely carries, and no line for one it does not — a `route` of
               * `—` on a worker's log line describes nothing that happened.
               *
               * The labels are `detailFields` and no longer the column headings — IKN-60. The pane
               * still reads as the row unfolded, but it unfolds the abbreviations too: `lvl` and
               * `st` are a column's answer to eight of them sharing a log line's width, and a modal
               * never had that problem to solve.
               */}
              <dl className="flex flex-col gap-1 text-row">
                <DetailField
                  field="time"
                  label={LOGS_TEXT.detailFields.time(abbrev)}
                >
                  <span className="ik-zone-flash ik-zone-lift">{fullInstant(row.ts, tz)}</span>
                </DetailField>
                <DetailField
                  field="service"
                  label={LOGS_TEXT.detailFields.service}
                >
                  {row.service}
                </DetailField>
                <DetailField
                  field="level"
                  label={LOGS_TEXT.detailFields.level}
                >
                  {row.levelName} ({row.level})
                </DetailField>
                {row.route !== null && (
                  <DetailField
                    field="route"
                    label={LOGS_TEXT.detailFields.route}
                  >
                    {row.httpMethod === null ? row.route : `${row.httpMethod} ${row.route}`}
                  </DetailField>
                )}
                {row.statusCode !== null && (
                  <DetailField
                    field="status"
                    label={LOGS_TEXT.detailFields.status}
                  >
                    {row.statusCode}
                  </DetailField>
                )}
                {row.durationMs !== null && (
                  <DetailField
                    field="duration"
                    label={LOGS_TEXT.detailFields.duration}
                  >
                    {formatDuration(row.durationMs)}
                  </DetailField>
                )}
                {traceId !== null && (
                  <DetailField
                    field="trace"
                    label={LOGS_TEXT.detailFields.trace}
                  >
                    {traceId}
                  </DetailField>
                )}
                {/*
                 * The half of the line that had to be fetched — IKN-58, and the reason this pane
                 * can now answer "who". Same rule as the pairs above: a field the event does not
                 * carry gets no line, because `client —` on a worker's log line describes nothing.
                 *
                 * `clientIp` is what the *service* reported. An app behind nginx that does not
                 * trust its proxy logs every caller as `127.0.0.1`, and that is a true fact about
                 * that app's logger rather than something for this pane to second-guess.
                 */}
                {clientIp !== null && (
                  <DetailField
                    field="client"
                    label={LOGS_TEXT.detailFields.client}
                  >
                    {/*
                     * The one value in this pane with a control beside it, because it is the one a
                     * reader takes *somewhere else* — a whois, a firewall rule, a grep across
                     * another service's logs. The rest are read here and left here, and `copy
                     * NDJSON` in the footer already covers wanting the whole line.
                     *
                     * Its own button rather than making the address itself clickable: text that
                     * copies on click cannot also be selected with the mouse, and an address is
                     * exactly the kind of short string people select by hand out of habit.
                     */}
                    <span className="inline-flex items-baseline gap-1.5">
                      {clientIp}
                      <Tooltip
                        mode="hover"
                        content={LOGS_TEXT.copy}
                      >
                        {/* Writes the clipboard on press. The film hovers it for the bubble and never clicks. */}
                        <button
                          type="button"
                          onClick={() => onCopyText(clientIp)}
                          aria-label={LOGS_TEXT.copyIp}
                          data-testid="ip-copy"
                          className={cn(
                            "self-center transition-colors duration-150 ease-out",
                            SURFACE_TEXT_DIM.chassis,
                            "hover:text-chassis-text-bright",
                          )}
                        >
                          <CopyGlyph />
                        </button>
                      </Tooltip>
                      <WhoisButton
                        ip={clientIp}
                        whois={whois}
                      />
                    </span>
                    <WhoisAnswer
                      whois={whois}
                      className="mt-1"
                    />
                  </DetailField>
                )}
                {detail?.userId != null && (
                  <DetailField
                    field="user"
                    label={LOGS_TEXT.detailFields.user}
                  >
                    {detail.userId}
                  </DetailField>
                )}
                {detail?.hostname != null && (
                  <DetailField
                    field="host"
                    label={LOGS_TEXT.detailFields.host}
                  >
                    {detail.hostname}
                  </DetailField>
                )}
                {agent !== null && (
                  <DetailField
                    field="agent"
                    label={LOGS_TEXT.detailFields.agent}
                  >
                    {agent}
                  </DetailField>
                )}
                {/*
                 * One line while the fetch is in flight, so the panel grows into its answer from
                 * somewhere rather than appearing out of nothing. The mark is what makes it read as
                 * a question and not as a field called `loading` (IKN-57).
                 */}
                {detailLoading && (
                  <div className={SURFACE_TEXT_DIM.chassis}>
                    <Pending>{LOGS_TEXT.loading}</Pending>
                  </div>
                )}
                {/*
                 * Said here rather than over the stream: the line itself is still on screen behind
                 * the modal and still readable, and only the fetched half is missing. A banner over
                 * the stream would suggest the search had failed, which it has not.
                 */}
                {detailError !== null && (
                  <p
                    data-testid="detail-error"
                    className={TONE_TEXT.chassis.warn}
                  >
                    {detailError}
                  </p>
                )}
              </dl>
            </div>
          </section>
        </div>
      )}
    </Modal>
  );
};

/**
 * The copy mark — two sheets, the front one offset.
 *
 * Drawn here rather than pulled in: this application has no icon set and one glyph is not a reason
 * to acquire one. `currentColor` and no size of its own beyond the class, so it inherits the
 * button's hover transition instead of needing a second rule to keep in step with it.
 */
const CopyGlyph = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 14 14"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinejoin="round"
    className="h-3 w-3"
  >
    <rect
      x="5"
      y="5"
      width="7.5"
      height="7.5"
      rx="1.2"
    />
    <path d="M9.6 2.6H2.7a1.2 1.2 0 0 0-1.2 1.2v6.9" />
  </svg>
);

const PaneHeading = ({ children }: { children: React.ReactNode }) => (
  <h3 className={cn("pb-1 text-kicker tracking-kicker uppercase", SURFACE_TEXT_DIM.chassis)}>{children}</h3>
);

/**
 * One key and its value.
 *
 * Wrapped in a `<div>` rather than left as a bare `dt`/`dd` pair, which HTML5 allows precisely so a
 * list like this can be laid out in rows without a grid template: `w-20` reserves the label column
 * at a step off the spacing scale, and the value takes what is left and wraps inside it.
 *
 * `w-20` and no longer `w-14` — IKN-60 spelled the labels out, and `duration` does not fit the width
 * `dur` was given. Sized to the longest of them rather than to the average, because a label that
 * wraps onto two lines puts its value halfway down the row it names.
 */
const DetailField = ({
  field,
  label,
  children,
}: {
  /** The row's key in `detailFields` — what `data-field` says, since `label` for `time` moves with the zone. */
  field: DetailFieldKey;
  label: string;
  children: React.ReactNode;
}) => (
  <div
    className="flex gap-2"
    data-testid="detail-field"
    data-field={field}
  >
    <dt className={cn("w-20 flex-none", SURFACE_TEXT_DIM.chassis)}>{label}</dt>
    <dd className={cn("min-w-0 flex-1 break-all", SURFACE_TEXT.chassis)}>{children}</dd>
  </div>
);
