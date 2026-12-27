import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import {
  Command,
  Issue as Finding,
  Reply,
  type GeometryFinding,
  type GeometryOptions,
  type StabilityOptions,
  type Measurement as Reading,
  type Attend,
  type Place,
  type PopupVisit,
  type Release,
} from "../geometry.ts";
import { stress } from "./content.ts";
import { discoverControls, checkKeycaps } from "./controls.ts";
import { ancestry, located, nextFrame, selectorOf, sharesId, unsupportedPalette } from "./dom.ts";
import { annotate, inspectPaint } from "./geometry-pixels.ts";
import { disabled, groupChecks, scrollAxis, type RecordCheck } from "./group.ts";
import { cornersOf, type Capture } from "./pixels.ts";
import { visitPopup } from "./popup.ts";
import { resize } from "./resize.ts";
import { hoverContrast } from "./state-paint.ts";

type State = GeometryFinding["state"];

type Issue = GeometryFinding["_tag"];

// DOMRect edges can be rounded independently to single precision. The default is
// smaller than a layout unit in all three engines. Semantic checks stay exact.
const toleranceOf = ({ tolerance = 0.001 }: StabilityOptions) => tolerance;

const excludedFrom = (root: Element, { exclude }: StabilityOptions) =>
  exclude ? [...root.querySelectorAll(exclude.selector)] : [];

const membersOf = (root: Element, options: StabilityOptions) => {
  const excluded = excludedFrom(root, options);

  return [...root.querySelectorAll(options.items ?? "*")].filter(
    (node) =>
      !excluded.some((part) => part.contains(node)) &&
      node.getClientRects().length > 0 &&
      node.getBoundingClientRect().width > 0 &&
      node.getBoundingClientRect().height > 0 &&
      getComputedStyle(node).visibility === "visible",
  );
};

const select = (options: StabilityOptions) => {
  const roots = document.querySelectorAll(options.root);
  const root = roots[0];

  if (!root || roots.length !== 1)
    throw new Error(`Expected one ${options.root}, found ${roots.length}`);

  if (options.exclude && !excludedFrom(root, options).length)
    throw new Error(`No exclusion matches ${options.exclude.selector}`);

  const items = membersOf(root, options);

  if (!options.items) items.unshift(root);

  if (!items.length)
    throw new Error(`No visible ${options.items ?? "descendants"} under ${options.root}`);

  return { root, items };
};

const cornerOffset = (leading: boolean, length: number) => (leading ? 0 : length - 1);

const edges = [
  ["topLeft", true, true],
  ["topRight", false, true],
  ["bottomRight", false, false],
  ["bottomLeft", true, false],
] as const;

const paint = (node: Element) => {
  const box = node.getBoundingClientRect();
  const css = getComputedStyle(node);

  const outline =
    css.outlineStyle === "none"
      ? 0
      : Math.max(0, parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset));

  const rect = {
    left: box.left - outline,
    right: box.right + outline,
    top: box.top - outline,
    bottom: box.bottom + outline,
  };

  for (const shadow of css.boxShadow.split(/,(?![^(]*\))/)) {
    if (shadow.includes("inset") || /rgba\([^)]*, 0\)|\/ 0\)/.test(shadow)) continue;

    const [x = 0, y = 0, blur = 0, spread = 0] = (shadow.match(/-?[\d.]+px/g) ?? []).map(
      Number.parseFloat,
    );

    const reach = spread + blur;
    rect.left = Math.min(rect.left, box.left + x - reach);
    rect.right = Math.max(rect.right, box.right + x + reach);
    rect.top = Math.min(rect.top, box.top + y - reach);
    rect.bottom = Math.max(rect.bottom, box.bottom + y + reach);
  }

  return rect;
};

type Bounds = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

const overlap = (a: Bounds, b: Bounds) =>
  Math.min(
    Math.min(a.right, b.right) - Math.max(a.left, b.left),
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  );

const validateOptical = (options: GeometryOptions, items: ReadonlyArray<Element>) => {
  if (options.optical && options.paint !== "pixels")
    throw new Error("Optical checks require pixels");
  const targets = options.optical?.items;

  if (targets && !items.some((node) => node.matches(targets)))
    throw new Error("No optical target matches " + targets);
};

const validate = (options: GeometryOptions, items: ReadonlyArray<Element>) => {
  validateOptical(options, items);

  if (options.baseline && options.axis !== "row")
    throw new Error("Baseline alignment requires a row");

  if (
    (options.selectionContrast || options.hoverContrast || options.labelContrast) &&
    options.paint !== "pixels"
  )
    throw new Error("Contrast checks require pixels");

  if (options.panelContrast && (!options.panelText || options.paint !== "pixels"))
    throw new Error("panelContrast requires panelText and pixels");

  if (options.selectionContrast && !options.distinct)
    throw new Error("selectionContrast requires distinct");

  if (options.labels && Array.isArray(options.labels) && options.labels.length !== items.length)
    throw new Error("labels requires one entry per member");

  if (options.panelText && (!options.panels || options.panelText.length !== items.length))
    throw new Error("panelText requires panels and one entry per tab");

  if (options.panels && options.distinct !== "aria-selected")
    throw new Error("panels requires aria-selected");
};

const validateGroup = (options: GeometryOptions, items: readonly Element[]) => {
  validate(options, items);

  if (options.clearGap && (options.paint !== "pixels" || items.length < 2))
    throw new Error("clearGap requires pixels and two visible items");

  if ((options.selection || options.indicator) && !options.distinct)
    throw new Error("Selection and indicator checks require distinct");

  const exception = options.allowOverlap?.selector;

  if (items.length > 1 && !options.axis && (options.concentric || options.inset !== undefined))
    throw new Error("Specify a row or column to check the outer corners of multiple items");

  if (exception && !items.some((node) => node.matches(exception)))
    throw new Error(`No item matches ${exception}`);

  if (options.gap !== undefined && items.length < 2)
    throw new Error("Spacing requires two visible items");
};

const measure = (options: GeometryOptions, state: State) => {
  const { root, items } = select(options);
  const tolerance = toleranceOf(options);
  const issues: GeometryFinding[] = [];
  const outer = root.getBoundingClientRect();
  const corners = cornersOf(root, outer.width, outer.height);
  const vertical = options.axis === "column";

  const boxes = items
    .map((node) => ({ node, box: node.getBoundingClientRect(), ink: paint(node) }))
    .sort((a, b) => (vertical ? a.box.top - b.box.top : a.box.left - b.box.left));

  const exception = options.allowOverlap?.selector;

  validateGroup(options, items);

  const check = (_tag: Issue, at: string, property: string, expected: number, actual: number) => {
    const limit = [
      "HitOwnership",
      "StateDistinctness",
      "VisualOrder",
      "FocusObscured",
      "SelectionIntegrity",
      "Membership",
      "PanelRelationship",
      "LabelVisibility",
    ].includes(_tag)
      ? 0
      : tolerance;

    if (Math.abs(actual - expected) > limit)
      issues.push({ _tag, at, property, expected, actual, state });
  };

  const cross = (box: DOMRect) => {
    const start = vertical ? box.left : box.top;
    const end = vertical ? box.right : box.bottom;

    if (options.align === "start") return start;

    if (options.align === "end") return end;

    return (start + end) / 2;
  };

  type Item = (typeof boxes)[number];

  const intersections = ({ node, box, ink }: Item, index: number, at: string) => {
    for (const other of boxes.slice(0, index)) {
      if (node.contains(other.node) || other.node.contains(node))
        throw new Error("Geometry items must not contain each other");

      if (exception && (node.matches(exception) || other.node.matches(exception))) continue;
      const distance = overlap(box, other.box);
      const painted = overlap(ink, other.ink);
      const pair = located(other.node) + " / " + at;

      if (distance > tolerance) check("Overlap", pair, "intersection", 0, distance);
      else if (options.paint !== "pixels" && painted > tolerance)
        check("PaintOverlap", pair, "paint intersection", 0, painted);
    }
  };

  const scrolling = scrollAxis(root, options);
  const bounds = getComputedStyle(root);

  // Measure in the strip's content coordinates. The far edge is rounded by
  // scrollWidth/Height, while the origin and item positions stay fractional.
  const insets = (box: DOMRect, node: Element) => {
    const rtl = bounds.direction === "rtl";
    const x = scrolling === "x" ? root.scrollLeft : 0;
    const y = scrolling === "y" ? root.scrollTop : 0;
    const width = scrolling === "x" ? root.scrollWidth - root.clientWidth : 0;
    const height = scrolling === "y" ? root.scrollHeight - root.clientHeight : 0;
    const css = getComputedStyle(node);

    const end = (distance: number, side: "Left" | "Right" | "Bottom") => {
      const expected =
        parseFloat(bounds[`border${side}Width`]) +
        parseFloat(bounds[`padding${side}`]) +
        parseFloat(css[`margin${side}`]);

      return Math.abs(distance - expected) < 0.5 ? expected : distance;
    };

    const left = box.left + x - outer.left;
    const right = outer.right - box.right - x;
    const bottom = outer.bottom - box.bottom - y;

    return {
      left: width && rtl ? end(left + width, "Left") : left,
      right: width && !rtl ? end(right + width, "Right") : right,
      top: box.top + y - outer.top,
      bottom: height ? end(bottom + height, "Bottom") : bottom,
    };
  };

  const nesting = ({ node, box }: Item, index: number, at: string) => {
    const inner = cornersOf(node, box.width, box.height);
    const { left, right, top, bottom } = insets(box, node);

    for (const [corner, start, upper] of edges) {
      const leading = vertical ? upper : start;

      if (index !== cornerOffset(leading, boxes.length)) continue;
      const x = start ? left : right;
      const y = upper ? top : bottom;

      if (options.inset !== undefined) {
        check("Spacing", at, corner + " inset x", options.inset, x);
        check("Spacing", at, corner + " inset y", options.inset, y);
      }

      if (options.concentric) {
        check(
          "Concentric",
          at,
          corner + " radius x",
          Math.max(0, corners[corner][0] - x),
          inner[corner][0],
        );
        check(
          "Concentric",
          at,
          corner + " radius y",
          Math.max(0, corners[corner][1] - y),
          inner[corner][1],
        );
      }
    }
  };

  const checkRadius = () => {
    if (options.radius !== undefined) {
      for (const [corner] of edges) {
        check(
          "Concentric",
          located(root),
          corner + " outer radius x",
          options.radius,
          corners[corner][0],
        );
        check(
          "Concentric",
          located(root),
          corner + " outer radius y",
          options.radius,
          corners[corner][1],
        );
      }
    }
  };

  checkRadius();
  const measurements: Reading[] = [];

  const record: RecordCheck = (node, check, status, reason) => {
    measurements.push({ target: selectorOf(node), state, check, status, reason });
  };

  checkKeycaps(options, items, state, issues, record);

  const panel = groupChecks(
    root,
    items,
    boxes.map((item) => item.node),
    options,
    check,
    record,
  );

  let gap = options.gap;
  const first = boxes[0];

  const uniform = (box: DOMRect, at: string) => {
    if (options.sizing === "uniform" && first) {
      const size = vertical ? "width" : "height";
      const edge = vertical ? "left" : "top";
      check("GroupConsistency", at, size, first.box[size], box[size]);
      check(
        "GroupConsistency",
        at,
        edge + " inset",
        first.box[edge] - outer[edge],
        box[edge] - outer[edge],
      );
    }
  };

  for (const [index, item] of boxes.entries()) {
    const { node, box } = item;
    const at = located(node);
    const previous = boxes[index - 1];

    if (options.axis && first)
      check("Alignment", at, options.align ?? "center", cross(first.box), cross(box));

    uniform(box, at);

    if (previous && gap !== undefined) {
      const distance = vertical ? box.top - previous.box.bottom : box.left - previous.box.right;

      if (gap === "equal") gap = distance;
      check("Spacing", at, "gap", gap, distance);
    }

    intersections(item, index, at);

    if (options.concentric || options.inset !== undefined) nesting(item, index, at);
  }

  return {
    issues,
    measurements,
    record,
    panel,
    items,
    targets: items.filter((node) => !node.closest(disabled)).map(selectorOf),
  };
};

const position = (node: Element) => {
  const box = node.getBoundingClientRect();
  const fixed = getComputedStyle(node).position === "fixed";

  return {
    x: box.x + (fixed ? 0 : scrollX),
    y: box.y + (fixed ? 0 : scrollY),
    width: box.width,
    height: box.height,
  };
};

// Where the recorder of a state would find its boxes now. An item that is not drawn has no place,
// and a group that has left the page has none at all.
const placesOf = (options: StabilityOptions) => () =>
  [
    ...[...document.querySelectorAll(options.root)].flatMap((root) => membersOf(root, options)),
    ...(options.preserve ?? []).flatMap((selector) => [...document.querySelectorAll(selector)]),
  ].flatMap((node) => {
    const { x, y, width, height } = node.getBoundingClientRect();

    return [x, y, width, height];
  });

const surrounding = (selectors: StabilityOptions["preserve"]) =>
  (selectors ?? []).map((selector) => {
    const nodes = document.querySelectorAll(selector);
    const node = nodes[0];

    if (!node || nodes.length !== 1 || !node.getClientRects().length)
      throw new Error("Expected one visible anchor for " + selector);

    return node;
  });

const watch = (
  options: StabilityOptions,
  state: State,
  compare?: Awaited<ReturnType<typeof hoverContrast>>,
) => {
  const { items, root } = select(options);
  const kind = state === "hydrate" ? "Hydration" : "StateGeometry";
  const anchors = surrounding(options.preserve);

  const axis = scrollAxis(root, options);

  const coordinates = (node: Element) => {
    const box = position(node);

    if (!axis || node === root || !root.contains(node)) return box;

    return {
      ...box,
      x: box.x + (axis === "x" ? root.scrollLeft : 0),
      y: box.y + (axis === "y" ? root.scrollTop : 0),
    };
  };

  const baseline = [...items, ...anchors].map((node) => ({
    node,
    at: located(node),
    before: coordinates(node),
  }));

  const scrollers = options.scroll
    ? [...new Set([root, ...items, ...anchors].flatMap(ancestry))].map((node) => ({
        node,
        left: node.scrollLeft,
        top: node.scrollTop,
        at: located(node),
      }))
    : [];

  const found = new Map<string, GeometryFinding>();
  let frame = 0;

  const add = (
    _tag: Issue,
    key: string,
    at: string,
    property: string,
    expected: number,
    actual: number,
  ) => {
    const old = found.get(key);
    const delta = Math.abs(actual - expected);

    if (delta > toleranceOf(options) && (!old || delta > Math.abs(old.actual - expected)))
      found.set(key, { _tag, at, property, expected, actual, state });
  };

  const sampleOverlap = () => {
    const exception = options.allowOverlap?.selector;
    const visible = items.filter((node) => !exception || !node.matches(exception));

    const boxes = visible.map((node) => ({
      node,
      box: node.getBoundingClientRect(),
      ink: paint(node),
    }));

    for (const [i, item] of boxes.entries()) {
      for (const [j, peer] of boxes.entries()) {
        if (item.node.contains(peer.node) || peer.node.contains(item.node)) continue;
        const depth = overlap(item.ink, peer.box);

        if (depth > 0)
          add(
            "TransientOverlap",
            "ink" + i + "/" + j,
            located(item.node) + " / " + located(peer.node),
            "paint intersection",
            0,
            depth,
          );
      }
    }
  };

  const sample = () => {
    for (const [i, { node, at, before }] of baseline.entries()) {
      const after = coordinates(node);

      const tag =
        i >= items.length ? "SurroundingStability" : state === "rest" ? "Stability" : kind;

      for (const property of ["x", "y", "width", "height"] as const)
        add(tag, i + property, at, property, before[property], after[property]);
    }

    for (const [i, { node, left, top, at }] of scrollers.entries()) {
      if (node !== root || axis !== "x")
        add("ScrollStability", i + "scrollX", at, "scrollLeft", left, node.scrollLeft);

      if (node !== root || axis !== "y")
        add("ScrollStability", i + "scrollY", at, "scrollTop", top, node.scrollTop);
    }

    if (options.transientOverlap) sampleOverlap();
  };

  const tick = () => {
    sample();
    frame = requestAnimationFrame(tick);
  };

  frame = requestAnimationFrame(tick);

  const cancel = () => cancelAnimationFrame(frame);

  const finish = async (capture: Capture) => {
    cancel();
    sample();
    const issues = [...found.values()];

    if (compare) await compare(issues);

    if (state === "hydrate") {
      const current = select(options).items;
      const _tag = kind;

      if (current.length !== items.length)
        issues.push({
          _tag,
          at: options.root,
          property: "item count",
          expected: items.length,
          actual: current.length,
          state,
        });
    }

    if (!options.report || !issues[0]) return { issues };

    const rect = {
      x: 0,
      y: 0,
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
    };

    const screenshot = await annotate(await capture(rect), rect, [...items, ...anchors], issues[0]);

    return { issues, screenshot };
  };

  return { cancel, finish, state };
};

const encode = Schema.encodeSync(Reply);

type Measurement = Extract<typeof Command.Type, { op: "measure" }>;

const interactionTarget = (command: Extract<typeof Command.Type, { op: "target" }>) => {
  const { items, root } = select(command.options);
  const matches = [...root.querySelectorAll(command.selector)];
  const target = matches[0];

  if (
    !target ||
    matches.length !== 1 ||
    !items.includes(target) ||
    target.closest(disabled) ||
    sharesId(target) ||
    document.querySelectorAll(selectorOf(target)).length !== 1
  )
    throw new Error("Expected one enabled group item for " + command.selector);

  return encode({ issues: [], targets: [selectorOf(target)], error: null });
};

const checkOutcome = (command: Measurement, result: Pick<ReturnType<typeof measure>, "issues">) => {
  const { options, state } = command;
  const _tag = "InteractionOutcome";

  if (command.outcome) {
    const { selector, expect } = command.outcome;
    const { root, items } = select(options);
    const matches = root.querySelectorAll(selector);
    const target = matches[0];

    for (const [property, value] of Object.entries(expect)) {
      const actual =
        target && matches.length === 1 && items.includes(target)
          ? target.getAttribute(property)
          : null;

      if (actual !== String(value))
        result.issues.push(
          Finding.make({
            _tag,
            at: selector,
            property,
            expected: Number(value),
            actual: ["false", "true"].indexOf(actual ?? ""),
            state,
          }),
        );
    }
  }
};

const measured = async (command: Measurement, capture: Capture) => {
  const { options, state } = command;
  const engine = unsupportedPalette();

  if (engine) return encode({ issues: [], targets: [], unsupportedPalette: engine, error: null });
  const { record, panel, items, ...result } = measure(options, state);

  checkOutcome(command, result);

  const screenshot =
    options.paint === "pixels" || options.indicator || (options.report && result.issues.length)
      ? await inspectPaint(options, state, items, result.issues, capture, record, panel)
      : undefined;

  if (options.paint !== "pixels")
    for (const item of items) record(item, "paint", "skipped", "Bounds only");

  if (options.name)
    for (const [i, issue] of result.issues.entries())
      result.issues[i] = { ...issue, at: options.name + " " + issue.at };

  return encode({ ...result, screenshot, error: null });
};

export const geometryTools = () => {
  const active = new Map<string, ReturnType<typeof watch>>();
  const containers = new Map<string, ReturnType<typeof resize>>();
  const visits = new Map<string, ReturnType<typeof visitPopup>>();

  const visiting = ({ target, options }: Place | Attend, away?: boolean) =>
    visitPopup(target, { places: placesOf(options), tolerance: toleranceOf(options) }, away);

  const place = (command: Place) =>
    Effect.tryPromise(async () => {
      const visit = visiting(command, command.away);
      visits.set(command.id, visit);
      const opening = await visit.place();

      // The host releases what declares a popup alone.
      if (!opening) visits.delete(command.id);

      return encode({ issues: [], targets: [], opening, error: null });
    });

  const attend = (command: Attend) =>
    Effect.tryPromise(async () => {
      const visit = visiting(command);
      const attended = await visit.attend();

      if (attended) visits.set(command.id, visit);

      return encode({
        issues: [],
        targets: [],
        opened: attended ? { open: false, named: false } : undefined,
        error: null,
      });
    });

  const popup = Effect.fn("Audit.geometry.popup")(function* (
    command: Exclude<PopupVisit, Place | Attend | Release>,
  ) {
    const visit = visits.get(command.id);

    const rested =
      command.op === "refocus" ||
      !visit ||
      (yield* visit.rest(command.op === "popup" ? command.key : undefined));

    return yield* Effect.tryPromise(async () => {
      if (!visit) throw new Error("The page opened another document");

      if (!rested) throw new Error("It still moves after 5 seconds");

      if (command.op === "popup")
        return encode({ ...(await visit.read(command.key)), targets: [], error: null });

      if (command.op === "settle")
        return encode({ issues: [], targets: [], opened: await visit.state(), error: null });
      visit.focus();

      return encode({ issues: [], targets: [], error: null });
    });
  });

  const release = Effect.fn("Audit.geometry.release")(function* ({ id }: Release) {
    const visit = visits.get(id);

    if (!visit) return encode({ issues: [], targets: [], error: null });
    visits.delete(id);
    visit.restore();

    return yield* Effect.tryPromise(async () => {
      await visit.returned();
      const opened = await visit.state();

      // The host closes what is still open and releases again.
      if (opened.open) visits.set(id, visit);

      return encode({ issues: [], targets: [], opened, error: null });
    });
  });

  const answer = Effect.fn("Audit.geometry.answer")(function* (
    command: Exclude<typeof Command.Type, PopupVisit>,
    capture: Capture,
  ) {
    yield* command.op === "finish" && active.get(command.id)?.state === "hydrate"
      ? Effect.promise(() => document.fonts.ready)
      : Effect.void;
    yield* command.op === "finish" || command.op === "measure"
      ? nextFrame.pipe(Effect.andThen(nextFrame))
      : Effect.void;

    return yield* Effect.tryPromise(async () => {
      if (command.op === "controls")
        return encode({
          issues: [],
          targets: [],
          error: null,
          controls: discoverControls(command, select),
        });

      if (command.op === "content")
        return encode({
          content: await stress(command.options),
          issues: [],
          targets: [],
          error: null,
        });

      if (command.op === "resize") {
        const container = containers.get(command.id) ?? resize(command.root);
        containers.set(command.id, container);

        return encode({ issues: await container.set(command.width), targets: [], error: null });
      }

      if (command.op === "restore") {
        containers.get(command.id)?.restore();
        containers.delete(command.id);

        return encode({ issues: [], targets: [], error: null });
      }

      if (command.op === "keys") {
        const { root, items } = select(command.options);

        const members = items.map((node) => ({
          selector: selectorOf(node),
          disabled: Boolean(node.closest(disabled)),
          unavailable: Boolean(node.closest(":disabled,[inert]")),
          focused: node === document.activeElement,
          tabIndex:
            node instanceof HTMLElement && !node.closest(":disabled,[inert]") ? node.tabIndex : -1,
          selected: node.getAttribute(command.attribute) === "true",
        }));

        return encode({
          issues: [],
          targets: [],
          keys: { rtl: getComputedStyle(root).direction === "rtl", members },
          error: null,
        });
      }

      if (command.op === "target") return interactionTarget(command);

      if (command.op === "measure") return measured(command, capture);

      if (command.op === "start") {
        const compare = command.contrast
          ? await hoverContrast(select(command.options), command.options, command.contrast, capture)
          : undefined;

        active.set(command.id, watch(command.options, command.state, compare));

        return encode({ issues: [], targets: [], error: null });
      }

      const stop = active.get(command.id);

      if (!stop && command.op === "finish")
        throw new Error("The document changed during the stability check");
      active.delete(command.id);

      if (stop && command.op === "finish")
        return encode({ ...(await stop.finish(capture)), targets: [], error: null });
      stop?.cancel();

      return encode({ issues: [], targets: [], error: null });
    });
  });

  const reply = (command: typeof Command.Type, capture: Capture) => {
    if (command.op === "place") return place(command);

    if (command.op === "attend") return attend(command);

    if (command.op === "release") return release(command);

    if (command.op === "settle" || command.op === "refocus" || command.op === "popup")
      return popup(command);

    return answer(command, capture);
  };

  const run = Effect.fn("Audit.geometry.page")(function* (input: string, capture: Capture) {
    const command = yield* Schema.decodeEffect(Command)(input);

    return yield* reply(command, capture);
  });

  return {
    run: (input: string, capture: Capture) =>
      run(input, capture).pipe(
        Effect.catch((error) =>
          Effect.succeed(
            encode({
              issues: [],
              targets: [],
              error: String("cause" in error ? error.cause : error),
            }),
          ),
        ),
      ),
    clear: () => {
      for (const stop of active.values()) stop.cancel();
      active.clear();

      for (const container of containers.values()) container.restore();
      containers.clear();

      for (const visit of visits.values()) visit.restore();
      visits.clear();
    },
  };
};
