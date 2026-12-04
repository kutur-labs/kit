// What a style module refuses when it runs. Each is thrown where the value is made, so the stack
// is the style module's, and it is the same error in Node, in Vitest and in a build.

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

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
    return `${this.where}: ${this.value} is not taken. ${this.takes}`;
  }
}

/** A declaration that can never draw. */
export class Unreachable extends Data.TaggedError("Unreachable")<{
  readonly key: string;
  readonly reason: string;
}> {
  override get message(): string {
    return `${this.key} never draws: ${this.reason}`;
  }
}

/** A theme whose value reads the property it sets. */
export class SelfReference extends Data.TaggedError("SelfReference")<{ readonly token: string }> {
  override get message(): string {
    return `A theme sets ${this.token} to a value that reads ${this.token}. A custom property that reads itself has no value.`;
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
}> {
  override get message(): string {
    return `Two contents are named ${this.named}: ${this.first} and ${this.second}. ${
      this.hashed === true
        ? "The name is a hash of the content, and these two hash alike: change either one, by any detail."
        : "Rename one of them."
    }`;
  }
}

/** What a message shows of the value that was refused. */
export const shown = (cause: unknown): string => {
  if (Predicate.isString(cause)) return JSON.stringify(cause);

  if (Predicate.isFunction(cause)) return "a function";

  return Predicate.isObject(cause)
    ? `an object with the keys ${Object.keys(cause).join(", ")}`
    : String(cause);
};

// What a build refuses besides. These are made by the compiler, the plugin and the CLI, never by
// a style module, so a bundle that holds `Style` alone holds none of them.

/** A style module, or a module it imports, threw when it ran. */
export class ModuleThrew extends Data.TaggedError("ModuleThrew")<{
  /** The style module that was asked for. */
  readonly module: string;
  /** What was thrown, as text. */
  readonly thrown: string;
  /** Where it was thrown, as `file:line:column`, when the stack says. */
  readonly at: string;
}> {
  override get message(): string {
    return `${this.module} threw when it ran${this.at === "" ? "" : ` at ${this.at}`}: ${this.thrown}. A style module runs at build time, in Node: it reads no browser global and nothing a page computes.`;
  }
}

/** An export that holds both a compiled value and a build-time one. */
export class MixedExport extends Data.TaggedError("MixedExport")<{
  readonly module: string;
  /** The export's name. */
  readonly exported: string;
  /** A member a compiled module keeps: a look, a part, a dynamic property, data. */
  readonly compiled: string;
  /** A member that exists while styles are built alone: a token, a value, a function. */
  readonly buildTime: string;
}> {
  override get message(): string {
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
  /** The line of the import in the importer, counted from one. */
  readonly line?: number | undefined;
}> {
  override get message(): string {
    if (this.imported === "*") {
      return `${this.importer} imports ${this.module} as a namespace. A compiled style module holds its looks, parts and data alone, so import them by name.`;
    }

    return this.found === undefined
      ? `${this.importer} imports ${this.imported} from ${this.module}, which exports no such name.`
      : `${this.importer} imports ${this.imported} from ${this.module}. ${this.imported} is ${this.found}, which exists while styles are built: a compiled style module keeps looks, parts, dynamic properties and plain data. Read it in a style module, and export what is made of it.`;
  }
}

/** A module that is no style module imports an authoring module as a value. */
export class AuthoringInBundle extends Data.TaggedError("AuthoringInBundle")<{
  readonly importer: string;
  /** The authoring module: `Look`, `Token`, `Css`, `Cond` or `Part`. */
  readonly authoring: string;
  /** The importer is a package's module, not the app's. */
  readonly dependency?: boolean;
  readonly line?: number | undefined;
}> {
  override get message(): string {
    return this.dependency === true
      ? `${this.importer} imports ${this.authoring}: its package makes looks when it runs. List the package in the plugin's libraries option, so its style modules are compiled with the app's.`
      : `${this.importer} imports ${this.authoring}. Looks are made in style modules (*.css.ts): move the call to one and import what it exports. A module that makes looks for tests alone is named by the plugin's authoring option. (import type is fine.)`;
  }
}

/** A style module first met after the build named its classes. */
export class NotScanned extends Data.TaggedError("NotScanned")<{ readonly module: string }> {
  override get message(): string {
    return `${this.module} was not reached from an entry before classes were named: the module that imports it is one the scan could not read, or is written by another plugin. Add it to the plugin's always option.`;
  }
}

/** A build with short names that cannot know the names its stylesheet has. */
export class NamesMissing extends Data.TaggedError("NamesMissing")<{
  /** What has no name: the build, or one class, fact or property of it. */
  readonly missing: string;
}> {
  override get message(): string {
    return `${this.missing} has no short name from the build that wrote the stylesheet. Build both with vite build --app, pass names.from the client build's .vite/strict-css.json, or set names: "hash".`;
  }
}

/** A short class that another stylesheet of the build has a rule for. */
export class NameTaken extends Data.TaggedError("NameTaken")<{
  readonly className: string;
  readonly file: string;
}> {
  override get message(): string {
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
    return `${this.module}: ${this.exported} is text that holds the class ${this.className}, and is no look: a build would not name it again, and nothing would merge it. Join looks with Look.all.`;
  }
}

/** A library's manifest that this package cannot read. */
export class ManifestInvalid extends Data.TaggedError("ManifestInvalid")<{
  readonly file: string;
  readonly issue: string;
}> {
  override get message(): string {
    return `${this.file} is no manifest this package reads: ${this.issue}. Build the library again with strict-css build.`;
  }
}

/** Every refusal of a build, by tag, with the code a diagnostic prints. */
export const codes = {
  InvalidValue: "SC001",
  Unreachable: "SC002",
  SelfReference: "SC003",
  Clash: "SC004",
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
} as const;

/** What a style module throws when it runs. */
export type Thrown = InvalidValue | Unreachable | SelfReference | Clash;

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
  | LookAsText;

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
