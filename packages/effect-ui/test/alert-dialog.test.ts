// AlertDialog on the server, with no browser: the elements `AlertDialogContent` draws around the
// caller's children, as a Dialog's, with no corner button.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
} from "../src/components/alert-dialog.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, within } from "./html.ts";
import { Discard } from "./usage/alert-dialog.ts";

const discard = (open: boolean) =>
  drawn((h) => Discard(h, open, { asked: did, kept: did, discarded: did }));

const sized = (options: Parameters<typeof AlertDialogContent<Message>>[2]) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      AlertDialog(h, {
        props: { open: true },
        onEmit: { RequestedOpen: done, RequestedClose: done, Settled: () => undefined },
        view: (alertDialog) =>
          h.div.children(
            AlertDialogContent(h, alertDialog, options)?.children(
              AlertDialogTitle(h, alertDialog).children("Title"),
            ),
          ),
      }),
    ),
    (all) => withAttribute(all, "role", "alertdialog"),
  );

describe("AlertDialog", () => {
  it.effect("draws no dialog while it is closed", () =>
    Effect.gen(function* () {
      const all = yield* discard(false);

      expect(all.some(({ attributes }) => attributes.has("data-dialog-portal"))).toBe(false);
      expect(withText(all, "Discard draft…").tag).toBe("button");
    }),
  );

  it.effect("draws the popup in the viewport in the portal, and no corner button", () =>
    Effect.gen(function* () {
      const all = yield* discard(true);
      const popup = withAttribute(all, "role", "alertdialog");
      const [viewport, portal] = popup.ancestors;
      const backdrop = withAttribute(all, "data-dialog-backdrop");

      expect(portal?.attributes.has("data-dialog-portal")).toBe(true);
      expect(viewport === undefined ? undefined : valueOf(viewport, "position")).toBe("fixed");
      expect(backdrop.ancestors[0]).toBe(portal);
      expect(within(all, popup)).toContain(withText(all, "Discard this draft?"));
      // The answers are the way out: the popup holds the caller's two buttons and no other.
      expect(
        within(all, popup)
          .filter(({ tag }) => tag === "button")
          .map(({ text }) => text),
      ).toEqual(["Keep editing", "Discard"]);
      // Focus starts on the answer that loses nothing.
      expect(withText(all, "Keep editing").attributes.has("autofocus")).toBe(true);
    }),
  );

  it.effect("starts the popup and the backdrop at the look they enter from", () =>
    Effect.gen(function* () {
      const all = yield* discard(true);
      const popup = withAttribute(all, "role", "alertdialog");
      const backdrop = withAttribute(all, "data-dialog-backdrop");

      expect(valueOf(popup, "opacity")).toBe("0");
      expect(valueOf(backdrop, "opacity")).toBe("0");
      // The popup grows in; a scrim only fades.
      expect(valueOf(popup, "scale")).toBe(".96");
      expect(valueOf(backdrop, "scale")).toBe("none");
    }),
  );

  it.effect("is as wide as a question by default, and takes a Dialog's widths", () =>
    Effect.gen(function* () {
      const small = yield* sized({});
      const medium = yield* sized({ width: "md" });
      const large = yield* sized({ width: "lg" });

      expect(valueOf(small, "max-inline-size")).toBe("24rem");
      expect(valueOf(medium, "max-inline-size")).toBe("32rem");
      expect(valueOf(large, "max-inline-size")).toBe("44rem");
      // The popup scrolls what does not fit.
      expect(properties(small)).toContain("overflow-block");
    }),
  );
});
