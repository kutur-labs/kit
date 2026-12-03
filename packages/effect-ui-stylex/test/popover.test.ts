// Popover, Tooltip and PreviewCard on the server, with no browser: the anchored popups
// share the raised surface, the panel and the motion, and each draws every element in a look.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { arrows, motion, popup, surface } from "../src/design/looks.ts";
import { Profile } from "./app/profile.ts";
import { Share } from "./app/share.ts";
import { Tips } from "./app/tips.ts";
import { elements, tokens, withAttribute, withText } from "./html.ts";

const raised = tokens(stylex.attrs(surface.raised, popup.panel));

describe("Popover", () => {
  const page = (open: boolean) =>
    Effect.map(HtmlServer.renderToHtml(Share, { open }), ({ html }) => elements(html));

  it.effect("draws no portal while it is closed", () =>
    Effect.gen(function* () {
      const all = yield* page(false);

      expect(all.some(({ attributes }) => attributes.has("data-dialog-portal"))).toBe(false);
      expect(withText(all, "Share…").attributes.get("aria-expanded")).toBe("false");
    }),
  );

  it.effect("draws the popup on the raised surface in its positioner, from its first frame", () =>
    Effect.gen(function* () {
      const all = yield* page(true);
      const title = withText(all, "Share the draft");
      const panel = title.ancestors[0];
      const positioner = panel?.ancestors[0];
      const arrow = withAttribute(all, "aria-hidden", "true");

      expect(positioner?.ancestors[0]?.attributes.has("data-dialog-portal")).toBe(true);
      expect(panel?.classes).toEqual(expect.arrayContaining([...raised]));
      expect(panel?.classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(motion.away))]),
      );
      expect(arrow.ancestors[0]).toBe(panel);
      // Under its trigger, so the arrow sits on its top edge.
      expect(arrow.classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(arrows.bottom))]),
      );

      for (const element of [
        positioner,
        title,
        withText(all, "Anyone with the link can read it, and no one can change it."),
      ]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect("turns the arrow with the side the popup is on", () =>
    Effect.gen(function* () {
      const { html } = yield* HtmlServer.renderToHtml(Share, { open: true, side: "top" });
      const arrow = withAttribute(elements(html), "aria-hidden", "true");

      expect(arrow.classes).toEqual(expect.arrayContaining([...tokens(stylex.attrs(arrows.top))]));
    }),
  );
});

describe("Tooltip", () => {
  const page = (open: "bold" | null) =>
    Effect.map(HtmlServer.renderToHtml(Tips, { open, arrow: true }), ({ html }) => elements(html));

  it.effect("keeps both labels in the page, closed in the look they leave to", () =>
    Effect.gen(function* () {
      const all = yield* page(null);
      const bold = withAttribute(all, "role", "tooltip");
      const gone = tokens(stylex.attrs(popup.gone));

      expect(bold.classes).toEqual(expect.arrayContaining([...gone]));
      expect(withAttribute(all, "aria-label", "Bold").attributes.get("aria-describedby")).toBe(
        bold.attributes.get("id"),
      );
    }),
  );

  it.effect(
    "draws the open label without the closed look, in a positioner that keeps it shown",
    () =>
      Effect.gen(function* () {
        const all = yield* page("bold");
        const labels = all.filter((element) => element.attributes.get("role") === "tooltip");
        const [bold, italic] = labels;
        const gone = tokens(stylex.attrs(popup.gone));

        expect(bold?.classes).not.toEqual(expect.arrayContaining([...gone]));
        expect(italic?.classes).toEqual(expect.arrayContaining([...gone]));
        expect(bold?.ancestors[0]?.classes).toEqual(
          expect.arrayContaining([...tokens(stylex.attrs(popup.kept))]),
        );
        expect(bold?.ancestors[0]?.attributes.get("popover")).toBe("manual");
      }),
  );
});

describe("PreviewCard", () => {
  const page = (open: boolean) =>
    Effect.map(HtmlServer.renderToHtml(Profile, { open }), ({ html }) => elements(html));

  it.effect("draws the link in its look, which changes while its card shows", () =>
    Effect.gen(function* () {
      const closed = withText(yield* page(false), "Ada Lovelace");
      const open = withText(yield* page(true), "Ada Lovelace");

      expect(closed.tag).toBe("a");
      expect(closed.attributes.get("href")).toBe("#ada");
      expect(closed.classes).not.toEqual([]);
      expect(open.classes).not.toEqual(closed.classes);
    }),
  );

  it.effect("draws the card on the raised surface in its positioner, in the portal", () =>
    Effect.gen(function* () {
      const all = yield* page(true);
      const name = all.filter((element) => element.text.trim() === "Ada Lovelace")[1];
      const card = name?.ancestors[0];

      expect(card?.classes).toEqual(expect.arrayContaining([...raised]));
      expect(card?.ancestors[0]?.classes).not.toEqual([]);
      expect(card?.ancestors[1]?.attributes.has("popover")).toBe(true);
    }),
  );
});
