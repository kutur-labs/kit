import { ToastProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ToastStyle } from "../../src/index.ts";
import { popoverBox } from "../../src/internal/functional-styles.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  // A property of `popoverBox.reset`, so the part's class replaces the rule's for it.
  viewport: { overflow: "clip" },
  root: { width: 320 },
  content: { gap: 4 },
  title: { fontSize: 16 },
  description: { lineHeight: 1.5 },
  action: { cursor: "pointer" },
  close: { float: "right" },
  expanded: { outlineWidth: 1 },
  limited: { visibility: "hidden" },
  starting: { opacity: 0 },
  ending: { scale: "0.9" },
  behind: { pointerEvents: "none" },
});

// A style for each type the toasts below have, and one for a toast without a type.
const types = stylex.create({
  success: { color: "green" },
  error: { color: "red" },
  none: { color: "gray" },
});

const typed = (state: ToastStyle.TypeState) => [
  state.type === "success" && types.success,
  state.type === "error" && types.error,
  state.type === null && types.none,
];

const look = {
  viewport: (state) => [s.viewport, state.expanded && s.expanded],
  root: (state) => [
    s.root,
    typed(state),
    state.expanded && s.expanded,
    state.limited && s.limited,
    state.transitionStatus === "starting" && s.starting,
    state.transitionStatus === "ending" && s.ending,
  ],
  content: (state) => [s.content, state.expanded && s.expanded, state.behind && s.behind],
  title: (state) => [s.title, typed(state)],
  description: (state) => [s.description, typed(state)],
  action: (state) => [s.action, typed(state)],
  close: (state) => [s.close, typed(state)],
} satisfies ToastStyle.Styles;

const Toasts = ToastStyle.styled(ToastProvider, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  viewport: { overflow: "hidden" },
  root: { width: 400 },
  content: { gap: 8 },
  title: { fontSize: 18 },
  description: { lineHeight: 2 },
  action: { cursor: "default" },
  close: { float: "left" },
});

const Relooked = ToastStyle.styled(ToastProvider, look, {
  viewport: later.viewport,
  root: later.root,
  content: later.content,
  title: later.title,
  description: later.description,
  action: later.action,
  close: later.close,
});

const app = (Styled: typeof Toasts) =>
  Html.component({
    name: "App",
    props: Schema.Struct({ limit: Schema.optional(Schema.Finite) }),
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        view: (stack) =>
          stack.viewport(h.div.attr("data-testid", "viewport")).children(
            stack.toasts.map((toast) =>
              stack
                .root({
                  element: h.div.class("before").attr("data-testid", `root-${toast.id}`),
                  toast,
                })
                .class("after")
                .children(
                  stack
                    .content({ element: h.div.attr("data-testid", `content-${toast.id}`), toast })
                    .children(
                      stack
                        .title({
                          element: h.strong.attr("data-testid", `title-${toast.id}`),
                          toast,
                        })
                        .children(toast.title),
                      stack
                        .description({
                          element: h.p.attr("data-testid", `description-${toast.id}`),
                          toast,
                        })
                        .children(toast.description),
                      stack
                        .action({
                          element: h.button.attr("data-testid", `action-${toast.id}`),
                          toast,
                        })
                        .children("Undo"),
                      stack
                        .close({
                          element: h.button.attr("data-testid", `close-${toast.id}`),
                          toast,
                        })
                        .children("Dismiss"),
                    ),
                ),
            ),
          ),
      }),
  });

const App = app(Toasts);

// The provider's Model with three measured toasts, newest first: the front one without a type.
const stack = {
  toasts: [
    { id: "saved", title: "Saved", transition: "shown", height: 40 },
    { id: "sent", title: "Sent", type: "success", transition: "shown", height: 40 },
    { id: "failed", title: "Failed", type: "error", transition: "shown", height: 40 },
  ],
  hovering: false,
  focused: false,
  windowFocused: true,
};

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// A root's classes, without the class the app chained on the part's result.
const rootClasses = (scene: Scene.Steps.Any, id: string) =>
  classes(scene, `root-${id}`).filter((token) => token !== "after");

describe("ToastStyle.styled", () => {
  it("styles the viewport and each part of a toast by the toast's type", () => {
    const scene = Scene.start(App, {}).givenChild(ToastProvider, stack);

    expect(classes(scene, "viewport")).toEqual(tokensOf(popoverBox.reset, s.viewport));

    for (const [id, type] of [
      ["saved", types.none],
      ["sent", types.success],
      ["failed", types.error],
    ] as const) {
      expect(rootClasses(scene, id)).toEqual(tokensOf(s.root, type));
      expect(classes(scene, `title-${id}`)).toEqual(tokensOf(s.title, type));
      expect(classes(scene, `description-${id}`)).toEqual(tokensOf(s.description, type));
      expect(classes(scene, `action-${id}`)).toEqual(tokensOf(s.action, type));
      expect(classes(scene, `close-${id}`)).toEqual(tokensOf(s.close, type));
    }
  });

  it("styles the content of every toast behind the front one", () => {
    const scene = Scene.start(App, {}).givenChild(ToastProvider, stack);

    expect(classes(scene, "content-saved")).toEqual(tokensOf(s.content));
    expect(classes(scene, "content-sent")).toEqual(tokensOf(s.content, s.behind));
    expect(classes(scene, "content-failed")).toEqual(tokensOf(s.content, s.behind));
  });

  it.each([
    { by: "the pointer on it", model: { ...stack, hovering: true } },
    { by: "keyboard focus in it", model: { ...stack, focused: true } },
  ])("styles the viewport, the roots and the contents of a stack expanded by $by", ({ model }) => {
    const scene = Scene.start(App, {}).givenChild(ToastProvider, model);

    expect(classes(scene, "viewport")).toEqual(tokensOf(popoverBox.reset, s.viewport, s.expanded));
    expect(rootClasses(scene, "saved")).toEqual(tokensOf(s.root, types.none, s.expanded));
    expect(classes(scene, "content-saved")).toEqual(tokensOf(s.content, s.expanded));
    expect(classes(scene, "content-sent")).toEqual(tokensOf(s.content, s.expanded, s.behind));
    // The parts inside the content have no state but the type.
    expect(classes(scene, "title-saved")).toEqual(tokensOf(s.title, types.none));
  });

  it("styles the toasts past the provider's limit", () => {
    const scene = Scene.start(App, { limit: 2 }).givenChild(ToastProvider, stack);

    expect(rootClasses(scene, "sent")).toEqual(tokensOf(s.root, types.success));
    expect(rootClasses(scene, "failed")).toEqual(tokensOf(s.root, types.error, s.limited));
  });

  it("styles a toast that was just added and one that is closing", () => {
    const [saved, sent, failed] = stack.toasts;

    const scene = Scene.start(App, {}).givenChild(ToastProvider, {
      ...stack,
      toasts: [
        { ...saved, transition: "starting", height: 0 },
        { ...sent, transition: "ending", height: 0 },
        failed,
      ],
    });

    expect(rootClasses(scene, "saved")).toEqual(tokensOf(s.root, types.none, s.starting));
    expect(rootClasses(scene, "sent")).toEqual(tokensOf(s.root, types.success, s.ending));
    expect(rootClasses(scene, "failed")).toEqual(tokensOf(s.root, types.error));
    // A closing toast's content is not behind, wherever it is in the stack.
    expect(classes(scene, "content-sent")).toEqual(tokensOf(s.content));
    expect(classes(scene, "content-failed")).toEqual(tokensOf(s.content, s.behind));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(app(Relooked), {}).givenChild(ToastProvider, {
      ...stack,
      hovering: true,
    });

    expect(classes(scene, "viewport")).toEqual(
      tokensOf(popoverBox.reset, later.viewport, s.expanded),
    );
    expect(rootClasses(scene, "sent")).toEqual(tokensOf(later.root, types.success, s.expanded));
    expect(classes(scene, "content-sent")).toEqual(tokensOf(later.content, s.expanded, s.behind));
    expect(classes(scene, "title-sent")).toEqual(tokensOf(later.title, types.success));
    expect(classes(scene, "description-sent")).toEqual(tokensOf(later.description, types.success));
    expect(classes(scene, "action-sent")).toEqual(tokensOf(later.action, types.success));
    expect(classes(scene, "close-sent")).toEqual(tokensOf(later.close, types.success));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of [
      "viewport",
      "root",
      "content",
      "title",
      "description",
      "action",
      "close",
    ] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a root's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(App, {}).givenChild(ToastProvider, stack);

    expect(classes(scene, "root-sent")).toEqual(
      ["after", ...tokensOf(s.root, types.success)].sort(),
    );
  });
});
