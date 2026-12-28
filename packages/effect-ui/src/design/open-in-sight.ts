// Brings the trigger of a popup into view as a key on it opens the popup. Someone tabs to a button,
// scrolls on to read and presses Enter: effect/ui/kit opens the popup beside the trigger, out of
// sight, and the look of a positioner hides one whose trigger is. What is hidden takes no focus, so
// the keys went nowhere.
//
// It does nothing else. Where a popup opens that the app opens by its state, and what becomes of
// one whose trigger is scrolled away while it is open, is not decided here.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

// A page without layout, as some tests have, cannot say what shows, and nothing scrolls in it.
const isDrawn = (tree: Node): tree is Document | ShadowRoot => "elementsFromPoint" in tree;

// The trigger that is open for the popup in `positioner`: it names the popup, or the list in it.
// The input and the button of a combobox both do, and `keepsFocus` takes the one that has the focus
// or none: effect/ui/kit goes on reporting a key as what opened a combobox where the app opens it
// later, and only the focus tells the two apart.
//
// The area of a context menu names nothing. effect/ui/kit marks it as open, and the key was pressed
// in it. The triggers of other popups have the same mark, and `aria-expanded` beside it. The field
// around the input of an open combobox has the mark alone, as an area does.
const triggerOf = (tree: Document | ShadowRoot, positioner: Element, keepsFocus: boolean) => {
  const named = Array.from(tree.querySelectorAll('[aria-expanded="true"][aria-controls]')).filter(
    (element) =>
      !positioner.contains(element) &&
      element
        .getAttribute("aria-controls")
        ?.split(" ")
        .some((id) => positioner.contains(tree.getElementById(id))),
  );

  return keepsFocus
    ? named.find((element) => element === tree.activeElement)
    : (named[0] ?? tree.activeElement?.closest("[data-popup-open]:not([aria-expanded])"));
};

// The middle between two edges or, where the window is too small to show both, of the part that is
// in the window. It lies outside the window where no part is in it.
const middleOf = (start: number, end: number, size: number) =>
  end - start > size ? (Math.max(start, 0) + Math.min(end, size)) / 2 : (start + end) / 2;

const pointOf = (trigger: Element) => {
  const { top, bottom, left, right } = trigger.getBoundingClientRect();
  const { clientWidth, clientHeight } = trigger.ownerDocument.documentElement;

  return { x: middleOf(left, right, clientWidth), y: middleOf(top, bottom, clientHeight) };
};

// What lies at the middle of `trigger`, from the top down. A trigger that is out of the window, or
// that a box around it cuts off there, is not in it.
const atMiddleOf = (tree: Document | ShadowRoot, trigger: Element) => {
  const { x, y } = pointOf(trigger);

  return tree.elementsFromPoint(x, y).map((element) => trigger.contains(element));
};

// Whether the middle of `trigger` is in view, under a header or not. `atMiddleOf` never has a trigger
// that takes no pointer events, so for one, being in the window is enough: a box around it that cuts
// it off there goes unnoticed.
const isInView = (tree: Document | ShadowRoot, trigger: Element) => {
  if (getComputedStyle(trigger).pointerEvents !== "none") {
    return atMiddleOf(tree, trigger).includes(true);
  }

  const { x, y } = pointOf(trigger);
  const { clientWidth, clientHeight } = trigger.ownerDocument.documentElement;

  return x >= 0 && x <= clientWidth && y >= 0 && y <= clientHeight;
};

// Before the commit that shows the popup: effect/ui/kit places it and moves the focus right after,
// and both must meet the trigger in view. `instant`, or a page that scrolls smoothly would still be
// on its way.
const BringTriggerIntoView = Mount.make(
  "BringTriggerIntoView",
  { args: { keepsFocus: Schema.Boolean }, beforeCommit: true },
  (node: HTMLElement, { keepsFocus }) =>
    Effect.sync(() => {
      const tree = node.getRootNode();

      if (node.parentElement === null || !isDrawn(tree)) return;

      const trigger = triggerOf(tree, node.parentElement, keepsFocus);

      if (trigger === undefined || trigger === null) return;

      // Not where the page shows the trigger, with nothing over it: under `scroll-padding`, Chromium
      // and WebKit scroll the page for a button in the sticky header that the padding is for. A
      // trigger that takes no pointer events is never found, so there they do.
      if (atMiddleOf(tree, trigger)[0] !== true) {
        trigger.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      }

      // Until effect/ui/kit has placed it, after it moves the focus, the popup says where it was when
      // it last showed. Hidden for a trigger that was out of sight then, it would take no focus.
      if (isInView(tree, trigger)) {
        node.parentElement.removeAttribute("data-anchor-hidden");
      }
    }).pipe(Effect.as(Component.noop)),
);

/**
 * The first child of a positioner, which draws nothing. `openMethod` is what the popup's parts say
 * opened it. effect/ui/kit sets it as the trigger asks to open: `null` says that the app opened the
 * popup by its state, and any other than "keyboard" that a pointer did, which is on the trigger. It
 * forgets a key once the popup has closed, or once a trigger whose request the app turned down
 * loses the focus. A popup that the app opens by its state before that counts as the key's: nothing
 * in the page says otherwise, and a request that the app answers late looks the same.
 *
 * `keepsFocus` is for a combobox, whose popup leaves the focus in the field. effect/ui/kit does not
 * forget the key that opened one as it closes, so the page scrolls to its input or its button only
 * where that has the focus.
 *
 * It is an element and a component of its own, so the positioner's `onMount` stays its caller's,
 * and a `Scene` of the caller's component has no mount to account for.
 */
export const OpenInSight = Html.component({
  name: "OpenInSight",
  props: Schema.Struct({
    openMethod: Schema.UndefinedOr(Schema.NullOr(Schema.String)),
    keepsFocus: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
  restore: false,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const marker = h.span.attr("hidden", "");

    return h.props.openMethod === "keyboard"
      ? marker.onMount(BringTriggerIntoView({ keepsFocus: h.props.keepsFocus === true }))
      : marker;
  },
});

/**
 * Whether a key is opening a menu or a select that effect/ui/kit has not placed yet. Until then it
 * says where it was when it last showed, and one that showed out of sight would open hidden, and
 * take no focus. For a trigger that `BringTriggerIntoView` does not find: the area of a ContextMenu
 * is found by the focus alone. A combobox needs none of this as long as the look of its positioner
 * has no `anchored`, which is what hides a popup by where it was.
 */
export const showsAfresh = (popup: {
  readonly openMethod?: string | null | undefined;
  readonly transitionStatus?: string | null | undefined;
}) => popup.openMethod === "keyboard" && popup.transitionStatus === "starting";
