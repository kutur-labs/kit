// The README's customising examples, rendered: a Scene's view is data, so each case reads the
// classes a part gets, with the theme's own and with the example's layer over them.
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { Button } from "../src/button.ts";
import { Dialog, DialogTrigger } from "../src/dialog.ts";
import { brand } from "./app/brand.stylex.ts";
import {
  InvertedDialog,
  PillDialog,
  PillTrigger,
  PrimaryPill,
  styles,
  UnpaddedDialog,
  WideDialog,
} from "./app/customise.ts";
import { classesOf, tokensOf } from "./scene.ts";

// An open dialog of `Confirm`, and a detached trigger and two buttons beside it.
const page = (
  name: string,
  Confirm: ReturnType<typeof Dialog.restyle>,
  Opener: ReturnType<typeof DialogTrigger.restyle>,
) =>
  Html.component({ name, model: Schema.Struct({}), message: Schema.Never }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Confirm(h, {
        props: { open: true },
        onEmit: {
          RequestedOpen: () => undefined,
          RequestedClose: () => undefined,
          Settled: () => undefined,
        },
        view: (dialog) =>
          h.div(
            dialog.trigger(h.button.attr("data-testid", "trigger")),
            Opener(h, { props: { open: false } }).attr("data-testid", "opener"),
            Button(h).attr("data-testid", "button"),
            PrimaryPill(h).attr("data-testid", "primary-pill"),
            dialog
              .portal(h.dialog)
              ?.children(
                dialog
                  .viewport(h.div)
                  .children(
                    dialog
                      .popup(h.div.attr("data-testid", "popup"))
                      .children(dialog.close(h.button.attr("data-testid", "close"))),
                  ),
              ),
          ),
      }),
  });

const classes = (
  Confirm: ReturnType<typeof Dialog.restyle>,
  id: string,
  Opener: ReturnType<typeof DialogTrigger.restyle> = DialogTrigger,
) => classesOf(Scene.start(page("Page", Confirm, Opener), {}).get(Locator.testId(id)));

const without = (all: ReadonlyArray<string>, some: ReadonlyArray<string>) =>
  all.filter((token) => !some.includes(token));

describe("customising", () => {
  // The tokens read var(--eus-*): an override reaches them only under its literal name, one that
  // varies by condition included.
  it("keeps the literal --eus-* names of an app's overrides", () => {
    expect(brand).toMatchObject({
      "--eus-color-accent": "var(--eus-color-accent)",
      "--eus-radius-control": "var(--eus-radius-control)",
      "--eus-space-md": "var(--eus-space-md)",
    });
  });

  it("gives a part the theme's look without a layer", () => {
    expect(classes(Dialog, "popup")).not.toEqual([]);
  });

  it("adds a layer's property to the theme's on that part alone", () => {
    const themed = classes(Dialog, "popup");

    expect(classes(WideDialog, "popup")).toEqual([...themed, ...tokensOf(styles.wide)].sort());
    expect(classes(WideDialog, "close")).toEqual(classes(Dialog, "close"));
  });

  it("drops the theme's value for a property a layer sets to null", () => {
    const themed = classes(Dialog, "popup");
    const unpadded = classes(UnpaddedDialog, "popup");

    expect(without(unpadded, themed)).toEqual([]);
    expect(without(themed, unpadded)).toHaveLength(1);
  });

  it("sets tokens on one part beside the theme's look", () => {
    expect(classes(InvertedDialog, "popup")).toEqual(
      [...classes(Dialog, "popup"), ...tokensOf(styles.inverted)].sort(),
    );
  });

  it("layers the theme's own layer and an app's over the theme, the later winning", () => {
    const plain = classes(Dialog, "button");
    const layered = classes(Dialog, "primary-pill");
    const added = tokensOf(Button.primary.root, styles.pill);

    expect(without(added, layered)).toEqual([]);
    expect(without(added, plain)).toEqual(added);
    // One class per property: the layers' fill, edge, text and radius replace the theme's.
    expect(without(plain, layered)).not.toEqual([]);
    expect(layered.length).toBeLessThan(plain.length + added.length);
  });

  it("gives a detached trigger the trigger part's look, from the same layer", () => {
    expect(classes(Dialog, "opener")).toEqual(classes(Dialog, "trigger"));
    expect(classes(PillDialog, "opener", PillTrigger)).toEqual(classes(PillDialog, "trigger"));
    expect(without(tokensOf(styles.pill), classes(PillDialog, "opener", PillTrigger))).toEqual([]);
    expect(without(tokensOf(styles.pill), classes(Dialog, "opener"))).toEqual(
      tokensOf(styles.pill),
    );
  });
});
