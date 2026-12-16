// Toast on the server, with no browser: the region the toasts lie in, and a toast's elements.
// A provider holds no toast until one is sent, so a toast is drawn here from an item written
// out, as the provider's view is given one.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastProvider,
  ToastRoot,
  ToastTitle,
  ToastViewport,
  type ToastItem,
} from "../src/components/toast.ts";
import { did, drawn, type Message } from "./draw.ts";
import { properties, valueOf, valuesWhen, withAttribute, withText } from "./html.ts";
import { Notices } from "./usage/toast.ts";

const saved: ToastItem = {
  id: "saved",
  title: "Draft saved",
  description: "Version 2 is in the history.",
  transitionStatus: undefined,
  limited: false,
};

const stack = (toast: ToastItem) =>
  drawn((h: Html.H<Message>) =>
    ToastProvider(h, {
      props: {},
      onEmit: { Dismissed: () => undefined },
      view: (toasts) =>
        ToastViewport(h, toasts).children(
          ToastRoot(h, toasts, toast).children(
            ToastContent(h, toasts, toast).children(
              ToastTitle(h, toasts, toast).children(toast.title),
              toast.description !== undefined &&
                ToastDescription(h, toasts, toast).children(toast.description),
              ToastAction(h, toasts, toast, { onPress: did }).children("Undo"),
              ToastClose(h, toasts, toast),
            ),
          ),
        ),
    }),
  );

describe("Toast", () => {
  it.effect("draws the region in the corner at the end of the page's last line", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) => Notices(h, h.p.children("The page")));
      const region = withAttribute(all, "role", "region");

      expect(region.attributes.get("aria-label")).toBe("Notifications");
      expect(region.attributes.get("popover")).toBe("manual");
      expect(valueOf(region, "inset-block-start")).toBe("auto");
      expect(valueOf(region, "inset-inline-start")).toBe("auto");
      // The browser's box of a popover is taken off it, and its shadow holds its focus ring.
      expect(valueOf(region, "border-style")).toBe("none");
      expect(properties(region)).toEqual(expect.arrayContaining(["block-size", "box-shadow"]));
    }),
  );

  it.effect("draws a toast as a raised surface on the region's bottom edge", () =>
    Effect.gen(function* () {
      const all = yield* stack(saved);
      const root = withAttribute(all, "data-toast-root");
      const title = withText(all, "Draft saved");

      expect(root.ancestors[0]).toBe(withAttribute(all, "role", "region"));
      expect(root.attributes.get("aria-labelledby")).toBe(title.attributes.get("id"));
      expect(valueOf(root, "position")).toBe("absolute");
      expect(valueOf(root, "inset-block-end")).toBe("0");
      expect(valueOf(root, "opacity")).toBeUndefined();
      expect(properties(root)).toEqual(
        expect.arrayContaining(["background-color", "box-shadow", "translate", "scale"]),
      );
      // The box over the gap above it, which keeps the pointer on a spread stack.
      expect(properties(root)).toContain("::after block-size");
    }),
  );

  it.effect("fades a toast in from below its place, and hides one past the limit", () =>
    Effect.gen(function* () {
      const rootOf = (toast: ToastItem) =>
        Effect.map(stack(toast), (all) => withAttribute(all, "data-toast-root"));

      const resting = yield* rootOf(saved);
      const starting = yield* rootOf({ ...saved, transitionStatus: "starting" });
      const limited = yield* rootOf({ ...saved, limited: true });

      expect(valueOf(starting, "opacity")).toBe("0");
      expect(valuesWhen(starting, "opacity", ":focus-visible")).toEqual(["1"]);
      expect(valueOf(starting, "translate")).not.toBe(valueOf(resting, "translate"));
      expect(valueOf(starting, "translate")).toContain("100%");
      expect(valueOf(limited, "opacity")).toBe("0");
      expect(valueOf(limited, "pointer-events")).toBe("none");
      expect(valueOf(limited, "translate")).toBe(valueOf(resting, "translate"));
    }),
  );

  it.effect("draws an error's title in the danger color", () =>
    Effect.gen(function* () {
      const plain = withText(yield* stack(saved), "Draft saved");
      const error = withText(yield* stack({ ...saved, type: "error" }), "Draft saved");

      expect(properties(plain)).not.toContain("color");
      expect(properties(error)).toContain("color");
    }),
  );

  it.effect("centres the buttons on the text, over two lines where there is a description", () =>
    Effect.gen(function* () {
      const tall = yield* stack(saved);
      const line = yield* stack({ ...saved, description: undefined });

      const close = withAttribute(tall, "aria-label", "Dismiss");

      expect(close.tag).toBe("button");
      expect(valueOf(withText(tall, "Undo"), "grid-column-start")).toBe("2");
      expect(valueOf(close, "grid-column-start")).toBe("3");
      expect(valueOf(close, "grid-row-end")).toBe("span 2");
      expect(valueOf(withText(tall, "Undo"), "grid-row-end")).toBe("span 2");
      expect(valueOf(withAttribute(line, "aria-label", "Dismiss"), "grid-row-end")).toBeUndefined();
      expect(line.some(({ text }) => text === "Version 2 is in the history.")).toBe(false);
    }),
  );
});
