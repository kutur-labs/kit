// What the types refuse. Each line under a `@ts-expect-error` is an error: remove the comment to
// read it.
import type * as Html from "effect/ui/html/Html";

import * as Look from "@kutur-kit/strict-css/Look";
import * as Style from "@kutur-kit/strict-css/Style";

import { card } from "./card.css.ts";
import { Card } from "./card.ts";

declare const h: Html.H<never>;

const flat = Look.make({ boxShadow: "none" });

// @ts-expect-error a color is a hex, a token or a composed value
Look.make({ color: "red" });

// @ts-expect-error a length has a unit
Look.make({ rowGap: 8 });

// @ts-expect-error a shorthand: the error is the sentence that says what to write
Look.make({ padding: "1rem" });

// @ts-expect-error a look is no class string
h.div.class(card);

// @ts-expect-error `card` reads the state `selected`, which a plain element does not have
h.div.pipe(Style.on(card));

// @ts-expect-error the card's contract denies `boxShadow`
Card(h, "Write the report", { done: 40, style: flat });

// @ts-expect-error a sealed element takes no class by hand
Card(h, "Write the report", { done: 40 }).class("mt-4");

// @ts-expect-error nor an inline style
Card(h, "Write the report", { done: 40 }).attr("style", "box-shadow:none");
