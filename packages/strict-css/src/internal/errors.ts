// What a style module refuses when it runs. Each is thrown where the value is made, so the stack
// is the style module's, and it is the same error in Node, in Vitest and in a build. Each message
// is its `sentence` with every token group's id in it named by the group's label (`shownToken`).

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

import { shownToken } from "./group-id.ts";

/** A value its text form or its constructor does not take. */
export class InvalidValue extends Data.TaggedError("InvalidValue")<{
  /** The key, the token or the constructor the value was given to. */
  readonly where: string;
  /** The value, as text. */
  readonly value: string;
  /** What is taken there. */
  readonly takes: string;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.where}: ${this.value} is not taken. ${this.takes}`;
  }
}

/** A declaration that can never draw. */
export class Unreachable extends Data.TaggedError("Unreachable")<{
  readonly key: string;
  readonly reason: string;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.key} never draws: ${this.reason}`;
  }
}

/** A theme whose value reads the property it sets, by itself or through others it sets. */
export class SelfReference extends Data.TaggedError("SelfReference")<{
  readonly token: string;
  /** The tokens of the theme the value reads on its way back to the token, in order. */
  readonly through?: ReadonlyArray<string>;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    const way = (this.through ?? []).map((token) => `${token}, which reads `).join("");

    return `A theme sets ${this.token} to a value that reads ${way}${this.token}. A custom property that reads itself has no value.`;
  }
}

/** Two contents under one name. */
export class Clash extends Data.TaggedError("Clash")<{
  /** What is named twice: a class, a token, a custom property. */
  readonly named: string;
  readonly first: string;
  readonly second: string;
  /** The name is a hash of the content, so no author chose it. */
  readonly hashed?: boolean;
  /** Two marks of one name: `first` and `second` say where each was made. */
  readonly marks?: boolean;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    if (this.marks === true) {
      return `Two marks are named ${this.named}: ${this.first} and ${this.second}. Rename one of them.`;
    }

    return `Two contents are named ${this.named}: ${this.first} and ${this.second}. ${
      this.hashed === true
        ? "The name is a hash of the content, and these two hash alike: change either one, by any detail."
        : "Rename one of them."
    }`;
  }
}

/** Two branches of a property, or two rules of a recipe, of which neither says more. */
export class Ambiguous extends Data.TaggedError("Ambiguous")<{
  /** The property, or the recipe's key. */
  readonly key: string;
  readonly first: string;
  readonly second: string;
  /** What to write instead. */
  readonly fix: string;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.key}: ${this.first} and ${this.second} can both hold and neither says more. ${this.fix}`;
  }
}

/** A recipe whose variants decide one key in more combinations than a table holds. */
export class TooManyRows extends Data.TaggedError("TooManyRows")<{
  /** The variants that decide a key together. */
  readonly variants: string;
  /** The keys they decide. */
  readonly keys: string;
  readonly rows: number;
  readonly limit: number;
  /** The recipe's tables hold too many rows together, and this is the table that passed the limit. */
  readonly whole?: boolean | undefined;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return this.whole === true
      ? `The tables of this recipe hold ${this.rows} rows together, and a recipe holds ${this.limit}: the table of the variants ${this.variants}, which decide ${this.keys}, is the one that passes it. A compound that names many variants makes a row for every combination of them: name fewer.`
      : `The variants ${this.variants} decide ${this.keys} together in ${this.rows} combinations, and a table holds ${this.limit}. A compound that names many variants makes a row for every combination of them: name fewer.`;
  }
}

/** A key a contract refuses a caller, drawn with a token any element around it can theme. */
export class Exposed extends Data.TaggedError("Exposed")<{
  /** The recipe's rule and the key, as `Recipe.make: base: boxShadow`. */
  readonly where: string;
  /** The token read, as `group.name`. */
  readonly token: string;
  /** The tokens read on the way to it, from the key's own value. */
  readonly through?: ReadonlyArray<string> | undefined;
  /** Every group the recipe's refused keys read that its contract does not list. */
  readonly groups?: ReadonlyArray<string>;
  /**
   * The group read and the one of its label the contract lists, each by its label and place,
   * where the contract lists another group of the label.
   */
  readonly alike?: readonly [string, string] | undefined;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    const [group = ""] = this.token.split(".");
    const way = (this.through ?? []).map((token) => `${token}, which reads `).join("");
    const others = (this.groups ?? []).filter((other) => other !== group);

    const more =
      others.length === 0
        ? ""
        : ` The refused keys of this recipe read ${others.map((other) => `"${other}"`).join(", ")} too.`;

    const unlisted =
      this.alike === undefined
        ? `does not list the group "${group}".`
        : `does not list its group: the contract lists the ${this.alike[1]}, and the key reads the ${this.alike[0]}, another group of that label. Read a token of the group the contract lists, or list this one.`;

    return `${this.where} reads ${way}${this.token}, and its contract refuses the key to a caller and ${unlisted}${more} A theme of a group made by Token.vars reaches every element inside the one it is set on: list the group in the contract's tokens, make it with Token.local, whose theme stays on its element, or with Token.consts, which takes no theme.`;
  }
}

/** What a message shows of the value that was refused. */
export const shown = (cause: unknown): string => {
  if (Predicate.isString(cause)) return JSON.stringify(cause);

  if (Predicate.isFunction(cause)) return "a function";

  // A list printed as text is its members joined: the list of one empty text was no text at all,
  // and a compiled look, the list of its classes, read as a bare word.
  if (Array.isArray(cause)) {
    // A look is the list of its classes: a list of them named as one (round c2: `on` printed
    // the classes of a merged look).
    return cause.length > 0 &&
      cause.every(Predicate.isString) &&
      cause.some((each) => each.includes(" "))
      ? "a look"
      : `[${cause.map(shown).join(", ")}]`;
  }

  if (!Predicate.isObject(cause)) return String(cause);

  // A size of a type scale, by the size it is: "a size of a type scale, 1.5rem".
  if (
    Predicate.hasProperty(cause, "sized") &&
    cause.sized === true &&
    Predicate.hasProperty(cause, "tree") &&
    Array.isArray(cause.tree) &&
    cause.tree.every(Predicate.isString)
  ) {
    return `a size of a type scale, ${cause.tree.join("")}`;
  }

  // What the authoring modules make, by the key each holds its data under: the keys of its
  // internals say nothing to an author (round c2).
  const made = madeKinds.find(([key]) => Object.hasOwn(cause, key))?.[1];

  if (made !== undefined) return made;

  const keys = Object.keys(cause);

  return keys.length === 0 ? "an object of no key" : `an object with the keys ${keys.join(", ")}`;
};

// What an object of the authoring modules is, by the key it holds its data under, the first
// found first.
const madeKinds: ReadonlyArray<readonly [key: string, what: string]> = [
  ["~strict-css/Token/set", "a dynamic property"],
  ["~strict-css/var", "a token"],
  ["~strict-css/Token", "a token group"],
  ["~strict-css/value", "a value Css made"],
  ["~strict-css/frames", "keyframes"],
  ["~strict-css/Cond/Mark", "a mark"],
  ["~strict-css/Surface", "a surface"],
  // A value that stands for branches: `Forced.as`, `Motion.calmed`, `Motion.keyframes` (round c3:
  // light-dark() of Forced.as named this key).
  [
    "~strict-css/expands",
    "a value by condition (Forced.as, Motion.calmed or Motion.keyframes), which a field takes and no other value",
  ],
];

// What a build refuses besides. These are made by the compiler, the plugin and the CLI, never by
// a style module, so a bundle that holds the runtime alone holds none of them.

/** A style module, or a module it imports, threw when it ran. */
export class ModuleThrew extends Data.TaggedError("ModuleThrew")<{
  /** The style module that was asked for. */
  readonly module: string;
  /** What was thrown, as text. */
  readonly thrown: string;
  /** Where it was thrown, as `file:line:column`, when the stack says. */
  readonly at: string;
  /** The `strict-css` command ran it: Node alone, with nothing of a bundler. */
  readonly bare?: boolean | undefined;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.module} threw when it ran${this.at === "" ? "" : ` at ${this.at}`}: ${this.thrown}. A style module runs at build time, in Node: it reads no browser global and nothing a page computes.${this.bare === true ? " The strict-css command runs it as Node does, with no bundler: an alias, import.meta.env, an import with no extension and an enum are a Vite build's to take, so such a module is checked by vite build." : ""}`;
  }
}

/** A path given to the `strict-css` command that it cannot work on. */
export class PathRefused extends Data.TaggedError("PathRefused")<{
  readonly path: string;
  readonly issue: "missing" | "empty";
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return this.issue === "missing"
      ? `${this.path} is no file and no directory.`
      : `${this.path} holds no style module: a style module is a file named *.css.ts, *.css.mts, *.css.js or *.css.mjs.`;
  }
}

/** An export that holds both a compiled value and a build-time one. */
export class MixedExport extends Data.TaggedError("MixedExport")<{
  readonly module: string;
  /** The export's name. */
  readonly exported: string;
  /** A member a compiled module keeps: a look, a recipe, an override, data. */
  readonly compiled: string;
  /** A member that exists while styles are built alone: a token, a value, a function. */
  readonly buildTime: string;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.module}: the export ${this.exported} holds ${this.compiled}, which a compiled module keeps, and ${this.buildTime}, which exists while styles are built. Export them apart.`;
  }
}

/** A module that is no style module imports an export a compiled style module does not have. */
export class BuildOnlyImport extends Data.TaggedError("BuildOnlyImport")<{
  readonly importer: string;
  readonly module: string;
  /** The imported name, or `*` for a namespace. */
  readonly imported: string;
  /** What the export is, or `undefined` for a name the module does not export. */
  readonly found?: string | undefined;
  /** How the module takes the name, where it is no import of it by name. */
  readonly through?: "import()" | "export *" | "export" | undefined;
  /** The line of the import in the importer, counted from one. */
  readonly line?: number | undefined;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    if (this.through === "import()" || this.through === "export *") {
      return `${this.importer} takes ${this.module} whole, with ${this.through}. Its export ${this.imported} is ${this.found}, which exists while styles are built, and what reads it from there is not checked. ${this.through === "import()" ? "Import by name what a view draws." : "Hand on by name what a view draws, or make the index a style module (*.css.ts): a style module hands on anything."}`;
    }

    if (this.through === "export" && this.found !== undefined) {
      return `${this.importer} hands on ${this.imported} from ${this.module}. ${this.imported} is ${this.found}, which exists while styles are built: a module that imports it from there would have undefined. Make the index a style module (*.css.ts): a style module hands on anything.`;
    }

    if (this.imported === "*") {
      return `${this.importer} imports ${this.module} as a namespace. A compiled style module holds its recipes, looks, overrides and data alone, so import them by name.`;
    }

    return this.found === undefined
      ? `${this.importer} imports ${this.imported} from ${this.module}, which exports no such name.`
      : `${this.importer} imports ${this.imported} from ${this.module}. ${this.imported} is ${this.found}, which exists while styles are built: a compiled style module keeps recipes, looks that read no fact, overrides, conditions and plain data. Read it in a style module, and export what is made of it.`;
  }
}

/** A module that is no style module imports an authoring module as a value. */
export class AuthoringInBundle extends Data.TaggedError("AuthoringInBundle")<{
  readonly importer: string;
  /** The authoring module: `Look`, `Recipe`, `Token`, `Css`, `Cond` or `Part`. */
  readonly authoring: string;
  /** The importer is a package's module, not the app's. */
  readonly dependency?: boolean;
  readonly line?: number | undefined;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return this.dependency === true
      ? `${this.importer} imports ${this.authoring}: its package makes looks when it runs. List the package in the plugin's libraries option, so its style modules are compiled with the app's.`
      : `${this.importer} imports ${this.authoring}. Looks and recipes are made in style modules (*.css.ts): move the call to one and import what it exports. A module that makes looks for tests alone is named by the plugin's authoring option. (import type is fine.)`;
  }
}

/** A style module first met after the build named its classes. */
export class NotScanned extends Data.TaggedError("NotScanned")<{
  readonly module: string;
  /** The modules the scan could not read, each with what Vite said of it. */
  readonly unread?: ReadonlyArray<readonly [module: string, why: string]> | undefined;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    const unread = (this.unread ?? [])
      .map(([module, why]) => ` The scan could not read ${module}: ${why.split("\n")[0] ?? ""}`)
      .join("");

    return `${this.module} was not reached from an entry before classes were named: the module that imports it is one the scan could not read, or is written by another plugin.${unread} Add it to the plugin's always option.`;
  }
}

/** A build with short names that cannot know the names its stylesheet has. */
export class NamesMissing extends Data.TaggedError("NamesMissing")<{
  /** What has no name: the build, or one class, fact or property of it. */
  readonly missing: string;
  /** The dynamic property named has a name, and another initial value than the stylesheet's. */
  readonly stale?: boolean | undefined;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    if (this.stale === true) {
      return `The dynamic property ${this.missing.replace(/^dynamic /, "")} has another default in this build than in the build that wrote the stylesheet, which a page of this build would be drawn with. Build the client again and pass names.from its .vite/strict-css.json, or build both with vite build --app.`;
    }

    return `${this.missing} has no short name from the build that wrote the stylesheet. Build both with vite build --app, pass names.from the client build's .vite/strict-css.json, or set names: "hash".`;
  }
}

/** A short class that another stylesheet of the build has a rule for. */
export class NameTaken extends Data.TaggedError("NameTaken")<{
  readonly className: string;
  readonly file: string;
  /** The name is a cascade layer of this package's, `sc` or `so`, and no class. */
  readonly layer?: boolean | undefined;
  /** The name is a short custom property or short keyframes of the build, and no class. */
  readonly what?: "custom property" | "keyframes" | "rule" | undefined;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    if (this.what !== undefined) {
      return `The short ${this.what} ${this.className} of this build ${this.what === "keyframes" ? "are" : "is"} also declared in ${this.file}: each would be read as the other. Set names.prefix, or give the other another name.`;
    }

    if (this.layer === true) {
      return `The cascade layer ${this.className} is named in ${this.file}. sc and so are the layers of this package's stylesheet, and the first stylesheet to name them orders them: a caller's override could be put under the recipe it is over. Give the layer another name.`;
    }

    return `The short class ${this.className} is also a class of ${this.file}. List it in names.avoid, or set names.prefix.`;
  }
}

/** A package of compiled style modules that the build was not told of. */
export class LibraryNotListed extends Data.TaggedError("LibraryNotListed")<{
  /** The package's module that was met. */
  readonly module: string;
  /** The package's directory. */
  readonly library: string;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.module} is a module of ${this.library}, whose style modules strict-css build compiled with names of its own. This build would have no rule for its classes and none of its tokens. Add the package to the plugin's libraries option.`;
  }
}

/** An export that is text made of looks' classes, and no look. */
export class LookAsText extends Data.TaggedError("LookAsText")<{
  readonly module: string;
  /** The export, with the path inside it. */
  readonly exported: string;
  /** The class that was found in the text. */
  readonly className: string;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.module}: ${this.exported} is text that holds the class ${this.className}, and is no look: a build would not name it again, and no element is drawn with text. Export the look, or join looks with Look.merge.`;
  }
}

/** An export a compiled module could not hold as the style module made it. */
export class NotKept extends Data.TaggedError("NotKept")<{
  readonly module: string;
  /** The export, with the path inside it. */
  readonly exported: string;
  /** Why no literal is the value. */
  readonly issue: string;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.module}: the export ${this.exported} is not kept: ${this.issue}. A compiled style module holds each export as a literal.`;
  }
}

/** A library's manifest that this package cannot read. */
export class ManifestInvalid extends Data.TaggedError("ManifestInvalid")<{
  readonly file: string;
  readonly issue: string;
}> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.file} is no manifest this package reads: ${this.issue}. Build the library again with strict-css build.`;
  }
}

/** Where a build places a refusal of what an app draws: the call that made it, where known. */
export interface Placed {
  readonly file?: string | undefined;
  readonly line?: number | undefined;
  readonly column?: number | undefined;
}

/** Text or a stated mark drawn below its WCAG 2.2 ratio, or under forced colors in no pair. */
export class LowContrast extends Data.TaggedError("LowContrast")<
  Placed & {
    /** The element: its module and export, and a recipe's row. */
    readonly element: string;
    /** The scheme, the cell of conditions and the surface it lies on. */
    readonly branch: string;
    /** The ink and the fill compared, as written and as painted. */
    readonly pair: string;
    /** The ratio at worst rounding, and what is needed, or what forced colors keep apart. */
    readonly verdict: string;
    /** The other rows and cells of the element that fail, in a sentence. */
    readonly more?: string | undefined;
    /** What answers it, where a statement of what the color draws does not: a ring's color. */
    readonly fix?: string | undefined;
  }
> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.element}, ${this.branch}: ${this.pair} ${this.verdict}${this.more === undefined ? "" : ` ${this.more}`} ${this.fix ?? "Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast."}`;
  }
}

/**
 * An element that takes focus and draws nothing in a cell of its focus: its ring is drawn where
 * the element is, scaled to nothing, faded or moved out of the window (WCAG 2.2 2.4.7).
 */
export class FocusUnseen extends Data.TaggedError("FocusUnseen")<
  Placed & {
    /** The element: its module and export, and a recipe's row. */
    readonly element: string;
    /** The cell of focus where it draws nothing. */
    readonly branch: string;
    /** What hides it, and what answers it. */
    readonly issue: string;
    /** The other cells of the element where it draws nothing, in a sentence. */
    readonly more?: string | undefined;
  }
> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.element}, ${this.branch}: ${this.issue}${this.more === undefined ? "" : ` ${this.more}`}`;
  }
}

/** An element that paints a backdrop and sets no color, so the text drawn on it is unknown. */
export class Unstated extends Data.TaggedError("Unstated")<
  Placed & {
    readonly element: string;
    /** What it paints, and in which branches. */
    readonly paints: string;
    /** The wide keyword its color is, where it sets one: `inherit`, `currentColor`. */
    readonly wide?: string | undefined;
  }
> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return this.wide === undefined
      ? `${this.element} paints ${this.paints} and sets no color, so the build cannot know the text drawn on it. Set color, or draw it with Surface.decor, which holds no text.`
      : `${this.element} paints ${this.paints} and sets color to ${this.wide}, the color of the element around it, which the build cannot know. Set a color that is no keyword of what is around it, or draw it with Surface.decor, which holds no text.`;
  }
}

/** A pair whose ratio reads a value the build cannot know. */
export class Unresolved extends Data.TaggedError("Unresolved")<
  Placed & {
    readonly element: string;
    readonly branch: string;
    readonly pair: string;
    /** What cannot be known, and why. */
    readonly unknown: string;
    /** What to write instead. */
    readonly fix: string;
  }
> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.element}, ${this.branch}: ${this.pair} reads ${this.unknown}, so the build cannot know the ratio. ${this.fix}`;
  }
}

/**
 * A surface drawn otherwise than the build reads it, so what lies on it is not read over the fill
 * it lies on: a fill that lets what is under it show, an element that is the surface and paints
 * another fill or draws its text in other colors, or a surface as a case of `<html>`. An ink
 * below 4.5:1 over the surface's fill is `LowContrast`.
 */
export class SurfaceMisdrawn extends Data.TaggedError("SurfaceMisdrawn")<
  Placed & {
    readonly surface: string;
    readonly branch: string;
    /** What is wrong, and what answers it. */
    readonly issue: string;
  }
> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `the surface ${this.surface}, ${this.branch}: ${this.issue}`;
  }
}

/**
 * A scheme the app does not draw, read where the page would draw it: a `colorScheme`, a
 * surface's scheme, or a branch on the system's scheme in an app of one scheme.
 */
export class SchemeUndrawn extends Data.TaggedError("SchemeUndrawn")<
  Placed & {
    /** The element, or the surface. */
    readonly element: string;
    /** What names the scheme, why the build refuses it, and what answers it. */
    readonly issue: string;
  }
> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.element}: ${this.issue}`;
  }
}

/**
 * A surface written as another is, whatever its label: the same fill, ink, states, themes, scheme
 * and forced pair at two places of one package, or at one place under two labels (a helper's, a
 * loop's). One of the two is imported where both are drawn.
 */
export class DuplicateSurface extends Data.TaggedError("DuplicateSurface")<
  Placed & {
    /** The one written later, by its label and file: where the refusal is placed. */
    readonly surface: string;
    /** The one written first, by its label and file. */
    readonly first: string;
    /** The one place both were made at, under two labels, as `file:line`. */
    readonly at?: string | undefined;
  }
> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return this.at === undefined
      ? `The surfaces ${this.first} and ${this.surface} are written alike: the same fill, ink, states and themes. Keep one, and import it where the other is drawn.`
      : `${this.first} and ${this.surface} are one surface, made at ${this.at} under two labels. Make it once, under one label, and import it where the other is drawn.`;
  }
}

/** Two definitions of one group in a package. Only grounds ignore the label. */
export class DuplicateGroup extends Data.TaggedError("DuplicateGroup")<
  Placed & {
    /** The one written later, by its label and file: where the refusal is placed. */
    readonly group: string;
    /** The one written first, by its label and file. */
    readonly first: string;
    /** What made both, where no theme sets such a group: `Token.consts`, `Surface.ground`. */
    readonly unthemable?: string | undefined;
    /** The one place both were made at, under two labels, as `file:line`. */
    readonly at?: string | undefined;
  }
> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    if (this.unthemable === undefined) {
      return `The token groups ${this.first} and ${this.group} are written alike under one label, so they are one group: a theme of either sets both. Keep one and import it where the other is read, or give one another label to theme the two apart.`;
    }

    // A ground is themed by the surfaces made of it (`Surface.make`), so its reason is its own
    // (round tokens2): two grounds of one fill and ink are one surface, as SC123 holds surfaces.
    const why =
      this.unthemable === "Surface.ground"
        ? "two grounds of one fill and ink draw one page, as two surfaces written alike are one surface"
        : `a group made by ${this.unthemable} takes no theme that could part them`;

    return this.at === undefined
      ? `The token groups ${this.first} and ${this.group} are written alike: the same constructor, tokens and defaults, and ${why}. Keep one, and import it where the other is read.`
      : `${this.first} and ${this.group} are one token group, made at ${this.at} under two labels, and ${why}. Make it once, under one label, and import it where the other is read.`;
  }
}

/**
 * One contract key given to `Part.make` at two places of one package. Two contracts of one key
 * are one component: an override made for either passes to the recipes of both and is read over
 * their rows. `Part.also` makes another contract of a key where the two are one element.
 */
export class DuplicateKey extends Data.TaggedError("DuplicateKey")<
  Placed & {
    readonly key: string;
    /** Where it was given first, as `file:line`. */
    readonly first: string;
    /** Where it was given again, as `file:line`: where the refusal is placed. */
    readonly copy: string;
  }
> {
  override get message(): string {
    return `The contract key ${JSON.stringify(this.key)} is given to Part.make at ${this.first} and at ${this.copy}: two contracts of one key are one component, so an override made for either passes to the recipes of both, and the build reads it over every row of each. Give each its own key, or, where the two are one element drawn in two ways, make the second with Part.also(first, facts, options).`;
  }
}

/**
 * Two overrides of the same classes that state apart (`on`, a `Contrast` statement): an element
 * drawn with either holds the same classes, so neither the build nor the audit can tell which of
 * the two it was drawn with.
 */
export class OverridesAlike extends Data.TaggedError("OverridesAlike")<
  Placed & {
    /** Where the first was made, as `file:line`. */
    readonly first: string;
    /** Where the second was made, as `file:line`: where the refusal is placed. */
    readonly copy: string;
    /** The key both were made for. */
    readonly key: string;
    /** The statements they give apart, by name: `on`, `Contrast`. */
    readonly apart: ReadonlyArray<string>;
  }
> {
  override get message(): string {
    const made =
      this.first === this.copy
        ? `Two overrides made at ${this.copy}`
        : `The overrides made at ${this.first} and at ${this.copy}`;

    const apart = this.apart.length === 0 ? "what they state" : this.apart.join(" and ");

    return `${made} for ${this.key} set the same classes and give ${apart} apart: an element of ${this.key} drawn with either holds the same classes, so the build and the audit cannot tell which of the two it was drawn with. Make them one override that states what holds wherever it is drawn (in on, every surface it lies on), or tell them apart by a value one of them sets.`;
  }
}

/** What the build's checks of what a reader is owed say of one element: where, and what fails. */
interface OwedFields extends Placed {
  /** The element: its module and export, and a recipe's row. */
  readonly element: string;
  /** The cell of conditions, and the theme, where it fails. */
  readonly branch: string;
  /** What fails, and what answers it. */
  readonly issue: string;
}

/** An animation that can flash more than three times in one second (WCAG 2.2 2.3.1). */
export class Flashes extends Data.TaggedError("Flashes")<OwedFields> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.element}, ${this.branch}: ${this.issue}`;
  }
}

/** A text size that zoom up to 500% does not bring to twice its size (WCAG 2.2 1.4.4). */
export class Unzoomable extends Data.TaggedError("Unzoomable")<OwedFields> {
  override get message(): string {
    return shownToken(this.sentence);
  }

  private get sentence(): string {
    return `${this.element}, ${this.branch}: ${this.issue}`;
  }
}

export class ContainerCapability extends Data.TaggedError("ContainerCapability")<
  Placed & {
    readonly element: string;
    readonly query: string;
    readonly required: string;
    readonly mark: string;
  }
> {
  override get message() {
    if (this.required === "generated name")
      return `${this.element} queries ${this.query}, but containerName overrides the name of ${this.mark}. Remove containerName from the marked container.`;

    return `${this.element} queries ${this.query} when no known drawing of ${this.mark} supports it. Set containerType to ${this.required} wherever the query runs.`;
  }
}

/** Every refusal of a build, by tag, with the code a diagnostic prints. */
export const codes = {
  InvalidValue: "SC001",
  Unreachable: "SC002",
  SelfReference: "SC003",
  Clash: "SC004",
  Ambiguous: "SC005",
  TooManyRows: "SC006",
  Exposed: "SC007",
  ModuleThrew: "SC101",
  MixedExport: "SC102",
  BuildOnlyImport: "SC103",
  AuthoringInBundle: "SC104",
  NotScanned: "SC105",
  NamesMissing: "SC106",
  NameTaken: "SC107",
  ManifestInvalid: "SC108",
  LibraryNotListed: "SC109",
  LookAsText: "SC110",
  NotKept: "SC111",
  LowContrast: "SC112",
  Unstated: "SC113",
  Unresolved: "SC114",
  SurfaceMisdrawn: "SC115",
  Flashes: "SC117",
  Unzoomable: "SC118",
  SchemeUndrawn: "SC121",
  FocusUnseen: "SC122",
  DuplicateSurface: "SC123",
  DuplicateGroup: "SC124",
  DuplicateKey: "SC125",
  OverridesAlike: "SC126",
  ContainerCapability: "SC127",
} as const;

/** What a style module throws when it runs. */
export type Thrown =
  | InvalidValue
  | Unreachable
  | SelfReference
  | Clash
  | Ambiguous
  | TooManyRows
  | Exposed;

/** What a build refuses. */
export type Refusal =
  | Thrown
  | ModuleThrew
  | MixedExport
  | BuildOnlyImport
  | AuthoringInBundle
  | NotScanned
  | NamesMissing
  | NameTaken
  | ManifestInvalid
  | LibraryNotListed
  | LookAsText
  | NotKept
  | DuplicateSurface
  | DuplicateGroup
  | DuplicateKey
  | OverridesAlike
  | Contrasted
  | Owed;

/** What the build's check of contrast refuses. */
export type Contrasted =
  | LowContrast
  | Unstated
  | Unresolved
  | SurfaceMisdrawn
  | SchemeUndrawn
  | FocusUnseen;

/** What the build's checks of what a reader is owed refuse, beside contrast. */
export type Owed = Flashes | Unzoomable | ContainerCapability;

/** A refusal as a tool prints it: a code, where, and the refusal's own sentence. */
export interface Diagnostic {
  readonly code: string;
  readonly tag: keyof typeof codes;
  readonly message: string;
  /** The file, when the refusal is about one place in one. */
  readonly file: string | undefined;
  readonly line: number | undefined;
  readonly column: number | undefined;
}

/** `Button.css.ts:12:3 SC001 InvalidValue: color: "#zz" is not taken. ...` */
export const printed = (diagnostic: Diagnostic): string => {
  const place =
    diagnostic.file === undefined
      ? ""
      : `${diagnostic.file}${diagnostic.line === undefined ? "" : `:${diagnostic.line}:${diagnostic.column ?? 1}`} `;

  return `${place}${diagnostic.code} ${diagnostic.tag}: ${diagnostic.message}`;
};
