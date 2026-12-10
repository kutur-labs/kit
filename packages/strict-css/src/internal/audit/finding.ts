// The findings of the audit: one class per rule, with what was measured beside the message. The
// page makes them and encodes them to JSON; the host decodes them with the same schemas, so a
// finding a test holds is an instance of its class whichever host ran the page.
import * as Schema from "effect/Schema";

/** A color as `#rrggbb`, as the canvas reads it. */
export const Hex = Schema.String.pipe(Schema.check(Schema.isPattern(/^#[0-9a-f]{6}$/)));

// What every finding holds.
const base = {
  /** The element, as `button#save "Save"`: tag, id or role, and its name. */
  at: Schema.String,
  /** The pseudo-element the finding is about, as `::details-content`, or null for the element. */
  pseudo: Schema.NullOr(Schema.String),
  /** What was measured, what is required and why, and what to change. */
  message: Schema.String,
  /** The WCAG criteria, as `["1.4.11"]`. */
  wcag: Schema.Array(Schema.String),
};

/** What an edge was drawn with: the part of the control that contrasts most. */
export const EdgeBy = Schema.Literals(["border", "outline", "shadow", "fill", "mark", "none"]);

export const EdgeReason = Schema.Union([
  Schema.TaggedStruct("LowContrast", {
    contrast: Schema.Finite,
    required: Schema.Finite,
    edge: Hex,
    surface: Hex,
    by: EdgeBy,
  }),
  // A field `hairline` names: its edge is faint and so is its fill.
  Schema.TaggedStruct("FaintFill", {
    edgeContrast: Schema.Finite,
    fillContrast: Schema.Finite,
    required: Schema.Finite,
    fill: Hex,
    surface: Hex,
  }),
]).pipe(Schema.toTaggedUnion("_tag"));

/** WCAG 1.4.11: what tells a control apart from what is behind it. */
export class Edge extends Schema.TaggedClass<Edge, { readonly brand: unique symbol }>()("Edge", {
  ...base,
  /** `control`: its border, outline, ring or fill; `mark`: the icon of a button without text. */
  part: Schema.Literals(["control", "mark"]),
  reason: EdgeReason,
}) {}

export const FocusReason = Schema.Union([
  Schema.TaggedStruct("Unchanged", {}),
  Schema.TaggedStruct("LowContrast", {
    by: Schema.Literals(["outline", "shadow"]),
    contrast: Schema.Finite,
    required: Schema.Finite,
    ring: Hex,
    surface: Hex,
  }),
  Schema.TaggedStruct("Thin", { width: Schema.Finite, required: Schema.Finite }),
  // A change with neither an outline nor a ring, which computed styles cannot judge.
  Schema.TaggedStruct("Unjudged", {}),
  Schema.TaggedStruct("Covered", { reached: Schema.Finite, points: Schema.Finite }),
]).pipe(Schema.toTaggedUnion("_tag"));

/** WCAG 2.4.7, 1.4.11, 2.4.11 and at the strict level 2.4.13: keyboard focus. */
export class Focus extends Schema.TaggedClass<Focus, { readonly brand: unique symbol }>()("Focus", {
  ...base,
  reason: FocusReason,
}) {}

export const TargetReason = Schema.Union([
  // The strict level: smaller than the target size, whatever the spacing.
  Schema.TaggedStruct("Undersized", {}),
  // AA: smaller, and a 24px circle on its centre meets another target.
  Schema.TaggedStruct("Crowded", { crowder: Schema.String }),
]).pipe(Schema.toTaggedUnion("_tag"));

/** WCAG 2.5.8, and at the strict level 2.5.5 under a coarse pointer: pointer targets. */
export class Target extends Schema.TaggedClass<Target, { readonly brand: unique symbol }>()(
  "Target",
  {
    ...base,
    pointer: Schema.Literals(["fine", "coarse"]),
    required: Schema.Literals([24, 44]),
    /** How many of 9 points around its centre take the pointer. */
    reached: Schema.Finite,
    reason: TargetReason,
  },
) {}

export const ReflowReason = Schema.Union([
  Schema.TaggedStruct("Scrolls", {}),
  /** `fixed`: the fixed box it is or lies in. */
  Schema.TaggedStruct("FixedPastEdge", { fixed: Schema.String }),
]).pipe(Schema.toTaggedUnion("_tag"));

/** WCAG 1.4.10: the page must not scroll inline. */
export class Reflow extends Schema.TaggedClass<Reflow, { readonly brand: unique symbol }>()(
  "Reflow",
  {
    ...base,
    /** The viewport's width in CSS px. */
    viewport: Schema.Finite,
    side: Schema.Literals(["left", "right"]),
    /** How far past the edge it reaches, in CSS px. */
    reach: Schema.Finite,
    reason: ReflowReason,
  },
) {}

export const ClippedReason = Schema.Union([
  /** `by`: the box that cuts the text, which may be the element. */
  Schema.TaggedStruct("Cut", { by: Schema.String }),
  Schema.TaggedStruct("Ellipsis", {}),
  Schema.TaggedStruct("CutWhenSpaced", { by: Schema.String }),
]).pipe(Schema.toTaggedUnion("_tag"));

/** WCAG 1.4.10 and 1.4.12: text a box hiding its overflow cuts off. */
export class Clipped extends Schema.TaggedClass<Clipped, { readonly brand: unique symbol }>()(
  "Clipped",
  {
    ...base,
    reason: ClippedReason,
  },
) {}

export const MotionReason = Schema.Union([
  Schema.TaggedStruct("Recorded", {}),
  // Declared on `::details-content`, which no engine logs.
  Schema.TaggedStruct("DetailsContent", {}),
]).pipe(Schema.toTaggedUnion("_tag"));

/** WCAG 2.3.3 at the strict level: movement under reduced motion. */
export class Motion extends Schema.TaggedClass<Motion, { readonly brand: unique symbol }>()(
  "Motion",
  {
    ...base,
    property: Schema.String,
    from: Schema.NullOr(Schema.String),
    to: Schema.NullOr(Schema.String),
    /** In milliseconds. */
    duration: Schema.Finite,
    reason: MotionReason,
  },
) {}

export const StateReason = Schema.Union([Schema.TaggedStruct("PaintsAlike", {})]).pipe(
  Schema.toTaggedUnion("_tag"),
);

/** WCAG 1.4.1 and 1.4.11 under forced colors: a state drawn in colors alone. */
export class State extends Schema.TaggedClass<State, { readonly brand: unique symbol }>()("State", {
  ...base,
  /** The state attributes, as `aria-selected="true"`. */
  state: Schema.String,
  /** The peer in another state that paints the same. */
  twin: Schema.String,
  reason: StateReason,
}) {}

export const InlineReason = Schema.Union([Schema.TaggedStruct("Shadowed", {})]).pipe(
  Schema.toTaggedUnion("_tag"),
);

/** A class declaration that never applies, since the element's style attribute declares it. */
export class Inline extends Schema.TaggedClass<Inline, { readonly brand: unique symbol }>()(
  "Inline",
  {
    ...base,
    /** The property as the class declares it. */
    property: Schema.String,
    /** The class rule's selector. */
    rule: Schema.String,
    /** The property as the style attribute declares it. */
    declared: Schema.String,
    reason: InlineReason,
  },
) {}

export const UnmeasuredReason = Schema.Union([Schema.TaggedStruct("OverImage", {})]).pipe(
  Schema.toTaggedUnion("_tag"),
);

/** An edge, mark or focus ring over a background image or gradient, which styles cannot measure. */
export class Unmeasured extends Schema.TaggedClass<Unmeasured, { readonly brand: unique symbol }>()(
  "Unmeasured",
  {
    ...base,
    what: Schema.Literals(["edge", "mark", "focus ring", "focus outline"]),
    /** The element whose background image lies behind it. */
    backdrop: Schema.String,
    reason: UnmeasuredReason,
  },
) {}

/** Every finding, as a schema whose `guards`, `isAnyOf` and `match` take its tags. */
export const Finding = Schema.Union([
  Edge,
  Focus,
  Target,
  Reflow,
  Clipped,
  Motion,
  State,
  Inline,
  Unmeasured,
]).pipe(Schema.toTaggedUnion("_tag"));

export type Finding = typeof Finding.Type;

/** The rules a run can be limited to, by the tag of what each finds. Unmeasured comes of Edge and Focus. */
export const RuleName = Schema.Literals([
  "Edge",
  "Focus",
  "Target",
  "Reflow",
  "Clipped",
  "Motion",
  "State",
  "Inline",
]);

export type RuleName = typeof RuleName.Type;
