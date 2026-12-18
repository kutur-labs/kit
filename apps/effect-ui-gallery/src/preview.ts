import * as Drawing from "@kutur-kit/strict-css/Drawing";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { field } from "@kutur-kit/ui/looks";
import { Effect, Layer, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";

import { anchorOf, families, entries } from "./catalog.ts";
import { componentPage } from "./component-page.ts";
import { body, html } from "./theme.css.ts";
import { initial } from "./theme.ts";

import { button } from "@kutur-kit/ui/button.css";
import "./styles.css";
import "../preview/layout.css";

const requested = new URLSearchParams(location.search).get("page");

const page = entries.find((entry) => entry.page === requested)?.page ?? "button";

const Preview = Html.component({
  name: "Preview",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Style.htmlClass(html, { ...initial, stickyHeader: false }), Style.bodyClass(body)],
  view: (h) => componentPage(h, page),
});

const root = document.querySelector("main");

const picker = document.querySelector("select");

const controls = document.getElementById("examples");

const reset = document.getElementById("reset");

if (!root || !picker || !controls || !reset) throw new Error("Missing preview controls");

picker.className = Drawing.make(field.box)[0];

reset.className = Drawing.make(button, {
  props: {
    variant: "outline",
    tone: undefined,
    size: undefined,
    icon: undefined,
    active: undefined,
    disabled: undefined,
  },
})[0];

const ready = new MutationObserver(() => {
  const sections = [...root.querySelectorAll(":scope > div > section")];

  if (!sections.length) return;
  ready.disconnect();
  document.title = root.querySelector("h1")?.textContent ?? page;

  for (const section of sections) {
    picker.add(new Option(section.querySelector("h2")?.textContent ?? page));
  }

  const select = () => {
    for (const [index, section] of sections.entries())
      section.toggleAttribute("hidden", index !== picker.selectedIndex);
  };

  picker.addEventListener("change", select);
  picker.disabled = sections.length === 1;
  select();
  controls.hidden = false;
});

ready.observe(root, { childList: true, subtree: true });

reset.addEventListener("click", () => location.reload());

// Gallery links point at its router. In the docs they open the corresponding component heading.
root.addEventListener("click", (event) => {
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  const path = link?.getAttribute("href");

  if (!path?.startsWith("/")) return;
  event.preventDefault();
  const base = "/docs/effect-ui/components";

  for (const family of families) {
    const target = family.pages.find((entry) => "/" + entry.page === path);

    if (target) {
      window.parent.location.assign(`${base}/${anchorOf(family)}#${target.title.toLowerCase()}`);

      return;
    }
  }

  window.parent.location.assign(base);
});

Effect.runFork(Layer.launch(BrowserHost.mount(Preview, {}, root)));
