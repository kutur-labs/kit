// What ToastStyle relies on that no type shows: the data attributes the view of @effect/ui-kit's
// ToastProvider writes on each part, which the State types are read from, the custom properties
// the Styles documentation names, and that it writes no other inline declaration, which a part's
// styles would lose to. test/types/parts.ts checks the parts.
import { ToastProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["viewport", "root", "content", "title", "description", "action", "close"] as const;

const scene = (props: Parameters<typeof ToastProvider.init>[0]) =>
  Scene.start(ToastProvider, props, {
    elements: Html,
    view: (stack, h) =>
      stack
        .viewport(h.div.attr("data-testid", "viewport"))
        .children(
          stack.toasts.map((toast) =>
            stack
              .root({ element: h.div.attr("data-testid", "root"), toast })
              .children(
                stack
                  .content({ element: h.div.attr("data-testid", "content"), toast })
                  .children(
                    stack.title({ element: h.strong.attr("data-testid", "title"), toast }),
                    stack.description({ element: h.p.attr("data-testid", "description"), toast }),
                    stack.action({ element: h.button.attr("data-testid", "action"), toast }),
                    stack.close({ element: h.button.attr("data-testid", "close"), toast }),
                  ),
              ),
          ),
        ),
  });

// The provider's Model with three measured toasts, newest first: the front one without a type,
// the last one announced at once.
const stack = {
  toasts: [
    { id: "saved", title: "Saved", transition: "shown", height: 40 },
    { id: "sent", title: "Sent", type: "success", transition: "shown", height: 40 },
    {
      id: "failed",
      title: "Failed",
      type: "error",
      priority: "high",
      transition: "shown",
      height: 40,
    },
  ],
  hovering: false,
  focused: false,
  windowFocused: true,
};

const [saved, sent, failed] = stack.toasts;

// Every state the view draws a part in: no toast, a stack at rest, one past its limit, expanded by
// the pointer and by focus, and with a toast just added and one closing.
const scenes = () => [
  scene({}),
  scene({}).given(stack),
  scene({ limit: 2, topLayer: false }).given(stack),
  scene({}).given({ ...stack, hovering: true }),
  scene({}).given({ ...stack, focused: true }),
  scene({}).given({
    ...stack,
    toasts: [
      { ...saved, transition: "starting", height: 0 },
      { ...sent, transition: "ending", height: 0 },
      failed,
    ],
  }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the data attributes ToastStyle's states are read from", () => {
  const type = { "data-type": ["error", "success"] };
  const found = seen();

  // data-toast-root is how the viewport finds its own toasts: each root holds the provider's id.
  const own = scene({})
    .given(stack)
    .all(Locator.testId("root"))
    .map((root) => root.attrs?.["data-toast-root"]);

  expect(new Set(own).size).toBe(1);

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes ToastProvider's view writes changed. Read each State in src/toast-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    viewport: { "data-expanded": [""] },
    root: {
      ...type,
      "data-expanded": [""],
      "data-limited": [""],
      "data-starting-style": [""],
      "data-ending-style": [""],
      "data-toast-root": [own[0]],
    },
    content: { "data-expanded": [""], "data-behind": [""] },
    title: type,
    description: type,
    action: type,
    close: type,
  });
});

it("@effect/ui-kit's view writes only custom properties inline on ToastProvider's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Toast">()({
      viewport: [],
      root: [],
      content: [],
      title: [],
      description: [],
      action: [],
      close: [],
    }),
  );

  expect(found["viewport"]?.custom()).toEqual(["--toast-frontmost-height"]);
  expect(found["root"]?.custom()).toEqual(["--toast-height", "--toast-index", "--toast-offset-y"]);
});
