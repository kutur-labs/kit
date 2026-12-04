// The sentences a type error ends in. A `@ts-expect-error` passes on any error on its line: a
// sentence that became a union of a hundred names would still pass. Here each sentence is a
// type, compared with the text the README quotes, so a change of wording fails the typecheck.
import type * as Html from "effect/ui/html/Html";

import * as UiButton from "effect/ui/kit/Button";

import * as Cond from "../../src/Cond.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Style from "../../src/Style.ts";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

declare const same: <A, B>(equal: Same<A, B>) => void;

declare const h: Html.H<never>;

declare const open: boolean;

const root = Part.deny(Part.facts({ states: { disabled: true }, writes: ["insetInlineStart"] }), [
  "boxShadow",
]);

const loading = Look.make({ opacity: [1, Cond.state("loading")(0.5)] });

const placed = Look.make({ insetInline: 0 });

const dims = Look.make({ opacity: [1, Cond.state("disabled")(0.5)] });

const faint = Look.make({ opacity: 0.5 });

// A component's own look that its part cannot take.
same<
  Style.Taken<typeof loading, "disabled", "insetInlineStart">,
  'strict-css: this part has no state "loading"'
>(true);

same<
  Style.Taken<typeof placed, "disabled", "insetInlineStart">,
  'strict-css: effect/ui/kit writes "insetInlineStart" inline on this part'
>(true);

same<Style.Taken<typeof dims, "disabled", "insetInlineStart">, typeof dims>(true);

// A key a look does not set, and a value below 0 for a key that reads none.
same<
  Look.Checked<{ readonly padding: "1rem" }>,
  { readonly padding: "strict-css: write paddingBlock and paddingInline" }
>(true);

same<
  Look.Checked<{ readonly colour: "#fff" }>,
  { readonly colour: 'strict-css: "colour" is not a property a look sets' }
>(true);

same<
  Look.Checked<{ readonly paddingInline: "-1rem"; readonly flexGrow: -1; readonly zIndex: -1 }>,
  {
    readonly paddingInline: 'strict-css: "paddingInline" takes no value below 0';
    readonly flexGrow: 'strict-css: "flexGrow" takes no value below 0';
    readonly zIndex: -1;
  }
>(true);

// @ts-expect-error a padding below 0 is a declaration the browser drops
Look.make({ paddingInline: "-1rem" });

// A margin, an offset and a layer may be below 0.
Look.make({ marginInline: "-1rem", outlineOffset: "-2px", zIndex: -1 });

// A sealed element: what its class, its style and a hook say.
const sealed = h.div.pipe(Style.on(faint));

same<
  Parameters<typeof sealed.attr<"Style">>[0],
  "Style" &
    Style.SealedBy<"this element's class and style are set by its looks: pass a look to the component's style option, or Style.set for a number">
>(true);

same<typeof sealed.forward, never>(true);

same<
  Style.Unsealed<typeof sealed>,
  Style.SealedBy<"this element has its looks already: give every look to one Style.on or Style.part">
>(true);

same<Style.Unsealed<typeof h.div>, unknown>(true);

// @ts-expect-error `Style` is the style attribute: effect/ui folds the case of the name
sealed.attr("Style", "box-shadow:none");

// @ts-expect-error and `CLASS` the class, in a record too
sealed.attrs({ CLASS: "mine" });

// @ts-expect-error a hook set now would get the element after its looks were checked
sealed.forward(() => h.div);

// @ts-expect-error an element takes its looks once
sealed.pipe(Style.on(faint));

// @ts-expect-error and once from a part too
Style.part(sealed, root, [dims]);

// The element first: the part's function reads its type from it, with no annotation.
const pressed = Style.part(h.button, root, [dims], undefined, (element) =>
  UiButton.Button(h, { element }),
);

same<typeof pressed.class, never>(true);

// A part that may draw nothing gives an element or `undefined`.
const maybe = Style.part(h.div, root, [dims], undefined, (element) => (open ? element : undefined));

same<undefined extends typeof maybe ? true : false, true>(true);

// Two conditions or more, each with what it reads.
const all = Cond.all(Cond.hover, Cond.hoverable, Cond.state("open"), Cond.not(Cond.disabled));

same<typeof all, Cond.Cond<"open", false>>(true);

same<
  ReturnType<typeof Cond.all<[typeof Cond.hoverable, typeof Cond.reducedMotion]>>,
  Cond.Cond<never, true>
>(true);

// @ts-expect-error one condition is itself
Cond.all(Cond.hover);
