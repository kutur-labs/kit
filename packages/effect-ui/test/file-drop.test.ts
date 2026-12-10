// FileDrop on the server, with no browser: the zone around its trigger and its text.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Effect } from "effect";

import { Button } from "../src/components/button.ts";
import { root } from "../src/components/file-drop.css.ts";
import { FileDrop, FileDropRoot } from "../src/components/file-drop.ts";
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
});
