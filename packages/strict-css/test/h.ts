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

/** The helper a view is given, taken from a rendered page. */
export const helper = Effect.gen(function* () {
  const held: Array<Html.H<never>> = [];

  yield* rendered((h) => {
    held.push(h);

    return h.div;
  });

  const [h] = held;

  return h ?? (yield* Effect.die("The page's view did not run."));
});

/** An element as a render builds it: its tag, its attributes and its properties. */
export const built = <Handlers, Node>(
  builder: View.ElementBuilder<never, unknown, Handlers, Node>,
) => View.build(builder, []);
