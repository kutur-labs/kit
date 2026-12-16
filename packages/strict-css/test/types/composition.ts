import type * as Drawing from "../../src/Drawing.ts";
// The additions, used and refused. Every `@ts-expect-error` here is a rejection that holds;
// tsrs reports an unused one.
import type * as Html from "effect/ui/html/Html";

import * as UiButton from "effect/ui/kit/Button";

import * as Cond from "../../src/Cond.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Override from "../../src/Override.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { size } from "../animated.ts";
import { button } from "../app/components/button.css.ts";
import { Button, type ButtonOptions } from "../app/components/button.ts";
import { root } from "../app/components/tabs.css.ts";
import { TabsElements, type TabsParts } from "../app/components/tabs.ts";
import { caps, control, fills, focus, held, ringed, sizes, tones } from "../app/looks.css.ts";
import { palette, shadow, space, tone } from "../app/tokens.css.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

declare const h: Html.H<never>;

// === 1. Forwarding: `props` names every prop of the recipe ======================================

const wide = Recipe.make(ringed, {
  base: Look.merge(focus.ring, control.base),
  variants: {
    variant: Recipe.withDefault(fills, "outline"),
    tone: Recipe.withDefault(tones, "neutral"),
    size: Recipe.optional(sizes),
    icon: Recipe.optional(caps),
    active: Recipe.flag(),
    disabled: Recipe.flag(control.disabled),
    fullWidth: Recipe.flag(Look.make({ inlineSize: "100%" })),
  },
  compound: { held: { when: { active: true }, by: "variant", looks: held } },
});

type WideOptions<Msg, R = never> = NonNullable<Parameters<typeof UiButton.Button<Msg, R>>[1]> &
  Recipe.Options<typeof wide, "disabled">;

// The view of button.ts as it stands, on a recipe that gained `fullWidth`.
export const Forgot = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "button">,
  options: WideOptions<Msg, R> = {},
) => {
  const { variant, tone, size, icon, active, style, ...kit } = options;

  return Style.on(h, "button", wide, {
    // @ts-expect-error -- A1 a variant of the recipe that the view does not name
    props: { variant, tone, size, icon, active, disabled: kit.props?.disabled === true },
    override: style,
  });
};

export const Forwards = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "button">,
  options: WideOptions<Msg, R> = {},
) => {
  const { variant, tone, size, icon, active, fullWidth, style, ...kit } = options;

  return Style.on(h, "button", wide, {
    props: { variant, tone, size, icon, active, fullWidth, disabled: kit.props?.disabled === true },
    override: style,
    part: (element) => UiButton.Button(h, { ...kit, element }),
  });
};

// A variable whose keys are optional names nothing.
declare const loose: Recipe.Props<typeof wide>;

// @ts-expect-error -- A2 props whose keys may be absent
Style.on(h, "button", wide, { props: loose });

declare const complete: Drawing.Complete<typeof wide>;

Style.on(h, "button", wide, { props: complete });

// A3 Every variant of `wide` may be left out, so it is drawn with no props, and its defaults.
export const defaults = [
  Style.on(h, "button", wide),
  Style.on(h, "button", wide, { override: undefined }),
  Style.on(h, "button", wide, { props: undefined }),
  Style.on(h, "button", wide, { part: (element) => UiButton.Button(h, { element }) }),
] as const;

holds<Equal<(typeof defaults)[0], (typeof defaults)[1]>>();

// A view that gives props still names each: A1 and A2 above.
// @ts-expect-error -- A3 some props of a recipe whose variants all have defaults
Style.on(h, "button", wide, { props: { variant: "solid" } });

// A variant with no default is one a view cannot leave out, and neither is a dynamic property.
const sized = Recipe.make(ringed, {
  base: Look.merge(
    control.base,
    Surface.own({ label: "compositionSized", fill: "transparent", ink: "#171717" }),
  ),
  variants: { size: sizes, tone: Recipe.withDefault(tones, "neutral") },
});

const percent = Token.dynamic("compositionPercent", { unit: "%", initial: 0 });

const filled = Recipe.make(ringed, {
  base: Look.make({ inlineSize: percent }),
  dynamic: { percent },
});

// @ts-expect-error -- A4 a recipe with a variant that has no default, drawn with no options
Style.on(h, "button", sized);

// @ts-expect-error -- A4 and with an override and no props
Style.on(h, "button", sized, { override: undefined });

// @ts-expect-error -- A4 and with its props left undefined
Style.on(h, "button", sized, { props: undefined });

// @ts-expect-error -- A4 a recipe with a dynamic property, drawn with no options
Style.on(h, "div", filled);

Style.on(h, "button", sized, { props: { size: "md", tone: undefined } });

Style.on(h, "div", filled, { props: { percent: 40 } });

// The head takes a recipe the same way. `<html>`'s paints the app's ground and sets no size.
const headGround = Surface.ground("compositionHead", { fill: "#ffffff", ink: "#171717" });

const page = Recipe.make(Part.make("page", Part.noFacts), {
  base: Look.merge(Surface.page(headGround), Look.make({ scrollbarGutter: "stable" })),
  variants: {
    density: Recipe.withDefault(
      { calm: Look.make({ lineHeight: 1.6 }), dense: Look.make({ lineHeight: 1.4 }) },
      "calm",
    ),
    framed: Recipe.flag(),
  },
});

declare const pageProps: Drawing.Complete<typeof page>;

Style.htmlClass(page);

Style.htmlClass(page, { ...pageProps });

Style.bodyClass(wide, { ...complete });

// @ts-expect-error -- A4 a recipe for the head with a variant that has no default
Style.htmlClass(sized);

// === 2. Several elements: one view binds the variants they share (app/components/tabs.ts) =======

declare const parts: TabsParts;

const ui = TabsElements(h, parts, { variant: "line", size: "sm" });

export const drawn = ui
  .root()
  .children(ui.list().children(ui.tab({ value: "a" }), ui.indicator()), ui.panel("a"));

// @ts-expect-error -- B1 an element takes no variant of its own: the shared ones are bound
ui.list({ variant: "segment" });

// @ts-expect-error -- B2 a case the shared variant does not have
TabsElements(h, parts, { variant: "pill" });

// === 3. Wrappers: a component that restyles the one it wraps, and still takes a `style` =========

// dialog-close.css.ts
const contract = Recipe.part(button);

holds<Equal<typeof contract, typeof ringed>>();

const placement = Part.override(
  contract,
  Look.make({
    position: "absolute",
    insetBlockStart: space.x3,
    insetInlineEnd: space.x3,
    zIndex: 1,
  }),
);

/** What a caller may still put over the close button: the button's contract, less the placement. */
export const closePart = Part.narrow(contract, placement);

// dialog-close.ts
export type CloseOptions<Msg, R = never> = Omit<ButtonOptions<Msg, R>, "style"> & {
  readonly style?: Part.OverrideOf<typeof closePart>;
};

export const DialogClose = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "button">,
  options: CloseOptions<Msg, R> = {},
) => Button(h, { ...options, style: Override.compose(placement, options.style) });

// A caller of the wrapper.
const themed = Part.override(closePart, Token.theme(tone, { base: palette.accent }));

export const close = DialogClose(h, { style: themed, variant: "ghost" });

export const bare = DialogClose(h);

// @ts-expect-error -- C1 the wrapper's caller sets a key the wrapper set
Part.override(closePart, Look.make({ position: "fixed" }));

// @ts-expect-error -- C2 nor a longhand of a group... the button's own denial still holds
Part.override(closePart, Look.make({ boxShadow: shadow.ring }));

// @ts-expect-error -- C3 an override made for the button's whole contract is not the wrapper's
DialogClose(h, { style: Part.override(contract, Look.make({ zIndex: 3 })) });

declare const forButton: Recipe.Override<typeof button>;

// @ts-expect-error -- C4 composing with an override that may set the same keys
Override.compose(placement, forButton);

// @ts-expect-error -- C5 two overrides of one key
Override.compose(placement, Part.override(contract, Look.make({ zIndex: 2 })));

// @ts-expect-error -- C6 narrowing by an override made for another contract
Part.narrow(contract, Part.override(Recipe.part(root), Look.make({ boxShadow: shadow.ring })));

// A wrapper of the wrapper narrows again.
const larger = Part.override(closePart, Look.make({ inlineSize: "3rem" }));

export const largePart = Part.narrow(closePart, larger);

export const both = Override.compose(
  Override.compose(placement, larger),
  Part.override(largePart, Look.make({ opacity: 0.5 })),
);

holds<Equal<typeof both extends Recipe.Override<typeof button> ? true : false, true>>();

// === 4. A wrap: the element drawn, placed in another ============================================

const card = Look.make({ display: "grid" });

export const framed = Style.on(h, "div", card, { wrap: (drawn) => h.section.children(drawn) });

// The element itself, with children of the component's after its caller's.
export const marked = Style.on(h, "div", card, { wrap: (drawn) => drawn.children(h.span) });

// @ts-expect-error -- D1 the wrap is given the element sealed
Style.on(h, "div", card, { wrap: (drawn) => drawn.class("x") });

// @ts-expect-error -- D1b and what it returns is sealed too
Style.on(h, "div", card, { wrap: (drawn) => drawn.children(h.span).attr("style", "color:red") });

// @ts-expect-error -- D2 and after it the element takes no hook, as before
framed.forward((node) => node);

// === 5. Types that said less than the build does ================================================

// Look.replace of one longhand of a group: the group is kept as its other longhands, as the
// build keeps it.
const padded = Look.make({ paddingInline: "1rem", color: "#f00" });

const startless = Look.replace(padded, Look.make({ paddingInlineStart: 0 }));

holds<
  Equal<
    Look.FieldsOf<typeof startless>,
    { readonly color: "#f00"; readonly paddingInlineEnd: "1rem"; readonly paddingInlineStart: 0 }
  >
>();

// @ts-expect-error -- E1 the longhand kept is set: merging it again is refused
Look.merge(startless, Look.make({ paddingInlineEnd: 0 }));

Look.replace(padded, Look.make({ paddingInline: 0 }));

// Recipe.Drawn is by longhand: a case's longhands replace the base's group.
type Start = Recipe.Drawn<typeof button, { icon: "start" }>;

holds<
  Equal<Extract<keyof Start, `paddingInline${string}`>, "paddingInlineStart" | "paddingInlineEnd">
>();

holds<
  Equal<
    Extract<keyof Recipe.Drawn<typeof button, {}>, `paddingInline${string}`>,
    "paddingInlineStart" | "paddingInlineEnd"
  >
>();

// A prop given as `undefined` draws its default, as the runtime does.
holds<
  Equal<Recipe.Drawn<typeof button, { variant: undefined }>, Recipe.Drawn<typeof button, {}>>
>();

// S9: `<html>` sets the size of `rem`, which the build's checks read as the reader's own: a root
// of 10px drew a heading of 1.5rem at 15px (scratchpad/verify-b3-contrast S3). It sets none at
// all; the page's size goes on `<body>`.

// @ts-expect-error -- a root smaller than the user's size
Style.htmlClass(Look.merge(Surface.page(headGround), Look.make({ fontSize: size("10px") })));

// @ts-expect-error -- 62.5% of the user's size
Style.htmlClass(Look.merge(Surface.page(headGround), Look.make({ fontSize: "62.5%" })));

const printed = Look.merge(
  Surface.page(headGround),
  Look.make({ fontSize: { rest: size("100%"), [Cond.print]: size("10pt") } }),
);

// @ts-expect-error -- a root smaller in one state of the page
Style.htmlClass(printed);

// @ts-expect-error -- a root larger than the user's size changes what rem means too
Style.htmlClass(Look.merge(Surface.page(headGround), Look.make({ fontSize: "112.5%" })));

const sizedPage = Recipe.make(Part.make("sizedPage", Part.noFacts), {
  base: Surface.page(headGround),
  variants: { big: Recipe.flag(Look.make({ fontSize: size("18px") })) },
});

// @ts-expect-error -- a size in a case of the page's recipe
Style.htmlClass(sizedPage);

Style.bodyClass(
  Look.make({ fontSize: { rest: size("16px"), [Cond.minWidth("80rem")]: size("18px") } }),
);

// S13: `<html>` paints the app's one ground.

// @ts-expect-error -- no ground on <html>
Style.htmlClass(Look.make({ scrollbarGutter: "stable" }));

const groundedSometimes = Recipe.make(Part.make("groundedSometimes", Part.noFacts), {
  base: Look.make({ scrollbarGutter: "stable" }),
  variants: { framed: Recipe.flag(Surface.page(headGround)) },
});

// @ts-expect-error -- a recipe of <html> with no ground in its base or in every case
Style.htmlClass(groundedSometimes);

Style.htmlClass(Surface.page(headGround));

// `<html>` draws the ground: what lies on the ground is read over its fill in the app's schemes,
// and a surface there draws its own fill and scheme (scratchpad/verify-s2-schemes html-night).
const htmlGround = Surface.ground("compositionGround", { fill: "#ffffff", ink: "#171717" });

const htmlNight = Surface.make(htmlGround, {
  label: "compositionNight",
  fill: "#000000",
  ink: "#ededed",
  scheme: "dark",
});

const htmlRecipe = Recipe.make(Part.make("htmlRecipe", Part.noFacts), {
  base: Surface.page(htmlGround),
  variants: {
    scheme: Recipe.withDefault(
      { system: Look.empty, dark: Surface.page(htmlGround, { scheme: "dark" }) },
      "system",
    ),
  },
});

const htmlSurfaced = Recipe.make(Part.make("htmlSurfaced", Part.noFacts), {
  base: Surface.page(htmlGround),
  variants: { scheme: Recipe.withDefault({ system: Look.empty, dark: htmlNight }, "system") },
});

// @ts-expect-error -- a surface on <html>
Style.htmlClass(htmlNight);

// @ts-expect-error -- the page's look merged with a surface
Style.htmlClass(Look.merge(Surface.page(htmlGround), htmlNight));

// @ts-expect-error -- a case of <html> that is a surface
Style.htmlClass(htmlSurfaced);

Style.htmlClass(htmlRecipe, { scheme: "dark" });

// S3: a scheme is written by a surface: the page's, or a region's.

// @ts-expect-error -- colorScheme as a key of a look
Look.make({ colorScheme: "dark" });

// @ts-expect-error -- colorScheme in a pseudo-element's look
Look.make({ "::backdrop": { colorScheme: "dark" } });

// @ts-expect-error -- a scheme the surface takes is light or dark
Surface.page(htmlGround, { scheme: "light dark" });

// A surface on another element is a region.
Style.bodyClass(htmlNight);
