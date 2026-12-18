import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { LayoutJson, sessionScore } from "../layout.ts";
import { audited, describe, nextFrame } from "./dom.ts";

interface ShiftEntry extends PerformanceEntry {
  readonly value: number;
  readonly hadRecentInput: boolean;
  readonly sources: ReadonlyArray<{
    readonly node: Node | null;
    readonly previousRect: DOMRectReadOnly;
    readonly currentRect: DOMRectReadOnly;
  }>;
}

const box = ({ x, y, width, height }: DOMRectReadOnly) => ({ x, y, width, height });

const encode = Schema.encodeSync(LayoutJson);

const read = () => {
  if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift")) return null;

  // observe queues the document's buffered records synchronously. Reading them leaves
  // the browser buffer intact for a second measurement of the same document.
  const observer = new PerformanceObserver(() => {});
  observer.observe({ type: "layout-shift", buffered: true });
  const entries = observer.takeRecords();
  observer.disconnect();

  const shifts = entries.flatMap((entry) => {
    if (!isShift(entry)) return [];

    return [
      {
        time: entry.startTime,
        score: entry.value,
        hadRecentInput: entry.hadRecentInput,
        sources: entry.sources.map(({ node, previousRect, currentRect }) => {
          const element = node instanceof Element ? node : node?.parentElement;

          return {
            at: element ? describe(element) : null,
            from: box(previousRect),
            to: box(currentRect),
          };
        }),
      },
    ];
  });

  return { cls: sessionScore(shifts), shifts };
};

const isShift = (entry: PerformanceEntry): entry is ShiftEntry =>
  entry.entryType === "layout-shift";

// Chromium can include reserved scrollbar gutters in clientWidth but exclude
// them from scrollWidth. A fixed box spans the available layout viewport even
// when the page gives the root an explicit width.
const viewportWidth = (root: HTMLElement) => {
  if (!getComputedStyle(root).scrollbarGutter.includes("stable")) return root.clientWidth;
  const probe = document.createElement("div");
  probe.style.cssText = "all:initial;position:fixed;inset:0 0 auto;height:0;pointer-events:none";
  root.append(probe);

  try {
    return probe.offsetWidth;
  } finally {
    probe.remove();
  }
};

export const layout = Effect.fn("Audit.page.layout")(function* (where: string | undefined) {
  yield* Effect.promise(() => document.fonts.ready);
  yield* nextFrame;
  yield* nextFrame;
  const root = document.documentElement;

  return encode({
    page: audited(where),
    overflowX: Math.max(0, root.scrollWidth - viewportWidth(root)),
    stability: read(),
  });
});
