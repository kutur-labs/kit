// Keeps a popup where whoever opened it sees it. Its trigger may be scrolled out of sight, as when
// someone tabs to a button, scrolls on and presses Enter: the trigger scrolls back first, as a
// native `<select>` does. The popup then stays beside its trigger, where effect/ui/kit puts it.
// One that nobody can see there closes: it would hold the focus, and a modal one the page.
//
// The browser says what shows. `scrollIntoView` knows every box that scrolls, and the hit test and
// an IntersectionObserver every box that cuts an element off, however each is zoomed or transformed.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";

const isTree = (node: Node): node is Document | ShadowRoot => "activeElement" in node;

// What effect/ui/kit marks as the opener of the popup that shows: a trigger, the area of a context
// menu and the link of a preview card.
const openers = [
  '[aria-expanded="true"][aria-controls]',
  "[data-popup-open][data-menu-context]",
  "[data-popup-open][data-preview-card-trigger]",
].join();

// Whether `element` opened the popup in `positioner`. It names the popup, or the list in it, as a
// combobox's input does. A preview card's link names the layer around the positioner instead.
const isOpenerOf = (element: Element, positioner: Element) =>
  element.matches(openers) &&
  !positioner.contains(element) &&
  (["aria-controls", "data-menu-context"]
    .flatMap((name) => element.getAttribute(name)?.split(" ") ?? [])
    .some((id) => positioner.querySelector(`[id="${CSS.escape(id)}"]`) !== null) ||
    element.getAttribute("data-preview-card-trigger") === positioner.parentElement?.id);

const modals = 'dialog:modal, [aria-modal="true"]:not([inert])';

// The modal dialog that has the page while the popup's trigger lies behind it, if there is one. A
// Dialog of effect/ui/kit is inert once it closes.
const modalOver = (positioner: Element, trigger: Element | undefined) => {
  const { activeElement } = positioner.ownerDocument;

  if (trigger === undefined || positioner.contains(activeElement)) return undefined;

  const modal =
    activeElement?.closest(modals) ??
    Array.from(positioner.ownerDocument.querySelectorAll("dialog:modal")).at(-1);

  return modal === undefined || modal.contains(positioner) || modal.contains(trigger)
    ? undefined
    : modal;
};

/**
 * What a popup's trigger is scrolled for as the popup opens: to show all of it, to show any of it,
 * or for nothing.
 */
const Seek = Schema.Literals(["whole", "part", "nothing"]);

type Seek = typeof Seek.Type;

const show = (trigger: Element, place: "nearest" | "center") => {
  trigger.scrollIntoView({ block: place, inline: place, behavior: "instant" });
};

// Whether the page shows a part of the trigger: its middle, the middle of an edge, or, of one
// larger than the window, what is nearest to the window's middle. What lies over it is no matter.
const isShown = (tree: Document | ShadowRoot, trigger: Element) => {
  const { top, bottom, left, right } = trigger.getBoundingClientRect();
  const { clientWidth, clientHeight } = trigger.ownerDocument.documentElement;
  const x = (left + right) / 2;
  const y = (top + bottom) / 2;

  const near: readonly [number, number] = [
    Math.max(left + 1, Math.min(clientWidth / 2, right - 1)),
    Math.max(top + 1, Math.min(clientHeight / 2, bottom - 1)),
  ];

  const points: ReadonlyArray<readonly [number, number]> = [
    [x, y],
    [x, top + 1],
    [x, bottom - 1],
    [left + 1, y],
    [right - 1, y],
    near,
  ];

  return points.some((point) => tree.elementsFromPoint(...point).includes(trigger));
};

// Scrolls the page and each box around the trigger no further than it needs. In a box that snaps
// (`scroll-snap-type`), the nearest place that shows the trigger may be none the box rests at, and
// it then rests past the trigger. Asked for the trigger in its middle, it rests at a place that
// shows it whenever it has one: those lie around the middle, no farther than any other. `instant`,
// or a page that scrolls smoothly would still be on its way.
const bring = (tree: Document | ShadowRoot, trigger: Element, seek: Seek) => {
  if (seek === "nothing") return;

  if (seek === "whole" || !isShown(tree, trigger)) show(trigger, "nearest");

  if (isShown(tree, trigger)) return;

  const page = trigger.ownerDocument.scrollingElement;
  const { scrollTop = 0, scrollLeft = 0 } = page ?? {};

  show(trigger, "center");
  // The page went to its own middle too, where a popup has the least room on either side of its
  // trigger. The nearest place will do, unless the page snaps as well.
  page?.scrollTo({ top: scrollTop, left: scrollLeft, behavior: "instant" });
  show(trigger, "nearest");

  if (!isShown(tree, trigger)) show(trigger, "center");
};

// The key that closes every popup of effect/ui/kit, which then emits its own `RequestedClose` and
// gives the focus back. No part or prop of 4.2.2 asks for that.
const pressEscape = (target: Element) => {
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      cancelable: true,
      composed: true,
    }),
  );
};

// A Menu that closes behind a Dialog gives the focus to its trigger, and the Dialog takes it from
// there to nothing. It goes back to where it was in the dialog.
const giveBack = (element: Element | null) => {
  requestAnimationFrame(() => {
    if (
      element instanceof HTMLElement &&
      element.ownerDocument.activeElement === element.ownerDocument.body
    ) {
      element.focus({ preventScroll: true });
    }
  });
};

/** Watches the popup `positioner` holds while it is open. */
const keepInSight = (positioner: Element, sought: () => Seek) => {
  const tree = positioner.getRootNode();

  // A page without layout, as some tests have, shows nothing to keep in sight.
  if (!isTree(tree) || !("elementsFromPoint" in tree) || !("IntersectionObserver" in globalThis)) {
    return () => undefined;
  }

  const findTrigger = () =>
    Array.from(tree.querySelectorAll(openers)).find((element) => isOpenerOf(element, positioner));

  let trigger = findTrigger();
  // The modal dialog that the popup would open over, from behind it.
  let modal: Element | undefined;
  let focusedInModal: Element | null = null;
  // How many reports in a row had the popup out of sight.
  let misses = 0;
  // What the window shows of each element, as the browser last reported it: 0 for no part of it,
  // and 1 for all. One that has no box has yet to show, as in a view transition.
  let shown = new Map<Element, number>();

  const seek = () => {
    modal = modalOver(positioner, trigger);
    focusedInModal = positioner.ownerDocument.activeElement;
    // Behind a dialog there is no place to wait for.
    misses = modal === undefined ? 0 : 1;

    if (trigger !== undefined && modal === undefined) bring(tree, trigger, sought());

    measure();
  };

  // The popup moved to another trigger while it is open, as a menu that rows share, or its trigger
  // was drawn anew.
  const follow = () => {
    const next = findTrigger();

    if (next === undefined || next === trigger) return;

    trigger = next;
    seek();
  };

  const shares = (element: Element) => shown.get(element) ?? 0;

  // The element the keys go to now, where they go to this popup: what is focused in it, or a
  // trigger that keeps the focus while its popup shows.
  const holder = () => {
    const focused = tree.activeElement;

    return focused !== null && (positioner.contains(focused) || isOpenerOf(focused, positioner))
      ? focused
      : undefined;
  };

  const isKept = () => {
    // Unless the dialog closed as the popup opened.
    if (modal?.matches(modals) === true) return false;

    modal = undefined;

    // A popup whose trigger is not found has none to lose.
    if (trigger === undefined || shares(trigger) > 0) return shares(positioner) > 0;

    // A Select laid over its trigger stays where it opened, and lies over nothing now.
    if (positioner.querySelector('[data-side="none"]') !== null) return false;

    const focused = holder();

    // Past the edge of a box, the popup goes on beside its trigger while all of it shows. Of one
    // larger than the window, what holds the focus has to show, which is the popup itself where
    // nothing in it takes the focus.
    return (
      shares(positioner) === 1 ||
      (focused !== undefined &&
        positioner.contains(focused) &&
        shares(focused) > (focused.matches("[data-side]") ? 0 : 0.99))
    );
  };

  const settle = () => {
    if (trigger?.isConnected === false) follow();

    if (isKept()) {
      misses = 0;

      return;
    }

    const target = modal === undefined ? holder() : positioner.querySelector("[data-side]");

    // effect/ui/kit may place the popup a frame after it shows or its trigger moves, so the first
    // report is taken again. A tooltip in the popup takes the first Escape, so the popup is asked
    // twice, and an app that keeps it open no more than that.
    if (target === null || target === undefined || misses === 3) return;

    misses += 1;
    // Before the key: the popup may be closed after it, and this with it.
    measure();

    if (misses > 1) pressEscape(target);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, intersectionRatio, boundingClientRect } of entries) {
        const isUndrawn = boundingClientRect.width === 0 && target === positioner;

        // An edge that only touches the window's is a part of nothing, and yet in sight.
        const share = isIntersecting ? Math.max(intersectionRatio, Number.MIN_VALUE) : 0;
        shown.set(target, isUndrawn ? 1 : share);
      }

      settle();
    },
    // The window of a page in a frame is the frame's.
    { root: positioner.ownerDocument, threshold: [0, 1] },
  );

  // The browser reports what it observes anew before the next paint, also where nothing changed.
  const measure = () => {
    observer.disconnect();
    shown = new Map();

    for (const element of [positioner, trigger, holder()]) {
      if (element !== undefined) observer.observe(element);
    }
  };

  // The focus may come to a popup out of sight, as when a dialog that lay over it closes.
  const onFocus = () => {
    if (holder() === undefined) return;

    misses = 0;
    measure();
  };

  const triggers = new MutationObserver(follow);

  tree.addEventListener("focusin", onFocus);
  triggers.observe(tree, {
    subtree: true,
    attributeFilter: ["aria-expanded", "aria-controls", "data-popup-open"],
  });
  seek();

  return () => {
    observer.disconnect();
    triggers.disconnect();
    tree.removeEventListener("focusin", onFocus);

    if (modal !== undefined) giveBack(focusedInModal);
  };
};

// Before the commit that shows the popup: effect/ui/kit places it and moves the focus right after,
// and both must meet the trigger in sight.
const KeepInSight = Mount.makeStream(
  "KeepInSight",
  { args: { seek: Seek }, beforeCommit: true },
  (node: HTMLElement, args, changes) =>
    Stream.callback<never>(() => {
      let sought = args.seek;

      return Effect.acquireRelease(
        Effect.sync(() =>
          node.parentElement === null
            ? () => undefined
            : keepInSight(node.parentElement, () => sought),
        ),
        (stop) => Effect.sync(stop),
      ).pipe(
        Effect.andThen(
          Effect.forkScoped(
            Stream.runForEach(changes, (next) =>
              Effect.sync(() => {
                sought = next.seek;
              }),
            ),
          ),
        ),
      );
    }),
);

/**
 * The first child of a positioner, which draws nothing. Its mount runs while `open` is true. It is
 * an element and a component of its own, so the positioner's `onMount` stays its caller's, and a
 * `Scene` of the caller's component has no mount to account for.
 */
export const OpenInSight = Html.component({
  name: "OpenInSight",
  props: Schema.Struct({
    open: Schema.Boolean,
    seek: Seek,
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
  restore: false,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const marker = h.span.attr("hidden", "");

    return h.props.open ? marker.onMount(KeepInSight({ seek: h.props.seek })) : marker;
  },
});

/**
 * What to show of the trigger of a popup that `openMethod` opened. A pointer is on the trigger,
 * whose visible part must not move from under it. A key or a message of the app's may come while
 * the trigger is anywhere.
 */
export const seekFor = (openMethod: string | null | undefined): Seek =>
  openMethod === undefined || openMethod === null || openMethod === "keyboard" ? "whole" : "part";
