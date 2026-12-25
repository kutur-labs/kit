// The app's one page: a look of its own and a Button of the package.
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Button } from "@kutur-kit/ui/button";
import { Schema } from "effect";
import { Route, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { title } from "./page.css.ts";

export const PageRoute = Route.union({ Home: Route.make("/"), NotFound: Route.make("/*") });

const Message = UiSchema.TaggedEnum({ Did: {} });

export const Page = Html.component({
  name: "Page",
  props: Schema.Struct({ route: PageRoute }),
  model: Schema.Struct({}),
  message: Message,
}).make({
  init: () => ({}),
  update: { Did: ($) => $.model },
  view: (h) =>
    h.main.children(
      Style.on(h, "h1", title).children("Title"),
      Button(h, { variant: "solid", onPress: Message.Did() }).children("Save changes"),
    ),
});
