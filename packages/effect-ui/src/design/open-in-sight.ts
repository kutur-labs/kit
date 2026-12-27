// Brings the trigger of a popup into view as a key on it opens the popup. Someone tabs to a button,
// scrolls on to read and presses Enter: effect/ui/kit opens the popup beside the trigger, out of
// sight, and the look of a positioner hides one whose trigger is. What is hidden takes no focus, so
// the keys went nowhere. A native `<select>` scrolls into view as it opens, and so does this.
//
// It does nothing else. Where a popup opens that the app opens by its state, and what becomes of
// one whose trigger is scrolled away while it is open, is not decided here.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

// A page without layout, as some tests have, cannot say what shows, and nothing scrolls in it.
const isDrawn = (tree: Node): tree is Document | ShadowRoot => "elementFromPoint" in tree;

// The trigger that is open for the popup in `positioner`: it names the popup, or the list in it.
// The area of a context menu names neither, so nothing scrolls for it.
const triggerOf = (tree: Document | ShadowRoot, positioner: Element) =>
  Array.from(tree.querySelectorAll('[aria-expanded="true"][aria-controls]')).find(
    (element) =>
      !positioner.contains(element) &&
      element
        .getAttribute("aria-controls")
        ?.split(" ")
        .some((id) => positioner.contains(tree.getElementById(id))),
  );

// Whether the page shows the middle of `trigger`, and nothing over it. `scrollIntoView` alone would
// also scroll for one that shows: under `scroll-padding`, Chromium and WebKit scroll the page for a
// button in the sticky header that the padding is for.
const isShown = (tree: Document | ShadowRoot, trigger: Element) => {
  const { top, bottom, left, right } = trigger.getBoundingClientRect();

  return trigger.contains(tree.elementFromPoint((left + right) / 2, (top + bottom) / 2));
};

// Before the commit that shows the popup: effect/ui/kit places it and moves the focus right after,
// and both must meet the trigger in view. `instant`, or a page that scrolls smoothly would still be
// on its way.
const BringTriggerIntoView = Mount.make(
  "BringTriggerIntoView",
  { beforeCommit: true },
  (node: HTMLElement) =>
    Effect.sync(() => {
      const tree = node.getRootNode();

      if (node.parentElement === null || !isDrawn(tree)) return;

      const trigger = triggerOf(tree, node.parentElement);

      if (trigger !== undefined && !isShown(tree, trigger)) {
        trigger.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      }
    }).pipe(Effect.as(Component.noop)),
);

/**
 * The first child of a positioner, which draws nothing. `openMethod` is what the popup's parts say
 * opened it. effect/ui/kit sets it as the trigger asks to open: `null` says that the app opened the
 * popup by its state, and any other than "keyboard" that a pointer did, which is on the trigger.
 *
 * It is an element and a component of its own, so the positioner's `onMount` stays its caller's,
 * and a `Scene` of the caller's component has no mount to account for.
 */
export const OpenInSight = Html.component({
  name: "OpenInSight",
  props: Schema.Struct({ openMethod: Schema.UndefinedOr(Schema.NullOr(Schema.String)) }),
  model: Schema.Struct({}),
  message: Schema.Never,
  restore: false,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const marker = h.span.attr("hidden", "");

    return h.props.openMethod === "keyboard" ? marker.onMount(BringTriggerIntoView()) : marker;
  },
});

/**
 * Whether a key on the trigger is opening the popup, before effect/ui/kit has placed it. Until then
 * a Menu and a Select go on saying where they were when they last showed. One that the app showed
 * out of sight would open hidden, and take no focus.
 */
export const showsAfresh = (popup: {
  readonly openMethod?: string | null | undefined;
  readonly transitionStatus?: string | null | undefined;
}) => popup.openMethod === "keyboard" && popup.transitionStatus === "starting";
