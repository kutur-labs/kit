// effect/ui's own element builders, as a view is given them, for tests that build one element
// and read what it holds. `built` runs the element's `forward` hooks, as a render does.
import { Effect, Schema } from "effect";
import { View } from "effect/ui";
import { Html, HtmlServer } from "effect/ui/html";

/** Renders a view as a page's server render does. */
export const rendered = (view: (h: Html.H<never>) => View.Content<never>) =>
  HtmlServer.renderToHtml(
    Html.component({ name: "Page", model: Schema.Struct({}), message: Schema.Never }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) => h.main.children(view(h)),
    }),
    {},
  );

const held: Array<Html.H<never>> = [];

// effect/ui makes the helper for a render and has no other way to one: it is taken from a page.
// oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- the helper is taken once, before any test, for tests that build elements with no effect to run: no clock, no service and no scope is in play
await Effect.runPromise(
  rendered((h) => {
    held.push(h);

    return h.div;
  }),
);

const [first] = held;

if (first === undefined) throw new Error("The page's view did not run.");

/** The helper a view is given. */
export const h: Html.H<never> = first;

/** An element as a render builds it: its tag, its attributes and its properties. */
export const built = <Handlers, Node>(
  builder: View.ElementBuilder<never, unknown, Handlers, Node>,
) => View.build(builder, []);
