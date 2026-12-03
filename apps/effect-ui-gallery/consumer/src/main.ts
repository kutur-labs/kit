import { Effect, Layer, Schema } from "effect";
import { BrowserHost, Html, HtmlHead } from "effect/ui/html";

import { Project } from "./ui/project.ts";
import { bodyClass, htmlClass } from "./ui/theme.ts";

// The root writes the page's look from its `head`, as the README has it.
const App = Html.component({
  name: "App",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [HtmlHead.htmlClass(htmlClass("system")), HtmlHead.bodyClass(bodyClass)],
  view: (h) => Project(h, { props: { open: false } }),
});

const root = document.getElementById("root");

if (root === null) throw new Error("index.html has no #root.");

Layer.launch(BrowserHost.mount(App, {}, root)).pipe(Effect.runFork);
