// AlertDialog on the server, with no browser: the elements `AlertDialogContent` draws around the
// caller's children, with a Dialog's looks and no corner button.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { modal, modalWidths, motion } from "../src/design/looks.ts";
import { Discard } from "./app/discard.ts";
import { elements, tokens, withAttribute, withText } from "./html.ts";

const page = (open: boolean) =>
  Effect.map(HtmlServer.renderToHtml(Discard, { open }), ({ html }) => elements(html));

describe("AlertDialog", () => {
  it.effect("draws no dialog while it is closed", () =>
    Effect.gen(function* () {
      const all = yield* page(false);

      expect(all.some(({ attributes }) => attributes.has("data-dialog-portal"))).toBe(false);
      expect(withText(all, "Discard draft…").tag).toBe("button");
    }),
  );

  it.effect("draws an alert dialog of the small width, in a look, with no corner button", () =>
    Effect.gen(function* () {
      const all = yield* page(true);
      const title = withText(all, "Discard this draft?");
      const header = title.ancestors[0];
      const popup = title.ancestors[1];
      const [viewport, portal] = popup?.ancestors ?? [];
      const backdrop = withAttribute(all, "data-dialog-backdrop");

      expect(portal?.attributes.has("data-dialog-portal")).toBe(true);
      expect(popup?.attributes.get("role")).toBe("alertdialog");
      expect(backdrop.ancestors[0]).toBe(portal);
      expect(popup?.classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(modal.popup, modalWidths.sm))]),
      );
      expect(popup?.classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(motion.away))]),
      );
      expect(all.some((element) => element.attributes.get("aria-label") === "Close")).toBe(false);

      for (const element of [
        backdrop,
        viewport,
        popup,
        header,
        title,
        withText(all, "“Spring notes” has changes you have not saved."),
        withText(all, "Keep editing").ancestors[0],
      ]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );
});
