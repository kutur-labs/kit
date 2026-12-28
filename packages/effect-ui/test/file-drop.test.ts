// FileDrop with no browser: the zone around its trigger and its text on the server, and the file
// pickers its trigger opens on the test host.
import { describe, expect, it } from "@effect/vitest";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Effect, Layer, Predicate, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { TestFiles } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import { Button } from "../src/components/button.ts";
import { root } from "../src/components/file-drop.css.ts";
import { FileDrop, FileDropRoot } from "../src/components/file-drop.ts";
import { Upload } from "./app/upload.ts";
import { done, drawn, type Message } from "./draw.ts";
import { atRest, properties, valueOf, withText, type Rendered } from "./html.ts";
import { Scans } from "./usage/file-drop.ts";

const zone = (props: { readonly disabled?: boolean }) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      FileDrop(h, {
        props,
        onEmit: { Picked: done, Rejected: () => undefined },
        view: (fileDrop) =>
          FileDropRoot(h, fileDrop).children(
            fileDrop
              .trigger(Button(h, { props: { disabled: fileDrop.disabled } }))
              .children("Choose files"),
          ),
      }),
    ),
    (all) => {
      const trigger = withText(all, "Choose files");
      const around = trigger.ancestors[0];

      if (around === undefined) throw new Error("The trigger is in no zone.");

      return { trigger, zone: around };
    },
  );

// The zone as the recipe draws it for a state the server never renders: files over it.
// The tokens an element themes where no condition holds: a surface sets its ground's.
const themes = (element: Rendered): ReadonlyArray<string> =>
  atRest(element).filter((declaration) => declaration.startsWith("--"));

const drawnWith = (props: { readonly over: boolean; readonly disabled: boolean }) =>
  Effect.map(
    drawn((h: Html.H<Message>) => Style.on(h, "div", root, { props }).children("Drop")),
    (all) => withText(all, "Drop"),
  );

// A zone whose trigger is a button that waits, and which itself is on or off.
const Sending = Html.component({
  name: "Sending",
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({}),
  message: UiSchema.TaggedEnum({ Picked: {} }),
}).make({
  init: () => ({}),
  update: { Picked: ($) => $.model },
  view: (h) =>
    FileDrop(h, {
      props: { disabled: h.props.disabled },
      onEmit: { Picked: () => undefined, Rejected: () => undefined },
      view: (fileDrop) =>
        FileDropRoot(h, fileDrop).children(
          fileDrop
            .trigger(Button(h, { props: { disabled: true, focusableWhenDisabled: true } }))
            .children("Choose files"),
        ),
    }),
});

// A click on the trigger, as a browser gives one to a button that is not natively disabled, and
// how many file pickers are open after it.
const picksAfterClick = (root: Pick<TestHost.TestRoot<unknown, never, unknown>, "get">) =>
  Effect.gen(function* () {
    Locator.fire(root.get(Locator.text("Choose files")), "click");
    yield* TestHost.settle;

    return (yield* TestFiles.TestFiles).pending().length;
  });

const onTestHost = Effect.provide(Layer.merge(TestHost.layer(), TestFiles.layer));

describe("FileDrop", () => {
  it.effect("draws the trigger, a Button, in a zone with a dashed edge that centres it", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) => Scans(h, done));
      const trigger = withText(all, "Choose files");
      const around = trigger.ancestors[0];

      expect(trigger.tag).toBe("button");
      expect(around?.tag).toBe("div");
      expect(around === undefined ? undefined : valueOf(around, "border-style")).toBe("dashed");
      expect(around === undefined ? undefined : valueOf(around, "justify-items")).toBe("center");
      expect(around === undefined ? undefined : valueOf(around, "text-align")).toBe("center");
    }),
  );

  it.effect("fades a disabled zone's edge, says it takes nothing and disables the trigger", () =>
    Effect.gen(function* () {
      const enabled = yield* zone({});
      const disabled = yield* zone({ disabled: true });

      expect(disabled.trigger.attributes.has("disabled")).toBe(true);
      expect(valueOf(disabled.trigger, "opacity")).toBe(".5");
      expect(valueOf(disabled.zone, "cursor")).toBe("not-allowed");
      expect(properties(enabled.zone)).not.toContain("cursor");
      expect(valueOf(disabled.zone, "border-color")).not.toBe(
        valueOf(enabled.zone, "border-color"),
      );
      // The zone dims nothing: its trigger dims itself.
      expect(properties(disabled.zone)).not.toContain("opacity");
    }),
  );

  it.effect(
    "draws a solid edge and a tint while files are over it, and keeps a disabled zone's edge",
    () =>
      Effect.gen(function* () {
        const rest = yield* drawnWith({ over: false, disabled: false });
        const over = yield* drawnWith({ over: true, disabled: false });
        const off = yield* drawnWith({ over: false, disabled: true });
        const both = yield* drawnWith({ over: true, disabled: true });

        expect(valueOf(over, "border-style")).toBe("solid");
        // Each paints the fill of the surface it is, which it themes on the ground's tokens.
        expect(themes(over)).not.toEqual(themes(rest));
        expect(valueOf(over, "border-color")).not.toBe(valueOf(rest, "border-color"));
        // Off, the edge stays the hairline it fades to, whatever is over it.
        expect(valueOf(both, "border-color")).toBe(valueOf(off, "border-color"));
        expect(valueOf(both, "border-style")).toBe("solid");
      }),
  );

  it.effect("asks for files once where the first choice disables the zone", () =>
    Effect.gen(function* () {
      const root = yield* TestHost.mount(Upload, { room: 1 });

      expect(yield* picksAfterClick(root)).toBe(1);
      yield* TestFiles.choose([new File(["scan"], "page-1.png", { type: "image/png" })]);
      yield* TestHost.settle;
      expect(root.model()?.names).toEqual(["page-1.png"]);
      expect(yield* picksAfterClick(root)).toBe(0);
    }).pipe(onTestHost),
  );

  // Why the README has the zone disabled too: the button stops its own press alone.
  it.effect.each([
    { asks: "asks for files", zone: "an enabled", disabled: false, picks: 1 },
    { asks: "asks for no files", zone: "a disabled", disabled: true, picks: 0 },
  ])("$asks as a waiting button in $zone zone is pressed", ({ disabled, picks }) =>
    Effect.gen(function* () {
      const root = yield* TestHost.mount(Sending, { disabled });
      const trigger = root.get(Locator.text("Choose files"));

      // A person can press it: it waits with `aria-disabled` and is not natively disabled, which
      // the test host would not hold a click back for.
      expect(
        Predicate.isTagged(trigger, "Element")
          ? [trigger.attrs["aria-disabled"], "disabled" in trigger.attrs]
          : undefined,
      ).toEqual(["true", false]);
      expect(yield* picksAfterClick(root)).toBe(picks);
    }).pipe(onTestHost),
  );
});
