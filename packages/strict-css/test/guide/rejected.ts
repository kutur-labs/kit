// What the types refuse. Each line under a `@ts-expect-error` is an error, and the sentence
// after it is what the compiler says.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Style from "@kutur-kit/strict-css/Style";

import { button, root } from "./button.css.ts";
import { Button } from "./button.ts";

declare const h: Html.H<never>;

declare const wide: boolean;

const forced = Cond.forcedColors;

const focused = Cond.focusVisible;

// @ts-expect-error -- "outlineWidth": "@forced-colors" and ":focus-visible" can both hold and neither says more: nest one in the other
Look.make({ outlineWidth: { rest: "2px", [forced]: "1px", [focused]: "3px" } });

// @ts-expect-error -- "color": ":hovre" is no condition of Cond
Look.make({ color: { rest: "#000", ":hovre": "#111" } });

// @ts-expect-error -- "inlineSize": "1.rem" is not a number as JavaScript prints it: write 1rem, 0.5rem
Look.make({ inlineSize: "1.rem" });

// @ts-expect-error -- these fields are one of several records: a look is one record. A choice a view makes is a variant of a recipe
Look.make(wide ? { color: "#000" } : { opacity: 1 });

// @ts-expect-error -- both looks set these keys: Look.replace says which one is drawn
Look.merge(Look.make({ color: "#000" }), Look.make({ color: "#111" }));

// @ts-expect-error -- this contract refuses these keys
Part.override(root, Look.make({ boxShadow: "none" }));

// @ts-expect-error -- these props of the recipe are not given: name each, `undefined` for its default
Style.on(h, "button", button, { props: { variant: "ghost" } });

// @ts-expect-error -- a contract is not drawn: draw the recipe made with it
Style.on(h, "button", root);

// @ts-expect-error -- Style.on takes the view's h and a tag, and makes the element itself
Style.on(h.button.class("mine"), "button", button, {
  props: { variant: undefined, tone: undefined, wide: undefined },
});

// @ts-expect-error -- h has no element "buton"
Style.on(h, "buton", button);

// @ts-expect-error -- this element's class and style are its recipe's
Button(h).class("mine");

// @ts-expect-error -- this attribute is a state of the element's part
Button(h).attr("data-disabled", "");

// @ts-expect-error -- a sealed element takes no forward hook
Button(h).forward((node) => node);
