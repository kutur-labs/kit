// Dialog on the server, with no browser: the portal, the backdrop, the viewport and the popup.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Dialog, DialogContent, DialogTitle } from "../src/components/dialog.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText, within } from "./html.ts";
import { Rename } from "./usage/dialog.ts";

const rename = (open: boolean) =>
  drawn((h) => Rename(h, open, { opened: did, closed: did, saved: did }));

const sized = (options: Parameters<typeof DialogContent<Message>>[2]) =>
  drawn((h: Html.H<Message>) =>
    Dialog(h, {
      props: { open: true },
      onEmit: { RequestedOpen: done, RequestedClose: done, Settled: () => undefined },
      view: (dialog) =>
        h.div.children(
          DialogContent(h, dialog, options)?.children(DialogTitle(h, dialog).children("Title")),
        ),
    }),
  );

describe("Dialog", () => {
  it.effect("draws no dialog while it is closed", () =>
    Effect.gen(function* () {
      const all = yield* rename(false);

      expect(all.some((element) => element.attributes.get("role") === "dialog")).toBe(false);
      expect(withText(all, "Rename…").tag).toBe("button");
    }),
  );

  it.effect("draws the popup in the viewport in the portal, with the caller's children in it", () =>
    Effect.gen(function* () {
      const all = yield* rename(true);
      const popup = withAttribute(all, "role", "dialog");
      const [viewport, portal] = popup.ancestors;
      const backdrop = all.find((element) => element.attributes.has("data-dialog-backdrop"));

      expect(portal?.attributes.has("data-dialog-portal")).toBe(true);
      expect(viewport === undefined ? undefined : valueOf(viewport, "position")).toBe("fixed");
      expect(backdrop?.ancestors[0]).toBe(portal);
      expect(within(all, popup)).toContain(withText(all, "Rename the project"));
      expect(popup.attributes.get("aria-labelledby")).toBe(
        withText(all, "Rename the project").attributes.get("id"),
      );
      // The corner button comes after the caller's children, and is named.
      expect(all.filter((element) => element.ancestors[0] === popup).at(-1)).toBe(
        withAttribute(all, "aria-label", "Close"),
      );
      expect(valueOf(withAttribute(all, "aria-label", "Close"), "position")).toBe("absolute");
    }),
  );

  it.effect("starts the popup and the backdrop at the look they enter from", () =>
    Effect.gen(function* () {
      const all = yield* rename(true);
      const popup = withAttribute(all, "role", "dialog");
      const backdrop = all.find((element) => element.attributes.has("data-dialog-backdrop"));

      expect(valueOf(popup, "opacity")).toBe("0");
      expect(backdrop === undefined ? undefined : valueOf(backdrop, "opacity")).toBe("0");
      // The popup grows in; a scrim only fades.
      expect(valueOf(popup, "scale")).toBe(".96");
      expect(backdrop === undefined ? undefined : valueOf(backdrop, "scale")).toBe("none");
    }),
  );

  it.effect("sizes the popup by `width`, and names or leaves out the corner button", () =>
    Effect.gen(function* () {
      const popup = (all: Effect.Success<ReturnType<typeof sized>>) =>
        withAttribute(all, "role", "dialog");

      const medium = yield* sized({});
      const small = yield* sized({ width: "sm", closeLabel: "Dismiss" });
      const bare = yield* sized({ width: "lg", closeLabel: null });

      expect(valueOf(popup(medium), "max-inline-size")).toBe("32rem");
      expect(valueOf(popup(small), "max-inline-size")).toBe("24rem");
      expect(valueOf(popup(bare), "max-inline-size")).toBe("44rem");
      expect(withAttribute(small, "aria-label", "Dismiss").tag).toBe("button");
      expect(bare.some((element) => element.tag === "button")).toBe(false);
      // The popup scrolls what does not fit.
      expect(properties(popup(medium))).toContain("overflow-block");
    }),
  );
});
