// Switch on the server, with no browser: the track and its thumb in each state.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Switch, SwitchRoot } from "../src/components/switch.ts";
import { done, drawn, type Message } from "./draw.ts";
import { atRest, properties, valueOf, withAttribute, within } from "./html.ts";

type Props = Parameters<typeof Switch<Message, never>>[1]["props"];

const track = (props: Props) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      Switch(h, { props, onToggle: done, view: (parts) => SwitchRoot(h, parts) }),
    ),
    (all) => {
      const root = withAttribute(all, "role", "switch");
      const [thumb] = within(all, root);

      if (thumb === undefined) throw new Error("The track holds no thumb.");

      return { root, thumb };
    },
  );

describe("Switch", () => {
  it.effect("draws a round track with its thumb inside, and slides and fills it once on", () =>
    Effect.gen(function* () {
      const off = yield* track({ checked: false });
      const on = yield* track({ checked: true });

      expect(off.root.tag).toBe("button");
      expect(valueOf(off.root, "border-radius")).toBe("9999px");
      expect(off.thumb.tag).toBe("span");
      expect(off.thumb.attributes.get("aria-hidden")).toBe("true");
      // Off, the thumb is at the track's start; on, a thumb's width from it.
      expect(atRest(off.thumb)).toContain("margin-inline:0");
      expect(valueOf(on.thumb, "margin-inline-start")).toBeDefined();
      expect(valueOf(on.thumb, "margin-inline-start")).not.toBe("0");
      expect(valueOf(on.root, "background-color")).not.toBe(valueOf(off.root, "background-color"));
      expect(on.root.attributes.get("aria-checked")).toBe("true");
    }),
  );

  it.effect("dims a disabled switch and marks a read-only one", () =>
    Effect.gen(function* () {
      const plain = yield* track({ checked: false });
      const disabled = yield* track({ checked: false, disabled: true });
      const readOnly = yield* track({ checked: false, readOnly: true });

      expect(properties(plain.root)).not.toContain("opacity");
      expect(valueOf(disabled.root, "opacity")).toBe(".5");
      expect(valueOf(plain.root, "cursor")).toBe("pointer");
      expect(valueOf(readOnly.root, "cursor")).toBe("default");
    }),
  );
});
