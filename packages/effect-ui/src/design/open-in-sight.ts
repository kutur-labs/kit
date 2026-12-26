// Opens a popup where whoever opened it sees it. Its trigger may be scrolled out of sight, as when
// someone tabs to a button, scrolls on and presses Enter: the trigger scrolls back first, as a
// native `<select>` does. Where nothing brings it into the window, the popup shows in the middle
// of it. A popup out of sight would hold the focus, and a modal one the page, for nobody to see.
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as Mount from "effect/ui/Mount";
import * as UiSchema from "effect/ui/UiSchema";

import { strayed } from "./open-in-sight.css.ts";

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

/** A stretch of one axis of the window, in its pixels. */
interface Span {
  readonly start: number;
  readonly end: number;
}

const middle = ({ start, end }: Span) => (start + end) / 2;

// How far to scroll for `trigger` to lie in the middle of what a scroller shows, or 0 where it
// lies in it already, or fills it. A pixel is room for a rounded scroll position.
const wayTo = (trigger: Span, shown: Span) =>
  (trigger.start >= shown.start - 1 && trigger.end <= shown.end + 1) ||
  (trigger.start <= shown.start && trigger.end >= shown.end)
    ? 0
    : middle(trigger) - middle(shown);

// How far `box`, which holds `trigger`, is to scroll for it to show the trigger, or `undefined`
// where it does. The page's scroller shows the window, and another its padding box.
const wayIn = (trigger: Element, box: Element) => {
  const { top, bottom, left, right } = trigger.getBoundingClientRect();
  const isPage = box === box.ownerDocument.scrollingElement;
  const outer = box.getBoundingClientRect();
  const blockStart = isPage ? 0 : outer.top + box.clientTop;
  const inlineStart = isPage ? 0 : outer.left + box.clientLeft;

  const down = wayTo(
    { start: top, end: bottom },
    { start: blockStart, end: blockStart + box.clientHeight },
  );

  const across = wayTo(
    { start: left, end: right },
    { start: inlineStart, end: inlineStart + box.clientWidth },
  );

  return down === 0 && across === 0 ? undefined : { down, across };
};

// The scrollers that move `trigger`, from the inside out. What is placed against the page or an
// ancestor (`position`) stays where it is while a box between the two scrolls.
const scrollersOf = (trigger: Element) => {
  const found: Array<Element> = [];
  let { position } = getComputedStyle(trigger);

  for (let box = trigger.parentElement; box !== null; box = box.parentElement) {
    if (position === "fixed") break;

    const isPage = box === box.ownerDocument.scrollingElement;
    const own = getComputedStyle(box).position;

    if (!isPage && position === "absolute" && own === "static") continue;

    if (isPage || box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth) {
      found.push(box);
    }

    position = own;
  }

  return found;
};

// Scrolls the page and each scroller around the trigger no further than the trigger needs. One that
// snaps (`scroll-snap-type`) then rests at the place nearest to there, which may have the trigger
// past its edge. Asked for the trigger in its middle, it rests at a place that shows the trigger
// whenever it has one: those lie around the middle, no farther than any other. `instant`, or a page
// that scrolls smoothly would still be on its way.
const show = (trigger: Element) => {
  const seek = () => {
    trigger.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  };

  seek();

  for (const box of scrollersOf(trigger)) {
    const way = wayIn(trigger, box);

    if (way === undefined) continue;

    // A place and not a distance: a distance is a direction too, and a box that snaps goes on in it.
    box.scrollTo({
      top: box.scrollTop + way.down,
      left: box.scrollLeft + way.across,
      behavior: "instant",
    });

    // The trigger came to lie elsewhere in the page. This box shows it now, and stays.
    if (wayIn(trigger, box) === undefined) seek();
  }
};

// Whether an element has no part in the window: it is past an edge of it, or not drawn at all.
const isStray = (element: Element) => {
  const { top, bottom, left, right } = element.getBoundingClientRect();
  const { clientHeight, clientWidth } = element.ownerDocument.documentElement;

  return bottom <= 0 || right <= 0 || top >= clientHeight || left >= clientWidth;
};

// Before the commit that shows the popup: effect/ui/kit places it and moves the focus right after,
// and both must meet the trigger in sight.
const SeekTrigger = Mount.make(
  "SeekTrigger",
  { args: { scroll: Schema.Boolean }, beforeCommit: true },
  (node: HTMLElement, { scroll }) =>
    Effect.sync(() => {
      const trigger = node.parentElement === null ? undefined : triggerOf(node.parentElement);

      if (trigger === undefined) return false;

      if (scroll) show(trigger);

      return isStray(trigger);
    }),
);

const Message = UiSchema.TaggedEnum({ Sought: { stray: Schema.Boolean } });

/**
 * The first child of a positioner, which draws nothing. Its mount runs each time `open` turns
 * true. It is an element and a component of its own, so the positioner's `onMount` stays its
 * caller's, and a `Scene` of the caller's component has no mount to account for.
 */
export const OpenInSight = Html.component({
  name: "OpenInSight",
  props: Schema.Struct({
    open: Schema.Boolean,
    /** Whether the page may scroll to the trigger. */
    scroll: Schema.Boolean,
  }),
  model: Schema.Struct({ stray: Schema.Boolean }),
  message: Message,
  restore: false,
}).make({
  init: () => ({ stray: false }),
  update: { Sought: ($, { stray }) => $.evolve({ stray }) },
  view: (h, { stray }) => {
    // It says so through the popup's exit too, until the popup opens again.
    const marker = (stray ? Style.on(h, "span", strayed) : h.span).attr("hidden", "");

    return h.props.open
      ? marker.onMount(
          SeekTrigger({ scroll: h.props.scroll }).pipe(
            Mount.map((found) => Message.Sought({ stray: found })),
          ),
        )
      : marker;
  },
});

/**
 * Whether a popup was opened by other than a pointer: a key, or a message of the app's. A pointer
 * is on the trigger, whose visible part must not move from under it.
 */
export const isOpenedUnseen = (openMethod: string | null | undefined) =>
  openMethod === undefined || openMethod === null || openMethod === "keyboard";
