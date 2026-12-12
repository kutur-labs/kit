import { Button } from "@kutur-kit/effect-ui/button";
// An app with no plugin: Node runs the package's compiled modules as they are published.
import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html, HtmlServer } from "effect/ui/html";

const Message = UiSchema.TaggedEnum({ Did: {} });

const Page = Html.component({ name: "Page", model: Schema.Struct({}), message: Message }).make({
  init: () => ({}),
  update: { Did: ($) => $.model },
  view: (h) => h.main.children(Button(h, { variant: "solid" }).children("Save changes")),
});

// oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- this is an app's server entry, not a test: it runs its effect here
const { html } = await Effect.runPromise(HtmlServer.renderToHtml(Page, {}));

process.stdout.write(html);
