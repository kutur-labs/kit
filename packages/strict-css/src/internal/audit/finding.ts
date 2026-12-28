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

// Name the shared fields so declaration emit reuses each reason schema across class definitions.
type Fields<R> = Readonly<typeof base> & { readonly reason: R };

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
  /**
   * Read in pixels, where computed styles give no color for what is behind: over an image, a
   * gradient or a translucent layer, or a mark drawn as an image. `edge` and `backdrop` are the
   * pixels where the contrast was read; `over` the element that made the colors unknown.
   */
  Schema.TaggedStruct("Sampled", {
    contrast: Schema.Finite,
    required: Schema.Finite,
    edge: Hex,
    backdrop: Hex,
    over: Schema.String,
  }),
  /**
   * A button without text whose mark draws no pixel, as an icon whose image did not load or is
   * empty: hiding what it holds changes nothing where people see the button.
   */
  Schema.TaggedStruct("NoMark", {}),
]).pipe(Schema.toTaggedUnion("_tag"));

const edgeDetails = {
  /** `control`: its border, outline, ring or fill; `mark`: the icon of a button without text. */
  part: Schema.Literals(["control", "mark"]),
} as const;

type EdgeFields = Fields<typeof EdgeReason> & typeof edgeDetails;

/** WCAG 1.4.11: what tells a control apart from what is behind it. */
export class Edge extends Schema.TaggedClass<Edge, { readonly brand: unique symbol }>()<
  "Edge",
  EdgeFields
>("Edge", {
  ...base,
  ...edgeDetails,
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
  /**
   * Read in pixels, before and after focus, where computed styles cannot judge the change: one
   * with neither an outline nor a ring, or a ring over an image, a gradient or a translucent
   * layer. `area`: the CSS px² whose color changes by 3:1 or more; `required`: at the strict
   * level the area of a 2px perimeter of the element, following its corners, and at AA a 1px
   * line as long as its shorter side, each of the part the viewport shows; `contrast`: the
   * largest change of one pixel; `changed`: the CSS px² that change at all.
   */
  Schema.TaggedStruct("SmallChange", {
    area: Schema.Finite,
    required: Schema.Finite,
    contrast: Schema.Finite,
    changed: Schema.Finite,
  }),
  Schema.TaggedStruct("Covered", { reached: Schema.Finite, points: Schema.Finite }),
  /**
   * Focused and drawn where no one sees it or its ring: `opacity`, the product of its own and
   * its ancestors' opacity, under 0.1; or `factor`, its drawn size over its laid out size on
   * the smaller axis, under 0.5, as a scale, a zoom or a transform shrinks it.
   */
  Schema.TaggedStruct("Unseen", {
    by: Schema.Literals(["opacity", "scale"]),
    opacity: Schema.Finite,
    factor: Schema.Finite,
  }),
  /** `by`: the box whose overflow clips every part of the ring away. */
  Schema.TaggedStruct("ClippedAway", { by: Schema.String }),
  /**
   * A box that scrolls to text or a drawing past its edge, with no stop for the keyboard on it or
   * in it: `overflowX` and `overflowY` are the CSS px it scrolls on each axis, 0 on an axis where
   * nothing a reader needs lies past the edge.
   */
  Schema.TaggedStruct("Unreachable", { overflowX: Schema.Finite, overflowY: Schema.Finite }),
]).pipe(Schema.toTaggedUnion("_tag"));

type FocusFields = Fields<typeof FocusReason>;

/** WCAG 2.1.1, 2.4.7, 1.4.11, 2.4.11 and at the strict level 2.4.13: keyboard focus. */
export class Focus extends Schema.TaggedClass<Focus, { readonly brand: unique symbol }>()<
  "Focus",
  FocusFields
>("Focus", {
  ...base,
  reason: FocusReason,
}) {}

export const TargetReason = Schema.Union([
  // The strict level: smaller than the target size, whatever the spacing.
  Schema.TaggedStruct("Undersized", {}),
  // AA: smaller, and a 24px circle on its centre meets another target.
  Schema.TaggedStruct("Crowded", { crowder: Schema.String }),
  /**
   * Its box meets the target size, and another box, `by`, lies over it where a pointer aims, so
   * the pointer reaches that box instead. Where the Focus rule finds it covered once focused,
   * its `Covered` is the one finding.
   */
  Schema.TaggedStruct("Covered", { by: Schema.String }),
]).pipe(Schema.toTaggedUnion("_tag"));

const targetDetails = {
  pointer: Schema.Literals(["fine", "coarse"]),
  required: Schema.Literals([24, 44]),
  /** How many of 9 points around its centre take the pointer. */
  reached: Schema.Finite,
} as const;

type TargetFields = Fields<typeof TargetReason> & typeof targetDetails;

/** WCAG 2.5.8, and at the strict level 2.5.5 under a coarse pointer: pointer targets. */
export class Target extends Schema.TaggedClass<Target, { readonly brand: unique symbol }>()<
  "Target",
  TargetFields
>("Target", {
  ...base,
  ...targetDetails,
  reason: TargetReason,
}) {}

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

type ClippedFields = Fields<typeof ClippedReason>;

/** WCAG 1.4.10 and 1.4.12: text a box hiding its overflow cuts off. */
export class Clipped extends Schema.TaggedClass<Clipped, { readonly brand: unique symbol }>()<
  "Clipped",
  ClippedFields
>("Clipped", {
  ...base,
  reason: ClippedReason,
}) {}

export const MotionReason = Schema.Union([
  // A CSS transition or animation the recorder logged.
  Schema.TaggedStruct("Recorded", {}),
  // Declared on `::details-content`, which no engine logs.
  Schema.TaggedStruct("DetailsContent", {}),
  // A Web Animation a script started, `element.animate()`, still running when the run read it.
  Schema.TaggedStruct("Scripted", {}),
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

export const StateReason = Schema.Union([
  Schema.TaggedStruct("PaintsAlike", {}),
  Schema.TaggedStruct("InvisibleLabel", {}),
]).pipe(Schema.toTaggedUnion("_tag"));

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
    /** The properties the class declares that the style attribute's declaration shadows. */
    properties: Schema.Array(Schema.String),
    /** The class rule's selector. */
    rule: Schema.String,
    /** The property as the style attribute's author wrote it, a shorthand where one was. */
    declared: Schema.String,
    reason: InlineReason,
  },
) {}

export const UnmeasuredReason = Schema.Union([
  // What a box shows changes `changes` times in one second through a background image or
  // gradient.
  Schema.TaggedStruct("OverImage", { changes: Schema.Finite }),
  // What a box shows changes `changes` times in one second through a filter.
  Schema.TaggedStruct("Filtered", { changes: Schema.Finite }),
  // Read in pixels, the element shows nothing on screen: hiding it, or focusing it, changes no
  // pixel where it lies, as where a box covers it or a box clipping its overflow hides it.
  Schema.TaggedStruct("Unseen", {}),
]).pipe(Schema.toTaggedUnion("_tag"));

/** What an `Unmeasured` finding left to a person. */
export const UnmeasuredWhat = Schema.Literals(["edge", "mark", "focus", "text", "flashes"]);

const unmeasuredDetails = {
  what: UnmeasuredWhat,
  /** The element whose image or filter changes, or that is not seen. */
  backdrop: Schema.String,
} as const;

type UnmeasuredFields = Fields<typeof UnmeasuredReason> & typeof unmeasuredDetails;

/**
 * What the audit cannot measure: boxes that change many times a second through a filter or an
 * image, and an edge, mark, focus change or text that the pixels it reads do not show.
 */
export class Unmeasured extends Schema.TaggedClass<Unmeasured, { readonly brand: unique symbol }>()<
  "Unmeasured",
  UnmeasuredFields
>("Unmeasured", {
  ...base,
  ...unmeasuredDetails,
  reason: UnmeasuredReason,
}) {}

export const StatementReason = Schema.Union([
  Schema.TaggedStruct("FocusDelegation", {}),
  /** Text in an element whose drawing states it draws none, with the text's color. */
  Schema.TaggedStruct("TextFound", { text: Schema.String, color: Hex }),
  /** `Contrast.inactive` holds of an element that is enabled. */
  Schema.TaggedStruct("NotDisabled", {}),
  /** `Contrast.large` holds of text drawn below the large size, in CSS px. */
  Schema.TaggedStruct("DrawnSmaller", {
    fontSize: Schema.Finite,
    scale: Schema.Finite,
    drawn: Schema.Finite,
    required: Schema.Finite,
  }),
  /** `on: Surface.unknown` on an element that lies in the flow, with its `position`. */
  Schema.TaggedStruct("NotLayered", { position: Schema.String }),
  /** `Forced.keep` under forced colors: the kept text reads below its ratio over the kept fill. */
  Schema.TaggedStruct("KeptLow", {
    contrast: Schema.Finite,
    required: Schema.Finite,
    ink: Hex,
    fill: Hex,
  }),
  /**
   * The classes of the build the element holds, which no look or recipe of the build draws
   * together: the statements were read from another build, or a class was written by hand.
   * Classes the build did not make are left out.
   */
  Schema.TaggedStruct("Unidentified", { classes: Schema.Array(Schema.String) }),
]).pipe(Schema.toTaggedUnion("_tag"));

/** The statements the audit holds a page to, as an author writes them. */
export const StatementKind = Schema.Literals([
  "Focus.delegated",
  "Surface.decor",
  "Surface.unknown",
  "Contrast.nothing",
  "Contrast.mark",
  "Contrast.inactive",
  "Contrast.large",
  "Forced.keep",
]);

const statementDetails = {
  /**
   * The statement, as written: `Surface.decor`, `Contrast.nothing`. Null where the reason is
   * `Unidentified`: no drawing is known, so no statement is.
   */
  statement: Schema.NullOr(StatementKind),
  /** The looks and recipes that draw the element's classes, as `src/card.css.ts card`. */
  drawings: Schema.Array(Schema.String),
} as const;

type StatementFields = Fields<typeof StatementReason> & typeof statementDetails;

/**
 * What the build took on the author's word and the page contradicts: a statement of the look or
 * recipe that drew the element, read from the build's manifest by the element's classes.
 */
export class Statement extends Schema.TaggedClass<Statement, { readonly brand: unique symbol }>()<
  "Statement",
  StatementFields
>("Statement", {
  ...base,
  ...statementDetails,
  reason: StatementReason,
}) {}

export const NestingReason = Schema.Union([
  /**
   * The text lies on a surface the build did not read it over: `surface` by its label and the
   * module that made it, or null for a fill no surface of the build paints, whose color is
   * `fill`. `readOver` names the surfaces the build read it over the same way.
   */
  Schema.TaggedStruct("Unread", {
    surface: Schema.NullOr(Schema.String),
    fill: Schema.NullOr(Hex),
    readOver: Schema.Array(Schema.String),
  }),
  /**
   * The text lies on an image, a gradient or a translucent layer, which `over` draws, and reads
   * below `required` there, read in pixels: `ink` over `backdrop`, the pixel behind its glyphs
   * where it reads least.
   */
  Schema.TaggedStruct("Sampled", {
    contrast: Schema.Finite,
    required: Schema.Finite,
    ink: Hex,
    backdrop: Hex,
    over: Schema.String,
  }),
]).pipe(Schema.toTaggedUnion("_tag"));

const nestingDetails = {
  drawings: Schema.Array(Schema.String),
} as const;

type NestingFields = Fields<typeof NestingReason> & typeof nestingDetails;

/**
 * WCAG 1.4.3: text that sets its own color, on a surface the build did not read it over, or on
 * an image it reads low over.
 */
export class Nesting extends Schema.TaggedClass<Nesting, { readonly brand: unique symbol }>()<
  "Nesting",
  NestingFields
>("Nesting", {
  ...base,
  ...nestingDetails,
  reason: NestingReason,
}) {}

/** A region of the screen, in CSS px from the viewport's corner. */
export const Field = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
  width: Schema.Finite,
  height: Schema.Finite,
});

const flashFields = {
  changes: Schema.Finite,
  area: Schema.Finite,
  field: Field,
  elements: Schema.Array(Schema.String),
};

export const FlashesReason = Schema.Union([
  /**
   * Boxes that change together in one field of 341×256 CSS px (WCAG's 10° of view at
   * 1024×768): `changes` of luminance in one second, over `area` CSS px² of it.
   */
  Schema.TaggedStruct("General", flashFields),
  /** As `General`, by changes that involve a saturated red: WCAG's red flash. */
  Schema.TaggedStruct("Red", flashFields),
]).pipe(Schema.toTaggedUnion("_tag"));

type FlashesFields = Fields<typeof FlashesReason>;

/** WCAG 2.3.1: more than three flashes in one second, summed over the boxes on screen together. */
export class Flashes extends Schema.TaggedClass<Flashes, { readonly brand: unique symbol }>()<
  "Flashes",
  FlashesFields
>("Flashes", {
  ...base,
  reason: FlashesReason,
}) {}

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
  Statement,
  Nesting,
  Flashes,
]).pipe(Schema.toTaggedUnion("_tag"));

export type Finding = typeof Finding.Type;

/**
 * The rules a run can be limited to. Each finds what its tag names; Edge, Focus, Nesting and
 * Flashes also give `Unmeasured` where they cannot measure, so Unmeasured is no rule of its own.
 */
export const RuleName = Schema.Literals([
  "Edge",
  "Focus",
  "Target",
  "Reflow",
  "Clipped",
  "Motion",
  "State",
  "Inline",
  "Statement",
  "Nesting",
  "Flashes",
]);

export type RuleName = typeof RuleName.Type;
