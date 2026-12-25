// The audit's artifacts as one HTML file, for a browser: what the text and the Markdown print,
// with the screenshots a run kept laid under its findings. The file holds its own styles and
// script and loads nothing but the images it is told to link. Without its script it still shows
// every finding: the script filters, switches the theme and follows a finding to its box.
//
// A page names its elements, and a name may be markup. Every string is written through `h`,
// which escapes it; only what `h` made is markup. The document's policy lets one script run, the
// one below by its hash, so markup that got through would still run nothing.
import type { ArtifactBundle, LoadedSnapshotArtifacts } from "./artifacts.ts";
import type { Finding } from "./finding.ts";
import type { Box } from "./protocol.ts";
import type { ScreenshotDiff } from "./screenshots.ts";

import * as Effect from "effect/Effect";
import * as Base64 from "effect/encoding/Base64";
import * as Equal from "effect/Equal";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { readArtifacts, unreadable } from "./artifacts.ts";
import { type DiffSummary, FindingDiff, type PageDiff, repaired, type ReportDiff } from "./diff.ts";
import { RuleName } from "./finding.ts";
import {
  cellOf,
  changeOf,
  conservation,
  coverageOf,
  deltaOf,
  diffTitle,
  emulated,
  gapsOf,
  incompatibilities,
  isCrossPage,
  type Kind,
  plural,
  ranked,
  reasonOf,
  Reportable,
  reportDiffHead,
  screenshotCounts,
  sharedChangeKey,
  sharedChanges,
  snapshotLabel,
  statementsOf,
  subjectOf,
  columnsOf,
  unalike,
} from "./format.ts";
import { Observation, RuleCoverage, Subject } from "./protocol.ts";
import { diffScreenshots } from "./screenshots.ts";
import {
  type AuditReportError,
  recurrenceKey,
  type Report,
  resolveOptions,
  sharedBy,
  type Snapshot,
  snapshotKey,
  subjectLabel,
  variationKey,
} from "./snapshot.ts";
import { physical, unwritable, writeArtifact } from "./snapshots.ts";

interface Titled {
  readonly title?: string | undefined;
}

// What each side of a diff is given. One side may be absent, and never both: `artifacts` that
// held no side would read as screenshots given and show none.
type Sides<Held> =
  | { readonly before: Held; readonly after?: Held | undefined }
  | { readonly before?: Held | undefined; readonly after: Held };

// An artifact of unknown kind takes nothing of a run's screenshots: its `artifacts` would be one
// bundle or two sides, and its type does not say which. `any` is of unknown kind and is turned
// away first: it passes for a snapshot, and one bundle given for what is a diff shows no
// screenshot.
interface Unshown {
  readonly artifacts?: never;
  readonly links?: never;
  readonly embed?: never;
}

// A link names a file of a bundle, so `links` is taken where the bundle is: for a snapshot or a
// report beside `artifacts`, for a diff by the side. The other side may still be absent or
// `undefined`, and a caller that holds `ArtifactBundle | undefined` gives it as it is. A diff's
// `links` that names no directory links nothing, so it is taken whichever side has the bundle:
// a caller whose sides are decided at run time matches no one shape below it.
type HtmlShots<T> = 0 extends 1 & T
  ? Unshown
  : [T] extends [Snapshot | Report]
    ? | { readonly artifacts?: ArtifactBundle | undefined; readonly links?: undefined }
      | { readonly artifacts: ArtifactBundle; readonly links?: string | undefined }
    : [T] extends [PageDiff | ReportDiff]
      ? | {
            readonly artifacts?: Sides<ArtifactBundle> | undefined;
            readonly links?:
              | { readonly before?: undefined; readonly after?: undefined }
              | undefined;
          }
        | {
            readonly artifacts: {
              readonly before: ArtifactBundle;
              readonly after?: ArtifactBundle | undefined;
            };
            readonly links?:
              | { readonly before?: string | undefined; readonly after?: undefined }
              | undefined;
          }
        | {
            readonly artifacts: {
              readonly before?: ArtifactBundle | undefined;
              readonly after: ArtifactBundle;
            };
            readonly links?:
              | { readonly before?: undefined; readonly after?: string | undefined }
              | undefined;
          }
        | {
            readonly artifacts: {
              readonly before: ArtifactBundle;
              readonly after: ArtifactBundle;
            };
            readonly links?:
              | { readonly before?: string | undefined; readonly after?: string | undefined }
              | undefined;
          }
      : Unshown;

/**
 * What `formatHtml` takes beside the artifact `T`. `artifacts` are the screenshots: one bundle
 * for a snapshot or a report, and for a diff a bundle for each side as `{ before, after }`, one
 * of them at least. Without `links` each image is held in the document. `links` is a directory
 * as the page will reach it, under which each image is linked by its file's name: one for a
 * snapshot or a report, and one for each side of a diff that has a bundle; a side given none
 * holds its images. An artifact whose type does not say its kind takes a `title` alone: one
 * typed `Reportable` or `any`, or by a type parameter. A function that gives screenshots takes
 * the artifact as `Snapshot | Report` or as `PageDiff | ReportDiff`.
 *
 * @since 0.3.0
 * @category formatting
 */
export type HtmlOptions<T extends Reportable = Reportable> = Titled & {
  readonly embed?: never;
} & HtmlShots<T>;

// `embed: false` links the images of a directory, so it is taken where one is given.
type Embedding<Directories> =
  | { readonly artifacts?: Directories | undefined; readonly embed?: true | undefined }
  | { readonly artifacts: Directories; readonly embed?: boolean | undefined };

type WriteShots<T> = 0 extends 1 & T
  ? Unshown
  : [T] extends [Snapshot | Report]
    ? Embedding<string>
    : [T] extends [PageDiff | ReportDiff]
      ? Embedding<Sides<string>>
      : Unshown;

/**
 * What `writeHtml` takes beside the artifact `T`. `artifacts` are directories
 * `layerArtifactsFile` wrote, read with `readArtifacts`: one for a snapshot or a report, and for
 * a diff one for each side as `{ before, after }`, one of them at least. With `embed: false`,
 * which needs `artifacts`, the file links each image where it is, by its path from the file's
 * directory. An artifact whose type does not say its kind takes a `title` alone, as it does for
 * `formatHtml`.
 *
 * @since 0.3.0
 * @category formatting
 */
export type WriteHtmlOptions<T extends Reportable = Reportable> = Titled & {
  readonly links?: never;
} & WriteShots<T>;

// Markup

const Html: unique symbol = Symbol("Html");

interface Markup {
  readonly [Html]: string;
}

type Hole = string | number | false | null | undefined | Markup | ReadonlyArray<Hole>;

const entities = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["'", "&#39;"],
]);

const escaped = (text: string): string =>
  text.replaceAll(/[&<>"']/g, (character) => entities.get(character) ?? "");

const written = (hole: Hole): string => {
  if (hole === null || hole === undefined || hole === false) return "";

  if (Predicate.isString(hole)) return escaped(hole);

  if (Predicate.isNumber(hole)) return String(hole);

  return Html in hole ? hole[Html] : hole.map(written).join("");
};

// A template whose holes are text. Every attribute in a template is in double quotes, which the
// escape covers.
const h = (strings: TemplateStringsArray, ...holes: ReadonlyArray<Hole>): Markup => ({
  [Html]: strings.map((text, index) => `${text}${written(holes[index])}`).join(""),
});

// For the stylesheet and the script below, which are constants of this module.
const constant = (text: string): Markup => ({ [Html]: text });

// What a report links to: an http or https address, or a path. The scheme is read as a browser
// reads it, without the spaces and control characters it drops, so `java\nscript:` is refused
// as `javascript:` is, and a backslash as the slash it takes it for: `\\\\host` names a host too.
const linkOf = (target: string): string | undefined => {
  const cleaned = target.replaceAll(/[\s\p{Cc}]/gu, "").replaceAll("\\", "/");
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(cleaned)?.[1];

  return target.trim() === "" ||
    cleaned.startsWith("//") ||
    (scheme !== undefined && !/^https?$/i.test(scheme))
    ? undefined
    : target;
};

// A safe artifact PNG filename: one basename, no directory separators, traversal or control chars.
const safeImageName = (name: string): boolean =>
  name !== "" &&
  name !== "." &&
  name !== ".." &&
  !/[/\\:\p{Cc}]/u.test(name) &&
  /\.png$/i.test(name);

// A safe relative base directory for unembedded artifact images: caller-supplied relative paths
// (including `../` from `path.relative`) are allowed; schemes, protocol-relative URLs, root paths,
// backslashes and control chars are refused.
const safeBaseDir = (base: string): boolean => {
  const cleaned = base.replaceAll(/[\s\p{Cc}]/gu, "");

  return !cleaned.startsWith("/") && !cleaned.startsWith("//") && !/[\\:\p{Cc}]/u.test(base);
};

// A file of a directory as a relative address: the characters that end a path in one are
// written as their codes.
const joined = (base: string | undefined, name: string): string | undefined => {
  if (!safeImageName(name)) return undefined;

  if (base !== undefined && base !== "" && !safeBaseDir(base)) return undefined;

  return (
    base === undefined || base === "" ? name : `${base.replace(/\/+$/, "")}/${name}`
  ).replaceAll(/[%#?]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
};

const validViewport = (viewport: LoadedSnapshotArtifacts["meta"]["viewport"]): boolean =>
  Number.isFinite(viewport.width) &&
  Number.isFinite(viewport.height) &&
  viewport.width > 0 &&
  viewport.height > 0;

const sameSubject = (a: Subject, b: Subject): boolean =>
  Subject.match(a, {
    Id: ({ id }) => Subject.guards.Id(b) && b.id === id,
    Selector: ({ selector }) => Subject.guards.Selector(b) && b.selector === selector,
    Page: () => Subject.guards.Page(b),
  });

const px = (value: number): number => Math.round(value * 100) / 100;

// Statuses

const statuses = {
  added: { label: "Added", mark: "+", tone: "bad" },
  worsened: { label: "Worsened", mark: "↓", tone: "bad" },
  differs: { label: "Differs", mark: "~", tone: "warn" },
  ambiguous: { label: "Ambiguous", mark: "?", tone: "odd" },
  improved: { label: "Improved", mark: "↑", tone: "good" },
  removed: { label: "Removed", mark: "-", tone: "good" },
  unchanged: { label: "Unchanged", mark: "=", tone: "quiet" },
  finding: { label: "Finding", mark: "!", tone: "bad" },
} as const;

type Status = keyof typeof statuses;

type Tone = (typeof statuses)[Status]["tone"];

// The order a diff's changes are read in: what a reviewer must look at first.
const changes = [
  "added",
  "worsened",
  "differs",
  "ambiguous",
  "improved",
  "removed",
  "unchanged",
] as const satisfies ReadonlyArray<Status>;

const statusOf = {
  Added: "added",
  Worsened: "worsened",
  Differs: "differs",
  Ambiguous: "ambiguous",
  Improved: "improved",
  Removed: "removed",
} as const satisfies Readonly<Record<Kind, Status>>;

const chipOf = (status: Status): Markup => {
  const { label, mark, tone } = statuses[status];

  return h`<span class="chip t-${tone}"><span aria-hidden="true">${mark}</span> ${label}</span>`;
};

const toneOf = ({
  added,
  worsened,
  differs,
  ambiguous,
  improved,
  removed,
}: Omit<DiffSummary, "byRule">): Tone => {
  if (added + worsened > 0) return "bad";

  if (ambiguous > 0) return "odd";

  if (differs > 0) return "warn";

  return improved + removed > 0 ? "good" : "quiet";
};

// Screenshots

// What a run captured of one snapshot, as the addresses its images are shown from.
interface Shot {
  readonly viewport: LoadedSnapshotArtifacts["meta"]["viewport"];
  readonly page: string | undefined;
  readonly video: string | null;
  readonly trace: string | null;
  readonly crop: (index: number) => string | undefined;
  /** A finding's box, where any of it lies in the captured viewport. */
  readonly box: (index: number) => Box | undefined;
}

// One snapshot as a section shows it: alone, or as a side of a diff.
interface View {
  readonly key: "p" | "b" | "a";
  readonly label: "Before" | "After" | undefined;
  readonly snapshot: Snapshot;
  readonly shot: Shot | undefined;
}

// `paged` is false for a page image the document leaves out: it is then not encoded either.
const shotOf = (
  held: LoadedSnapshotArtifacts,
  snapshot: Snapshot,
  base: string | undefined,
  paged: boolean,
): Shot => {
  const { meta } = held;

  const source = (name: string | null | undefined, png: Uint8Array | null | undefined) => {
    if (base === undefined) {
      return png === null || png === undefined
        ? undefined
        : `data:image/png;base64,${Base64.encode(png)}`;
    }

    if (name === null || name === undefined) return undefined;

    const path = joined(base, name);

    return path === undefined ? undefined : linkOf(path);
  };

  // A capture numbers its findings as its snapshot does. One kept of another run of the page
  // may number other elements, so a finding is shown only where index and structural subject match.
  const kept = (index: number) => {
    const finding = meta.findings.find((item) => item.index === index);
    const seen = snapshot.observations[index];

    return finding !== undefined && seen !== undefined && sameSubject(finding.subject, seen.subject)
      ? finding
      : undefined;
  };

  const hasViewport = validViewport(meta.viewport);

  return {
    viewport: meta.viewport,
    page: paged ? source(meta.pageImage, held.pagePng) : undefined,
    video: meta.video,
    trace: meta.trace,
    crop: (index) => {
      const finding = kept(index);

      return finding === undefined ? undefined : source(finding.image, held.findingPngs.get(index));
    },
    box: (index) => {
      if (!hasViewport) return undefined;

      const box = kept(index)?.box;

      return box !== undefined &&
        box !== null &&
        Number.isFinite(box.x) &&
        Number.isFinite(box.y) &&
        Number.isFinite(box.width) &&
        Number.isFinite(box.height) &&
        box.width > 0 &&
        box.height > 0 &&
        box.x < meta.viewport.width &&
        box.y < meta.viewport.height &&
        box.x + box.width > 0 &&
        box.y + box.height > 0
        ? box
        : undefined;
    },
  };
};

type Viewer = (
  key: View["key"],
  snapshot: Snapshot,
  label?: View["label"],
  paged?: boolean,
) => View;

// The screenshots of one snapshot, one report or one side of a diff, with the directory their
// images are linked under, or none where the document holds them.
interface Held {
  readonly bundle: ArtifactBundle;
  readonly base: string | undefined;
}

// What the document is drawn from, whichever entry point was called and however its options were
// written: `whole` is a snapshot's or a report's, and a diff reads its two sides. A shape the
// types refuse, one bundle for a diff or two sides for a snapshot, fills the part its document
// does not read and shows no screenshot.
interface Captures {
  readonly whole: Held | undefined;
  readonly before: Held | undefined;
  readonly after: Held | undefined;
}

const uncaptured: Captures = { whole: undefined, before: undefined, after: undefined };

const viewerOf = (captures: Captures): Viewer => {
  const sides = { p: "whole", b: "before", a: "after" } as const;

  return (key, snapshot, label, paged = true) => {
    const held = captures[sides[key]];
    const kept = held?.bundle.get(snapshot.key);

    return {
      key,
      label,
      snapshot,
      shot:
        held === undefined || kept === undefined
          ? undefined
          : shotOf(kept, snapshot, held.base, paged),
    };
  };
};

// What a report's diff does with the two page images of one compared page. `omitted` leaves both
// out. `screenshotOnly` is a page whose files differ and whose findings are all unchanged: the
// counts of changes say nothing of it, so the document names it apart.
interface Pair {
  readonly omitted: boolean;
  readonly screenshotOnly: boolean;
}

interface Pairs {
  readonly screenshots: ScreenshotDiff;
  readonly pages: ReadonlyArray<Pair>;
}

const absent: ArtifactBundle = new Map();

const sameViewport = (
  a: LoadedSnapshotArtifacts["meta"]["viewport"],
  b: LoadedSnapshotArtifacts["meta"]["viewport"],
): boolean => validViewport(a) && validViewport(b) && a.width === b.width && a.height === b.height;

// Whether a diff lists no finding of a page as changed. A decoded diff may hold findings its
// `findings` omits or list ones its sides do not hold, so each side's observations are counted
// against the list: a change that is none pairs one finding of each side.
const settled = ({ before, after, findings }: PageDiff): boolean =>
  findings.every(FindingDiff.guards.Unchanged) &&
  before.observations.length === findings.length &&
  after.observations.length === findings.length;

// What a page's two snapshots say of it, beside what its diff lists. A decoded diff is what its
// file wrote: it may call unchanged two findings that differ, or leave out of its `context` that
// its sides are two addresses. The snapshots are the evidence, as they are for the policy, so
// the page is held to `real`, the diff they give, as well as to its own.
const agreed = (page: PageDiff, real: PageDiff) => ({
  comparable: page.comparable && real.comparable,
  settled: settled(page) && settled(real),
});

// The screenshot files of a report's diff, compared once and before any is encoded. Two page
// images are left out only where they show nothing the document does not say: the same bytes,
// drawn at the same size, of a page with no finding to box on either. A linked image stays,
// since a link adds a path to the document and no bytes.
const pairsOf = (diff: ReportDiff, captures: Captures): Pairs | undefined => {
  const before = captures.before?.bundle;
  const after = captures.after?.bundle;

  if (before === undefined && after === undefined) return undefined;

  const screenshots = diffScreenshots(diff, { before: before ?? absent, after: after ?? absent });
  const embedded = captures.before?.base === undefined && captures.after?.base === undefined;

  // The pairs a report makes of the diff's snapshots, by the snapshot before. A file may pair
  // two that a report does not: two names, or a name and variation that another page of the
  // file has as well. From those snapshots a report has pages added and removed, and no
  // screenshot of one stands for another's.
  const real = new Map(repaired(diff).pages.map((page) => [page.before, page]));

  return {
    screenshots,
    pages: diff.pages.map((page, index) => {
      const status = screenshots.pages[index]?.status;
      const first = before?.get(page.before.key);
      const second = after?.get(page.after.key);

      const pair = real.get(page.before);

      // Neither is said of a pair that was not compared, or that is none.
      if (
        status === undefined ||
        status === "NotCompared" ||
        pair === undefined ||
        pair.after !== page.after
      )
        return { omitted: false, screenshotOnly: false };

      const held = agreed(page, pair);

      return {
        omitted:
          status === "Identical" &&
          embedded &&
          held.comparable &&
          held.settled &&
          page.findings.length === 0 &&
          first !== undefined &&
          second !== undefined &&
          sameViewport(first.meta.viewport, second.meta.viewport),
        screenshotOnly: status === "Differs" && held.settled,
      };
    }),
  };
};

// Findings

interface Place {
  readonly view: View;
  readonly index: number;
}

interface Card {
  readonly id: string;
  readonly number: number;
  readonly status: Status;
  readonly shown: Observation;
  readonly head: Markup;
  readonly lines: ReadonlyArray<Markup>;
  readonly messages: ReadonlyArray<string>;
  readonly scope: "shared" | "own" | undefined;
  readonly places: ReadonlyArray<Place>;
}

type Draft = Omit<Card, "id" | "number">;

// One page's part of the document: a snapshot, or the two sides of a page's diff.
interface Section {
  readonly id: string;
  readonly heading: string;
  readonly name: string;
  readonly variation: string;
  readonly tags: ReadonlyArray<Markup>;
  readonly body: Markup | null;
  /** Said where the screenshots would be. */
  readonly note: string | null;
  readonly views: ReadonlyArray<View>;
  readonly cards: ReadonlyArray<Card>;
  readonly grouped: boolean;
  readonly none: string;
}

const numbered = (section: string, drafts: ReadonlyArray<Draft>): ReadonlyArray<Card> =>
  drafts.map((draft, index) => ({
    ...draft,
    id: `${section}-f${index + 1}`,
    number: index + 1,
  }));

const headOf = (shown: Observation, reason = reasonOf(shown.finding), note?: string): Markup =>
  h`<code class="subject">${subjectOf(shown)}</code> <strong>${reason}</strong>${[
    ...new Set(shown.finding.wcag),
  ]
    .sort()
    .map(
      (criterion) => h` <span class="wcag">WCAG ${criterion}</span>`,
    )}${note === undefined ? null : h` <span class="note">${note}</span>`}`;

const found = (
  view: View,
  status: Status,
  shared?: ReadonlyMap<string, unknown>,
): ReadonlyArray<Draft> =>
  view.snapshot.observations.map((shown, index) => ({
    status,
    shown,
    head: headOf(shown),
    lines: [],
    messages: [shown.finding.message],
    scope: shared === undefined ? undefined : shared.has(recurrenceKey(shown)) ? "shared" : "own",
    places: [{ view, index }],
  }));

const colorOf = (value: Schema.Json | undefined): string | undefined =>
  Predicate.isString(value) && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined;

// A color as the page drew it, beside its name. `colorOf` holds it to six hex digits before it
// is a declaration.
const swatchOf = (name: string, color: string): Markup =>
  h`<span class="swatch"><i style="background:${color}"></i>${name} <code>${color}</code></span>`;

// Every color a finding measured, side by side, and where one lies on another the two together.
const swatchesOf = ({ reason }: Finding): Markup | null => {
  const colors = Object.entries<Schema.Json>(reason).flatMap(([name, value]) => {
    const color = colorOf(value);

    return color === undefined ? [] : [[name, color] as const];
  });

  const ground =
    colors.find(([name]) => name === "surface" || name === "backdrop") ??
    (colors.length > 1 ? colors.find(([name]) => name === "fill") : undefined);

  const mark = colors.find((entry) => entry !== ground);

  return colors.length === 0
    ? null
    : h`<div class="swatches">${colors.map(([name, color]) => swatchOf(name, color))}${
        ground === undefined || mark === undefined
          ? null
          : h`<span class="pair" style="background:${ground[1]};color:${mark[1]}" title="${mark[0]} on ${ground[0]}" aria-hidden="true">Aa</span>`
      }</div>`;
};

// A diff read from a file holds copies of its sides' findings, so each is found in its snapshot
// by what it says, as its schema writes it, and two that say the same in the order they come.
const encodeObservation = Schema.encodeSync(Observation);

const said = (observation: Observation): string => JSON.stringify(encodeObservation(observation));

const placer = (view: View): ((observation: Observation) => ReadonlyArray<Place>) => {
  const free = new Map<string, Array<number>>();

  for (const [index, observation] of view.snapshot.observations.entries()) {
    const key = said(observation);
    free.set(key, [...(free.get(key) ?? []), index]);
  }

  return (observation) => {
    const index = free.get(said(observation))?.shift();

    return index === undefined ? [] : [{ view, index }];
  };
};

const compared = (
  diff: PageDiff,
  before: View,
  after: View,
  shared?: ReadonlySet<string>,
): ReadonlyArray<Draft> => {
  const first = placer(before);
  const second = placer(after);

  const drafts = diff.findings.flatMap((change): ReadonlyArray<Draft> => {
    const places = FindingDiff.match(change, {
      Added: (added) => second(added.after),
      Removed: (removed) => first(removed.before),
      Unchanged: (pair) => [...first(pair.before), ...second(pair.after)],
      Changed: (pair) => [...first(pair.before), ...second(pair.after)],
      Ambiguous: (group) => [...group.before.flatMap(first), ...group.after.flatMap(second)],
    });

    const told = changeOf(change);

    if (told === undefined) {
      return FindingDiff.guards.Unchanged(change)
        ? [
            {
              status: "unchanged",
              shown: change.after,
              head: headOf(change.after),
              lines: [],
              messages: [change.after.finding.message],
              scope: shared === undefined ? undefined : "own",
              places,
            },
          ]
        : [];
    }

    const { shown } = told;

    return [
      {
        status: statusOf[told.kind],
        shown,
        head: FindingDiff.match(change, {
          Added: () => headOf(shown),
          Removed: () => headOf(shown),
          Unchanged: () => headOf(shown),
          Changed: (pair) =>
            pair.before.finding.reason._tag === pair.after.finding.reason._tag
              ? headOf(shown)
              : headOf(shown, `${reasonOf(pair.before.finding)} → ${reasonOf(pair.after.finding)}`),
          Ambiguous: (group) =>
            headOf(
              shown,
              shown.finding._tag,
              `${group.before.length} before and ${group.after.length} after, which nothing pairs without a guess`,
            ),
        }),
        lines: FindingDiff.guards.Changed(change)
          ? change.deltas.map((delta) => {
              const from = colorOf(delta.before);
              const to = colorOf(delta.after);

              return h`<li><code>${deltaOf(change.after.finding, delta)}</code>${
                from === undefined ? null : swatchOf("before", from)
              }${to === undefined ? null : swatchOf("after", to)}</li>`;
            })
          : [],
        // A removed finding has no message in the text: here it says what the page no longer owes.
        messages: told.messages.length === 0 ? [shown.finding.message] : told.messages,
        scope:
          shared === undefined ? undefined : shared.has(sharedChangeKey(told)) ? "shared" : "own",
        places,
      },
    ];
  });

  return changes.flatMap((status) => drafts.filter((draft) => draft.status === status));
};

const boxId = (card: Card, { view, index }: Place): string => `${card.id}-${view.key}${index}`;

// Whether a capture's page image is drawn. A capture of `capture: "findings"` holds boxes and no
// page image, and a report's diff leaves some images out.
const drawn = (shot: Shot | undefined): shot is Shot & { readonly page: string } =>
  shot?.page !== undefined && validViewport(shot.viewport);

const cardOf = (section: Section, card: Card): Markup => {
  const { finding } = card.shown;

  // A link leads to a box, which only a drawn screenshot holds.
  const located = card.places.filter(
    ({ view, index }) => drawn(view.shot) && view.shot.box(index) !== undefined,
  );

  const crops = card.places.flatMap(({ view, index }) => {
    const source = view.shot?.crop(index);

    return source === undefined
      ? []
      : [
          h`<figure class="crop"><img src="${source}" alt="${
            view.label === undefined ? "The" : `${view.label}: the`
          } part of the page the finding is on" loading="lazy">${
            view.label === undefined ? null : h`<figcaption>${view.label}</figcaption>`
          }</figure>`,
        ];
  });

  return h`<li class="card t-${statuses[card.status].tone}" id="${card.id}" tabindex="-1" data-card data-status="${card.status}" data-rule="${finding._tag}" data-page="${section.name}" data-variation="${section.variation}"${
    card.scope === undefined ? null : h` data-scope="${card.scope}"`
  }><div class="head"><span class="num">${card.number}</span>${
    card.status === "finding" ? null : chipOf(card.status)
  } ${card.head}${card.scope === "shared" ? h` <span class="wcag">shared</span>` : null}${
    located.length === 0
      ? null
      : h`<span class="locate">${located.map(
          (place) =>
            h`<a href="#${boxId(card, place)}" data-locate="${card.id}">${
              place.view.label === undefined
                ? "Show on the page"
                : `Show ${place.view.label.toLowerCase()}`
            }</a>`,
        )}</span>`
  }</div><p class="at">${finding.at}${finding.pseudo ?? ""}</p>${
    card.lines.length === 0 ? null : h`<ul class="deltas">${card.lines}</ul>`
  }${card.messages.map((message) => h`<p class="message">${message}</p>`)}${swatchesOf(finding)}${
    crops.length === 0 ? null : h`<div class="crops">${crops}</div>`
  }</li>`;
};

// A snapshot's screenshot with a numbered box over each finding the capture located. A box
// links to its finding and a finding to its box, so the two are followed without the script.
const figureOf = (view: View, cards: ReadonlyArray<Card>): Markup | null => {
  const { shot, label, snapshot } = view;

  if (!drawn(shot)) return null;

  const { width, height } = shot.viewport;
  const radius = Math.max(9, Math.round(width / 90));
  const placed = cards.flatMap((card) => card.places.filter((place) => place.view === view));

  // The largest first, so a box inside another is drawn over it and takes the pointer.
  const boxes = cards
    .flatMap((card) =>
      card.places.flatMap((place) => {
        const box = place.view === view ? shot.box(place.index) : undefined;

        return box === undefined ? [] : [{ card, place, box }];
      }),
    )
    .sort(
      (a, b) =>
        b.box.width * b.box.height - a.box.width * a.box.height || a.card.number - b.card.number,
    );

  const name = snapshotLabel(snapshot);

  return h`<figure class="shot"><div class="frame" style="max-inline-size:${px(width)}px;aspect-ratio:${px(width)}/${px(height)}"><img src="${shot.page}" alt="${
    label === undefined ? "Screenshot" : `Screenshot ${label.toLowerCase()}`
  } of ${name}" loading="lazy"><svg class="boxes" viewBox="0 0 ${px(width)} ${px(height)}" role="group" aria-label="Findings located on the screenshot">${boxes.map(
    ({ card, place, box }) => {
      const x = px(Math.min(Math.max(box.x, radius), Math.max(radius, width - radius)));
      const y = px(Math.min(Math.max(box.y, radius), Math.max(radius, height - radius)));

      return h`<a class="box t-${statuses[card.status].tone}" id="${boxId(card, place)}" href="#${card.id}" data-box="${card.id}" aria-label="Finding ${card.number}: ${subjectOf(card.shown)} ${reasonOf(card.shown.finding)}"><rect x="${px(box.x)}" y="${px(box.y)}" width="${px(box.width)}" height="${px(box.height)}" rx="3"/><circle cx="${x}" cy="${y}" r="${radius}"/><text x="${x}" y="${y}" font-size="${px(radius * 1.15)}" text-anchor="middle" dominant-baseline="central">${card.number}</text></a>`;
    },
  )}</svg></div><figcaption>${label === undefined ? null : h`<b>${label}</b> `}${name}, ${px(width)}×${px(height)}: ${boxes.length} of ${plural(placed.length, "finding")} located</figcaption></figure>`;
};

const mediaOf = ({ shot, label }: View): ReadonlyArray<Markup> =>
  (
    [
      ["Video", shot?.video],
      ["Trace", shot?.trace],
    ] as const
  ).flatMap(([kind, target]) => {
    if (target === null || target === undefined) return [];

    const named = label === undefined ? kind : `${label} ${kind.toLowerCase()}`;
    const link = linkOf(target);

    return [
      link === undefined
        ? h`<span class="badge" title="Not linked: a report links an http or https address or a path">${named}: ${target}</span>`
        : h`<a class="badge" href="${link}" rel="noopener noreferrer">${named}: ${target}</a>`,
    ];
  });

const inspectorOf = ({ views, cards, note }: Section): Markup | null => {
  const figures = views.flatMap((view) => figureOf(view, cards) ?? []);
  const badges = views.flatMap(mediaOf);

  if (figures.length === 0 && badges.length === 0 && note === null) return null;

  // Two sides are one grid: side by side, or one over the other at the opacity the range sets.
  // Each image is in the document once.
  const shots =
    figures.length < 2
      ? h`<div class="sides">${figures}</div>`
      : h`<div class="compare" data-compare data-view="side"><div class="bar js-only"><span class="seg" role="group" aria-label="How the two screenshots are compared"><button type="button" data-view="side" aria-pressed="true">Side by side</button><button type="button" data-view="overlay" aria-pressed="false">Overlay</button></span><label class="mix">Before <input type="range" min="0" max="100" value="50" aria-label="How much of the screenshot after shows over the one before"> After</label></div><div class="sides">${figures}</div></div>`;

  return h`<div class="inspector">${note === null ? null : h`<p class="note">${note}</p>`}${
    figures.length === 0 ? null : shots
  }${badges.length === 0 ? null : h`<p class="badges">${badges}</p>`}</div>`;
};

const listOf = (section: Section, cards: ReadonlyArray<Card>): Markup =>
  h`<ol class="cards">${cards.map((card) => cardOf(section, card))}</ol>`;

const sectionOf = (section: Section): Markup => {
  const { id, cards } = section;

  const list =
    cards.length === 0
      ? h`<p class="note">${section.none}</p>`
      : section.grouped
        ? changes.map((status) => {
            const of = cards.filter((card) => card.status === status);
            const title = `${statuses[status].label} (${of.length})`;

            if (of.length === 0) return null;

            // What did not change is kept, and folded: it is most of a diff and none of its news.
            return status === "unchanged"
              ? h`<details class="group" data-group><summary>${title}</summary>${listOf(section, of)}</details>`
              : h`<div class="group" data-group><h3>${title}</h3>${listOf(section, of)}</div>`;
          })
        : listOf(section, cards);

  return h`<section class="panel page" id="${id}" tabindex="-1" data-section aria-labelledby="${id}-h"><div class="sec"><h2 id="${id}-h">${section.heading}</h2>${section.tags}</div>${section.body}${inspectorOf(section)}${list}</section>`;
};

// Tables

type Cell = string | number | Markup | null;

const table = (
  header: ReadonlyArray<string>,
  body: ReadonlyArray<Markup>,
  label: string,
  kind = "",
): Markup =>
  h`<div class="scroll" role="region" aria-label="${label}" tabindex="0"><table class="${kind}"><thead><tr>${header.map(
    (name) => h`<th scope="col">${name}</th>`,
  )}</tr></thead><tbody>${body}</tbody></table></div>`;

const row = (cells: ReadonlyArray<Cell>): Markup =>
  h`<tr>${cells.map((cell, index) =>
    index === 0
      ? h`<th scope="row">${cell}</th>`
      : h`<td${Predicate.isNumber(cell) ? h` class="n"` : null}>${cell}</td>`,
  )}</tr>`;

const panel = (title: string, body: Markup | null): Markup | null =>
  body === null ? null : h`<section class="panel"><h2>${title}</h2>${body}</section>`;

const linkTo = ({ id, heading }: Section): Markup => h`<a href="#${id}">${heading}</a>`;

const facts = (pairs: ReadonlyArray<readonly [string, string]>): Markup =>
  h`<dl class="facts">${pairs.map(([name, value]) => h`<div><dt>${name}</dt><dd>${value}</dd></div>`)}</dl>`;

const factsOf = (snapshot: Snapshot): Markup =>
  facts([
    ["Page", snapshot.page.where],
    ["Emulated", emulated(snapshot.page)],
    ["Host", snapshot.host],
    ["Statements", statementsOf(snapshot.statements)],
  ]);

const defaults = resolveOptions({});

// The options a run was given, apart from those every run starts with.
const optionsOf = ({ options }: Snapshot): string => {
  const given = Object.entries(options).flatMap(([option, value]) =>
    Equal.equals(value, Object.entries(defaults).find(([key]) => key === option)?.[1])
      ? []
      : [`${option}: ${JSON.stringify(value)}`],
  );

  return given.length === 0 ? "defaults" : given.join("; ");
};

// The values of a column that most of a report's snapshots do not share: where one was measured
// apart from the rest.
const apart = (values: ReadonlyArray<string>): ReadonlySet<string> => {
  const counts = new Map<string, number>();

  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);

  const [most] = [...counts].sort(([, a], [, b]) => b - a);

  return new Set(values.filter((value) => value !== most?.[0]));
};

const coverageTable = (sections: ReadonlyArray<Section>): Markup | null => {
  const measured = sections.flatMap((section) =>
    section.views.map((view) => ({ section, snapshot: view.snapshot })),
  );

  const columns = [
    (snapshot: Snapshot) => snapshot.host,
    optionsOf,
    (snapshot: Snapshot) => statementsOf(snapshot.statements),
  ].map((column) => ({
    column,
    odd: apart(measured.map(({ snapshot }) => column(snapshot))),
  }));

  return measured.length === 0
    ? null
    : table(
        ["Snapshot", "Page", "Emulated", "Host", "Options", "Statements", "Rules not checked"],
        measured.map(({ section, snapshot }) => {
          const gaps = gapsOf(snapshot);

          return h`<tr><th scope="row">${
            sections.length > 1 ? linkTo(section) : snapshotLabel(snapshot)
          }</th><td>${snapshot.page.where}</td><td>${emulated(snapshot.page)}</td>${columns.map(
            ({ column, odd }) => {
              const value = column(snapshot);

              return h`<td${odd.has(value) || value.startsWith("not checked") ? h` class="odd"` : null}>${value}</td>`;
            },
          )}<td${gaps.length === 0 ? null : h` class="odd"`}>${
            gaps.length === 0 ? "none" : gaps.join("; ")
          }</td></tr>`;
        }),
        "How each snapshot was measured",
      );
};

const countsTable = (name: string, counts: Readonly<Record<string, number>>): Markup | null => {
  const rows = ranked(counts);
  const most = Math.max(1, ...rows.map(([, count]) => count));

  return rows.length === 0
    ? null
    : table(
        [name, "Findings", ""],
        rows.map(
          ([key, count]) =>
            h`<tr><th scope="row">${key}</th><td class="n">${count}</td><td class="meter"><i style="inline-size:${px((count / most) * 100)}%"></i></td></tr>`,
        ),
        `Findings by ${name.toLowerCase()}`,
      );
};

const breakdowns = (
  summary: Pick<Snapshot["summary"], "byRule" | "byWcag">,
): ReadonlyArray<Markup | null> => [
  panel("By rule", countsTable("Rule", summary.byRule)),
  panel("By WCAG criterion", countsTable("Criterion", summary.byWcag)),
];

const counted = [
  "added",
  "removed",
  "improved",
  "worsened",
  "differs",
  "unchanged",
  "ambiguous",
] as const satisfies ReadonlyArray<Status>;

const byRuleTable = ({ byRule }: DiffSummary): Markup | null =>
  Object.keys(byRule).length === 0
    ? null
    : table(
        ["Rule", ...counted.map((status) => statuses[status].label)],
        Object.entries(byRule)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([rule, counts]) => row([rule, ...counted.map((status) => counts[status])])),
        "Changes by rule",
      );

const screenshotsDiffer = "screenshot files differ";

// A sign none of the statuses has: `~` is a finding that differs.
const screenshotMark = h`<span class="mark t-warn" aria-hidden="true">▣</span>`;

const screenshotChip = (text: string): Markup =>
  h`<span class="chip t-warn">${screenshotMark} ${text}</span>`;

// One row a page and one column a variation, each cell a link to the page's part of the document.
// A cell counts changes to findings. `screenshotOnly` marks one whose page changed in its
// screenshot files alone, in the cell and in the name a screen reader reads of it.
const matrix = (
  entries: ReadonlyArray<{
    readonly section: Section;
    readonly cell: string;
    readonly tone: Tone;
    readonly screenshotOnly?: boolean | undefined;
  }>,
  label: string,
): Markup | null => {
  const columns = columnsOf(entries.flatMap(({ section }) => section.views[0]?.snapshot ?? []));
  const names = [...new Set(entries.map(({ section }) => section.name))].sort();

  return entries.length === 0
    ? null
    : table(
        ["Page", ...columns],
        names.map(
          (name) =>
            h`<tr><th scope="row">${name}</th>${columns.map(
              (column) =>
                h`<td>${entries.map(({ section, cell, tone, screenshotOnly }) =>
                  section.name === name && section.variation === column
                    ? h`<a class="cell t-${tone}" href="#${section.id}" aria-label="${section.heading}: ${cell}${
                        screenshotOnly === true ? `, ${screenshotsDiffer}` : ""
                      }">${cell}${screenshotOnly === true ? screenshotMark : null}</a> `
                    : null,
                )}</td>`,
            )}</tr>`,
        ),
        label,
        "matrix",
      );
};

// Compatibility

const onOff = (value: boolean): string => (value ? "on" : "off");

// The two sides of a page's diff, a row each way they were measured, with the rows that differ
// marked: what keeps a change from being the page's alone.
const sidesTable = (diff: PageDiff): Markup => {
  const { before, after } = diff;
  const unread = incompatibilities(diff).some(([what]) => what === "statements");

  const side = (name: string, first: string, second: string, differs = first !== second) =>
    h`<tr${differs ? h` class="mismatch"` : null}><th scope="row">${name}</th><td>${first}</td><td>${second}</td><td>${
      differs ? h`<span class="chip t-warn">differs</span>` : null
    }</td></tr>`;

  const group = (name: string) =>
    h`<tr class="band"><th scope="colgroup" colspan="4">${name}</th></tr>`;

  return table(
    ["", "Before", "After", ""],
    [
      side("Snapshot", snapshotLabel(before), snapshotLabel(after), false),
      group("Context"),
      side("Page", before.page.where, after.page.where),
      side("Scheme", before.page.scheme, after.page.scheme),
      side("Reduced motion", onOff(before.page.reducedMotion), onOff(after.page.reducedMotion)),
      side("Forced colors", onOff(before.page.forcedColors), onOff(after.page.forcedColors)),
      side("Pointer", before.page.pointer, after.page.pointer),
      side("Width", `${before.page.width}px`, `${after.page.width}px`),
      side("Host", before.host, after.host),
      group("Options"),
      ...Object.keys(defaults).map((option) => {
        const of = ({ options }: Snapshot) =>
          JSON.stringify(Object.entries(options).find(([key]) => key === option)?.[1]) ?? "";

        return side(option, of(before), of(after));
      }),
      group("Coverage"),
      ...RuleName.literals.map((rule) => {
        const of = ({ coverage }: Snapshot) => {
          const entry = coverage.find((each) => each.rule === rule);

          return entry === undefined ? "missing" : coverageOf(entry);
        };

        return side(rule, of(before), of(after));
      }),
      side("Statements", statementsOf(before.statements), statementsOf(after.statements), unread),
      group("Findings"),
      side(
        "Accounted for",
        conservation(diff.summary, "before"),
        conservation(diff.summary, "after"),
        false,
      ),
    ],
    "How the two sides were measured",
  );
};

const compatibilityOf = (diff: PageDiff, open: boolean): Markup => {
  const issues = incompatibilities(diff);

  return h`${
    issues.length === 0
      ? h`<p class="note">Both sides were measured alike.</p>`
      : h`<ul class="issues">${issues.map(([what, change]) => h`<li><span class="chip t-warn">${what}</span> ${change}</li>`)}</ul>`
  }<details${open ? h` open` : null}><summary>How the two sides were measured</summary>${sidesTable(diff)}</details>`;
};

// Documents

interface Verdict {
  readonly tone: Tone;
  readonly text: string;
}

interface Kpi {
  readonly name: string;
  readonly value: string | number;
  readonly tone?: Tone | undefined;
}

interface Document {
  readonly kind: string;
  readonly title: string;
  readonly lede: string;
  readonly verdict: Verdict;
  /** Said beside the verdict, which counts findings alone. */
  readonly beside?: string | undefined;
  readonly kpis: ReadonlyArray<Kpi>;
  readonly overview: ReadonlyArray<Markup | null>;
  readonly sections: ReadonlyArray<Section>;
}

const toned = (count: number, tone: Tone): Kpi["tone"] => (count === 0 ? undefined : tone);

const summaryKpis = (summary: DiffSummary): ReadonlyArray<Kpi> =>
  changes.map((status) => ({
    name: statuses[status].label,
    value: summary[status],
    tone: toned(summary[status], statuses[status].tone),
  }));

const passed = (snapshot: Snapshot): boolean =>
  snapshot.unchecked === null && snapshot.coverage.some(RuleCoverage.guards.Checked);

const snapshotDocument = (snapshot: Snapshot, viewer: Viewer): Document => {
  const { summary } = snapshot;
  const view = viewer("p", snapshot);
  const checked = snapshot.coverage.filter(RuleCoverage.guards.Checked).length;

  return {
    kind: "Audit snapshot",
    title: `Audit snapshot: ${snapshotLabel(snapshot)}`,
    lede: `${snapshot.page.where} (${emulated(snapshot.page)}), ${snapshot.host} host`,
    verdict:
      summary.findings > 0
        ? { tone: "bad", text: plural(summary.findings, "finding") }
        : passed(snapshot)
          ? { tone: "good", text: "Passed" }
          : { tone: "warn", text: "Not fully checked" },
    kpis: [
      { name: "Findings", value: summary.findings, tone: toned(summary.findings, "bad") },
      { name: "Subjects", value: Object.keys(summary.bySubject).length },
      {
        name: "Rules checked",
        value: `${checked} of ${snapshot.coverage.length}`,
        tone: checked === 0 ? "warn" : undefined,
      },
      {
        name: "Statements",
        value: snapshot.unchecked === null ? "read" : "not checked",
        tone: snapshot.unchecked === null ? undefined : "warn",
      },
    ],
    overview: [
      h`<div class="two">${panel(
        "Coverage",
        table(
          ["Rule", "Coverage", "Findings"],
          snapshot.coverage.map(
            (entry) =>
              h`<tr><th scope="row">${entry.rule}</th><td${
                RuleCoverage.guards.Unchecked(entry) ? h` class="odd"` : null
              }>${coverageOf(entry)}</td><td class="n">${summary.byRule[entry.rule] ?? 0}</td></tr>`,
          ),
          "What each rule checked",
        ),
      )}${panel("By WCAG criterion", countsTable("Criterion", summary.byWcag))}</div>`,
      panel(
        "Options",
        facts(
          Object.entries(snapshot.options).map(([option, value]) => [
            option,
            JSON.stringify(value),
          ]),
        ),
      ),
    ],
    sections: [
      {
        id: "s0",
        heading: "Findings",
        name: snapshot.name,
        variation: variationKey(snapshot.page),
        tags: [],
        body: null,
        note: null,
        views: [view],
        cards: numbered("s0", found(view, "finding")),
        grouped: false,
        none: "No findings.",
      },
    ],
  };
};

const snapshotSection = (
  id: string,
  view: View,
  status: Status,
  tags: ReadonlyArray<Markup>,
  shared?: ReadonlyMap<string, unknown>,
): Section => ({
  id,
  heading: snapshotLabel(view.snapshot),
  name: view.snapshot.name,
  variation: variationKey(view.snapshot.page),
  tags,
  body: factsOf(view.snapshot),
  note: null,
  views: [view],
  cards: numbered(id, found(view, status, shared)),
  grouped: false,
  none: "No findings.",
});

const own = (cards: ReadonlyArray<Card>): number =>
  cards.filter((card) => card.scope === "own" && card.status !== "unchanged").length;

const reportDocument = (report: Report, viewer: Viewer): Document => {
  const { summary } = report;
  const shared = sharedBy(report.snapshots);

  const sections = report.snapshots.map((snapshot, index) =>
    snapshotSection(`s${index}`, viewer("p", snapshot), "finding", [], shared),
  );

  const byKey = new Map(
    sections.flatMap((section) =>
      section.views.map((view) => [snapshotKey(view.snapshot), section] as const),
    ),
  );

  return {
    kind: "Audit report",
    title: "Audit report",
    lede: `${plural(summary.pages, "snapshot")} of ${plural(Object.keys(summary.byPage).length, "page")}, ${plural(summary.findings, "finding")}`,
    verdict:
      summary.findings > 0
        ? { tone: "bad", text: plural(summary.findings, "finding") }
        : summary.passed === summary.pages
          ? { tone: "good", text: "Passed" }
          : { tone: "warn", text: "Not fully checked" },
    kpis: [
      { name: "Snapshots", value: summary.pages },
      { name: "Pages", value: Object.keys(summary.byPage).length },
      { name: "Findings", value: summary.findings, tone: toned(summary.findings, "bad") },
      {
        name: "Passed",
        value: `${summary.passed} of ${summary.pages}`,
        tone: summary.passed === summary.pages ? toned(summary.pages, "good") : undefined,
      },
      { name: "Shared groups", value: shared.size },
      {
        name: "Statements not checked",
        value: summary.unchecked,
        tone: toned(summary.unchecked, "warn"),
      },
    ],
    overview: [
      panel(
        "Findings by page and variation",
        matrix(
          sections.map((section) => ({
            section,
            cell: String(section.cards.length),
            tone: section.cards.length === 0 ? "good" : "bad",
          })),
          "Findings by page and variation",
        ),
      ),
      shared.size === 0
        ? null
        : h`<div class="two">${panel(
            "Shared across pages",
            h`<p class="note">Fix each once, in what the pages share.</p>${table(
              ["Subject", "Rule", "Findings", "Pages", "Snapshots"],
              summary.shared.map((group) =>
                row([
                  h`<code>${subjectLabel(group.subject)}${group.pseudo ?? ""}</code>`,
                  group.rule,
                  group.count,
                  group.pages.length,
                  h`${group.snapshots.map((key) => {
                    const section = byKey.get(key);

                    return h`${section === undefined ? key : linkTo(section)} `;
                  })}`,
                ]),
              ),
              "Findings two or more snapshots share",
            )}`,
          )}${panel(
            "Page-specific findings",
            table(
              ["Snapshot", "Findings of its own"],
              sections.map((section) => row([linkTo(section), own(section.cards)])),
              "Findings no other snapshot repeats",
            ),
          )}</div>`,
      h`<div class="two">${breakdowns(summary)}</div>`,
      panel("Coverage", coverageTable(sections)),
    ],
    sections,
  };
};

const diffVerdict = (summary: DiffSummary, comparable: boolean, grew = false): Verdict => {
  if (grew || summary.added + summary.worsened > 0) return { tone: "bad", text: "Regressed" };

  if (summary.differs + summary.ambiguous > 0) return { tone: "warn", text: "Unclear changes" };

  if (!comparable) return { tone: "warn", text: "Not comparable" };

  return summary.improved + summary.removed > 0
    ? { tone: "good", text: "Improved" }
    : { tone: "quiet", text: "No finding changes" };
};

const comparableKpi = (comparable: boolean): Kpi => ({
  name: "Comparable",
  value: comparable ? "yes" : "no",
  tone: comparable ? undefined : "warn",
});

const diffSection = (
  id: string,
  diff: PageDiff,
  viewer: Viewer,
  heading: string,
  body: Markup | null,
  shared?: ReadonlySet<string>,
  pair?: Pair,
): Section => {
  const paged = pair?.omitted !== true;
  const before = viewer("b", diff.before, "Before", paged);
  const after = viewer("a", diff.after, "After", paged);

  return {
    id,
    heading,
    name: diff.before.name,
    variation: variationKey(diff.before.page),
    tags: [
      ...(diff.comparable ? [] : [h`<span class="chip t-warn">not comparable</span>`]),
      ...(pair?.screenshotOnly === true ? [screenshotChip(screenshotsDiffer)] : []),
    ],
    body,
    note: paged ? null : "Screenshot files identical on both sides, not shown",
    views: [before, after],
    cards: numbered(id, compared(diff, before, after, shared)),
    grouped: true,
    none: "No findings on either side.",
  };
};

const pageDiffDocument = (diff: PageDiff, viewer: Viewer): Document => ({
  kind: "Audit diff",
  title: `Audit diff: ${diffTitle(diff)}`,
  lede: isCrossPage(diff)
    ? `${diff.before.page.where} → ${diff.after.page.where}`
    : `${diff.before.page.where} (${emulated(diff.before.page)}), ${diff.before.host} host`,
  verdict: diffVerdict(diff.summary, diff.comparable),
  kpis: [...summaryKpis(diff.summary), comparableKpi(diff.comparable)],
  overview: [
    panel("Compatibility", compatibilityOf(diff, !diff.comparable)),
    panel("By rule", byRuleTable(diff.summary)),
  ],
  sections: [diffSection("s0", diff, viewer, "Changes", null)],
});

const reportDiffDocument = (
  diff: ReportDiff,
  viewer: Viewer,
  pairs: Pairs | undefined,
): Document => {
  const { summary } = diff;
  const alike = sharedChanges(diff);
  const shared = new Set(alike.map(({ key }) => key));

  const pages = diff.pages.map((page, index) =>
    diffSection(
      `s${index}`,
      page,
      viewer,
      diffTitle(page),
      compatibilityOf(page, false),
      shared.size === 0 ? undefined : shared,
      pairs?.pages[index],
    ),
  );

  const screenshotOnly = pages.filter((_, index) => pairs?.pages[index]?.screenshotOnly === true);

  const listed = (
    snapshots: ReadonlyArray<Snapshot>,
    from: number,
    key: "a" | "b",
    status: "added" | "removed",
  ) =>
    snapshots.map((snapshot, index) =>
      snapshotSection(`s${from + index}`, viewer(key, snapshot), status, [
        h`<span class="chip t-${status === "added" ? "bad" : "quiet"}">page ${status}</span>`,
      ]),
    );

  const added = listed(diff.added, pages.length, "a", "added");
  const removed = listed(diff.removed, pages.length + added.length, "b", "removed");

  return {
    kind: "Audit diff",
    title: "Audit diff",
    lede: reportDiffHead(diff),
    verdict: diffVerdict(
      summary,
      diff.comparable,
      diff.added.some(({ observations }) => observations.length > 0),
    ),
    beside:
      pairs === undefined
        ? undefined
        : `Screenshot files: ${screenshotCounts(pairs.screenshots.summary)}`,
    kpis: [
      ...summaryKpis(summary),
      { name: "Pages compared", value: diff.pages.length },
      { name: "Pages added", value: diff.added.length, tone: toned(diff.added.length, "warn") },
      {
        name: "Pages removed",
        value: diff.removed.length,
        tone: toned(diff.removed.length, "warn"),
      },
      comparableKpi(diff.comparable),
    ],
    overview: [
      panel(
        "Finding changes by page and variation",
        h`${matrix(
          [
            ...pages.map((section, index) => {
              const page = diff.pages[index];

              return {
                section,
                cell: page === undefined ? "=" : cellOf(page.summary),
                tone: page === undefined ? "quiet" : toneOf(page.summary),
                screenshotOnly: pairs?.pages[index]?.screenshotOnly,
              };
            }),
            ...added.map((section) => ({ section, cell: "added", tone: "bad" as const })),
            ...removed.map((section) => ({ section, cell: "removed", tone: "quiet" as const })),
          ],
          "Finding changes by page and variation",
        )}<p class="legend">${changes.map((status) => chipOf(status))}${
          screenshotOnly.length === 0 ? null : screenshotChip("Screenshot files differ")
        }</p>`,
      ),
      screenshotOnly.length === 0
        ? null
        : panel(
            "Screenshot files differ with no finding change",
            h`<ul class="links">${screenshotOnly.map((section) => h`<li>${linkTo(section)}</li>`)}</ul>`,
          ),
      shared.size === 0
        ? null
        : h`<div class="two">${panel(
            "Shared across pages",
            table(
              ["Change", "Finding", "Pages"],
              alike.map(({ kind, head, pages: names }) =>
                row([chipOf(statusOf[kind]), h`<code>${head}</code>`, names.join(", ")]),
              ),
              "Changes alike in two or more pages",
            ),
          )}${panel(
            "Page-specific changes",
            table(
              ["Page", "Changes of its own"],
              pages.map((section) => row([linkTo(section), own(section.cards)])),
              "Changes no other page repeats",
            ),
          )}</div>`,
      panel("By rule", byRuleTable(summary)),
      panel(
        "Compatibility",
        h`${diff.comparable ? null : h`<p class="note">Not comparable: ${unalike(diff)}.</p>`}${
          pages.length === 0
            ? null
            : table(
                ["Page", "Comparable", "Differences"],
                pages.map((section, index) => {
                  const page = diff.pages[index];
                  const issues = page === undefined ? [] : incompatibilities(page);

                  return h`<tr${issues.length === 0 ? null : h` class="mismatch"`}><th scope="row">${linkTo(section)}</th><td>${
                    page?.comparable === true ? "yes" : "no"
                  }</td><td>${issues.map(([what, change]) => `${what} ${change}`).join("; ")}</td></tr>`;
                }),
                "Whether each page's two sides were measured alike",
              )
        }`,
      ),
    ],
    sections: [...pages, ...added, ...removed],
  };
};

// The bar that filters the findings: by status, by what a report's pages share, by rule, page
// and variation, and by text. A control is left out where it would have one choice.
const filtersOf = (sections: ReadonlyArray<Section>): Markup | null => {
  const cards = sections.flatMap((section) => section.cards);

  const select = (name: string, filter: string, values: ReadonlyArray<string>) =>
    values.length < 2
      ? null
      : h`<select data-filter="${filter}" aria-label="${name}"><option value="">${name}: all</option>${values.map(
          (value) => h`<option value="${value}">${value}</option>`,
        )}</select>`;

  const present = changes.filter((status) => cards.some((card) => card.status === status));

  return cards.length === 0
    ? null
    : h`<div class="filters js-only" role="search" aria-label="Filter the findings"><input type="search" data-search placeholder="Search findings" aria-label="Search findings">${
        present.length === 0
          ? null
          : h`<span class="chips" role="group" aria-label="Status">${present.map((status) => {
              const { label, mark, tone } = statuses[status];

              return h`<button type="button" class="chip t-${tone}" data-chip="status" value="${status}" aria-pressed="true"><span aria-hidden="true">${mark}</span> ${label}</button>`;
            })}</span>`
      }${
        cards.some((card) => card.scope === "shared")
          ? h`<span class="chips" role="group" aria-label="Shared across pages or a page's own">${(
              [
                ["shared", "Shared"],
                ["own", "Page-specific"],
              ] as const
            ).map(
              ([scope, label]) =>
                h`<button type="button" class="chip t-quiet" data-chip="scope" value="${scope}" aria-pressed="true">${label}</button>`,
            )}</span>`
          : null
      }${select("Rule", "rule", [...new Set(cards.map((card) => card.shown.finding._tag))].sort())}${select(
        "Page",
        "page",
        [...new Set(sections.map((section) => section.name))].sort(),
      )}${select(
        "Variation",
        "variation",
        columnsOf(sections.flatMap((section) => section.views[0]?.snapshot ?? [])),
      )}<output class="count" data-count>${cards.length} shown</output><button type="button" class="ghost" data-reset>Reset</button></div>`;
};

const dark =
  "--bg:#0d1117;--panel:#161b22;--sunk:#21262d;--ink:#e6edf3;--muted:#9da7b3;--line:#30363d;--accent:#8ab4ff;--bad:#ff9a8f;--bad-bg:#3b1613;--warn:#f0c15a;--warn-bg:#35280a;--good:#6fdd9b;--good-bg:#0f2f1d;--odd:#c8adff;--odd-bg:#281b45;--quiet:#b1bac4;--quiet-bg:#262c36;--shadow:0 0 0 1px rgb(0 0 0/.2)";

const style = `
:root{color-scheme:light dark;--bg:#f4f5f7;--panel:#fff;--sunk:#eef0f3;--ink:#14181f;--muted:#566070;--line:#d8dde4;--accent:#2a52d6;--bad:#b3261e;--bad-bg:#fdeceb;--warn:#7a4f00;--warn-bg:#fff3d6;--good:#0a6635;--good-bg:#e3f5e9;--odd:#5b34b8;--odd-bg:#efe9fc;--quiet:#4a5362;--quiet-bg:#e8ebef;--shadow:0 1px 2px rgb(16 24 40/.06),0 1px 3px rgb(16 24 40/.08);--sans:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${dark}}}
:root[data-theme=dark]{color-scheme:dark;${dark}}
:root[data-theme=light]{color-scheme:light}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 var(--sans)}
[hidden]{display:none!important}
html:not(.js) .js-only{display:none}
a{color:var(--accent);text-underline-offset:2px}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}
code{font:.92em var(--mono);overflow-wrap:anywhere}
button,input,select{font:inherit;color:inherit}
button{cursor:pointer}
h1{margin:2px 0 0;font-size:1.7rem;line-height:1.2;letter-spacing:-.015em;overflow-wrap:anywhere}
h2{margin:0;font-size:1.1rem;line-height:1.3;overflow-wrap:anywhere}
h3{margin:0 0 8px;font-size:.95rem}
p{margin:0}
.wrap{display:grid;gap:18px;max-inline-size:1200px;margin:0 auto;padding:28px 20px 72px}
.wrap>*{min-inline-size:0}
.top{display:flex;flex-wrap:wrap;gap:14px 20px;align-items:flex-start;justify-content:space-between}
.top>div{min-inline-size:0}
.eyebrow{color:var(--muted);font-size:.74rem;font-weight:650;letter-spacing:.08em;text-transform:uppercase}
.lede{margin-block-start:6px;color:var(--muted);overflow-wrap:anywhere}
.aside{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.t-bad{--tone:var(--bad);--tone-bg:var(--bad-bg)}
.t-warn{--tone:var(--warn);--tone-bg:var(--warn-bg)}
.t-good{--tone:var(--good);--tone-bg:var(--good-bg)}
.t-odd{--tone:var(--odd);--tone-bg:var(--odd-bg)}
.t-quiet{--tone:var(--quiet);--tone-bg:var(--quiet-bg)}
.verdict{display:inline-flex;align-items:center;gap:8px;padding:7px 16px;border:1px solid color-mix(in srgb,var(--tone) 40%,transparent);border-radius:999px;background:var(--tone-bg);color:var(--tone);font-weight:650}
.verdict::before{content:"";inline-size:9px;block-size:9px;border-radius:50%;background:currentColor}
.ghost{min-block-size:34px;padding:5px 12px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}
.ghost[aria-pressed=true]{border-color:var(--accent);color:var(--accent)}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:12px;margin:0}
.kpi{display:flex;flex-direction:column-reverse;justify-content:flex-end;gap:2px;padding:12px 14px;border:1px solid var(--line);border-inline-start:4px solid var(--tone,var(--line));border-radius:12px;background:var(--panel);box-shadow:var(--shadow)}
.kpi dt{color:var(--muted);font-size:.8rem}
.kpi dd{margin:0;color:var(--tone,var(--ink));font-size:1.55rem;font-weight:650;line-height:1.2;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.kpi dd.words{font-size:1.05rem;line-height:1.75}
.panel{display:grid;gap:12px;align-content:start;min-inline-size:0;padding:18px 20px;border:1px solid var(--line);border-radius:14px;background:var(--panel);box-shadow:var(--shadow)}
.panel>*{min-inline-size:0}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:18px}
.page{scroll-margin-block-start:84px}
.page:target{outline:2px solid var(--accent);outline-offset:2px}
.sec{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
.note{color:var(--muted);font-size:.88rem}
.scroll{overflow-x:auto}
table{inline-size:100%;border-collapse:collapse;font-size:.9rem}
th,td{padding:7px 10px;border-block-end:1px solid var(--line);text-align:start;vertical-align:top;overflow-wrap:anywhere}
th{font-weight:600;overflow-wrap:break-word}
thead th{color:var(--muted);font-size:.74rem;letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}
tbody tr:last-child>*{border-block-end:0}
td.n{text-align:end;font-variant-numeric:tabular-nums}
td.odd,tr.mismatch>*{background:var(--warn-bg)}
td.odd{color:var(--warn);font-weight:600}
tr.mismatch>th{box-shadow:inset 3px 0 var(--warn)}
tr.band>th{background:var(--sunk);color:var(--muted);font-size:.74rem;letter-spacing:.05em;text-transform:uppercase}
td.meter{inline-size:40%;vertical-align:middle}
td.meter i{display:block;min-inline-size:2px;block-size:8px;border-radius:4px;background:var(--accent)}
.matrix th,.matrix td{white-space:nowrap}
.cell{display:inline-flex;justify-content:center;min-inline-size:2.6em;padding:2px 10px;border:1px solid color-mix(in srgb,var(--tone) 35%,transparent);border-radius:999px;background:var(--tone-bg);color:var(--tone);font-weight:650;font-variant-numeric:tabular-nums;text-decoration:none}
.cell:hover{text-decoration:underline}
.mark{color:var(--tone)}
.cell .mark{margin-inline-start:6px}
.links{display:flex;flex-wrap:wrap;gap:4px 18px;margin:0;padding:0;list-style:none;font-size:.9rem}
.tally{color:var(--muted);font-size:.88rem}
.chip{display:inline-flex;align-items:center;gap:5px;padding:1px 9px;border:1px solid transparent;border-radius:999px;background:var(--tone-bg);color:var(--tone);font-size:.8rem;font-weight:650;white-space:nowrap}
.legend,.badges{display:flex;flex-wrap:wrap;gap:6px 8px}
.filters{position:sticky;inset-block-start:8px;z-index:5;display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;padding:10px 14px;border:1px solid var(--line);border-radius:14px;background:color-mix(in srgb,var(--panel) 90%,transparent);box-shadow:var(--shadow);backdrop-filter:blur(10px)}
.filters input,.filters select{min-block-size:34px;padding:5px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg)}
.filters input{flex:1 1 200px;min-inline-size:140px}
.filters select{max-inline-size:220px}
.chips{display:flex;flex-wrap:wrap;gap:6px}
button.chip{min-block-size:28px;border-color:color-mix(in srgb,var(--tone) 45%,transparent)}
button.chip[aria-pressed=false]{border-color:var(--line);background:transparent;color:var(--muted);text-decoration:line-through}
.count{margin-inline-start:auto;color:var(--muted);font-size:.85rem;font-variant-numeric:tabular-nums}
.facts{display:flex;flex-wrap:wrap;gap:4px 20px;margin:0;font-size:.88rem}
.facts div{display:flex;gap:6px;min-inline-size:0}
.facts dt{color:var(--muted);white-space:nowrap}
.facts dd{margin:0;overflow-wrap:anywhere}
.issues{display:grid;gap:6px;margin:0;padding:0;list-style:none;overflow-wrap:anywhere}
details>summary{color:var(--muted);font-size:.9rem;font-weight:600;cursor:pointer}
details[open]>summary{margin-block-end:10px}
.group{display:grid;gap:0}
.cards{display:grid;gap:10px;margin:0;padding:0;list-style:none}
.card{display:grid;gap:8px;min-inline-size:0;padding:12px 14px;border:1px solid var(--line);border-inline-start:4px solid var(--tone);border-radius:10px;background:var(--panel);scroll-margin-block-start:84px}
.card>*{min-inline-size:0}
.card.is-active,.card:target{border-color:var(--accent);outline:2px solid var(--accent);outline-offset:1px;background:color-mix(in srgb,var(--accent) 7%,var(--panel))}
.head{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}
.num{display:inline-grid;place-items:center;min-inline-size:24px;block-size:24px;padding:0 6px;border-radius:999px;background:var(--tone);color:var(--panel);font-size:.78rem;font-weight:700;font-variant-numeric:tabular-nums}
.subject{padding:1px 6px;border-radius:6px;background:var(--sunk)}
.wcag{padding:0 6px;border:1px solid var(--line);border-radius:6px;color:var(--muted);font-size:.76rem;white-space:nowrap}
.locate{display:inline-flex;gap:10px;margin-inline-start:auto;font-size:.84rem;white-space:nowrap}
.at{color:var(--muted);font:.82rem var(--mono);overflow-wrap:anywhere}
.message{overflow-wrap:anywhere}
.deltas{display:grid;gap:6px;margin:0;padding:0;list-style:none}
.deltas li{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.deltas code{padding:2px 7px;border-radius:6px;background:var(--sunk)}
.swatches{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.swatch{display:inline-flex;align-items:center;gap:6px;padding:2px 8px 2px 3px;border:1px solid var(--line);border-radius:8px;font-size:.8rem}
.swatch i{inline-size:20px;block-size:20px;border:1px solid color-mix(in srgb,var(--ink) 30%,transparent);border-radius:5px;forced-color-adjust:none}
.pair{display:inline-grid;place-items:center;inline-size:46px;block-size:28px;border:2px solid currentColor;border-radius:6px;font-size:.85rem;font-weight:700;forced-color-adjust:none}
.crops{display:flex;flex-wrap:wrap;gap:10px}
figure{margin:0}
figcaption{margin-block-start:4px;color:var(--muted);font-size:.8rem;overflow-wrap:anywhere}
.crop img{display:block;max-inline-size:min(100%,360px);max-block-size:200px;border:1px solid var(--line);border-radius:6px;background:var(--sunk)}
.inspector{display:grid;gap:10px}
.inspector>*{min-inline-size:0}
.sides{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px;align-items:start}
.shot{min-inline-size:0}
.frame{position:relative;inline-size:100%;overflow:hidden;border:1px solid var(--line);border-radius:8px;background:var(--sunk)}
.frame img{display:block;inline-size:100%;block-size:100%}
.boxes{position:absolute;inset:0;inline-size:100%;block-size:100%;filter:drop-shadow(0 0 1px rgb(255 255 255/.9))}
.box{--tone:#c62828;outline:none;cursor:pointer}
.box.t-warn{--tone:#9a6700}
.box.t-good{--tone:#1a7f37}
.box.t-odd{--tone:#6f42c1}
.box.t-quiet{--tone:#57606a}
.box rect{fill:var(--tone);fill-opacity:.1;stroke:var(--tone);stroke-width:2;vector-effect:non-scaling-stroke}
.box circle{fill:var(--tone);stroke:#fff;stroke-width:1.5;vector-effect:non-scaling-stroke}
.box text{fill:#fff;font-family:var(--sans);font-weight:700}
.box:hover rect,.box:focus-visible rect,.box.is-active rect,.box:target rect{fill-opacity:.3;stroke-width:5}
.box.is-dim{opacity:.18;pointer-events:none}
.bar{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;margin-block-end:10px}
.seg{display:inline-flex;overflow:hidden;border:1px solid var(--line);border-radius:8px}
.seg button{min-block-size:32px;padding:4px 12px;border:0;background:transparent}
.seg button[aria-pressed=true]{background:var(--accent);color:var(--panel)}
.seg button:focus-visible{outline-offset:-2px}
.mix{display:none;gap:8px;align-items:center;color:var(--muted);font-size:.85rem}
.mix input{inline-size:min(260px,50vw)}
.compare[data-view=overlay] .mix{display:inline-flex}
.compare[data-view=overlay] .sides{grid-template-columns:minmax(0,1fr)}
.compare[data-view=overlay] .shot{grid-area:1/1}
.compare[data-view=overlay] .shot+.shot{opacity:var(--mix,.5)}
.compare[data-view=overlay] figcaption{display:none}
.badge{display:inline-flex;padding:3px 10px;border:1px solid var(--line);border-radius:8px;background:var(--sunk);color:inherit;font-size:.82rem;overflow-wrap:anywhere}
a.badge{color:var(--accent)}
.foot{color:var(--muted);font-size:.8rem}
@media print{.filters,.aside .ghost,.bar{display:none}.panel,.kpi{box-shadow:none}}
`;

// Changes nothing a reader cannot see without it. It reads the document it is in and no data of
// a page: a filter compares what an element's attributes hold. `scriptPolicy` holds its hash,
// which test/audit-html.test.ts holds to this text.
const script = `
(() => {
  const root = document.documentElement;
  const all = (selector, from = document) => [...from.querySelectorAll(selector)];
  root.classList.add("js");

  const stored = "strict-css-audit-theme";
  const prefersDark = matchMedia("(prefers-color-scheme: dark)");
  const theme = () => root.dataset.theme ?? (prefersDark.matches ? "dark" : "light");
  const toggle = document.querySelector("[data-theme-toggle]");
  const kept = (() => { try { return localStorage.getItem(stored); } catch { return null; } })();
  if (kept === "light" || kept === "dark") root.dataset.theme = kept;
  toggle.setAttribute("aria-pressed", String(theme() === "dark"));
  toggle.addEventListener("click", () => {
    root.dataset.theme = theme() === "dark" ? "light" : "dark";
    toggle.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
    try { localStorage.setItem(stored, root.dataset.theme); } catch {}
  });

  const cards = all("[data-card]");
  const boxes = all("[data-box]");
  const search = document.querySelector("[data-search]");
  const selects = all("select[data-filter]");
  const chips = all("button[data-chip]");
  const count = document.querySelector("[data-count]");
  const pressed = (button) => button.getAttribute("aria-pressed") !== "false";
  const apply = () => {
    const text = search ? search.value.trim().toLowerCase() : "";
    const off = new Set(chips.filter((chip) => !pressed(chip)).map((chip) => chip.dataset.chip + ":" + chip.value));
    const active = text !== "" || off.size > 0 || selects.some((select) => select.value !== "");
    let shown = 0;
    for (const card of cards) {
      const data = card.dataset;
      const keep =
        !off.has("status:" + data.status) &&
        !off.has("scope:" + data.scope) &&
        selects.every((select) => select.value === "" || data[select.dataset.filter] === select.value) &&
        (text === "" || card.textContent.toLowerCase().includes(text));
      card.hidden = !keep;
      if (keep) shown += 1;
    }
    for (const group of all("[data-group]")) group.hidden = group.querySelector("[data-card]:not([hidden])") === null;
    for (const section of all("[data-section]")) section.hidden = active && section.querySelector("[data-card]:not([hidden])") === null;
    for (const box of boxes) box.classList.toggle("is-dim", document.getElementById(box.dataset.box)?.hidden === true);
    if (count) count.textContent = shown === cards.length ? cards.length + " shown" : shown + " of " + cards.length + " shown";
  };
  const reset = () => {
    if (search) search.value = "";
    for (const select of selects) select.value = "";
    for (const chip of chips) chip.setAttribute("aria-pressed", "true");
    apply();
  };
  search?.addEventListener("input", apply);
  for (const select of selects) select.addEventListener("change", apply);
  for (const chip of chips) chip.addEventListener("click", () => { chip.setAttribute("aria-pressed", String(!pressed(chip))); apply(); });
  document.querySelector("[data-reset]")?.addEventListener("click", reset);

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const mark = (card) => {
    for (const lit of all(".is-active")) lit.classList.remove("is-active");
    if (card === undefined) return;
    document.getElementById(card)?.classList.add("is-active");
    for (const box of boxes) if (box.dataset.box === card) box.classList.add("is-active");
  };
  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a[href^='#']") : null;
    const target = link ? document.getElementById(link.getAttribute("href").slice(1)) : null;
    if (!link || !target) return;
    event.preventDefault();
    if (target.closest("[hidden]")) reset();
    for (let fold = target.closest("details"); fold; fold = fold.parentElement?.closest("details")) fold.open = true;
    mark(link.dataset.box ?? link.dataset.locate);
    target.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
    target.focus({ preventScroll: true });
  });

  for (const compare of all("[data-compare]")) {
    const range = compare.querySelector("input[type=range]");
    const views = all("button[data-view]", compare);
    const mix = () => compare.style.setProperty("--mix", String(Number(range.value) / 100));
    range.addEventListener("input", mix);
    mix();
    for (const button of views) button.addEventListener("click", () => {
      compare.dataset.view = button.dataset.view;
      for (const other of views) other.setAttribute("aria-pressed", String(other === button));
    });
  }

  apply();
})();
`;

// The one script the document's policy runs, by the SHA-256 of its text. With no
// 'unsafe-inline' beside it an inline handler, a `javascript:` address and any other script do
// not run.
const scriptPolicy = "sha256-Ft6XYxLAM8ZXOoLnVqLgKN65LnSJoq5MWD33aUTPgxY=";

const documentOf = (
  { kind, title, lede, verdict, beside, kpis, overview, sections }: Document,
  given: string | undefined,
): string =>
  `<!doctype html>\n${
    h`<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="script-src '${scriptPolicy}'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"><meta name="color-scheme" content="light dark"><meta name="generator" content="@kutur-kit/strict-css"><title>${given ?? title}</title><style>${constant(style)}</style></head><body><div class="wrap"><header class="top"><div><p class="eyebrow">${kind}</p><h1>${given ?? title}</h1><p class="lede">${given === undefined ? lede : `${title}: ${lede}`}</p></div><div class="aside"><span class="verdict t-${verdict.tone}">${verdict.text}</span>${
      beside === undefined ? null : h`<span class="tally">${beside}</span>`
    }<button type="button" class="ghost js-only" data-theme-toggle aria-pressed="false">Dark theme</button></div></header><dl class="kpis">${kpis.map(
      ({ name, value, tone }) =>
        h`<div class="kpi${tone === undefined ? null : h` t-${tone}`}"><dt>${name}</dt><dd${
          Predicate.isNumber(value) ? null : h` class="words"`
        }>${value}</dd></div>`,
    )}</dl>${filtersOf(sections)}${overview}${sections.map(sectionOf)}<footer class="foot">Made by the audit of @kutur-kit/strict-css.</footer></div><script>${constant(script)}</script></body></html>`[
      Html
    ]
  }`;

const rendered = (
  reportable: Reportable,
  title: string | undefined,
  captures: Captures,
): string => {
  const viewer = viewerOf(captures);

  return documentOf(
    Reportable.match(reportable, {
      Snapshot: (snapshot) => snapshotDocument(snapshot, viewer),
      Report: (report) => reportDocument(report, viewer),
      PageDiff: (diff) => pageDiffDocument(diff, viewer),
      ReportDiff: (diff) => reportDiffDocument(diff, viewer, pairsOf(diff, captures)),
    }),
    title,
  );
};

// Whether a document shows two sides: a diff's, where a snapshot's and a report's shows one.
const paired = (reportable: Reportable): reportable is PageDiff | ReportDiff =>
  Predicate.isTagged(reportable, "PageDiff") || Predicate.isTagged(reportable, "ReportDiff");

const heldOf = (bundle: ArtifactBundle | undefined, base: string | undefined): Held | undefined =>
  bundle === undefined ? undefined : { bundle, base };

// The options of every kind of artifact at once, which the implementations read: a call's own
// type lets through the shapes of its artifact's kind alone.
interface AnyHtmlOptions extends Titled {
  readonly artifacts?:
    | ArtifactBundle
    | {
        readonly before?: ArtifactBundle | undefined;
        readonly after?: ArtifactBundle | undefined;
      }
    | undefined;
  readonly links?:
    | string
    | { readonly before?: string | undefined; readonly after?: string | undefined }
    | undefined;
}

interface AnyWriteHtmlOptions extends Titled {
  readonly artifacts?:
    | string
    | { readonly before?: string | undefined; readonly after?: string | undefined }
    | undefined;
  readonly embed?: boolean | undefined;
}

/**
 * A snapshot, a report or a diff as one HTML document: the counts, pages by variation, what the
 * pages share, how each was measured, then each finding or change with the colors it measured.
 * Given what a run captured, each finding is boxed on its page's screenshot, and a diff shows its
 * two sides beside each other or one over the other. A report's diff leaves out the two page
 * images of a page where both are one file held in the document and the page has no finding, and
 * names the pages whose screenshot files differ while no finding changed. The same input gives
 * the same text.
 */
export const formatHtml: <T extends Reportable>(
  reportable: T,
  options?: NoInfer<HtmlOptions<T>>,
) => string = (reportable: Reportable, { title, artifacts, links }: AnyHtmlOptions = {}) => {
  if (artifacts === undefined) return rendered(reportable, title, uncaptured);

  // What the document is of says which shape it was given, as the options' types do. What the
  // value has does not: an object of two sides may iterate, as a bundle does.
  if (!paired(reportable))
    return rendered(reportable, title, {
      ...uncaptured,
      whole: heldOf(
        "get" in artifacts ? artifacts : undefined,
        Predicate.isString(links) ? links : undefined,
      ),
    });

  const sides = "before" in artifacts || "after" in artifacts ? artifacts : {};
  const bases = links === undefined || Predicate.isString(links) ? {} : links;

  return rendered(reportable, title, {
    ...uncaptured,
    before: heldOf(sides.before, bases.before),
    after: heldOf(sides.after, bases.after),
  });
};

/**
 * Writes `formatHtml` of an artifact as a file, in a directory it makes where there is none,
 * with the screenshots of each directory it is given. Fails with `AuditReportError` where a
 * directory cannot be read or the file cannot be written. With `embed: false` the file links
 * the images where they are, relative to itself. Two sides of a diff given the same path read
 * its directory once.
 */
export const writeHtml: <T extends Reportable>(
  path: string,
  reportable: T,
  options?: NoInfer<WriteHtmlOptions<T>>,
) => Effect.Effect<void, AuditReportError, FileSystem.FileSystem | Path.Path> = Effect.fn(
  "Audit.writeHtml",
)(function* (path: string, reportable: Reportable, options: AnyWriteHtmlOptions = {}) {
  const fileSystem = yield* FileSystem.FileSystem;
  const paths = yield* Path.Path;
  const { artifacts: directories, embed, title } = options;

  // `Audit.compare` keeps both of its snapshots in one directory, under two names: read once,
  // each side finds its own. Only the same path is taken for the same directory. Two paths
  // that resolve to one as text may be two directories, since `..` after a link leaves the
  // link's target, and one of them may name nothing: each is read, and fails, as itself.
  const named: { readonly [Part in keyof Captures]?: string | undefined } =
    directories === undefined || Predicate.isString(directories)
      ? { whole: directories }
      : directories;

  const given = [
    ...new Set([named.whole, named.before, named.after].filter(Predicate.isNotUndefined)),
  ];

  // Every directory is read before anything is made: one that cannot be read leaves no output.
  const bundles = new Map(
    yield* Effect.forEach(given, (directory) =>
      Effect.map(readArtifacts(directory), (bundle) => [directory, bundle] as const),
    ),
  );

  // A link is followed from where the document is to where the files are, and a path says
  // neither as text: `..` after a link leaves the link's target. So the document's directory
  // is made first, and both ends are named as the file system names them. Both, since one
  // alone would be relative to a path the other is not under, as `/tmp` is `/private/tmp`.
  const linked = Effect.gen(function* () {
    const home = paths.dirname(path);

    const from = yield* fileSystem
      .makeDirectory(home, { recursive: true })
      .pipe(Effect.andThen(physical(home)), Effect.mapError(unwritable(path)));

    return yield* Effect.forEach(given, (directory) =>
      Effect.map(
        Effect.mapError(physical(directory), unreadable(directory)),
        (to) => [directory, paths.relative(from, to).split(paths.sep).join("/")] as const,
      ),
    );
  });

  const bases = new Map(embed === false && given.length > 0 ? yield* linked : []);

  const held = (directory: string | undefined) =>
    directory === undefined ? undefined : heldOf(bundles.get(directory), bases.get(directory));

  yield* writeArtifact(
    path,
    rendered(reportable, title, {
      whole: held(named.whole),
      before: held(named.before),
      after: held(named.after),
    }),
  );
});
