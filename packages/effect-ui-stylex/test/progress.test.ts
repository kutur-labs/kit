// Progress on the server, with no browser: the bars `ProgressContent` draws, with the width
// effect/ui/kit writes while the value is known, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { bar } from "../src/design/looks.ts";
import { Usage } from "./app/usage.ts";
import { elements, tokens, type Rendered } from "./html.ts";

type Props = typeof Usage.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Usage, props), ({ html }) => elements(html));

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element?.classes.includes(token) === true);

// A bar's root by its role and the label inside it, and the elements it draws.
const barOf = (all: ReadonlyArray<Rendered>, role: string, label: string) => {
  const root = all.find(
    (element) =>
      element.attributes.get("role") === role &&
      all.some((inner) => inner.ancestors.includes(element) && inner.text === label),
  );

  if (root === undefined) throw new Error(`No ${role} is labelled "${label}".`);

  const inside = all.filter((element) => element.ancestors[0] === root);
  const [name, value, track] = inside;
  const indicator = all.find((element) => element.ancestors[0] === track);

  return { root, name, value, track, indicator, inside };
};

describe("Progress", () => {
  it.effect("fills the track to a known value, and sweeps a segment while it is unknown", () =>
    Effect.gen(function* () {
      const all = yield* page({ used: 4, uploaded: 25 });
      const upload = barOf(all, "progressbar", "Uploading poems.zip");
      const sync = barOf(all, "progressbar", "Syncing library");

      for (const element of [upload.root, upload.name, upload.value, upload.track]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }

      expect(upload.indicator?.attributes.get("style")).toContain("width:25%");
      expect(has(upload.indicator, bar.sweeping)).toBe(false);
      expect(sync.indicator?.attributes.has("style")).toBe(false);
      expect(has(sync.indicator, bar.sweeping)).toBe(true);
      expect(sync.value?.text).toBe("Checking for changes");
      expect(sync.root.attributes.has("aria-valuenow")).toBe(false);
    }),
  );

  it.effect("draws a bar whose value is unknown as the page starts as one that sweeps", () =>
    Effect.gen(function* () {
      const upload = barOf(
        yield* page({ used: 4, uploaded: null }),
        "progressbar",
        "Uploading poems.zip",
      );

      expect(has(upload.indicator, bar.sweeping)).toBe(true);
      expect(upload.root.attributes.has("data-indeterminate")).toBe(true);
    }),
  );
});
