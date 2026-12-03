// The examples of the documentation's guides, in test/guide. `typecheck` compiles them; this
// draws them on the server and holds that each style they pass reaches its element.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html, HtmlServer } from "effect/ui/html";

import { Button, buttonStyles } from "../src/components/button.ts";
import { surface } from "../src/design/looks.ts";
import { roomy, soft } from "./app/theme.ts";
import { Plan } from "./guide/card.ts";
import { bodyClass, htmlClass } from "./guide/page.ts";
import { Filters } from "./guide/region.ts";
import { Footer } from "./guide/restyle.ts";
import { Upgrade } from "./guide/tone.ts";
import { Welcome } from "./guide/welcome.ts";
import { elements, tokens, type Rendered } from "./html.ts";

const Message = UiSchema.TaggedEnum({ Did: {} });

const did = Message.Did();

const Guide = Html.component({
  name: "Guide",
  model: Schema.Struct({ presses: Schema.Int }),
  message: Message,
}).make({
  init: () => ({ presses: 0 }),
  update: { Did: ($) => $.evolve({ presses: (presses) => presses + 1 }) },
  view: (h) =>
    h.main.children(
      Button(h, { variant: "soft" }).attr("data-case", "soft").children("Plain"),
      Upgrade(h, did).attr("data-case", "tone"),
      Footer(h, 0.6, { saved: did, signedOut: did }),
      Filters(h, Button(h).children("Newest")),
      Plan(h),
    ),
});

const drawn = Effect.map(HtmlServer.renderToHtml(Guide, {}), ({ html }) => elements(html));

const one = (all: ReadonlyArray<Rendered>, isIt: (element: Rendered) => boolean) => {
  const found = all.find(isIt);

  if (found === undefined) throw new Error("No such element.");

  return found;
};

describe("the guides' examples", () => {
  it.effect("put the page's look on <html> and <body>, and draw the first page", () =>
    Effect.gen(function* () {
      const page = yield* HtmlServer.renderToHtml(Welcome, {});

      expect(page.html).toContain("Not saved yet.");
      expect(htmlClass).not.toBe("");
      expect(page.htmlAttributes).toContain(`class="${htmlClass}"`);
      expect(page.bodyAttributes).toContain(`class="${bodyClass}"`);
    }),
  );

  it.effect("give a button a tone of the app's own, over its variant", () =>
    Effect.gen(function* () {
      const all = yield* drawn;
      const plain = one(all, ({ attributes }) => attributes.get("data-case") === "soft");
      const toned = one(all, ({ attributes }) => attributes.get("data-case") === "tone");

      // The tone's two variables replace the neutral ones, and nothing else changes.
      expect(toned.classes).not.toEqual(plain.classes);
      expect(toned.classes).toHaveLength(plain.classes.length);
    }),
  );

  it.effect("put a button's look on a link, and a runtime value on a button", () =>
    Effect.gen(function* () {
      const all = yield* drawn;
      const link = one(all, ({ tag }) => tag === "a");
      const syncing = one(all, ({ text }) => text === "Syncing");

      expect([...link.classes].sort()).toEqual(
        [...tokens(stylex.attrs(buttonStyles({ variant: "ghost", size: "sm" })))].sort(),
      );
      expect(syncing.attributes.get("style")).toContain("0.6");
    }),
  );

  it.effect("theme a region, and draw a card with the shared surface", () =>
    Effect.gen(function* () {
      const all = yield* drawn;
      const region = one(all, ({ tag }) => tag === "section");
      const card = one(all, ({ tag, text }) => tag === "h2" && text === "Pro").ancestors[0];

      expect(region.classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(soft, roomy))]),
      );
      expect(card?.classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(surface.card))]),
      );
    }),
  );
});
