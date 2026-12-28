// An app of two pages, one of them the README's form: a route that leaves the form unmounts it,
// and Back mounts it again from what the Router saved. The browser tests mount it.

import { Schema } from "effect";
import { Route, Router, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { Profile } from "../guide/saving.ts";

export const AppRoute = Route.union({
  Profile: Route.make("/"),
  About: Route.make("/about"),
});

const Message = UiSchema.TaggedEnum({ ChangedRoute: { route: AppRoute } });

export const Routed = Html.component({
  name: "Routed",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: Message,
}).make({
  init: ({ props }) => ({ route: props.route }),
  update: { ChangedRoute: (_, { route }) => ({ route }) },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => Message.ChangedRoute({ route })),
  ],
  view: (h, { route }) =>
    h.main.children(
      h.a.attr("href", AppRoute.About.href()).children("About"),
      AppRoute.match(route, {
        Profile: () => Profile(h, {}),
        About: () => h.h1.children("About"),
      }),
    ),
});
