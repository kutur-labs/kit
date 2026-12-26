// Brings the trigger of a popup into sight as the popup opens. effect/ui/kit marks a popup whose
// trigger is scrolled out of sight, the positioner's look hides what is marked, and what is hidden
// takes no focus: the keys of whoever scrolled on from the trigger and pressed Enter went nowhere.
// A native `<select>` scrolls into sight as it opens, and so do these.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Component from "effect/ui/Component";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

const isParent = (node: Node): node is Node & ParentNode => "querySelectorAll" in node;

// What opened the popup `positioner` holds: a trigger, which names the popup or the list in it in
// `aria-controls` while it shows, as a filter in the popup does, or the area of a context menu,
// which effect/ui/kit marks with the popup's id.
const triggerOf = (positioner: Element): Element | undefined => {
  const page = positioner.getRootNode();

  const isHeld = (id: string) => positioner.querySelector(`[id="${CSS.escape(id)}"]`) !== null;

  return isParent(page)
    ? Array.from(
        page.querySelectorAll(
          '[aria-expanded="true"][aria-controls], [data-menu-active][data-menu-context]',
        ),
      ).find(
        (trigger) =>
          !positioner.contains(trigger) &&
          ["aria-controls", "data-menu-context"]
            .flatMap((name) => trigger.getAttribute(name)?.split(" ") ?? [])
            .some(isHeld),
      )
    : undefined;
};

// Before the commit that shows the popup: effect/ui/kit places it and moves the focus right after,
// and both must meet the trigger in sight. `instant`, or a page that scrolls smoothly would still
// be on its way.
const ScrollTriggerIntoView = Mount.make(
  "ScrollTriggerIntoView",
  { beforeCommit: true },
  (node: HTMLElement) =>
    Effect.sync(() => {
      if (node.parentElement === null) return;

      triggerOf(node.parentElement)?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: "instant",
      });
    }).pipe(Effect.as(Component.noop)),
);

/**
 * The first child of a positioner, which draws nothing. Its mount runs each time `open` turns
 * true. It is an element and a component of its own, so the positioner's `onMount` stays its
 * caller's, and a `Scene` of the caller's component has no mount to account for.
 */
export const OpenInSight = Html.component({
  name: "OpenInSight",
  props: Schema.Struct({
    /** Whether the popup is open, other than by a pointer: that is on the trigger, in sight. */
    open: Schema.Boolean,
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
  restore: false,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const marker = h.span.attr("hidden", "");

    return h.props.open ? marker.onMount(ScrollTriggerIntoView()) : marker;
  },
});

/**
 * Whether a popup was opened by other than a pointer: a key, or a message of the app's. A pointer
 * is on the trigger, whose visible part must not move from under it.
 */
export const isOpenedUnseen = (popup: {
  readonly open: boolean;
  readonly openMethod: string | null;
}) => popup.open && (popup.openMethod === null || popup.openMethod === "keyboard");
