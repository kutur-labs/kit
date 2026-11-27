// Runs in Chromium: the themed Form, on which the theme sets nothing and `restyle` sets the
// app's layout.
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Form } from "../../src/form.ts";
import { space } from "../../src/tokens.stylex.ts";
import { Account } from "../app/account.ts";
import { container } from "./page.ts";

const styles = stylex.create({ stack: { display: "grid", gap: space.xl } });

const Stacked = Form.restyle({ root: styles.stack });

const Forms = Html.component({
  name: "Forms",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Form(h, {
        key: "plain",
        onEmit: () => undefined,
        view: (form) =>
          form.root(h.form.attr("aria-label", "Plain")).children(h.button.children("Send")),
      }),
      Stacked(h, {
        key: "stacked",
        onEmit: () => undefined,
        view: (form) =>
          form.root(h.form.attr("aria-label", "Stacked")).children(h.button.children("Save")),
      }),
    ),
});

it.live(
  "leaves a form as the browser lays it out, and lays a restyled one out as its layer says",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Forms, {}, yield* container());

      const layout = (name: string) => {
        const { display, rowGap } = getComputedStyle(page.getByRole("form", { name }).element());

        return `${display} ${rowGap}`;
      };

      expect(layout("Plain")).toBe("block normal");
      expect(layout("Stacked")).toBe("grid 24px");
    }),
);

// A themed Button is a plain button unless its `type` prop says otherwise, whatever attribute the
// view chains on it: the README's form names the prop on its Save button.
it.live("submits the README's account form with its Save button", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Account,
      { locked: false, readOnly: false, validated: false },
      yield* container(),
    );

    const error = page.getByText("Enter your name.");

    yield* Effect.promise(() => expect.element(error).not.toBeInTheDocument());
    yield* Effect.promise(() => page.getByRole("button", { name: "Save" }).click());
    // The name is empty, which the form reports once it was submitted.
    yield* Effect.promise(() => expect.element(error).toBeVisible());
  }),
);
