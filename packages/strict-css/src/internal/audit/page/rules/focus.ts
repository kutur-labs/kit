// WCAG 2.1.1: a box that scrolls and that the keyboard does not reach. And of what it reaches,
// WCAG 2.4.7, 1.4.11, 2.4.11, and at the strict level 2.4.13's 2px: what focusing an element
// repaints in it, its ancestors, its descendants, its labels or its active descendant. A change
// computed styles cannot judge, with neither an outline nor a ring, or a ring over an image, a
// gradient or a translucent layer, is read in pixels before and after focus.

import type { LocatedObservation, Page, Rgba } from "../dom.ts";
import type { Pseudo } from "../paint.ts";
import type { Box, Image } from "../pixels.ts";

import * as Effect from "effect/Effect";

import { AuditError, AuditErrorReason } from "../../error.ts";
import { Focus, FocusReason } from "../../finding.ts";
import {
  observe,
  subjectOf,
  allIn,
  ancestry,
  backdropName,
  clipMarginOf,
  describe,
  doc,
  Dom,
  drawsItself,
  faded,
  flatTree,
  hex,
  innermost,
  isBehindModal,
  isInert,
  lineage,
  matches,
  named,
  nextFrame,
  openModals,
  opacityOf,
  over,
  paintedIn,
  ratio,
  rectOf,
  scrollport,
  shown,
  style,
  towardAtStart,
  unshadowed,
  zoomOf,
} from "../dom.ts";
import {
  alphaOf,
  backdrop,
  boxOf,
  holderOf,
  paintOf,
  pseudos,
  reaches,
  ringOf,
  seen,
  shadowOf,
  shadowRings,
  textLines,
  underlay,
} from "../paint.ts";
import {
  ask,
  Ask,
  isAsk,
  cornersOf,
  differs,
  grownCorners,
  isInsideRounded,
  isReachable,
  perimeterArea,
  pointsIn,
  viewportBox,
} from "../pixels.ts";
import { blur, focusRestorer } from "../still.ts";
import { clipsPaint } from "./clipped.ts";
import { unseen } from "./unmeasured.ts";

type Found = LocatedObservation | Ask;

type Focusable = HTMLElement | SVGElement;

// The roles of ARIA 1.3 that an element may have, but for those of its modules, which start with
// `doc-` and `graphics-`.
const roles = new Set(
  "alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox comment complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading image img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript suggestion superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem".split(
    " ",
  ),
);

// The roles that fields have by their type, of those a rule asks for (HTML-AAM). One of another type
// has another role or none.
const fieldRoles = new Map([
  ["text", "textbox"],
  ["email", "textbox"],
  ["tel", "textbox"],
  ["url", "textbox"],
  ["search", "searchbox"],
  ["radio", "radio"],
]);

// The role of an element without the attribute, of those a rule asks for.
const nativeRoleOf = (element: Element) => {
  if (element instanceof HTMLTextAreaElement) return "textbox";

  if (element instanceof HTMLDialogElement) return "dialog";

  return element instanceof HTMLInputElement ? fieldRoles.get(element.type) : undefined;
};

// The role of an element: the first of its attribute that ARIA has, in any case of letters. What
// takes the focus cannot give up the role it has by itself.
const roleOf = (element: Element) => {
  const role = (unshadowed(element).getAttribute("role") ?? "")
    .toLowerCase()
    .split(/\s+/)
    .find((name) => roles.has(name) || /^(?:doc|graphics)-/.test(name));

  return role === undefined || role === "none" || role === "presentation"
    ? nativeRoleOf(element)
    : role;
};

const widgetRoles = new Set(
  "button link checkbox radio switch tab option menuitem menuitemcheckbox menuitemradio slider spinbutton gridcell treeitem combobox textbox searchbox".split(
    " ",
  ),
);

// The widgets whose items the arrows move through.
const composites =
  "[role=tablist],[role=toolbar],[role=radiogroup],[role=listbox],[role=menu],[role=menubar],[role=tree],[role=grid]";

// Natively focusable elements. Of the summaries only the first of a details is one, and of what
// `contenteditable` is on only an editing host, whose value is one of these in any case of letters.
const natives =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, details > summary:first-of-type, [contenteditable=""], [contenteditable="true" i], [contenteditable="plaintext-only" i]';

/** Natively focusable elements, and others a script focuses as widgets, such as roving items. */
export const isFocusTarget = (element: Element): element is Focusable => {
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return false;
  const { tabIndex } = unshadowed(element);

  return (
    matches(element, natives) ||
    (matches(element, "[tabindex]") && (tabIndex >= 0 || widgetRoles.has(roleOf(element) ?? "")))
  );
};

// Whether an element shows no box of its own: a pixel or less, or clipped away, as a visually
// hidden input is.
const isBoxless = (element: Element) => {
  const { width, height } = rectOf(element);

  return width <= 1 || height <= 1 || style(element).clipPath !== "none";
};

// What an element that shows no box of its own may draw its ring on: the nearest box around it
// that shows, and all it holds. A custom checkbox draws its ring on the box beside its visually
// hidden input, after it (`:focus-visible + .box`) or before it (`.field:has(:focus-visible)
// .box`). A shown element draws its own ring, and reading every sibling of each item of a long
// list would cost a run its time.
const around = (element: Element): ReadonlyArray<Element> => {
  if (!isBoxless(element)) return [];

  const holder = ancestry(element)
    .slice(1)
    .find((ancestor) => !isBoxless(ancestor));

  return holder === undefined ? [] : allIn(holder);
};

// What focusing an element may repaint: its ancestors, what it holds, the box around it and all
// that box holds where it shows no box of its own, its labels with what they hold, and its
// active descendant.
const familyOf = (element: Element) => {
  const id = unshadowed(element).getAttribute("aria-activedescendant");
  const activeDescendant = id === null ? null : doc().getElementById(id);
  const labels = element instanceof HTMLInputElement ? [...(element.labels ?? [])] : [];

  return [
    ...new Set([
      ...ancestry(element),
      ...allIn(element),
      ...around(element),
      ...labels.flatMap(allIn),
      ...(activeDescendant === null ? [] : [activeDescendant]),
    ]),
  ];
};

// The properties that `will-change` announces and that then hold positioned boxes as if set.
const holding = new Set([
  "transform",
  "-webkit-transform",
  "transform-style",
  "translate",
  "rotate",
  "scale",
  "offset-path",
  "perspective",
  "filter",
  "backdrop-filter",
  "contain",
]);

// Whether a box is the containing block of the absolute and fixed boxes in it, whatever its own
// position.
const holdsPositioned = (computed: CSSStyleDeclaration): boolean => {
  const { transform, translate, rotate, scale, offsetPath } = computed;
  const { perspective, filter, backdropFilter } = computed;

  return (
    [transform, translate, rotate, scale, offsetPath, perspective, filter, backdropFilter].some(
      (value) => value !== "none",
    ) ||
    computed.transformStyle === "preserve-3d" ||
    /\b(?:layout|paint|strict|content)\b/.test(computed.contain) ||
    computed.contentVisibility !== "visible" ||
    computed.willChange.split(/,\s*/).some((property) => holding.has(property))
  );
};

// Whether a box clips what it holds on both axes without its overflow. `content-visibility: auto`
// contains the paint of a box also while what it holds is laid out (CSS Containment 2, 4).
const clipsWhole = (element: Element) =>
  clipsPaint(element) || style(element).contentVisibility !== "visible";

// The boxes that clip what a member draws outside its border box, nearest first: an ancestor
// whose overflow is not visible, or that contains its paint, where it is or holds the member's
// containing block. A box positioned absolutely escapes the overflow of a static ancestor, and one
// in the top layer every ancestor.
const clippersOf = (member: Element, around = ancestry(member)): ReadonlyArray<Element> => {
  const found: Array<Element> = [];
  let position = style(member).position;

  for (const ancestor of paintedIn(around).slice(1)) {
    const computed = style(ancestor);
    const { overflowX, overflowY } = computed;

    // It has no box to hold or to clip anything.
    if (computed.display === "contents") continue;

    const isContaining =
      (position !== "fixed" && (position !== "absolute" || computed.position !== "static")) ||
      holdsPositioned(computed);

    if (!isContaining) continue;

    if (overflowX !== "visible" || overflowY !== "visible" || clipsWhole(ancestor))
      found.push(ancestor);

    position = computed.position;
  }

  return found;
};

// A rectangle as its four edges, and where two meet.
interface Edges {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const grown = (box: Edges, by: number): Edges => ({
  left: box.left - by,
  top: box.top - by,
  right: box.right + by,
  bottom: box.bottom + by,
});

const meet = (first: Edges, second: Edges): Edges => ({
  left: Math.max(first.left, second.left),
  top: Math.max(first.top, second.top),
  right: Math.min(first.right, second.right),
  bottom: Math.min(first.bottom, second.bottom),
});

const isEmpty = (box: Edges) => box.right <= box.left || box.bottom <= box.top;

const isWithin = (box: Edges, outer: Edges) =>
  box.left >= outer.left &&
  box.top >= outer.top &&
  box.right <= outer.right &&
  box.bottom <= outer.bottom;

// The box that clips away every part of an outline drawn outside a member's border box, by its
// offset and width, while some of the border box shows. Where none of the box shows, focus
// scrolls it into view, so nothing is judged; an outline at a negative offset shows wherever the
// box does.
const clipperOfRing = (member: Element, pseudo: Pseudo): Element | undefined => {
  if (pseudo !== undefined) return undefined;
  const { outlineOffset, outlineWidth } = style(member);
  const offset = Number.parseFloat(outlineOffset);

  if (offset < 0) return undefined;
  const box = rectOf(member);
  const inner = grown(box, offset);
  const outer = grown(box, offset + Number.parseFloat(outlineWidth));
  let clip: Edges = outer;
  let shownBox: Edges = box;

  for (const clipper of clippersOf(member)) {
    const padding = grown(scrollport(clipper, "both"), clipMarginOf(clipper));

    clip = meet(clip, padding);
    shownBox = meet(shownBox, padding);

    if (isEmpty(shownBox)) return undefined;

    if (isEmpty(clip) || isWithin(clip, inner)) return clipper;
  }

  return undefined;
};

// A script's focus matches :focus-visible only after keyboard input, unless it asks to.
const focusAsKeyboard = (element: Focusable): Effect.Effect<boolean, AuditError> =>
  Effect.suspend(() => {
    unshadowed(element).focus({ preventScroll: true, focusVisible: true });

    return doc().activeElement === element && !matches(element, ":focus-visible")
      ? Effect.fail(
          new AuditError({
            reason: AuditErrorReason.cases.FocusVisibleUnsupported.make({ at: describe(element) }),
          }),
        )
      : Effect.succeed(doc().activeElement === element);
  });

const finding = (
  element: Element,
  wcag: ReadonlyArray<string>,
  reason: Focus["reason"],
  message: string,
): LocatedObservation => {
  const at = describe(element);

  return observe(
    element,
    new Focus({ at, pseudo: null, wcag, reason, message: `${at} ${message}` }),
  );
};

const unchanged = (element: Element) =>
  finding(
    element,
    ["2.4.7"],
    FocusReason.cases.Unchanged.make({}),
    "looks the same under keyboard focus, so keyboard users lose their place (WCAG 2.4.7). Give :focus-visible an outline; a box-shadow vanishes under forced colors.",
  );

// What focus may change on a member of an element's family, read before and after: its rings
// and shadows in the order of `pseudos`.
interface Look {
  readonly paint: string;
  readonly rings: ReadonlyArray<string>;
  readonly shadows: ReadonlyArray<string>;
  /** Its box's own box-shadow, as computed. */
  readonly shadow: string;
}

const looksBefore = (page: Page, family: ReadonlyArray<Element>) =>
  new Map<Element, Look>(
    family.map((member) => [
      member,
      {
        paint: paintOf(page, member),
        rings: pseudos.map((pseudo) => ringOf(page, member, pseudo)),
        shadows: pseudos.map((pseudo) => shadowOf(member, pseudo)),
        shadow: style(member).boxShadow,
      },
    ]),
  );

const meetsViewport = (box: Box): Box => meet(box, viewportBox());

/**
 * What a focus change must cover by 3:1, of the part of the box in `clip`, which the screenshot
 * shows: at the strict level the area of a 2px perimeter of it, following its four corners
 * (WCAG 2.4.13). WCAG 2.2 AA asks the change for 3:1 (1.4.11) and to be visible (2.4.7), with
 * no area: at AA the audit asks the least a change people see covers, a 1px line 24px long, a
 * pointer target's side (2.5.8), or as long as the box's shorter side where that is shorter.
 * An underline or a bar along one side meets it, on a card as on a link.
 */
const requiredOf = (page: Page, member: Element, box: Box, clip: Box) => {
  if (!page.isStrict) {
    return Math.max(0, Math.floor(Math.min(24, box.right - box.left, box.bottom - box.top)));
  }

  const radii = cornersOf(member, box.right - box.left, box.bottom - box.top);

  return perimeterArea(box, radii, 2, clip);
};

// Whether the area read meets the area asked within what drawing and reading it in pixels
// lose. A 2px outline drawn inside a box rounded 12px, at minus its width, is the perimeter
// asked, and reads short of it at its corners, by 0.5% in Chromium and 1.2% in Firefox
// (shapes.test.ts). Two percent, and at least one CSS px² for rounding, is the margin; a 1px
// ring, half the perimeter, stays far below it.
const meets = (area: number, required: number) => area + Math.max(1, required / 50) >= required;

const asked = (page: Page) =>
  page.isStrict
    ? "the area of a 2px perimeter of it"
    : "a 1px line 24px long, or as long as its shorter side";

// What a change covers in pixels, between two screenshots at the given points.
interface Tally {
  /** The CSS px² that change at all. */
  readonly changed: number;
  /** The CSS px² that change by 3:1 or more. */
  readonly area: number;
  /** The largest change of one pixel. */
  readonly most: number;
  /** What lay at the point that changed least, before: which way its change must go. */
  readonly weakest: Rgba | undefined;
}

/**
 * How much of a pixel an outline of the color `ink` covers, from what lies under it (`bare`) and
 * what shows with the outline (`ringed`), read on the channel that sets the ink furthest from
 * what lies under it: a pixel the engine smooths along a curve shows a share of the ink over
 * what lies under it. A pixel at a corner may mix a third color, the box's own edge, so no
 * other channel is held to the same share. `undefined` where no channel sets the two apart.
 */
const coverage = (ink: Rgba, bare: Rgba, ringed: Rgba): number | undefined => {
  const channel = [0, 1, 2].reduce((best, each) =>
    Math.abs((ink[each] ?? 0) - (bare[each] ?? 0)) > Math.abs((ink[best] ?? 0) - (bare[best] ?? 0))
      ? each
      : best,
  );

  const span = (ink[channel] ?? 0) - (bare[channel] ?? 0);

  return Math.abs(span) < 0.1
    ? undefined
    : Math.min(1, Math.max(0, ((ringed[channel] ?? 0) - (bare[channel] ?? 0)) / span));
};

/**
 * The pixels that change between `first` and `second`. With `ink`, an outline's color, a pixel
 * that changes by less than 3:1 counts by the share of it the outline covers, where the ink
 * itself stands 3:1 from what lies under it: the smoothed pixels along a curve count as much of
 * the outline as they show.
 */
const tally = (
  points: ReadonlyArray<readonly [number, number]>,
  first: Image,
  second: Image,
  ink?: Rgba,
): Tally => {
  let changed = 0;
  let area = 0;
  let most = 1;
  let weakest: { readonly contrast: number; readonly color: Rgba } | undefined;

  for (const [x, y] of points) {
    const before = first.at(x, y);
    const after = second.at(x, y);

    if (before === undefined || after === undefined || !differs(before, after)) continue;
    const contrast = ratio(before, after);
    changed += 1;
    most = Math.max(most, contrast);

    if (contrast >= 3) {
      area += 1;
    } else if (ink !== undefined && ratio(over(ink, before), before) >= 3) {
      area += coverage(over(ink, before), before, after) ?? 0;
    }

    if (weakest === undefined || contrast < weakest.contrast) weakest = { contrast, color: before };
  }

  return { changed, area: Math.round(area), most, weakest: weakest?.color };
};

// Where focus may draw: the box people see, and each box its focus changed short of the page
// itself, grown by what a ring may reach past them.
const reachOf = (target: Element, changed: ReadonlyArray<Element>): Box =>
  meetsViewport(
    [target, ...changed]
      .flatMap((member) =>
        member === doc().documentElement || member === doc().body ? [] : [rectOf(member)],
      )
      .reduce<Box>(
        (box, rect) => ({
          left: Math.min(box.left, rect.left - 16),
          top: Math.min(box.top, rect.top - 16),
          right: Math.max(box.right, rect.right + 16),
          bottom: Math.max(box.bottom, rect.bottom + 16),
        }),
        { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity },
      ),
  );

/**
 * What focus changes, in pixels: the page with nothing focused, and with the element focused as
 * by keyboard. The pixels whose color changes by 3:1 or more must cover what `requiredOf` asks
 * of the part of the box people see that lies in the viewport, where focus lays it: a skip link
 * focus brings onto the page is read where it shows. `under` is what made the colors unknown,
 * or the element where only the kind of change did.
 */
const sampledFocus = (
  page: Page,
  element: Focusable,
  changed: ReadonlyArray<Element>,
  heard: boolean,
  under: Element,
  isWaived: (element: Element) => boolean,
): Ask => {
  const target = shownAt(page, element, changed) ?? seen(page, element);
  let box: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  let reach: Box = box;

  const read = () => {
    box = rectOf(target);
    reach = reachOf(target, changed);
  };

  return ask(
    target,
    (shoot) =>
      Effect.map(
        Effect.all([shoot({}), shoot({ focus: { element, heard }, read })]),
        ([before, after]) => {
          const shownBox = meetsViewport(box);
          // Where focus may draw, at rest and focused.
          const rest = reachOf(target, changed);

          if (shownBox.right <= shownBox.left || shownBox.bottom <= shownBox.top) {
            return unseen(page, element, "focus", under);
          }

          const {
            changed: changedArea,
            area,
            most,
          } = tally(
            pointsIn({
              left: Math.min(reach.left, rest.left),
              top: Math.min(reach.top, rest.top),
              right: Math.max(reach.right, rest.right),
              bottom: Math.max(reach.bottom, rest.bottom),
            }),
            before,
            after,
          );

          if (changedArea === 0) return isWaived(element) ? [] : [unchanged(element)];
          const required = requiredOf(page, target, box, viewportBox());

          if (meets(area, required)) return [];
          const over = under === element ? "" : ` over ${backdropName(under)}`;

          return [
            finding(
              element,
              page.isStrict ? ["2.4.13", "1.4.11"] : ["1.4.11"],
              FocusReason.cases.SmallChange.make({
                area,
                required,
                contrast: most,
                changed: changedArea,
              }),
              `changes ${changedArea} CSS px² under keyboard focus, read in pixels${over}: ${area} of them change by 3:1 or more, where ${asked(page)}, ${required} CSS px², is asked (WCAG ${page.isStrict ? "2.4.13, 1.4.11" : "1.4.11"}). Its largest change is ${shown(most)}. Give :focus-visible an outline of ${page.isStrict ? "2px" : "1px"} or more at 3:1.`,
            ),
          ];
        },
      ),
    element,
  );
};

/**
 * An outline, outside its box or inside it, over what computed styles give no color for, in pixels: the
 * page with the element focused, and the same with its outline taken away and its shadow put
 * back to the one it draws at rest (`shadow`), which shows what lies under what focus drew
 * around the box, in that layout. A halo focus draws in the outline's gap counts with the
 * outline; a ring the box's shadow draws at rest does not. Focus may move what is around the
 * element, as a stack of toasts that spreads while focus is in it does, so the outline is read
 * against what lies under it while it shows, not against the page with nothing focused. The
 * pixels that read 3:1 or more there, and the share of each smoothed pixel the outline's color
 * covers, must cover what `requiredOf` asks, of the box's part whose outline the viewport shows.
 * `thin`: the Thin finding already reports the outline, so an outline that reaches 3:1 is
 * reported by its width alone.
 *
 * `auto`: an outline of style auto, which each engine draws its own way (WebKit run by
 * Playwright draws none), is read by its computed color over what the second screenshot shows
 * at each CSS px between its offset and its width.
 */
const sampledOutline = (
  page: Page,
  element: Focusable,
  member: Element,
  heard: boolean,
  under: Element,
  thin: boolean,
  shadow: string,
  auto: boolean,
): Ask => {
  let box: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  let offset = 0;
  let width = 0;
  let ink: Rgba = [0, 0, 0, 0];

  const read = () => {
    const { outlineColor, outlineOffset, outlineWidth } = style(member);
    box = rectOf(member);
    offset = Number.parseFloat(outlineOffset);
    width = Number.parseFloat(outlineWidth);
    ink = faded(page.rgba(outlineColor), alphaOf(member));
  };

  return ask(
    member,
    (shoot) =>
      Effect.map(
        Effect.all([
          shoot({ focus: { element, heard }, read }),
          shoot({
            focus: { element, heard },
            hide: { element: member, part: "outline", shadow },
          }),
        ]),
        ([ringed, bare]) => {
          const reach = Math.max(0, offset + width);
          const radii = cornersOf(member, box.right - box.left, box.bottom - box.top);

          // The CSS px the auto outline covers, between its offset and its width, following the
          // box's corners; else all around the box a halo may cover too.
          const points = auto
            ? pointsIn(meetsViewport(grown(box, offset + width))).filter(
                ([x, y]) =>
                  isInsideRounded(
                    grown(box, offset + width),
                    grownCorners(radii, offset + width),
                    x,
                    y,
                  ) && !isInsideRounded(grown(box, offset), grownCorners(radii, offset), x, y),
              )
            : pointsIn(meetsViewport(grown(box, reach))).filter(
                ([x, y]) =>
                  !isInsideRounded(
                    grown(box, Math.min(0, offset)),
                    grownCorners(radii, Math.min(0, offset)),
                    x,
                    y,
                  ),
              );

          const {
            changed: changedArea,
            area,
            most,
            weakest,
          } = auto ? inkTally(points, bare, ink) : tally(points, bare, ringed, ink);

          const isSeen = isReachable(
            member,
            (hit) =>
              reaches(page, element, hit) || (hit !== null && unshadowed(member).contains(hit)),
          );

          if (changedArea === 0 && !isSeen) return unseen(page, element, "focus", under);
          // The part of the box whose outline the viewport shows whole.
          const required = requiredOf(page, member, box, grown(viewportBox(), -reach));

          if (meets(area, required) || (thin && most >= 3)) return [];

          const advice =
            most >= 3
              ? "Widen the outline, or give it a halo, a band of a color 9:1 from it, so more of it stands 3:1 from what lies under it"
              : `${weakest === undefined ? "Darken" : towardAtStart(weakest)} the outline, or give it a halo, a band of a color 9:1 from it, so it stands apart from every backdrop`;

          return [
            finding(
              element,
              page.isStrict ? ["2.4.13", "1.4.11"] : ["1.4.11"],
              FocusReason.cases.SmallChange.make({
                area,
                required,
                contrast: most,
                changed: changedArea,
              }),
              `shows a focus outline over ${backdropName(under)}: ${area} of the ${changedArea} CSS px² it draws, read in pixels, stand apart from what lies under them by 3:1, where ${asked(page)}, ${required} CSS px², is asked (WCAG ${page.isStrict ? "2.4.13, 1.4.11" : "1.4.11"}). Its largest contrast is ${shown(most)}. ${advice}.`,
            ),
          ];
        },
      ),
    element,
  );
};

// An outline's computed color over what lies under each point, as `tally` counts a change.
const inkTally = (
  points: ReadonlyArray<readonly [number, number]>,
  bare: Image,
  ink: Rgba,
): Tally => {
  let area = 0;
  let most = 1;
  let changed = 0;
  let weakest: { readonly contrast: number; readonly color: Rgba } | undefined;

  for (const [x, y] of points) {
    const under = bare.at(x, y);

    if (under === undefined) continue;
    const contrast = ratio(over(ink, under), under);
    changed += 1;
    most = Math.max(most, contrast);

    if (contrast >= 3) area += 1;

    if (weakest === undefined || contrast < weakest.contrast) weakest = { contrast, color: under };
  }

  return { changed, area, most, weakest: weakest?.color };
};

// A ring drawn with box-shadow: the layer that contrasts most with what is behind it.
const checkShadow = (
  page: Page,
  element: Focusable,
  changed: ReadonlyArray<Element>,
  heard: boolean,
  isWaived: (element: Element) => boolean,
  shadowed: Element,
  pseudo: Pseudo,
): ReadonlyArray<Found> => {
  const laid = underlay(page, shadowed);

  const measured = shadowRings(page, shadowed, pseudo).map(({ color, isInset }) => {
    const surface = laid ?? backdrop(page, isInset ? shadowed : holderOf(shadowed));

    if (surface instanceof Element) return surface;
    const ring = over(color, surface);

    return { ring, surface, contrast: ratio(ring, surface) };
  });

  const image = measured.find((layer) => layer instanceof Element);

  if (image !== undefined) {
    return [sampledFocus(page, element, changed, heard, image, isWaived)];
  }

  const best = measured
    .flatMap((layer) => (layer instanceof Element ? [] : [layer]))
    .reduce((first, second) => (second.contrast > first.contrast ? second : first));

  return best.contrast < 3
    ? [
        finding(
          element,
          ["1.4.11"],
          FocusReason.cases.LowContrast.make({
            by: "shadow",
            contrast: best.contrast,
            required: 3,
            ring: hex(best.ring),
            surface: hex(best.surface),
          }),
          `shows a focus ring of ${shown(best.contrast)} against what is behind it (${hex(best.ring)} on ${hex(best.surface)}). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). ${towardAtStart(best.surface)} the ring, and draw it with an outline: a box-shadow vanishes under forced colors.`,
        ),
      ]
    : [];
};

/**
 * The colors an engine computes for its own focus ring of style auto, which it draws in its own
 * colors: read on buttons no author style reaches, in a shadow root, focused as by keyboard,
 * where the page lets one take focus, one as forced colors adjust it and one they leave alone.
 * Chromium computes its focus ring color, WebKit its own, Firefox the button's text color and
 * draws its accent: where the engine's color is the text's, `currentcolor` stands for it, so a
 * button of an author's fill and text keeps the engine's ring (round keys2: Firefox's ring on a
 * button of white text was held as an author's outline of white). Empty where no button can take
 * focus there, as under a modal dialog of another tree.
 */
const autoRingColors = (): ReadonlySet<string> => {
  const host = doc().createElement("div");
  host.style.cssText = "position: fixed; left: 0; top: 0";
  const root = host.attachShadow({ mode: "open" });
  (doc().querySelector("dialog:modal") ?? doc().body).append(host);

  const colors = ["auto", "none"].flatMap((adjust) => {
    const button = doc().createElement("button");
    button.style.setProperty("forced-color-adjust", adjust);
    root.append(button);
    button.focus({ preventScroll: true, focusVisible: true });
    const { outlineStyle, outlineColor, color } = getComputedStyle(button);

    return button.matches(":focus-visible") && outlineStyle === "auto"
      ? [outlineColor, ...(outlineColor === color ? ["currentcolor"] : [])]
      : [];
  });

  host.remove();
  blur();

  return new Set(colors);
};

// A new outer shadow can draw a contrasting band in the gap even on a solid
// backdrop. Count only pixels that changed from the shadow at rest.
const addsHalo = (page: Page, member: Element, prior: string): boolean => {
  const { outlineOffset, boxShadow } = style(member);

  return (
    Number.parseFloat(outlineOffset) > 0 &&
    boxShadow !== prior &&
    shadowRings(page, member).some((ring) => !ring.isInset)
  );
};

const thinOutline = (page: Page, element: Focusable, outlineWidth: string) => {
  const width = Number.parseFloat(outlineWidth);

  return page.isStrict && width < 2
    ? [
        finding(
          element,
          ["2.4.13"],
          FocusReason.cases.Thin.make({ width, required: 2 }),
          `shows a ${outlineWidth} focus outline. The strict level asks for 2px, so the outline reads at a glance (WCAG 2.4.13). Set outline-width: 2px under :focus-visible.`,
        ),
      ]
    : [];
};

const mayClipRing = (member: Element, outlineOffset: string, outlineWidth: string) => {
  // A bounding box cannot tell how much of an outline a path or a partial
  // overflow clip leaves. Measure the actual change when the ring reaches it.
  const reach = grown(rectOf(member), parseFloat(outlineOffset) + parseFloat(outlineWidth));

  const clipsPath = (element: Element) => {
    const path = style(element).clipPath;

    return (
      path !== "none" && !(/^inset\(0(?:px|%)?\)$/.test(path) && isWithin(reach, rectOf(element)))
    );
  };

  return (
    clipsPath(member) ||
    clippersOf(member).some(
      (ancestor) =>
        clipsPath(ancestor) ||
        !isWithin(reach, grown(scrollport(ancestor, "both"), clipMarginOf(ancestor))),
    )
  );
};

const checkRing = (
  page: Page,
  element: Focusable,
  changed: ReadonlyArray<Element>,
  before: ReadonlyMap<Element, Look>,
  heard: boolean,
  isWaived: (element: Element) => boolean,
  autoColors: ReadonlySet<string>,
): ReadonlyArray<Found> => {
  const [ringed] = changed.flatMap((member) =>
    pseudos.flatMap((pseudo, index) => {
      const ring = ringOf(page, member, pseudo);

      return ring !== "none" && before.get(member)?.rings[index] !== ring
        ? [{ member, pseudo }]
        : [];
    }),
  );

  if (ringed === undefined) {
    const [shadowed] = changed.flatMap((member) =>
      pseudos.flatMap((pseudo, index) =>
        before.get(member)?.shadows[index] !== shadowOf(member, pseudo) &&
        shadowRings(page, member, pseudo).length > 0
          ? [{ member, pseudo }]
          : [],
      ),
    );

    if (shadowed !== undefined) {
      return checkShadow(page, element, changed, heard, isWaived, shadowed.member, shadowed.pseudo);
    }

    // Any other change, such as of a background, computed styles cannot judge: pixels can.
    return [sampledFocus(page, element, changed, heard, element, isWaived)];
  }

  const { member, pseudo } = ringed;
  const { outlineColor, outlineOffset, outlineStyle, outlineWidth, color } = style(member, pseudo);

  const clipper = clipperOfRing(member, pseudo);

  if (clipper !== undefined) {
    const by = describe(clipper);

    return [
      finding(
        element,
        ["2.4.7"],
        FocusReason.cases.ClippedAway.make({ by }),
        `draws its focus outline wholly outside what ${by} shows, which clips its overflow, so keyboard users see no focus (WCAG 2.4.7). Draw the outline inside the box with a negative outline-offset, or let the box show its overflow.`,
      ),
    ];
  }

  if (mayClipRing(member, outlineOffset, outlineWidth))
    return [sampledFocus(page, element, changed, heard, member, isWaived)];

  // The engine's own ring of style auto, in its own colors, one of which contrasts. An author's
  // color of style auto is drawn in that color, by Chromium, and is held to it as a solid one.
  const isAuto = outlineStyle === "auto";

  if (
    isAuto &&
    (autoColors.has(outlineColor) || (autoColors.has("currentcolor") && outlineColor === color))
  ) {
    return [];
  }

  // A pseudo-element's ring is measured against its element's surfaces.
  const isInside = Number.parseFloat(outlineOffset) < 0;
  const surface = underlay(page, member) ?? backdrop(page, isInside ? member : holderOf(member));
  const thin = thinOutline(page, element, outlineWidth);
  const shadow = before.get(member)?.shadow ?? "none";

  if (surface instanceof Element) {
    return [
      pseudo === undefined
        ? sampledOutline(page, element, member, heard, surface, thin.length > 0, shadow, isAuto)
        : sampledFocus(page, element, changed, heard, surface, isWaived),
      ...thin,
    ];
  }

  const ring = over(faded(page.rgba(outlineColor), alphaOf(member, pseudo)), surface);
  const contrast = ratio(ring, surface);

  if (contrast >= 3) return thin;

  if (pseudo === undefined && !isAuto && addsHalo(page, member, shadow)) {
    return [
      sampledOutline(
        page,
        element,
        member,
        heard,
        holderOf(member),
        thin.length > 0,
        shadow,
        false,
      ),
      ...thin,
    ];
  }

  return [
    finding(
      element,
      ["1.4.11"],
      FocusReason.cases.LowContrast.make({
        by: "outline",
        contrast,
        required: 3,
        ring: hex(ring),
        surface: hex(surface),
      }),
      `shows a focus outline of ${shown(contrast)} against what is behind it (${hex(ring)} on ${hex(surface)}). A focus indicator needs 3:1 to be seen (WCAG 1.4.11). ${towardAtStart(surface)} the outline, or offset it onto a surface it contrasts with.`,
    ),
    ...thin,
  ];
};

// Where people see a focused element: what is seen in its place, or, for one that shows no box
// of its own and has nothing seen in its place, the box its focus changed, which draws its ring.
// `undefined` where focus changed no box that shows.
const shownAt = (
  page: Page,
  element: Element,
  changed: ReadonlyArray<Element>,
): Element | undefined => {
  const target = seen(page, element);

  if (target !== element || !isBoxless(element)) return target;
  const boxes = changed.filter((member) => !isBoxless(member));

  return boxes.find((member) => !unshadowed(member).contains(element)) ?? boxes[0];
};

// Focus uses preventScroll so the audit can follow a proxy such as a file input's label. Measure
// clipping only after that target scrolls into view.
const bringIntoView = (target: Element | undefined): void => {
  if (target === undefined) return;

  unshadowed(target).scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
};

// Once in view, as a browser scrolls a focused element, a sticky header must not cover it.
const isCovered = (page: Page, element: Element, target: Element): boolean => {
  const ignoresPointer = page.isDisabled(element) && style(element).pointerEvents === "none";

  return !isReachable(
    target,
    (hit) =>
      reaches(page, element, hit) ||
      (hit !== null &&
        (unshadowed(target).contains(hit) || (ignoresPointer && unshadowed(hit).contains(target)))),
  );
};

// The least opacity a focused element is seen at with its ring, and the least factor of its size.
const leastOpacity = 0.1;

const leastFactor = 0.5;

// How a focused element is drawn where no one sees it or its ring, or `undefined`: faded by its
// own or an ancestor's opacity, or shrunk by a scale, a zoom or a transform (round keys1 P2,
// P2c, P3b: a button at an opacity of 0, inside a box at 0, and scaled to 4px wide kept the
// browser's ring and were taken).
const unseenOf = (element: Focusable): LocatedObservation | undefined => {
  const opacity = opacityOf(lineage(element));

  const { width, height } = rectOf(element);
  const laidWidth = element instanceof HTMLElement ? unshadowed(element).offsetWidth : width;
  const laidHeight = element instanceof HTMLElement ? unshadowed(element).offsetHeight : height;

  // A box of a pixel or less is a visually hidden control, whose ring is drawn on the box beside.
  const factor =
    laidWidth <= 1 || laidHeight <= 1 ? 1 : Math.min(width / laidWidth, height / laidHeight);

  if (opacity >= leastOpacity && factor >= leastFactor) return undefined;

  const by = opacity < leastOpacity ? "opacity" : "scale";

  return finding(
    element,
    ["2.4.7"],
    FocusReason.cases.Unseen.make({ by, opacity, factor }),
    by === "opacity"
      ? `is drawn at an opacity of ${Math.round(opacity * 1000) / 1000} once it has keyboard focus, with its own and its ancestors', so neither it nor its ring is seen (WCAG 2.4.7). Show it under :focus-visible, or take it out of the focus order while it is hidden.`
      : `is drawn at ${Math.round(factor * 1000) / 1000} times its size once it has keyboard focus, so it and its ring are too small to see (WCAG 2.4.7). Draw it at half its size or more under :focus-visible.`,
  );
};

// Where a box lies, as text to compare.
const placeOf = (element: Element): string => {
  const { left, top, width, height } = rectOf(element);

  return `${left} ${top} ${width} ${height}`;
};

const covered = (element: Element) =>
  finding(
    element,
    ["2.4.11"],
    FocusReason.cases.Covered.make({ reached: 0, points: 9 }),
    "is covered once it has keyboard focus and is scrolled into view: none of 9 points across it reaches it, so keyboard users cannot see where they are (WCAG 2.4.11). Give sticky headers and footers matching scroll-padding, or move what covers it.",
  );

// Every element the pass focuses, in scope.
const targetsOf = (page: Page): ReadonlyArray<Focusable> => {
  // ARIA-disabled widgets can still participate in a roving focus order.
  const disabled = page.regions
    .flatMap(allIn)
    .filter(
      (node) =>
        matches(node, "[aria-disabled=true]") &&
        ((node instanceof HTMLElement && unshadowed(node).tabIndex >= 0) ||
          unshadowed(node).closest(composites) !== null) &&
        !page.isExcluded(node) &&
        unshadowed(node).checkVisibility({ visibilityProperty: true }),
    );

  return [...new Set([...page.elements, ...page.faded, ...disabled])].filter(isFocusTarget);
};

// Whether an element holds another, or is it, as the page is drawn.
const holds = (holder: Element, element: Element) => lineage(element).includes(holder);

// Whether an element scrolls with a box around it, or is the box. One that is placed against
// something further out, or is in the top layer, stays where it is, and the arrows pressed in it do
// not scroll the box.
const scrollsWith = (element: Element, scroller: Element) =>
  element === scroller || clippersOf(element, lineage(element)).includes(scroller);

const isDialog = (element: Element) => ["dialog", "alertdialog"].includes(roleOf(element) ?? "");

const isAriaModal = (element: Element) =>
  matches(element, '[aria-modal="true"]') && isDialog(element);

const isAriaHidden = (element: Element) => matches(element, '[aria-hidden="true"]');

// The native modal dialogs the page is in use in: the one on top and those in it, as the browser
// makes the rest inert. No property tells which is on top, but no hit test finds what is inert.
// Where it finds none of them, as out of the window, each that holds no other may be on top.
const modalsInUse = (all: ReadonlyArray<Element>) => {
  const open = all.filter((element) => matches(element, "dialog:modal"));

  const found = open.filter((modal) => {
    const root = unshadowed(modal).getRootNode();
    const tree = root instanceof ShadowRoot ? root : doc();
    const { left, right, top, bottom } = meet(rectOf(modal), viewportBox());

    return tree.elementsFromPoint((left + right) / 2, (top + bottom) / 2).includes(modal);
  });

  return found.length > 0
    ? found
    : open.filter((modal) => !open.some((other) => other !== modal && holds(modal, other)));
};

// Whether an element can be used: shown, neither disabled nor inert, and not behind a modal. The
// box that scrolls and all that excuses it are asked this one question. Behind a modal is what the
// browser makes inert, and behind an ARIA modal in use what the page hides with `aria-hidden`:
// nothing else in the page says that such a dialog keeps the focus.
const usable = () => {
  const all = flatTree(doc().documentElement);
  const modals = modalsInUse(all);

  const isGiven = (element: Element, around: ReadonlyArray<Element>) =>
    unshadowed(element).checkVisibility({ visibilityProperty: true }) &&
    !matches(element, ":disabled") &&
    !isInert(around) &&
    (modals.length === 0 || modals.some((modal) => around.includes(modal)));

  const dialogs = all.filter((element) => {
    if (!isAriaModal(element)) return false;
    const around = lineage(element);

    return isGiven(element, around) && !around.some(isAriaHidden);
  });

  return (element: Element) => {
    const around = lineage(element);

    return (
      isGiven(element, around) &&
      !(around.some(isAriaHidden) && dialogs.some((dialog) => !around.includes(dialog)))
    );
  };
};

// What a tab reaches with no tabindex: the native targets of focus, and what the browser itself
// draws controls or a page in.
const tabbed = `${natives}, iframe, audio[controls], video[controls]`;

// NaN where the element has no tabindex, or one that is no number, which browsers ignore.
const tabindexOf = (element: Element) =>
  Number.parseInt(unshadowed(element).getAttribute("tabindex") ?? "", 10);

// Whether Tab passes over all that a shadow host or a slot holds: with a negative tabindex in every
// engine, and in Firefox also with one that is no number.
const isPassedOver = (holder: Element) =>
  (matches(holder, "slot") || unshadowed(holder).shadowRoot !== null) &&
  matches(holder, "[tabindex]") &&
  !(tabindexOf(holder) >= 0);

// The items that ARIA gives each composite widget, by their roles. The controls of a toolbar and
// what the cells of a grid hold are of any role.
const itemsOf = new Map<string, ReadonlySet<string> | "any">([
  ["tablist", new Set(["tab"])],
  ["radiogroup", new Set(["radio"])],
  ["listbox", new Set(["option"])],
  ["menu", new Set(["menuitem", "menuitemcheckbox", "menuitemradio"])],
  ["menubar", new Set(["menuitem", "menuitemcheckbox", "menuitemradio"])],
  ["tree", new Set(["treeitem"])],
  ["toolbar", "any"],
  ["grid", "any"],
  ["treegrid", "any"],
]);

const isComposite = (element: Element) => itemsOf.has(roleOf(element) ?? "");

const isItemOf = (element: Element, composite: Element) => {
  const items = itemsOf.get(roleOf(composite) ?? "");

  return items === "any" || (items?.has(roleOf(element) ?? "") ?? false);
};

// The composite widget nearest to an element, among those `around` it. One in another, as a listbox
// in a cell of a grid, has a way in of its own: the arrows of the outer one stop at its cell. They
// do not go into a dialog in it either.
const widgetAmong = (around: ReadonlyArray<Element>) => {
  const nearest = around.find((element) => isComposite(element) || isDialog(element));

  return nearest !== undefined && isComposite(nearest) ? nearest : undefined;
};

const widgetAround = (element: Element) => widgetAmong(lineage(element).slice(1));

// Whether the keyboard comes to an element: with Tab, or with the arrows as an item of a widget
// that it is in or can enter, by the widget itself, by another of its items or, into a submenu, from
// the menu around it. A script alone focuses any other element of a negative tabindex.
const stopsWith = (focused: Element | null, isUsable: (element: Element) => boolean) => {
  const entered = new Map<Element, boolean>();

  // `tabIndex` does not tell: it is -1 for an editing host, and for a player in WebKit.
  const isTabStop = (element: Element) => {
    const index = tabindexOf(element);

    return (
      (matches(element, tabbed) ? !(index < 0) : index >= 0) &&
      isUsable(element) &&
      !lineage(element).slice(1).some(isPassedOver)
    );
  };

  const isEntrance = (element: Element) => element === focused || isTabStop(element);

  const isOwnItem = (element: Element, composite: Element) =>
    isItemOf(element, composite) && widgetAround(element) === composite;

  const isSubmenuEntered = (composite: Element): boolean => {
    const outer = roleOf(composite) === "menu" ? widgetAround(composite) : undefined;

    return (
      outer !== undefined && ["menu", "menubar"].includes(roleOf(outer) ?? "") && isEntered(outer)
    );
  };

  const isEntered = (composite: Element): boolean => {
    const known =
      entered.get(composite) ??
      (isEntrance(composite) ||
        flatTree(composite).some((each) => isEntrance(each) && isOwnItem(each, composite)) ||
        isSubmenuEntered(composite));

    entered.set(composite, known);

    return known;
  };

  const isEnteredItem = (element: Element) => {
    const widget = widgetAround(element);

    return widget !== undefined && isItemOf(element, widget) && isEntered(widget);
  };

  return (element: Element): boolean =>
    isTabStop(element) ||
    (tabindexOf(element) < 0 &&
      isFocusTarget(element) &&
      isUsable(element) &&
      isEnteredItem(element));
};

// One axis of a box as the page draws it: where its own start edge lies, in the CSS px of the
// viewport, and the scale a zoom or a transform draws it at, below 0 where it is mirrored. The
// sizes of a box and of its scroll are in the px of the box.
interface Axis {
  readonly origin: number;
  readonly scale: number;
  /** Whether the zoom and the transforms give the scale, and not the sizes of the box. */
  readonly isExact: boolean;
}

type Span = readonly [from: number, to: number];

const mirrored = ({ scale }: Axis, [from, to]: Span): Span => (scale < 0 ? [to, from] : [from, to]);

const toOwn = (axis: Axis, [from, to]: Span): Span =>
  mirrored(axis, [(from - axis.origin) / axis.scale, (to - axis.origin) / axis.scale]);

const toPage = (axis: Axis, [from, to]: Span): Span =>
  mirrored(axis, [axis.origin + from * axis.scale, axis.origin + to * axis.scale]);

// The transforms of an element as one matrix. A computed `rotate` is an angle, after an axis by its
// name or its three numbers where it turns about another than z.
const matrixOf = ({ transform, rotate, scale }: CSSStyleDeclaration) => {
  if ([transform, rotate, scale].every((value) => value === "none")) return undefined;
  const turn = rotate === "none" ? ["0deg"] : rotate.split(" ");
  const axis = turn.length === 2 ? turn[0] : "z";
  const [x = "1", y = x] = scale === "none" ? [] : scale.split(" ");

  return new DOMMatrixReadOnly(
    [
      turn.length === 4 ? `rotate3d(${turn.join()})` : `rotate${axis}(${turn.at(-1)})`,
      `scale(${x}, ${y})`,
      ...(transform === "none" ? [] : [transform]),
    ].join(" "),
  );
};

const axesOf = (element: Element) => {
  const { left, right, top, bottom, width, height } = rectOf(element);

  const { offsetWidth, offsetHeight } =
    element instanceof HTMLElement ? unshadowed(element) : { offsetWidth: 0, offsetHeight: 0 };

  const matrix = paintedIn(lineage(element))
    .flatMap((each) => matrixOf(style(each)) ?? [])
    .reduceRight((outer, inner) => outer.multiply(inner), new DOMMatrixReadOnly());

  const zoom = zoomOf(element);

  // The zoom and the transforms tell the scale, but for what they do not hold, as a turn, a
  // perspective or the viewBox around a box: the size drawn is then not the one laid out, which the
  // DOM rounds, and the two tell the scale. No size is laid out for SVG and MathML.
  const axis = (start: number, end: number, drawn: number, laid: number, way: number): Axis => {
    const known = Math.abs(way) * zoom;
    const isExact = laid <= 0 || Math.abs(drawn / known - laid) < 1;
    const scale = isExact ? known : drawn / laid;

    return way < 0 ? { origin: end, scale: -scale, isExact } : { origin: start, scale, isExact };
  };

  return {
    x: axis(left, right, width, offsetWidth, matrix.m11),
    y: axis(top, bottom, height, offsetHeight, matrix.m22),
  };
};

// The part of a box that a clipper shows, with its overflow-clip-margin. An overflow does not apply
// to an inline element, and `overflow: clip` may cut one axis alone.
const clippedBy = (box: Box, clipper: Element): Box => {
  const { display, overflowX, overflowY } = style(clipper);

  if (["inline", "contents"].includes(display)) return box;
  const isWhole = clipsWhole(clipper);
  const cutsX = isWhole || overflowX !== "visible";
  const cutsY = isWhole || overflowY !== "visible";

  if (!cutsX && !cutsY) return box;
  const rect = rectOf(clipper);
  const port = grown(scrollport(clipper, "both"), clipMarginOf(clipper));
  const axes = axesOf(clipper);
  const [left, right] = toPage(axes.x, [port.left - rect.left, port.right - rect.left]);
  const [top, bottom] = toPage(axes.y, [port.top - rect.top, port.bottom - rect.top]);

  return meet(box, {
    left: cutsX ? left : box.left,
    right: cutsX ? right : box.right,
    top: cutsY ? top : box.top,
    bottom: cutsY ? bottom : box.bottom,
  });
};

// An element's lines of text, each by the middle half of its height, or of its width where it
// runs down. A line set tighter than its font overflows its box by a few pixels and is read in
// full: up to 6px at a size of 64px and a line-height of 1, as the engine and the font lay it.
const linesOf = (element: Element): ReadonlyArray<Box> => {
  const isAcross = style(element).writingMode === "horizontal-tb";

  return textLines(element).map(({ left, right, top, bottom, width, height }) =>
    isAcross
      ? { left, right, top: top + height / 4, bottom: bottom - height / 4 }
      : { left: left + width / 4, right: right - width / 4, top, bottom },
  );
};

// What an element shows of its own beside its text: its box where it draws itself.
const drawingOf = (element: Element): ReadonlyArray<Box> =>
  matches(element, drawsItself) ? [rectOf(element)] : [];

const lengthOf = (value: string, size: number) => {
  const length = Number.parseFloat(value);

  return value.endsWith("%") ? (length * size) / 100 : length;
};

// The radius that a circle or an ellipse uses, from the distances of its center to the sides.
const radiusOf = (value: string, sides: ReadonlyArray<number>, size: number) => {
  if (value === "closest-side") return Math.min(...sides);

  return value === "farthest-side" ? Math.max(...sides) : lengthOf(value, size);
};

const rounded = /^(circle|ellipse)\(([^()]*?)(?: ?\bat ([^()]+))?\)$/;

// The radii that a clip path of a circle or an ellipse uses on a box of a size: across and down.
const radiiOf = (clipPath: string, width: number, height: number): ReadonlyArray<number> => {
  const [, name, given = "", center = "50% 50%"] = rounded.exec(clipPath) ?? [];

  if (name === undefined) return [];
  const [x = "", y = ""] = center.split(" ");
  const left = lengthOf(x, width);
  const top = lengthOf(y, height);
  const across = [Math.abs(left), Math.abs(width - left)];
  const down = [Math.abs(top), Math.abs(height - top)];
  const [first = "closest-side", second = "closest-side"] = given === "" ? [] : given.split(" ");

  return name === "circle"
    ? [radiusOf(first, [...across, ...down], Math.hypot(width, height) / Math.SQRT2)]
    : [radiusOf(first, across, width), radiusOf(second, down, height)];
};

// Whether a clip path leaves nothing of an element and what it holds: an inset that leaves less than
// half a pixel, by which the DOM rounds the size of a box, or a circle or an ellipse with such a
// radius, by px, percentages and the sides of the box. What another shape leaves is not decided.
const isClippedAway = (element: Element): boolean => {
  const { clipPath, display } = style(element);

  if (clipPath === "none" || display === "contents") return false;

  // Whatever box and center a shape names, it is empty without a radius.
  if (/^(?:circle\(|ellipse\((?:(?!at )[^ ()]+ )?)0(?:px|%)[ )]/.test(clipPath)) return true;

  if (!(element instanceof HTMLElement)) return false;
  const { offsetWidth, offsetHeight } = unshadowed(element);

  if (radiiOf(clipPath, offsetWidth, offsetHeight).some((radius) => radius < 0.5)) return true;
  const sides = /^inset\(([^()]+)\)$/.exec(clipPath)?.[1]?.split(" round ")[0]?.split(" ");

  if (sides === undefined) return false;
  const [top = "", right = top, bottom = top, left = right] = sides;

  return (
    lengthOf(left, offsetWidth) + lengthOf(right, offsetWidth) >= offsetWidth ||
    lengthOf(top, offsetHeight) + lengthOf(bottom, offsetHeight) >= offsetHeight
  );
};

// Whether the reader sees what an element holds. One of `display: contents` has no box, so the box
// around it is asked. `checkVisibility` is true of a box of `content-visibility: hidden`, as
// `hidden="until-found"` sets, which shows nothing it holds. The property does not apply to an
// inline element. An opacity and a clip path reach all that their element holds, also what is
// positioned against a box around it.
const isSeen = (element: Element, around: ReadonlyArray<Element>) => {
  const holder = around.find((each) => style(each).display !== "contents");

  if (holder === undefined || style(element).visibility !== "visible") return false;
  const { contentVisibility, display } = style(holder);

  return (
    (contentVisibility !== "hidden" || display === "inline") &&
    unshadowed(holder).checkVisibility() &&
    opacityOf(around) > 0 &&
    !paintedIn(around).some(isClippedAway)
  );
};

// Whether what an element holds can be edited. A formula or a drawing has no say in it, so the HTML
// around it is asked.
const isEditable = (element: Element) => {
  const holder = ancestry(element).find((each) => each instanceof HTMLElement);

  return holder !== undefined && unshadowed(holder).isContentEditable;
};

// The element that has the focus while the caret is in an editable one: the outermost of those
// around it, short of a part that cannot be edited.
const editingHostOf = (element: Element) => {
  const around = ancestry(element);
  const end = around.findIndex((each) => !isEditable(each));

  return around.slice(0, end < 0 ? around.length : end).at(-1);
};

interface Content {
  readonly box: Box;
  /** Whether the arrows bring the caret of an editor to it, in every engine. */
  readonly isOnCaretsWay: boolean;
}

// The content a box scrolls, as far as the boxes inside it that clip or scroll show it. What is
// positioned against a box around the scroller does not scroll with it. The caret of an editor comes
// to a text and to an `img`. Other drawings and a part that cannot be edited are passed over by some
// engine.
const scrolledIn = (scroller: Element): ReadonlyArray<Content> =>
  flatTree(scroller).flatMap((element) => {
    const around = lineage(element);

    if (!isSeen(element, around)) return [];
    const lines = linesOf(element);
    const isOnCaretsWay = (lines.length > 0 || matches(element, "img")) && isEditable(element);

    if (element === scroller) return lines.map((box) => ({ box, isOnCaretsWay }));
    const clippers = clippersOf(element, around);
    const end = clippers.indexOf(scroller);

    return end < 0
      ? []
      : [...lines.map((line) => clippedBy(line, element)), ...drawingOf(element)].map((each) => ({
          box: clippers.slice(0, end).reduce(clippedBy, each),
          isOnCaretsWay,
        }));
  });

// The axes a reader can scroll a box on.
const axesScrolledBy = (element: Element) => {
  const { overflowX, overflowY } = style(element);

  return {
    x: ["auto", "scroll"].includes(overflowX),
    y: ["auto", "scroll"].includes(overflowY),
  };
};

const isScroller = (element: Element) => {
  const { x, y } = axesScrolledBy(element);

  return x || y;
};

// What a reader can scroll a box by on each axis.
const scrollOf = (element: Element) => {
  const { clientWidth, clientHeight, scrollWidth, scrollHeight } = unshadowed(element);
  const { x, y } = axesScrolledBy(element);

  return { x: x ? scrollWidth - clientWidth : 0, y: y ? scrollHeight - clientHeight : 0 };
};

// Whether a box scrolls to the left, and up, from where it starts, as its text, its lines or its
// flex items run that way.
const startsAtEnd = (scroller: Element) => {
  const { direction, writingMode, display, flexDirection, flexWrap } = style(scroller);
  const isFlex = display === "flex" || display === "inline-flex";
  const isMainBack = isFlex && flexDirection.endsWith("-reverse");
  const isCrossBack = isFlex && flexWrap === "wrap-reverse";

  const [inlineFlip, blockFlip] = flexDirection.startsWith("row")
    ? [isMainBack, isCrossBack]
    : [isCrossBack, isMainBack];

  const isInlineBack = ((direction === "rtl") !== (writingMode === "sideways-lr")) !== inlineFlip;
  const isBlockBack = writingMode.endsWith("-rl") !== blockFlip;

  return writingMode === "horizontal-tb"
    ? { x: isInlineBack, y: isBlockBack }
    : { x: isBlockBack, y: isInlineBack };
};

// How far past its start and its end edge a box shows content on an axis, by what is left to scroll
// on each side. The DOM rounds the size that a scale is read from by up to half a pixel, an error
// that grows with the way.
const scrolledPast = (by: number, at: number, isBack: boolean, size: number, isExact: boolean) => {
  const before = isBack ? by + at : at;
  const rounding = (way: number) => (isExact ? 0 : (size + way) / (2 * size));
  const reach = (way: number) => (by > 1 && way > 1 ? way + 1 + rounding(way) : 0);

  return { before: reach(before), after: reach(by - before) };
};

// What a box scrolls on each axis to show content that lies past its edge. An empty box, a margin
// or a padding there hides nothing, and neither does content that no scroll shows, which is hidden
// on purpose. The DOM rounds the sizes, so a pixel proves nothing. The caret of an editor in use
// scrolls the box on each axis where a part on its way lies past the edge.
const pastEdgeOf = (scroller: Element, isEdited: boolean) => {
  const { clientLeft, clientTop, clientWidth, clientHeight, scrollLeft, scrollTop } =
    unshadowed(scroller);

  if (clientWidth <= 1 || clientHeight <= 1) return undefined;
  const by = scrollOf(scroller);
  const isBack = startsAtEnd(scroller);
  const axes = axesOf(scroller);
  const across = scrolledPast(by.x, scrollLeft, isBack.x, clientWidth, axes.x.isExact);
  const down = scrolledPast(by.y, scrollTop, isBack.y, clientHeight, axes.y.isExact);

  const content = scrolledIn(scroller)
    .map(({ box, isOnCaretsWay }) => {
      const [left, right] = toOwn(axes.x, [box.left, box.right]);
      const [top, bottom] = toOwn(axes.y, [box.top, box.bottom]);

      const part = meet(
        {
          left: left - clientLeft,
          right: right - clientLeft,
          top: top - clientTop,
          bottom: bottom - clientTop,
        },
        {
          left: -across.before,
          right: clientWidth + across.after,
          top: -down.before,
          bottom: clientHeight + down.after,
        },
      );

      return { ...part, isScrolledTo: isEdited && isOnCaretsWay };
    })
    // A visually hidden text shows a pixel.
    .filter((box) => box.right - box.left > 1 && box.bottom - box.top > 1);

  const pastX = content.filter((box) => box.left < -1 || box.right > clientWidth + 1);
  const pastY = content.filter((box) => box.top < -1 || box.bottom > clientHeight + 1);
  const isHiddenX = pastX.length > 0 && !pastX.some(({ isScrolledTo }) => isScrolledTo);
  const isHiddenY = pastY.length > 0 && !pastY.some(({ isScrolledTo }) => isScrolledTo);

  return isHiddenX || isHiddenY
    ? { overflowX: isHiddenX ? by.x : 0, overflowY: isHiddenY ? by.y : 0 }
    : undefined;
};

// Whether a box of `content-visibility: auto` cuts what it holds. Its own size may do that, or the
// one it has while it is away from the window, when it is laid out as if it were empty.
const isCuttingOff = (box: Element) => {
  if (style(box).contentVisibility !== "auto") return false;
  const outer = grown(rectOf(box), 1);

  return flatTree(box).some((element) =>
    [...linesOf(element), ...drawingOf(element)].some((part) => !isWithin(part, outer)),
  );
};

// The place of an element in its document or shadow root, as a selector.
const pathOf = (element: Element): string => {
  const { parentElement } = unshadowed(element);
  const root = unshadowed(element).getRootNode();

  if (parentElement === null && !(root instanceof ShadowRoot)) return ":root";
  const { childNodes } = unshadowed(parentElement ?? root);
  const place = [...childNodes].filter((node) => node instanceof Element).indexOf(element) + 1;

  return `${parentElement === null ? ":host" : pathOf(parentElement)} > :nth-child(${place})`;
};

// The rule that lays a box of `content-visibility: auto` out with what it holds, contained as it is
// then.
const laidOut = (box: Element) => {
  const { contain } = style(box);

  const contained = /strict|content/.test(contain)
    ? contain
    : [...new Set([...contain.split(" "), "layout", "paint", "style"])]
        .filter((value) => value !== "none")
        .join(" ");

  return `${pathOf(box)} { content-visibility: visible !important; contain: ${contained} !important; }`;
};

// What a box hides, with each box of `content-visibility: auto` in it laid out as it is once a scroll
// brings it near. How near differs by engine: Chromium lays out such a box a window away, Firefox and
// WebKit none out of sight. Only those that cut something are changed, for no longer than it takes to
// measure: these take their size back, so nothing on the page moves.
const hiddenBy = (scroller: Element, cutting: ReadonlyArray<Element>, isEdited: boolean) => {
  if (cutting.length === 0) return pastEdgeOf(scroller, isEdited);

  const held = [...new Set(cutting.map((box) => unshadowed(box).getRootNode()))].map((root) => {
    const tree = root instanceof ShadowRoot ? root : doc();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      cutting
        .flatMap((box) => (unshadowed(box).getRootNode() === root ? [laidOut(box)] : []))
        .join(" "),
    );

    return { tree, adopted: [...tree.adoptedStyleSheets], sheet };
  });

  try {
    for (const { tree, adopted, sheet } of held) tree.adoptedStyleSheets = [...adopted, sheet];

    return pastEdgeOf(scroller, isEdited);
  } finally {
    for (const { tree, adopted } of held) tree.adoptedStyleSheets = adopted;
  }
};

const isContained = (element: Element) => {
  const { contain, contentVisibility, containerType } = style(element);

  return contain !== "none" || contentVisibility !== "visible" || containerType.includes("size");
};

// The viewport's own scroller, which keys scroll with nothing focused. The body is a box of its
// own where the root sets an overflow or either of the two is contained, and no key scrolls it in
// Safari.
const isViewport = (element: Element) => {
  const { documentElement, body, scrollingElement } = doc();
  const { overflowX, overflowY } = style(documentElement);

  return (
    element === scrollingElement ||
    (element === body &&
      overflowX === "visible" &&
      overflowY === "visible" &&
      ![documentElement, body].some(isContained))
  );
};

// A surface that takes the focus as it opens.
const isSurface = (element: Element) => isDialog(element) || matches(element, ":popover-open");

const surfaceAround = (element: Element) => lineage(element).find(isSurface);

// The widgets whose arrows a field may drive from outside, where it keeps the focus.
const lists = new Set(["listbox", "tree", "grid"]);

// Whether the boxes around an element leave nothing of it, out to the first that scrolls, which may
// bring it into sight: a list that a collapsed box hides has a size of its own.
const isCollapsed = (element: Element) => {
  const clippers = clippersOf(element, lineage(element));
  const end = clippers.findIndex(isScroller);
  const around = end < 0 ? clippers : clippers.slice(0, end);
  const { left, right, top, bottom } = around.reduce<Box>(clippedBy, rectOf(element));

  return right - left <= 1 || bottom - top <= 1;
};

// Whether an element drives the list it controls: a combobox, or a text field that names the active
// item. The list of a native combobox is its datalist, so its role alone says nothing of another.
const isDriver = (element: Element) =>
  matches(element, "[aria-activedescendant]")
    ? ["combobox", "textbox", "searchbox"].includes(roleOf(element) ?? "")
    : roleOf(element) === "combobox";

/**
 * The boxes that scroll and that the keyboard does not reach. Judged from the markup, the same in
 * every engine: Chromium and Firefox make such a box a tab stop themselves and Safari does not
 * (https://bugs.webkit.org/show_bug.cgi?id=277290). Asked before the passes that move the focus.
 */
export const unreachable = Effect.fn("Audit.rule.Focus.unreachable")(function* () {
  const page = yield* Dom;
  const focused = innermost();
  const isUsable = usable();
  const isStop = stopsWith(focused, isUsable);

  // What the arrows move through from an element that keeps the focus: the list that a field
  // controls, or a widget that names its active item, also while it has none. A dialog that a field
  // opens takes the focus instead.
  const driven = [...doc().querySelectorAll("[role], [aria-activedescendant]")].flatMap((owner) => {
    const isNaming = matches(owner, "[aria-activedescendant]");
    const isWidget = isNaming && isComposite(owner);

    if (!isWidget && !isDriver(owner)) return [];

    if (!(isStop(owner) || (owner === focused && isNaming))) return [];

    if (isWidget) return [owner];

    return page.isDisabled(owner)
      ? []
      : named(owner).filter(
          (list) =>
            lists.has(roleOf(list) ?? "") &&
            page.isLive(list) &&
            isUsable(list) &&
            !isCollapsed(list),
        );
  });

  // A list in the box, or the one the box is in: a widget inside that list has a way in of its own.
  const isDriven = (element: Element) => {
    const widget = widgetAmong(lineage(element));

    return driven.some((list) => list === widget || scrollsWith(list, element));
  };

  // A scroller on a surface that has the focus or in it, or one around an ARIA modal that has it.
  const isOpened = (element: Element) => {
    if (focused === null || !scrollsWith(focused, element)) return false;
    const opened = surfaceAround(element);
    const modal = lineage(focused).find(isAriaModal);

    return (
      (opened !== undefined && surfaceAround(focused) === opened) ||
      (modal !== undefined && holds(element, modal))
    );
  };

  // A box in an editor that the keyboard comes to, whose caret then moves through it.
  const isEdited = (element: Element) => {
    const host = editingHostOf(element);

    return host !== undefined && isStop(host);
  };

  const isReached = (element: Element) =>
    flatTree(element).some((each) => isStop(each) && scrollsWith(each, element)) ||
    isDriven(element) ||
    isOpened(element);

  const found = page.elements.flatMap((element) => {
    if (!isScroller(element) || isViewport(element)) return [];
    const { x, y } = scrollOf(element);
    // A box may come to scroll only once what it holds has its size.
    const cutting = flatTree(element).filter(isCuttingOff);

    if (Math.max(x, y) <= 1 && cutting.length === 0) return [];

    if (!isUsable(element) || isReached(element)) return [];
    const hidden = hiddenBy(element, cutting, isEdited(element));

    return hidden === undefined ? [] : [{ element, ...hidden }];
  });

  // A stop in the innermost box reaches the ones around it that it scrolls with too.
  return found
    .filter(({ element }) =>
      found.every((other) => other.element === element || !scrollsWith(other.element, element)),
    )
    .map(({ element, overflowX, overflowY }) => {
      const ways = [
        ...(overflowY > 0 ? [`${overflowY}px vertically`] : []),
        ...(overflowX > 0 ? [`${overflowX}px horizontally`] : []),
      ].join(" and ");

      return finding(
        element,
        ["2.1.1"],
        FocusReason.cases.Unreachable.make({ overflowX, overflowY }),
        `scrolls ${ways}, and neither it nor anything in it is a stop for the keyboard, so keyboard users cannot read what it hides (WCAG 2.1.1). Chromium and Firefox may make it a stop themselves; Safari does not. Set tabindex="0" on it, with a role and a name, or let its content fit.`,
      );
    });
});

/**
 * The controls an open modal keeps the keyboard out of: each one it hides is focused with the
 * event let through to the app, and is trapped where focus is back inside a modal at once or
 * within two frames. A control that keeps focus, or loses it to the page, is reached by the
 * keyboard, whatever the attributes around it say. Asked before the still phase, which lets no focus event through.
 */
export const trapped = Effect.fn("Audit.rule.Focus.trapped")(function* () {
  const page = yield* Dom;
  const kept = new Set<Element>();

  const behind = targetsOf(page).filter(isBehindModal);

  if (behind.length === 0) return kept;
  const restoreFocus = focusRestorer();

  const probe = Effect.gen(function* () {
    for (const element of behind) {
      // The last control's focus came back to the modal: each is asked from outside it.
      blur();
      const isFocused = yield* focusAsKeyboard(element);

      // A page may have many controls behind a modal: one taken back at once needs no wait.
      yield* isFocused ? Effect.andThen(nextFrame, nextFrame) : Effect.void;

      const { activeElement } = doc();

      if (openModals().some((modal) => unshadowed(modal).contains(activeElement)))
        kept.add(element);
    }
  });

  // The still phase compares each control with itself unfocused, and a page whose browser cannot
  // show a script's focus as the keyboard's is left as it was too.
  yield* Effect.ensuring(probe, Effect.sync(restoreFocus));

  return kept;
});

/**
 * The first pass, in the still phase: each focus target focused as by keyboard, what changed
 * read at once, and the element blurred. A composite widget whose app marks the active
 * descendant once it hears the focus event is left for `throughApp`.
 */
export const still = Effect.fn("Audit.rule.Focus")(function* (
  isWaived: (element: Element) => boolean,
  held: ReadonlySet<Element>,
) {
  const page = yield* Dom;
  const found: Array<Found> = [];
  const waiting: Array<Focusable> = [];
  // What a covered element's focus shows: pixels read there see the box that covers it, so the
  // Covered finding is its one finding of what people cannot see.
  const hidden: Array<Element> = [];

  blur();
  const autoColors = autoRingColors();

  for (const element of targetsOf(page).filter((each) => !held.has(each))) {
    // The ring of an input clipped away over its box is clipped away with it: the box must change.
    const family = familyOf(element).filter(
      (member) => member !== element || boxOf(element) === undefined,
    );

    const before = looksBefore(page, family);
    const rest = placeOf(element);

    const isFocused = yield* focusAsKeyboard(element);

    if (!isFocused) continue;

    const unseen = isWaived(element) ? undefined : unseenOf(element);

    if (unseen !== undefined) {
      found.push(unseen);
      hidden.push(element);
      blur();

      continue;
    }

    // A box focus moves, as a skip link brought onto the page by its offsets, changed too.
    const changed = family.filter(
      (member) =>
        before.get(member)?.paint !== paintOf(page, member) ||
        (member === element && placeOf(element) !== rest),
    );

    const target = shownAt(page, element, changed);
    bringIntoView(target);

    if (changed.length > 0) {
      found.push(...checkRing(page, element, changed, before, false, isWaived, autoColors));
    } else if (unshadowed(element).hasAttribute("aria-activedescendant")) {
      waiting.push(element);
    } else if (!isWaived(element)) {
      found.push(unchanged(element));
    }

    if (target !== undefined && isCovered(page, element, target)) {
      found.push(covered(element));
      hidden.push(element, target);
    }

    blur();
  }

  return { found, waiting, covered: hidden };
});

/** The second pass: the focus events reach the app, and two frames let it render them. */
export const throughApp = Effect.fn("Audit.rule.Focus.throughApp")(function* (
  waiting: ReadonlyArray<Focusable>,
  isWaived: (element: Element) => boolean,
) {
  const page = yield* Dom;
  const found: Array<Found> = [];
  const autoColors = waiting.length === 0 ? new Set<string>() : autoRingColors();

  for (const element of waiting) {
    // A popup can mount before the control and change its :nth-child during focus.
    const subject = subjectOf(element);

    const identify = ({ finding }: LocatedObservation): LocatedObservation => ({
      element,
      subject,
      finding,
    });

    const before = looksBefore(page, familyOf(element));
    yield* focusAsKeyboard(element);
    yield* nextFrame;
    yield* nextFrame;

    const changed = familyOf(element).filter(
      (member) => before.get(member)?.paint !== paintOf(page, member),
    );

    const results =
      changed.length > 0
        ? checkRing(page, element, changed, before, true, isWaived, autoColors)
        : isWaived(element)
          ? []
          : [unchanged(element)];

    for (const result of results) {
      found.push(
        isAsk(result)
          ? new Ask(result.element, (shoot) =>
              Effect.map(result.answer(shoot), (answers) => answers.map(identify)),
            )
          : identify(result),
      );
    }

    blur();
    yield* nextFrame;
    yield* nextFrame;
  }

  return found;
});
