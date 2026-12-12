// The fixture app (test/app), drawn with its style modules run as they are: no plugin, as in
// Node and in Vitest. The app is the one the type tests hold to its exact types; here its
// components render, and the stylesheet has a rule for every class they draw.
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Sheet from "../src/Sheet.ts";
import { button } from "./app/components/button.css.ts";
import { Button } from "./app/components/button.ts";
import { Switch } from "./app/components/switch.ts";
import { rendered } from "./h.ts";
import { classOf, untyped } from "./untyped.ts";

const classesIn = (html: string): ReadonlyArray<string> =>
  [...html.matchAll(/class="([^"]*)"/g)].flatMap(([, names = ""]) => names.split(" "));

it.effect("draws the app's components, each class with a rule in the stylesheet", () =>
  Effect.gen(function* () {
    const page = yield* rendered((h) =>
      h.div.children(
        Button(h, {}).children("Save"),
        Button(h, { variant: "solid", tone: "danger", size: "lg", icon: "start", active: true }),
        Button(h, { variant: "ghost", props: { disabled: true } }),
        Switch(h, { checked: true, size: "sm" }),
      ),
    );

    const drawn = classesIn(page.html);
    const ruled = new Set(Sheet.classes().map((atom) => atom.className));

    expect(page.failures).toEqual([]);
    expect(drawn.length).toBeGreaterThan(100);
    expect(drawn.filter((name) => !ruled.has(name))).toEqual([]);
    expect(page.html).toContain(">Save</button>");
  }),
);

it.effect("draws a caller's override the contract allows, and refuses one it denies", () =>
  Effect.gen(function* () {
    const ringed = Recipe.part(button);
    const corner = Part.override(ringed, Look.make({ position: "absolute" }));

    // An override of the key the button's contract denies, made for a contract that allows it.
    const flat = Part.override(
      Part.make("flat", Part.noFacts, {}),
      Look.make({ boxShadow: "none" }),
    );

    const allowed = yield* rendered((h) => Button(h, { style: corner }));
    const denied = yield* rendered((h) => untyped(Button)(h, { style: flat }));

    expect(classesIn(allowed.html)).toContain(classOf(corner));
    expect(allowed.failures).toEqual([]);
    expect(denied.html).not.toContain("<button");
    expect(denied.failures).toHaveLength(1);
  }),
);
