// Dialog on the server, with no browser: the elements `DialogContent` draws around the caller's
// children, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { buttonStyles } from "../src/components/button.ts";
import { modalWidths, motion } from "../src/design/looks.ts";
import { Project } from "./app/project.ts";
import { elements, has, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Project.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Project, props), ({ html }) => elements(html));

// The popup holds the header, which holds the title.
const popupOf = (all: ReadonlyArray<Rendered>) => withText(all, "Delete the project?").ancestors[1];

describe("Dialog", () => {
  it.effect("draws no dialog while it is closed", () =>
    Effect.gen(function* () {
      const all = yield* page({ open: false });

      expect(all.some(({ attributes }) => attributes.has("data-dialog-portal"))).toBe(false);
      expect(withText(all, "Delete project…").tag).toBe("button");
    }),
  );

  it.effect("draws the popup in the viewport in the portal, with the caller's children in it", () =>
    Effect.gen(function* () {
      const all = yield* page({ open: true });
      const popup = popupOf(all);
      const backdrop = withAttribute(all, "data-dialog-backdrop");
      const title = withText(all, "Delete the project?");
      const close = withAttribute(all, "aria-label", "Close");

      const [viewport, portal] = popup?.ancestors ?? [];

      expect(portal?.attributes.has("data-dialog-portal")).toBe(true);
      expect(backdrop.ancestors[0]).toBe(portal);
      expect(title.ancestors).toContain(popup);
      expect(withText(all, "Cancel").ancestors).toContain(popup);
      // The corner button is the popup's own child, after what the caller chained.
      expect(close.ancestors[0]).toBe(popup);
      expect(all.indexOf(close)).toBeGreaterThan(all.indexOf(withText(all, "Delete")));

      // Every element the library draws has a look.
      for (const element of [
        backdrop,
        viewport,
        popup,
        title,
        title.ancestors[0],
        withText(all, "Its deployments and domains go with it."),
        withText(all, "Cancel").ancestors[0],
        close,
      ]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect("starts the popup and the backdrop at the look they enter from", () =>
    Effect.gen(function* () {
      const all = yield* page({ open: true });
      const away = tokens(stylex.attrs(motion.away));
      const popup = popupOf(all);

      // effect/ui/kit renders an open dialog at its first frame, which the browser leaves.
      expect(popup?.attributes.has("data-starting-style")).toBe(true);
      expect(popup?.classes).toEqual(expect.arrayContaining([...away]));
      // The backdrop fades without the scale, which would uncover the page's edges.
      expect(withAttribute(all, "data-dialog-backdrop").classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(motion.away, motion.unscaled))]),
      );
    }),
  );

  it.effect("keeps the trigger's own look under the part, and its held look while open", () =>
    Effect.gen(function* () {
      const look = { variant: "outline", tone: "danger" } as const;
      const closed = withText(yield* page({ open: false }), "Delete project…");
      const open = withText(yield* page({ open: true }), "Delete project…");

      expect(closed.classes).toEqual(tokens(stylex.attrs(buttonStyles(look))));
      expect(open.classes).toEqual(tokens(stylex.attrs(buttonStyles({ ...look, active: true }))));
      expect(open.attributes.get("aria-expanded")).toBe("true");
    }),
  );

  it.effect("sizes the popup by `width`, and names or leaves out the corner button", () =>
    Effect.gen(function* () {
      const medium = yield* page({ open: true });
      const small = yield* page({ open: true, width: "sm", closeLabel: "Dismiss" });
      const bare = yield* page({ open: true, closeLabel: null });

      expect(has(popupOf(small), modalWidths.sm)).toBe(true);
      expect(has(popupOf(medium), modalWidths.sm)).toBe(false);
      expect(has(popupOf(medium), modalWidths.md)).toBe(true);
      expect(withAttribute(small, "aria-label", "Dismiss").tag).toBe("button");
      expect(bare.some((element) => element.attributes.has("aria-label"))).toBe(false);
    }),
  );
});
