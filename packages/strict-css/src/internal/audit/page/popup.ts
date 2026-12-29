// One check of a trigger and the popup its key opens: what the window shows of the popup, what has
// the focus, and what the check changed, to put it back.

import { focusLost, type GeometryFinding, type PopupOptions } from "../geometry.ts";
import { flatTree, located, style, unshadowed } from "./dom.ts";
import {
  doc,
  frame,
  hasArea,
  innermost,
  isDrawn,
  isFocusDrawn,
  isSame,
  isTurning,
  lineage,
  matches,
  outline,
  type Part,
  partsOf,
  partsToShow,
  placeOf,
  rectOf,
  reporting,
  restOf,
  visibility,
  windowBox,
} from "./sight.ts";

const focusable = (node: Element | null) =>
  node instanceof HTMLElement || node instanceof SVGElement ? unshadowed(node) : undefined;

const only = (selector: string) => {
  const found = doc().querySelectorAll(selector);
  const node = found[0];

  if (!node || found.length !== 1)
    throw new Error(`Expected one ${selector}, found ${found.length}`);

  return node;
};

// Whether a reader cannot scroll the window. Engines disagree where html or body is contained, and
// WebKit scrolls where html alone clips. No measure tells them apart, so the reference states both
// as limits.
const isLocked = () => ["hidden", "clip"].includes(style(windowBox()).overflowY);

const bottomOf = (trigger: Element) =>
  Math.max(
    ...partsOf(trigger)
      .map(rectOf)
      .filter(hasArea)
      .map(({ bottom }) => bottom),
  );

// The boxes that scroll around a trigger, from the inside out.
const scrollersOf = (trigger: Element) => {
  const root = doc().scrollingElement;

  return lineage(trigger)
    .slice(1)
    .filter((box) =>
      box === root ? !isLocked() : ["auto", "scroll"].includes(style(box).overflowY),
    );
};

/** What the page says of the trigger once it rests. */
interface Standing {
  readonly parts: ReadonlyArray<Part>;
  /** Whether nothing of the trigger shows and it has the focus. */
  readonly isOut: boolean;
  /** Whether what the check waited for held then. */
  readonly isMet: boolean;
}

/** What follows a scroll: the next one, none of that box again or none at all. */
type Turn = "on" | "idle" | "end";

/** One scroll of a box around the trigger, whose bottom was at `from` before it. */
interface Scroll {
  readonly box: Element;
  /** The offset of the box before it. */
  readonly start: number;
  readonly from: number;
}

// A body or html that a script focused has the focus too, and not one that stands for no focus.
const focused = () => innermost() ?? doc().querySelector("html:focus, body:focus");

const named = (node: Element | null) => (node ? located(node) : "nothing");

// Any box may scroll when the focus moves into a popup, so every offset is kept. Answers how to put
// them back, and what tells which is not as before.
const keep = () => {
  const boxes = flatTree(doc().documentElement).map((node) => {
    const { scrollLeft: left, scrollTop: top } = unshadowed(node);

    return { node, left, top };
  });

  const focus = focused();
  const focusVisible = focus !== null && matches(focus, ":focus-visible");

  const refocus = () => {
    if (focus && unshadowed(focus).isConnected)
      focusable(focus)?.focus({ preventScroll: true, focusVisible });
    else focusable(focused())?.blur();
  };

  const offsets = boxes.map(
    ({ node, left, top }) =>
      () =>
        unshadowed(node).scrollTo({ left, top, behavior: "instant" }),
  );

  const putBack = () => {
    for (const step of [refocus, ...offsets]) {
      try {
        step();
      } catch {
        // A page may replace what one of these calls. `misplaced` reads what it left undone.
      }
    }
  };

  const misplaced = () => {
    const now = focused();

    if (now !== focus) return `the focus is on ${named(now)} instead of ${named(focus)}`;

    for (const { node, left, top } of boxes) {
      const { isConnected, scrollLeft, scrollTop } = unshadowed(node);

      // One that the page has removed has no offset.
      if (isConnected && (scrollLeft !== left || scrollTop !== top))
        return `${located(node)} is scrolled to ${scrollLeft}, ${scrollTop} instead of ${left}, ${top}`;
    }

    return undefined;
  };

  return { putBack, misplaced };
};

// All that a key may change on an element itself. The order of its attributes tells nothing.
const signature = (node: Element): ReadonlyArray<unknown> => [
  node,
  ...visibility(node),
  ...[...unshadowed(node).attributes].map(({ name, value }) => `${name}=${value}`).sort(),
];

export const watchPopup = ({ trigger: target, popup, canScrollOut = true }: PopupOptions) => {
  // Body then scrolls beside the window, whose offset no element has.
  if (doc().scrollingElement === null)
    throw new Error("The document has no scrolling element. Start it with <!doctype html>.");
  const at = located(only(target));
  // Each reading finds the popup anew: a key may replace it.
  const popups = () => [...doc().querySelectorAll(popup)];
  const triggers = () => [...doc().querySelectorAll(target)];

  const beside = () => triggers()[0] ?? null;

  // What changes while a popup is mounted, placed, hidden with its trigger and left by the focus.
  const settling = () => {
    const focus = innermost();

    return [...(focus ? [focus] : []), ...popups(), ...triggers()];
  };

  popups();
  const { putBack, misplaced } = keep();

  // What a key that opens the popup changes, and what it was before the key.
  const state = () => [
    innermost(),
    ...popups().flatMap((node) => outline(node)),
    ...popups().flatMap((node) => (isTurning(node) ? [] : placeOf(node))),
    ...[...triggers(), ...popups()].flatMap(signature),
  ];

  let before: ReadonlyArray<unknown> = [];
  let isUnseen = false;

  // What a finding says has the focus, where no drawn element has it.
  const lostTo = () => {
    const focus = innermost();

    if (focus === null) return "nothing";

    return isFocusDrawn(focus) ? null : `${located(focus)}, which is not drawn,`;
  };

  // What is wrong once the page rests after the key.
  const read = (key: string, isClosing: boolean, away: boolean) => {
    const after = `after ${key}${away ? ", with the trigger scrolled out" : ""}`;

    const found = (_tag: GeometryFinding["_tag"], property: string, expected: 0 | 1 = 1) => ({
      _tag,
      at,
      property: `${property} ${after}`,
      expected,
      actual: 1 - expected,
      state: "keyboard" as const,
    });

    return restOf(key, {
      beside,
      select: () => ({
        facts: { lost: lostTo() },
        parts: popups().flatMap(flatTree).filter(isDrawn),
        settling: settling(),
      }),
      judge: ({ facts: { lost } }, { length }) => {
        const issues: GeometryFinding[] = [];

        if (isClosing && length > 0)
          issues.push(found("PopupVisibility", `${popup} still shows`, 0));

        if (!isClosing && length === 0)
          issues.push(found("PopupVisibility", `no part of ${popup} shows in the window`));

        if (lost !== null) issues.push(found("KeyboardNavigation", `${focusLost} ${lost}`));

        return reporting(issues);
      },
    });
  };

  // What the last wait has read of the trigger.
  let standing: Standing = { parts: [], isOut: false, isMet: false };

  // Waits until the page rests and what the check waits for holds, and reads the trigger.
  const rest = async (after: string, isDue: () => boolean = () => true) => {
    standing = await restOf(after, {
      beside,
      select: () => {
        const trigger = beside();

        return {
          facts: {
            hasFocus: trigger !== null && doc().activeElement === trigger,
            isMet: isDue(),
          },
          parts: trigger ? partsToShow(trigger) : [],
          settling: settling(),
        };
      },
      judge: ({ facts: { hasFocus, isMet } }, parts) => {
        const isShown = parts.length > 0;

        return {
          answer: { parts, isOut: !isShown && hasFocus, isMet },
          key: [isShown, hasFocus, isMet],
          isDue: isMet,
        };
      },
    });

    return standing;
  };

  // The page hears of the focus and the scroll that are put back in frames after that.
  const restore = async () => {
    putBack();
    await rest("the scroll back");
    const left = misplaced();

    if (left !== undefined) throw new Error(`The page could not be put back: ${left}`);
  };

  // Focuses the trigger as Tab does.
  const enter = async () => {
    // An element that has the focus is not scrolled into the window by another call, nor in WebKit
    // one whose shadow root has lost it in the same frame.
    if (only(target) === doc().activeElement) {
      focusable(innermost())?.blur();
      await frame();
    }

    focusable(only(target))?.focus({ focusVisible: true });

    const { parts } = await rest("the focus");

    // The page may have drawn it anew.
    if (doc().activeElement !== only(target)) throw new Error(`${at} did not take the focus`);

    if (parts.length === 0)
      throw new Error(
        `${at} shows no part of 1x1 pixel in the window when it has the focus, so the check cannot tell whether it can be scrolled out. Draw a box of that size for it or in it.`,
      );
  };

  // Scrolls down until the trigger is `past` pixels above the window, `judge` ends it or nothing
  // scrolls. Each box around the trigger has its turn, from the inside out, and then all of them
  // again. A scroll may move the trigger to other boxes, make one scroll that did not or have the
  // page draw the trigger anew, so each turn finds all of them again.
  const scrollInTurns = async (
    past: number,
    deadline: number,
    judge: (scroll: Scroll) => Turn | Promise<Turn>,
  ) => {
    const asked = new Map<Element, number>();
    const turns = new Set<Element>();
    const idle = new Set<Element>();
    const boxes = () => scrollersOf(only(target)).filter((box) => !idle.has(box));

    const lengths = () =>
      boxes().flatMap((box) => [box, unshadowed(box).clientHeight, unshadowed(box).scrollHeight]);

    // A list may add rows at its end, and only once it has drawn the end.
    const hasGrown = async () => {
      const before = lengths();
      const { isMet } = await rest("the scroll", () => !isSame(lengths(), before));

      return isMet;
    };

    let hasMoved = false;

    const push = async (box: Element, from: number) => {
      const start = unshadowed(box).scrollTop;
      const before = asked.get(box) ?? 0;
      const distance = from + past;
      // The trigger may stick for a hundred windows, so each scroll after the first is a long one.
      const by = before === 0 ? distance : Math.max(distance + innerHeight, 2 * before);
      unshadowed(box).scrollBy({ top: by, behavior: "instant" });

      if (unshadowed(box).scrollTop <= start) return "on";
      asked.set(box, before + by);
      hasMoved = true;
      await rest("the scroll");

      return judge({ box, start, from });
    };

    const hasNextRound = async () => {
      const isDue = hasMoved || (await hasGrown());
      turns.clear();
      hasMoved = false;

      return isDue;
    };

    while (performance.now() < deadline) {
      const from = bottomOf(only(target));

      if (from + past < 1) return;
      const box = boxes().find((node) => !turns.has(node));

      if (box) {
        turns.add(box);
        const verdict = await push(box, from);

        if (verdict === "end") return;

        if (verdict === "idle") idle.add(box);
      } else if (!(await hasNextRound())) return;
    }
  };

  // Once the trigger is out, a box whose scroll does not move it is left alone, and a scroll that
  // takes its focus or shows it again is put back: the visit is then made where it was out before.
  const scrollFurther = async ({ box, start, from }: Scroll) => {
    if (triggers().length === 1 && standing.isOut)
      return bottomOf(only(target)) >= from ? "idle" : "on";

    unshadowed(box).scrollTo({ top: start, behavior: "instant" });
    await rest("the scroll back");
    focusable(triggers()[0] ?? null)?.focus({ preventScroll: true, focusVisible: true });
    await rest("the focus");

    return "end";
  };

  // Until the trigger is out, and then a window further: one pixel above the window, a popup below
  // the trigger would still show. Answers whether the trigger was out.
  const scrollOut = async () => {
    const deadline = performance.now() + 5000;
    let hasLeft = false;

    await scrollInTurns(0, deadline, () => {
      only(target);
      hasLeft = standing.isOut;

      return standing.parts.length === 0 ? "end" : "on";
    });

    if (hasLeft && canScrollOut) await scrollInTurns(innerHeight, deadline, scrollFurther);

    return hasLeft;
  };

  // Scrolls the trigger out of the window, and fails where `canScrollOut` says otherwise than the page.
  const leaveWindow = async (away: boolean) => {
    await enter();
    const hasLeft = await scrollOut();
    only(target);
    const { parts, isOut } = standing;

    if (canScrollOut ? isOut : !hasLeft && !isOut) return;

    if (!canScrollOut)
      throw new Error(
        `${at} can be scrolled out of sight, where a reader can still press the key. Remove "canScrollOut: false".`,
      );

    const isShown = parts.length > 0;

    if (hasLeft)
      throw new Error(
        `${at} can be scrolled out of sight, but ${isShown ? "shows again" : "loses the focus"} when it is scrolled further, and the check could not take that back. Keep it out of sight and the focus on it.`,
      );

    const [failure, remedy] = isShown
      ? [
          `cannot be scrolled out of the window: after the scroll it still shows, down to ${Math.round(Math.max(...parts.map(({ box }) => box.bottom)))}px below the top of the window`,
          'Put content below it if the page is too short, or pass "canScrollOut: false" if the layout keeps it in the window',
        ]
      : [
          "loses the focus when it is scrolled out of the window",
          'Keep the focus on it, or pass "canScrollOut: false"',
        ];

    throw new Error(`${at} ${failure}. ${away ? "The first visit changed that" : remedy}.`);
  };

  return {
    // Focuses the trigger and, for `away`, scrolls it out of the window. In place it tries the
    // scroll too, so that a wrong `canScrollOut` fails before any key is pressed.
    place: async (away: boolean) => {
      await leaveWindow(away);

      if (!away) {
        await restore();
        await enter();
      }

      before = state();
    },
    read,
    // Gets the page ready for the Escape that closes what the key opened, and answers the trigger.
    // Answers none where the key changed nothing: that Escape would close a dialog around it.
    leave: () => {
      if (isSame(state(), before)) return [];

      const trigger = triggers()[0] ?? null;

      // An Escape on nothing reaches no handler of the popup or its trigger.
      if (innermost() === null) focusable(trigger)?.focus({ preventScroll: true });
      isUnseen = isSame(state(), before);

      return [target];
    },
    // For a host that closes in the middle of a check.
    putBack,
    // Puts the page back, once it has closed the popup where it `isClosing`.
    finish: async (isClosing: boolean) => {
      try {
        // A popup that closes late moves the focus late. One that is out of sight while it is open
        // gives no sign of its end, so it gets all the time there is.
        if (isClosing) await rest("Escape", () => !isUnseen && isSame(state(), before));
      } catch (cause) {
        putBack();
        throw cause;
      }

      await restore();
    },
  };
};
