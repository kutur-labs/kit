import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { ToastItem, ToastProvider } from "@effect/ui-kit/Toast";
import type * as Component from "@effect/ui/Component";

import { popoverBox } from "./internal/functional-styles.ts";
import { has, transitionStatusOf, type TransitionStatus } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/** The viewport's state, read from the data attribute @effect/ui-kit writes on it. */
export interface ViewportState {
  /**
   * True with `data-expanded`: the pointer is on the viewport or keyboard focus is in it. Every
   * toast's timer waits meanwhile. Lay the stack out in full with it.
   */
  readonly expanded: boolean;
}

/**
 * The state of a toast's title, description, action and close button, read from the data
 * attribute @effect/ui-kit writes on each.
 */
export interface TypeState {
  /**
   * `data-type`: the toast's `type`, which is any string its sender chose, such as `"success"`
   * or `"loading"`. `null` for a toast without one.
   */
  readonly type: string | null;
}

/** A toast's state, read from the data attributes @effect/ui-kit writes on its root. */
export interface RootState extends ViewportState, TypeState {
  /**
   * True with `data-limited`: more toasts show than the provider's `limit`, and this is one of
   * the oldest. It is `inert`; hide it.
   */
  readonly limited: boolean;
  /**
   * `"starting"` with `data-starting-style`, from when the toast is added until @effect/ui-kit
   * has measured it in the browser, and `"ending"` with `data-ending-style`, from when it closes
   * until the animations and transitions of the root itself end. Put `transition*` on the base
   * style and the hidden look on both.
   */
  readonly transitionStatus: TransitionStatus;
}

/** The state of a toast's content, read from the data attributes @effect/ui-kit writes on it. */
export interface ContentState extends ViewportState {
  /**
   * True with `data-behind`: the toast is not the front one of the stack. A closing toast never
   * has it. Hide the content of a collapsed stack's other toasts with it.
   */
  readonly behind: boolean;
}

/** Styles for each part of a ToastProvider. */
export interface Styles {
  /**
   * The `<div>` that holds the toasts. It is a manual popover in the top layer, where `z-index`
   * has no effect, and this package resets the border, padding, overflow and colors the browser
   * gives one. The browser also centres a popover over the page, with `position: fixed`,
   * `inset: 0` and `margin: auto`: place the viewport with `inset` and `margin`, such as
   * `inset: "auto 16px 16px auto"` and `margin: 0`. With the `topLayer` prop false it is an
   * ordinary element where the view draws it. It has `--toast-frontmost-height`, the front
   * toast's height in pixels once the browser has measured it, for `var()`. @effect/ui-kit adds
   * a visually hidden element of its own after the toasts while a high-priority toast shows, so
   * `:last-child` does not match the last toast then.
   */
  readonly viewport?: PartStyle<ViewportState>;
  /**
   * The `<div>` of one toast, closing ones included. It has `--toast-index`, the toast's place
   * from the front, `--toast-offset-y`, the height in pixels of the toasts in front of it, and
   * `--toast-height`, its own once the browser has measured it, for `var()` in a stack's
   * layout. @effect/ui-kit measures the root with `height: auto`, so a `height` in its styles
   * does not change `--toast-height`, and removes a closing toast once the root's own animations
   * and transitions end.
   */
  readonly root?: PartStyle<RootState>;
  /** The `<div>` inside the root around what the toast shows. */
  readonly content?: PartStyle<ContentState>;
  /** The element with the toast's title, which names the toast. */
  readonly title?: PartStyle<TypeState>;
  /** The element with the toast's description. */
  readonly description?: PartStyle<TypeState>;
  /** A `<button>` for an action of the app's own. */
  readonly action?: PartStyle<TypeState>;
  /** The `<button>` that closes the toast. */
  readonly close?: PartStyle<TypeState>;
}

// How every part but the viewport is applied: to the builder as `element`, with the toast it
// draws beside it.
type OfToast = WithOptions<"toast">;

// Everything this module reads from @effect/ui-kit's ToastProvider, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied, and the values of the
// transition status a root's state holds.
type Reads = Readonly<{
  Parts: PartReads<
    Styles,
    Readonly<{
      root: OfToast;
      content: OfToast;
      title: OfToast;
      description: OfToast;
      action: OfToast;
      close: OfToast;
    }>
  >;
  Values: Readonly<Pick<RootState, "transitionStatus">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof ToastProvider>;
  // A toast between its two transitions has `undefined` there, which is `null` in a State.
  Values: Readonly<{ transitionStatus: NonNullable<ToastItem["transitionStatus"]> | null }>;
}>;

const viewportState = (attributes: Attributes): ViewportState => ({
  expanded: has(attributes, "data-expanded"),
});

const typeState = (attributes: Attributes): TypeState => ({
  type: attributes["data-type"] ?? null,
});

const rootState = (attributes: Attributes): RootState => ({
  ...viewportState(attributes),
  ...typeState(attributes),
  limited: has(attributes, "data-limited"),
  transitionStatus: transitionStatusOf(attributes),
});

const contentState = (attributes: Attributes): ContentState => ({
  ...viewportState(attributes),
  behind: has(attributes, "data-behind"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Toast", Before>;

/**
 * `ToastProvider` whose parts add the styles for their state as one class on the builder they
 * get. Call it once at module scope and use the result as you would `ToastProvider` in a view.
 * Keep `ToastProvider` itself for what names the component: `$.send(ToastProvider, ...)` to add
 * or close a toast, and `Story.parts`. Pass several styles objects to layer them: later ones win
 * property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  toastProvider: Supported<"ToastProvider", Has, Reads, typeof ToastProvider>,
  ...layers: Layers<List>
) => {
  const viewport = slot(layers, viewportState, (styles: Styles) => styles.viewport, {
    before: popoverBox.reset,
  });

  const root = slot(layers, rootState, (styles: Styles) => styles.root);
  const content = slot(layers, contentState, (styles: Styles) => styles.content);
  const title = slot(layers, typeState, (styles: Styles) => styles.title);
  const description = slot(layers, typeState, (styles: Styles) => styles.description);
  const action = slot(layers, typeState, (styles: Styles) => styles.action);
  const close = slot(layers, typeState, (styles: Styles) => styles.close);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof ToastProvider<Msg, RV, RF>>[0],
    options: Parameters<typeof ToastProvider<Msg, RV, RF>>[1],
  ): ReturnType<typeof ToastProvider<Msg, RV, RF>> =>
    toastProvider(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          viewport: (element) => parts.viewport(withClass(element, viewport)),
          root: (part) => parts.root({ ...part, element: withClass(part.element, root) }),
          content: (part) => parts.content({ ...part, element: withClass(part.element, content) }),
          title: (part) => parts.title({ ...part, element: withClass(part.element, title) }),
          description: (part) =>
            parts.description({ ...part, element: withClass(part.element, description) }),
          action: (part) => parts.action({ ...part, element: withClass(part.element, action) }),
          close: (part) => parts.close({ ...part, element: withClass(part.element, close) }),
        }),
    });
};
