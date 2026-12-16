// What `wrap` places beside the drawn element is required by the element `Style.on` returns:
// a view that draws it requires the same. Each `@ts-expect-error` is a refusal that holds.
import type * as View from "effect/ui/View";

import * as Schema from "effect/Schema";
import * as Command from "effect/ui/Command";
import * as Html from "effect/ui/html/Html";

import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

declare const h: Html.H<never>;

const card = Look.make({ display: "grid" });

class Saved extends Command.Service<Saved>()("types/wrapped/Saved", {
  args: Schema.Struct({}),
  success: Schema.Void,
}) {}

// A component whose update runs a command: its view requires the command's service.
const Saving = Html.component({
  name: "Saving",
  model: Schema.Struct({}),
  message: Schema.Literal("save"),
}).make({
  init: ($) => $.set({}),
  update: ($) => $.run(Saved.make({}).pipe(Command.asNoop)),
  view: (view) => view.button.on("click", "save").children("Save"),
});

// The drawn element, placed beside a child that requires the service.
const beside = Style.on(h, "div", card, {
  wrap: (drawn) => h.section.children(drawn, Saving(h, {})),
});

// And with the child among its own children, after its caller's.
const within = Style.on(h, "div", card, { wrap: (drawn) => drawn.children(Saving(h, {})) });

const alone = Style.on(h, "div", card, { wrap: (drawn) => h.section.children(drawn) });

// What a view requires of the element, as its parent reads it.
type Needs<Element> = Element extends { readonly "~R"?: (_: never) => infer R } ? R : "none";

holds<Equal<Needs<typeof beside>, Saved>>();

holds<Equal<Needs<typeof within>, Saved>>();

// `Placement` is the drawn element's own: an element placed with nothing beside it requires
// what it did before.
holds<Equal<Needs<typeof alone>, never>>();

export const providing: View.Content<never, Saved> = h.main.children(beside, within);

export const asking: View.Content<never> = alone;

// @ts-expect-error -- the service of what `wrap` put beside the element is required by its view
export const dropped: View.Content<never> = beside;

// @ts-expect-error -- and by a parent of the element
export const held: View.Content<never> = h.main.children(within);
