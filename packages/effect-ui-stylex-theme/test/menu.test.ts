// One layer for a Menu, a MenuTrigger and a ContextMenu, read from a Scene's view: each takes the
// styles objects `Menu.restyle` takes and reads the key of its own trigger.
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ContextMenu, Menu, MenuTrigger } from "../src/menu.ts";
import { classesOf, tokensOf } from "./scene.ts";

const styles = stylex.create({
  pill: { borderRadius: 9999 },
  dashed: { outlineStyle: "dashed" },
  wide: { minInlineSize: "20rem" },
});

const layer = { trigger: styles.pill, contextTrigger: styles.dashed, popup: styles.wide };

const items = [{ value: "copy", label: "Copy" }];

const onEmit = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Picked: () => undefined,
  Highlighted: () => undefined,
  Settled: () => undefined,
};

// A menu, a detached trigger and a context menu, each the theme's own or with the layer.
const page = (
  name: string,
  Edit: ReturnType<typeof Menu.restyle>,
  More: ReturnType<typeof MenuTrigger.restyle>,
  Row: ReturnType<typeof ContextMenu.restyle>,
) =>
  Html.component({ name, model: Schema.Struct({}), message: Schema.Never }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      h.div(
        // A ContextMenu is a Menu, so the two are told apart by their keys.
        Edit(h, {
          key: "edit",
          props: { open: false, items },
          onEmit: { ...onEmit, RequestedQuery: () => undefined },
          view: (menu) =>
            h.div(
              menu.trigger({ element: h.button.attr("data-testid", "trigger") }),
              menu.positioner(h.div).children(menu.popup(h.div.attr("data-testid", "popup"))),
            ),
        }),
        More(h, { props: { open: false, popupId: "more" } }).attr("data-testid", "detached"),
        Row(h, {
          key: "row",
          props: { open: false, items },
          onEmit,
          view: (menu) =>
            h.div(
              menu.trigger(h.div.attr("data-testid", "area")),
              menu
                .positioner(h.div)
                .children(menu.popup(h.div.attr("data-testid", "context-popup"))),
            ),
        }),
      ),
  });

const Themed = page("Themed", Menu, MenuTrigger, ContextMenu);

const Layered = page(
  "Layered",
  Menu.restyle(layer),
  MenuTrigger.restyle(layer),
  ContextMenu.restyle(layer),
);

const themed = () => Scene.start(Themed, {});

const layered = () => Scene.start(Layered, {});

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

const missing = (wanted: ReadonlyArray<string>, from: ReadonlyArray<string>) =>
  wanted.filter((token) => !from.includes(token));

describe("Menu, MenuTrigger and ContextMenu", () => {
  it("give a detached trigger the look of the menu's own trigger", () => {
    const scene = themed();

    expect(classes(scene, "trigger")).not.toEqual([]);
    expect(classes(scene, "detached")).toEqual(classes(scene, "trigger"));
  });

  it("give a context menu's popup the look of a menu's", () => {
    const scene = themed();

    expect(classes(scene, "context-popup")).toEqual(classes(scene, "popup"));
  });

  it("read one layer: its trigger for both triggers, its contextTrigger for the area", () => {
    const scene = layered();
    const pill = tokensOf(styles.pill);
    const dashed = tokensOf(styles.dashed);

    expect(missing(pill, classes(scene, "trigger"))).toEqual([]);
    expect(missing(pill, classes(scene, "detached"))).toEqual([]);
    expect(missing(dashed, classes(scene, "area"))).toEqual([]);
    expect(missing(pill, classes(scene, "area"))).toEqual(pill);
    expect(missing(tokensOf(styles.wide), classes(scene, "context-popup"))).toEqual([]);
  });

  it("leave the theme's own components without the layer's styles", () => {
    const scene = themed();

    expect(missing(tokensOf(styles.pill), classes(scene, "detached"))).toEqual(
      tokensOf(styles.pill),
    );
    expect(missing(tokensOf(styles.dashed), classes(scene, "area"))).toEqual(
      tokensOf(styles.dashed),
    );
  });
});
