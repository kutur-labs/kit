// One check of a trigger and the popup its key opens: what the window shows of the popup, what has
// the focus, and what the check changed, to put it back.

import { focusLost, type GeometryFinding, type PopupOptions } from "../geometry.ts";
import { childrenOf, describe, flatTree, located, style } from "./dom.ts";
import { isRunning } from "./settle.ts";

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

// An element and those around it as the page is drawn, out through slots and shadow hosts.
const lineage = (node: Element): ReadonlyArray<Element> => {
  const root = node.getRootNode();

  const parent =
    node.assignedSlot ?? node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);

  return parent === null ? [node] : [node, ...lineage(parent)];
};

// An element of the top layer is painted beside the page, so the opacity of what holds it in the
// document does not count. `checkVisibility` counts it, and the one of an element without a box.
const isOpaque = (nodes: ReadonlyArray<Element>) => {
  const top = nodes.findIndex((node) => node.matches(":popover-open, :modal"));

  return nodes.every((node, index) => {
    const { opacity, display } = style(node);

    return opacity !== "0" || display === "contents" || (top >= 0 && index > top);
  });
};

const hasArea = ({ width, height }: DOMRectReadOnly) => width >= 1 && height >= 1;

const isVisible = (node: Element) => node.checkVisibility({ visibilityProperty: true });

const isDrawn = (node: Element) => isVisible(node) && isOpaque(lineage(node));

// Whether `position-visibility` may hide an element: by default with an anchor that a scroller clips
// away, with `no-overflow` where it does not fit, and with `anchors-valid`, which Firefox computes as
// `anchor-valid`, where any anchor it names is missing.
const isHideable = (node: Element) =>
  lineage(node).some((holder) => {
    const read = (property: string) => style(holder).getPropertyValue(property);
    const visibility = read("position-visibility");

    return (
      /no-overflow|anchors?-valid/.test(visibility) ||
      (!["", "always"].includes(visibility) &&
        (read("position-area") !== "none" || !["normal", "none"].includes(read("position-anchor"))))
    );
  });

const takesPointer = (node: Element, modals: ReadonlyArray<Element>) => {
  const around = lineage(node);

  return (
    style(node).pointerEvents !== "none" &&
    !around.some((holder) => holder.matches("[inert]")) &&
    modals.every((modal) => around.includes(modal))
  );
};

const isHit = ({ target, intersectionRect: rect }: IntersectionObserverEntry) => {
  const root = target.getRootNode();

  return (root instanceof ShadowRoot ? root : document)
    .elementsFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    .includes(target);
};

// What `position-visibility` hides keeps its box and its computed styles. Only a hit test misses
// it, as it misses all that takes no pointer: that shows, unless the rest of the popup is hidden.
const isPainted = (seen: ReadonlyArray<IntersectionObserverEntry>) => {
  if (seen.some(({ target }) => !isHideable(target))) return true;
  // A modal dialog makes the page around it inert, also from a shadow root.
  const modals = flatTree(document.documentElement).filter((node) => node.matches(":modal"));
  const told = seen.filter(({ target }) => takesPointer(target, modals));

  return told.length > 0 ? told.some(isHit) : seen.length > 0;
};

// The browser clips by each scroller and knows the top layer, which rectangles do not. It reports
// all the nodes of one observer in its first callback, and never without a node.
const isSeen = (nodes: ReadonlyArray<Element>) =>
  nodes.length === 0
    ? Promise.resolve(false)
    : new Promise<boolean>((resolve) => {
        const observer = new IntersectionObserver((entries) => {
          observer.disconnect();
          resolve(isPainted(entries.filter((entry) => hasArea(entry.intersectionRect))));
        });

        for (const node of nodes) observer.observe(node);
      });

const innermost = () => {
  let node = document.activeElement;

  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;

  return node === document.body || node === document.documentElement ? null : node;
};

// A native field at opacity 0 behind a mark drawn in its place is common, so its own opacity does
// not count. The opacity around it does, as a mark there is transparent too.
const isFocusDrawn = (node: Element) =>
  node.matches("input, select, textarea")
    ? isVisible(node) && isOpaque(lineage(node).slice(1))
    : isDrawn(node);

const only = (selector: string) => {
  const matches = document.querySelectorAll(selector);
  const node = matches[0];

  if (!node || matches.length !== 1)
    throw new Error(`Expected one ${selector}, found ${matches.length}`);

  return node;
};

const isHidden = (node: Element) => ["hidden", "clip"].includes(style(node).overflowY);

// Whether a reader cannot scroll the window. It takes its overflow from body where html sets none.
const isLocked = () => {
  const { documentElement: html, body } = document;

  return isHidden(html) || (style(html).overflowY === "visible" && isHidden(body));
};

const scrolls = (node: Element) =>
  ["auto", "scroll"].includes(style(node).overflowY) && node.scrollHeight > node.clientHeight;

// Down, as the wheel does: the innermost scroller first, until the trigger is a window above the
// window. One pixel above it, a popup below the trigger would still show. Answers what a trigger
// that still shows then was measured to lack.
const scrollPast = (trigger: Element) => {
  const root = document.scrollingElement ?? document.documentElement;
  const around = lineage(trigger);
  const bottom = () => trigger.getBoundingClientRect().bottom;
  const scrollers = around.slice(1).filter((node) => (node === root ? !isLocked() : scrolls(node)));

  const last = scrollers.at(-1);
  let moving = 0;

  for (const node of scrollers) {
    moving = bottom() + node.scrollTop;
    node.scrollBy({ top: Math.max(0, bottom() + innerHeight), behavior: "instant" });
  }

  return () => {
    const inside = last ? around.slice(0, around.indexOf(last)) : around;
    const holder = inside.find((node) => ["fixed", "sticky"].includes(style(node).position));

    if (holder) return `, and ${located(holder)} has position: ${style(holder).position}`;

    if (!last) return ", and the page does not scroll, as html or body hides its overflow";
    const edge = last === root ? 0 : last.getBoundingClientRect().top + last.clientTop;

    // A script may have moved the trigger back, so that no length of the page takes it out.
    return Math.abs(bottom() + last.scrollTop - moving) < 1
      ? `, and ${last === root ? "the page" : located(last)} would have to scroll ${Math.ceil(bottom() - Math.max(0, edge))}px further`
      : "";
  };
};

// Any box may scroll when the focus moves into a popup, so every offset is kept.
const keep = () => {
  const offsets = flatTree(document.documentElement).map((node) => ({
    node,
    left: node.scrollLeft,
    top: node.scrollTop,
  }));

  const focus = innermost();
  const focusVisible = focus?.matches(":focus-visible") ?? false;

  return () => {
    const last = innermost();

    if (focus?.isConnected && (focus instanceof HTMLElement || focus instanceof SVGElement))
      focus.focus({ preventScroll: true, focusVisible });
    else if (last instanceof HTMLElement || last instanceof SVGElement) last.blur();

    for (const { node, left, top } of offsets) node.scrollTo({ left, top, behavior: "instant" });
  };
};

// What a finite animation still moves. One of a script runs on in a popup that has closed.
const animated = () => {
  for (const animation of document.getAnimations()) {
    const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;

    if (isRunning(animation) && target?.checkVisibility()) return target;
  }

  return undefined;
};

// What shows of an element and where. One without a box of its own, such as the holder of a portal,
// is where its children are. Inside a box that shows, something may turn for ever.
const outline = (node: Element): ReadonlyArray<unknown> => {
  const rect = node.getBoundingClientRect();
  const { left, top, width, height } = rect;
  const drawn = isDrawn(node);

  return drawn && hasArea(rect)
    ? [node, drawn, ...[left, top, width, height].map(Math.round)]
    : [node, drawn, ...childrenOf(node).flatMap(outline)];
};

const isSame = (one: ReadonlyArray<unknown>, other: ReadonlyArray<unknown>) =>
  one.length === other.length && one.every((value, index) => value === other[index]);

export const watchPopup = ({ trigger: target, popup, scrolled = true }: PopupOptions) => {
  const at = located(only(target));
  // Each reading finds the popup anew: a key may replace it.
  const matches = () => [...document.querySelectorAll(popup)];
  const shows = () => isSeen(matches().flatMap(flatTree).filter(isDrawn));

  matches();
  const restore = keep();
  // What a key that opens the popup changes, and what it was before the key.
  const state = () => [innermost(), ...matches().flatMap(outline)];
  let before: ReadonlyArray<unknown> = [];
  let isUnseen = false;

  const read = async (key: string, isClosing: boolean, away: boolean) => {
    const issues: GeometryFinding[] = [];
    const where = away ? ", with the trigger scrolled out" : "";

    const report = (_tag: GeometryFinding["_tag"], property: string, expected: 0 | 1) => {
      issues.push({ _tag, at, property, expected, actual: 1 - expected, state: "keyboard" });
    };

    const isShown = await shows();

    if (isClosing && isShown)
      report("PopupVisibility", `${popup} still shows after ${key}${where}`, 0);

    if (!isClosing && !isShown)
      report("PopupVisibility", `no part of ${popup} shows in the window after ${key}${where}`, 1);

    const focus = innermost();

    if (focus === null)
      report("KeyboardNavigation", `${focusLost} nothing after ${key}${where}`, 1);
    else if (!isFocusDrawn(focus))
      report(
        "KeyboardNavigation",
        `${focusLost} ${located(focus)}, which is not drawn, after ${key}${where}`,
        1,
      );

    return issues;
  };

  // What changes while a popup is mounted, placed, hidden with its trigger and left by the focus.
  const reading = () => [...state(), ...[...document.querySelectorAll(target)].flatMap(outline)];

  // Gives the page up to a second to bring about what `isDue` waits for. Then no finite animation
  // may run, and six frames in a row have to read the same: a component places a popup, hides it
  // and loses the focus in frames of their own.
  const rest = async (
    after: string,
    isDue: () => Promise<boolean> = () => Promise.resolve(true),
  ) => {
    const started = performance.now();
    let last: ReadonlyArray<unknown> = [];
    let equal = 0;
    let hasTurned = false;

    while (equal < 6) {
      await frame();
      const elapsed = performance.now() - started;
      const moving = animated();

      if (elapsed > 5000)
        throw new Error(
          `The page did not come to rest within 5 seconds after ${after}${moving ? `: ${describe(moving)} is still animating` : ""}`,
        );
      hasTurned ||= elapsed > 1000 || (await isDue());
      const next = reading();
      equal = isSame(next, last) && hasTurned && !moving ? equal + 1 : 0;
      last = next;
    }
  };

  // Focuses the trigger as Tab does.
  const enter = async () => {
    const trigger = only(target);

    if (trigger instanceof HTMLElement || trigger instanceof SVGElement) {
      // An element that has the focus is not scrolled into the window by another call.
      if (trigger === innermost()) trigger.blur();
      trigger.focus({ focusVisible: true });
    }

    await rest("the focus");

    if (document.activeElement !== trigger) throw new Error(`${at} did not take the focus`);

    return trigger;
  };

  // Scrolls the trigger out of the window, and fails where `scrolled` says otherwise than the page.
  const leaveWindow = async (away: boolean) => {
    const trigger = await enter();
    const measured = scrollPast(trigger);
    await rest("the scroll");
    const isShown = await isSeen([trigger]);
    const isOut = !isShown && document.activeElement === trigger;

    if (isOut === scrolled) return;

    if (isOut)
      throw new Error(
        `${at} can be scrolled out of the window, where a reader can still press the key. Remove "scrolled: false".`,
      );

    const [failure, remedy] = isShown
      ? [
          `cannot be scrolled out of the window: it still shows after the scroll${measured()}`,
          'Put content below it, or pass "scrolled: false" if the layout keeps it in the window',
        ]
      : [
          "loses the focus when it is scrolled out of the window",
          'Keep the focus on it, or pass "scrolled: false"',
        ];

    throw new Error(`${at} ${failure}. ${away ? "The first visit changed that" : remedy}.`);
  };

  return {
    /**
     * Focuses the trigger and, for `away`, scrolls it out of the window. In place it tries the
     * scroll too, so that a wrong `scrolled` fails before any key is pressed.
     */
    place: async (away: boolean) => {
      await leaveWindow(away);

      if (!away) {
        restore();
        await rest("the scroll back");
        await enter();
      }

      before = state();
    },
    /** What is wrong once the page rests after the key. */
    read: async (key: string, isClosing: boolean, away: boolean) => {
      await rest(key, async () => (await read(key, isClosing, away)).length === 0);

      return read(key, isClosing, away);
    },
    /**
     * Gets the page ready for the Escape that closes what the key opened, and answers the trigger.
     * Answers none where the key changed nothing: that Escape would close a dialog around it.
     */
    leave: () => {
      if (isSame(state(), before)) return [];

      const trigger = document.querySelector(target);

      // An Escape on nothing reaches no handler of the popup or its trigger.
      if (innermost() === null && (trigger instanceof HTMLElement || trigger instanceof SVGElement))
        trigger.focus({ preventScroll: true });
      isUnseen = isSame(state(), before);

      return [target];
    },
    restore,
    /** Puts the page back, once it has closed the popup where it `isClosing`. */
    finish: async (isClosing: boolean) => {
      try {
        // A popup that closes late moves the focus late. One that is out of sight while it is open
        // gives no sign of its end, so it gets all the time there is.
        if (isClosing)
          await rest("Escape", () => Promise.resolve(!isUnseen && isSame(state(), before)));
      } finally {
        restore();
      }
    },
  };
};
