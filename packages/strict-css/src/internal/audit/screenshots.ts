// Which screenshot files the two sides of a diff share, as data: the text, the Markdown and the
// HTML each read the one comparison. It is of a PNG file's bytes and decodes nothing, so two
// encodings of the same pixels differ here.
import type { ArtifactBundle } from "./artifacts.ts";
import type { PageDiff, ReportDiff } from "./diff.ts";

import * as Data from "effect/Data";
import * as Function from "effect/Function";
import * as Predicate from "effect/Predicate";

import { diffTitle } from "./format.ts";

/**
 * How the two screenshot files of a compared page stand: the same bytes (`Identical`), other
 * bytes (`Differs`), or `NotCompared` where a side's bundle holds no screenshot of the page.
 *
 * @since 0.4.0
 * @category diffs
 */
export type ScreenshotStatus = "Identical" | "Differs" | "NotCompared";

/**
 * One compared page of a `ScreenshotDiff`. `before` and `after` are the `snapshot.key` each
 * side's screenshot was looked up by, and `label` is the page as the formatters name it, such as
 * `account · dark`.
 *
 * @since 0.4.0
 * @category diffs
 */
export interface PageScreenshots {
  readonly before: string;
  readonly after: string;
  readonly label: string;
  readonly status: ScreenshotStatus;
}

/**
 * The counts of a `ScreenshotDiff`. `compared` is `identical + differing`, and
 * `compared + notCompared` is every page the diff pairs.
 *
 * @since 0.4.0
 * @category diffs
 */
export interface ScreenshotDiffSummary {
  readonly compared: number;
  readonly identical: number;
  readonly differing: number;
  readonly notCompared: number;
}

/**
 * What `diffScreenshots` gives: the compared pages in the diff's order, each with how its two
 * screenshot files stand, and `summary`, their counts. The pages a report's diff lists as added
 * or removed have one side, so they are in neither.
 *
 * @since 0.4.0
 * @category diffs
 */
export class ScreenshotDiff extends Data.TaggedClass("ScreenshotDiff")<{
  readonly pages: ReadonlyArray<PageScreenshots>;
}> {
  get summary(): ScreenshotDiffSummary {
    const count = (status: ScreenshotStatus) =>
      this.pages.filter((page) => page.status === status).length;

    const identical = count("Identical");
    const differing = count("Differs");

    return {
      compared: identical + differing,
      identical,
      differing,
      notCompared: count("NotCompared"),
    };
  }
}

interface Sides {
  readonly before: ArtifactBundle;
  readonly after: ArtifactBundle;
}

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean =>
  a.length === b.length && a.every((byte, index) => byte === b[index]);

const statusOf = (page: PageDiff, { before, after }: Sides): ScreenshotStatus => {
  const first = before.get(page.before.key)?.pagePng ?? null;
  const second = after.get(page.after.key)?.pagePng ?? null;

  if (first === null || second === null) return "NotCompared";

  return sameBytes(first, second) ? "Identical" : "Differs";
};

/**
 * Which screenshot files the two sides of a diff share. Each side's screenshot is looked up in
 * its own bundle by its own snapshot's key, so the diff of `Audit.compare`, whose two snapshots
 * one artifacts layer captured, takes that layer's bundle as both sides. Pure, and the same for
 * the same diff and bundles.
 *
 * The comparison is of each PNG file's bytes, not of decoded pixels: it holds between runs whose
 * captures are deterministic, with fixed data and clock and a pinned browser and operating
 * system. It says nothing of the findings, and no policy reads it: `Audit.checkDiff` passes a
 * diff whose screenshots differ.
 *
 * @since 0.4.0
 * @category diffs
 */
export const diffScreenshots: {
  (sides: {
    readonly before: ArtifactBundle;
    readonly after: ArtifactBundle;
  }): (diff: PageDiff | ReportDiff) => ScreenshotDiff;
  (
    diff: PageDiff | ReportDiff,
    sides: { readonly before: ArtifactBundle; readonly after: ArtifactBundle },
  ): ScreenshotDiff;
} = Function.dual(
  2,
  (diff: PageDiff | ReportDiff, sides: Sides): ScreenshotDiff =>
    new ScreenshotDiff({
      pages: (Predicate.isTagged(diff, "PageDiff") ? [diff] : diff.pages).map((page) => ({
        before: page.before.key,
        after: page.after.key,
        label: diffTitle(page),
        status: statusOf(page, sides),
      })),
    }),
);
