// The build's statements as the audit reads them: every look and recipe the app can draw, by the
// classes an element drawn with it holds, and what each of its rows states for the build's checks
// of contrast. The plugin writes it beside the build's output and serves it in dev; the audit
// sends it to the page in a run's request. No chunk, no HTML and no stylesheet names it, so it
// costs an app nothing at run time.
import * as Schema from "effect/Schema";

/** A statement of a row, with the value each branch of its field holds. */
export const ManifestStatement = Schema.Struct({
  /**
   * `contrast`: what the colors draw (`text`, `mark`, `nothing`, `inactive`, `large`); `focus`:
   * how focus shows (`ring`, `inside`, `within`, `delegated`, `waived`); `kept`: `Forced.keep`.
   */
  kind: Schema.Literals(["contrast", "focus", "kept"]),
  /** What each branch holds, in the stylesheet's order. */
  branches: Schema.Array(Schema.String),
  /**
   * Where the field has branches under conditions: the rules that set `--kkprobe` to each
   * branch's index on `.kkprobe`, as the stylesheet writes the branches. The page puts the
   * element's classes in place of `.kkprobe`, and the browser's cascade says which holds.
   */
  probe: Schema.NullOr(Schema.String),
});

export type ManifestStatement = typeof ManifestStatement.Type;

/** What one combination of a recipe's cases states, by the cases that decide it. */
export const ManifestRow: Schema.Struct<{
  readonly chosen: Schema.$Record<Schema.String, Schema.String>;
  readonly surface: Schema.NullOr<Schema.String>;
  readonly inks: Schema.Boolean;
  readonly on: Schema.NullOr<Schema.$Array<Schema.String>>;
  readonly readOver: Schema.$Array<Schema.String>;
  readonly statements: Schema.$Array<typeof ManifestStatement>;
}> = Schema.Struct({
  /** The case of each variant that decides it. A variant left out decides nothing of it. */
  chosen: Schema.Record(Schema.String, Schema.String),
  /** The surface the element is, by id, where it is one; `~decor` for `Surface.decor`. */
  surface: Schema.NullOr(Schema.String),
  /** The row sets a text color of its own, read over `readOver`. */
  inks: Schema.Boolean,
  /** The ids of the surfaces `on` names, where it names some: `~unknown` for `Surface.unknown`. */
  on: Schema.NullOr(Schema.Array(Schema.String)),
  /** The ids of the surfaces the build read its text over: `on`, or else the ground and the regions. */
  readOver: Schema.Array(Schema.String),
  statements: Schema.Array(ManifestStatement),
});

export type ManifestRow = typeof ManifestRow.Type;

const TableRow = Schema.Struct({
  cases: Schema.Array(Schema.String),
  classes: Schema.Array(Schema.String),
});

/** A table of a recipe: the classes of each combination of its variants' cases. */
export const ManifestTable: Schema.Struct<{
  readonly variants: Schema.$Array<Schema.String>;
  readonly rows: Schema.$Array<typeof TableRow>;
}> = Schema.Struct({
  variants: Schema.Array(Schema.String),
  rows: Schema.Array(TableRow),
});

/**
 * A look or a recipe the app's style modules export. A look is a recipe of a base alone. A recipe
 * with callers' overrides laid over its rows, as the build joins them, is a drawing of its own:
 * an element that holds the recipe's classes and those overrides' is read by its rows, which say
 * what the overrides state (`on`, a `Contrast` statement) and the colors they draw.
 */
export const ManifestDrawing: Schema.Struct<{
  readonly name: Schema.String;
  readonly base: Schema.$Array<Schema.String>;
  readonly tables: Schema.$Array<typeof ManifestTable>;
  readonly rows: Schema.$Array<typeof ManifestRow>;
  readonly overrides: Schema.$Array<Schema.String>;
  readonly over: Schema.NullOr<Schema.String>;
}> = Schema.Struct({
  /** The module and the export, as `src/field.css.ts input.icon`. */
  name: Schema.String,
  /** The classes every element it draws holds. */
  base: Schema.Array(Schema.String),
  tables: Schema.Array(ManifestTable),
  rows: Schema.Array(ManifestRow),
  /** Of overrides laid over a recipe: the classes of the overrides. Empty for any other. */
  overrides: Schema.Array(Schema.String),
  /** Of overrides laid over a recipe: the recipe's drawing, by its name, which this one replaces. */
  over: Schema.NullOr(Schema.String),
});

export type ManifestDrawing = typeof ManifestDrawing.Type;

/** A statement made with a reason, and where, as `strict-css check` prints it. */
const Reported = Schema.Struct({
  by: Schema.String,
  because: Schema.String,
  at: Schema.NullOr(Schema.String),
});

/** An override that paints a surface: an element that holds its classes is that surface. */
const Surfaced = Schema.Struct({ classes: Schema.Array(Schema.String), surface: Schema.String });

/**
 * A surface the build made: its id, which rows name it by, its label, and how a sentence names
 * it (its label and the module that made it).
 */
const ManifestSurface = Schema.Struct({
  id: Schema.String,
  label: Schema.NullOr(Schema.String),
  shown: Schema.String,
  kind: Schema.Literals(["ground", "region", "own"]),
  scheme: Schema.NullOr(Schema.Literals(["light", "dark"])),
});

export const Manifest: Schema.Struct<{
  readonly version: Schema.Literal<1>;
  readonly stylesheet: Schema.NullOr<Schema.String>;
  readonly report: Schema.$Array<typeof Reported>;
  readonly overrides: Schema.$Array<Schema.String>;
  readonly surfaced: Schema.$Array<typeof Surfaced>;
  readonly surfaces: Schema.$Array<typeof ManifestSurface>;
  readonly drawings: Schema.$Array<typeof ManifestDrawing>;
}> = Schema.Struct({
  version: Schema.Literal(1),
  /** The stylesheet the build wrote, as the page links it; null in dev, which links none. */
  stylesheet: Schema.NullOr(Schema.String),
  /** What `strict-css check` prints. */
  report: Schema.Array(Reported),
  /** The classes of callers' overrides, which an element holds beside its drawing's. */
  overrides: Schema.Array(Schema.String),
  surfaced: Schema.Array(Surfaced),
  surfaces: Schema.Array(ManifestSurface),
  drawings: Schema.Array(ManifestDrawing),
});

export interface Manifest extends Schema.Schema.Type<typeof Manifest> {}

export const ManifestJson = Schema.fromJsonString(Manifest);
