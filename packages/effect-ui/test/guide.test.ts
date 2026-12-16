// The examples of the README and of the documentation's guides, in test/guide. `typecheck`
// compiles them; this draws them on the server and holds that each look and each override they
// give reaches its element.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { Button } from "../src/components/button.ts";
import { did, drawn, type Message } from "./draw.ts";
import { Plan } from "./guide/card.ts";
import { Filters } from "./guide/region.ts";
import { Footer } from "./guide/restyle.ts";
import { Welcome } from "./guide/welcome.ts";
import { properties, valueOf, withText, type Rendered } from "./html.ts";

const guide = drawn((h: Html.H<Message>) =>
  h.div.children(
    Button(h, { variant: "soft" }).children("Plain"),
    Button(h, { variant: "ghost", size: "sm" }).children("Ghost"),
    Footer(h, { saved: did, upgraded: did, signedOut: did }),
    Filters(h, Button(h).children("Newest")),
    Plan(h),
  ),
);

// The classes of `element` that `other` has not: what an override or a theme added.
const added = (element: Rendered, other: Rendered) =>
  element.classes.filter((name) => !other.classes.includes(name));

describe("the guides' examples", () => {
  it.effect("put the page's look on <html> and <body>, and draw the first page", () =>
    Effect.gen(function* () {
      const page = yield* HtmlServer.renderToHtml(Welcome, {});

      expect(page.failures).toEqual([]);
      expect(page.html).toContain("Not saved yet.");
      expect(page.htmlAttributes).toMatch(/class="[^"]+"/);
      expect(page.bodyAttributes).toMatch(/class="[^"]+"/);
      expect(page.htmlAttributes).not.toBe(page.bodyAttributes);
    }),
  );

  it.effect("give a button a width, and a tone of the app's own over its variant", () =>
    Effect.gen(function* () {
      const all = yield* guide;
      const plain = withText(all, "Plain");
      const toned = withText(all, "Upgrade");
      const wide = withText(all, "Save changes");

      // The tone's two tokens are set over the neutral ones, and nothing else changes.
      expect(added(plain, toned)).toEqual([]);
      expect(properties({ ...toned, classes: added(toned, plain) })).toHaveLength(2);
      expect(valueOf(wide, "inline-size")).toBe("100%");
    }),
  );

  it.effect("draw the app's own variant over a ghost button, and a button's look on a link", () =>
    Effect.gen(function* () {
      const all = yield* guide;
      const ghost = withText(all, "Ghost");
      const signOut = withText(all, "Sign out");
      const link = withText(all, "Docs");

      expect(signOut.tag).toBe("button");
      // What the app's variant sets over the ghost button's keys.
      expect(properties({ ...signOut, classes: added(signOut, ghost) })).toEqual(
        expect.arrayContaining(["background-color", "color", "text-decoration-line"]),
      );
      expect(valueOf(signOut, "text-decoration-line")).toBe("none");
      expect(link.tag).toBe("a");
      expect(link.attributes.get("href")).toBe("/docs");
      // The recipe draws the link as it draws a button of the same props.
      expect(link.classes).toEqual(ghost.classes);
    }),
  );

  it.effect("theme a region, and draw a card with the shared surface", () =>
    Effect.gen(function* () {
      const all = yield* guide;
      const region = withText(all, "Newest").ancestors[0];
      const card = withText(all, "Pro").ancestors[0];

      expect(region?.tag).toBe("section");
      // The two themes each set one knob: the radius and the density.
      expect(
        (region === undefined ? [] : properties(region)).filter((name) => name.startsWith("--")),
      ).toHaveLength(2);
      expect(card?.tag).toBe("section");
      expect(card === undefined ? [] : properties(card)).toEqual(
        expect.arrayContaining(["background-color", "box-shadow", "padding-block"]),
      );
    }),
  );
});
