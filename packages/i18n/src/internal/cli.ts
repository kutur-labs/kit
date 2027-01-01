// The command line: catalogs checked and carried to translators and back.
//
//   kit-i18n check catalog.ts          every message of every locale against its plural rules, its
//                                      params and slots and MessageFormat 2
//   kit-i18n export catalog.ts --locale pl --out pl.mf2
//                                      one locale as a file or, with no --out, on the output
//   kit-i18n import catalog.ts --locale pl --from pl.mf2
//                                      check a translated file and name the messages it changes
//
// A catalog is TypeScript that its author owns, so an import reports and writes nothing.

import type * as Param from "../Param.ts";
import type * as Slot from "../Slot.ts";

import { pathToFileURL } from "node:url";

import * as Arr from "effect/Array";
import * as Argument from "effect/cli/Argument";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";

import * as Catalog from "../Catalog.ts";
import { CatalogDefinitionError, MessageFormatError } from "../I18nError.ts";
import { exportCatalog, inspectImport, parseMessage, serializeMessage } from "../MessageFormat.ts";
import {
  type AstNode,
  collectReferencedParams,
  collectReferencedSlots,
  mergeAdjacentText,
  validateAst,
} from "./ast.ts";
import { canonicalJson } from "./fingerprint.ts";

/** What the command was given and cannot use. Its message is for the one who ran it. */
export class CommandRefused extends Data.TaggedError("CommandRefused")<{
  readonly reason: string;
}> {
  override get message(): string {
    return this.reason;
  }
}

type Known = CommandRefused | MessageFormatError | TaggedReasonError;

interface TaggedReasonError {
  readonly _tag: string;
  readonly reason: string;
  readonly catalog?: string | undefined;
  readonly key?: string | undefined;
  readonly locale?: string | undefined;
}

const isTaggedReasonError = (value: unknown, tag: string): value is TaggedReasonError =>
  Predicate.isTagged(value, tag) &&
  Predicate.hasProperty(value, "reason") &&
  Predicate.isString(value.reason);

const isKnown = (error: unknown): error is Known =>
  error instanceof CommandRefused ||
  error instanceof MessageFormatError ||
  isTaggedReasonError(error, "I18nMessageFormatError");

const failed = Effect.sync(() => {
  process.exitCode = 1;
});

interface Origin {
  readonly catalog?: string | undefined;
  readonly key?: string | undefined;
  readonly locale?: string | undefined;
}

// "thing-page.title (pl)"
const originText = ({ catalog, key, locale }: Origin): string => {
  const name = [catalog, key].filter((part) => part !== undefined && part !== "").join(".");

  return [name, locale === undefined ? "" : `(${locale})`].filter((part) => part !== "").join(" ");
};

const reasonText = (error: Origin & { readonly reason: string }): string => {
  const origin = originText(error);

  return origin === "" ? error.reason : `${origin}: ${error.reason}`;
};

const errorText = (error: Known): string =>
  error instanceof CommandRefused ? error.message : reasonText(error);

/** Prints a refusal as one line and ends the process with 1. Any other failure is left as it is. */
export const reported = <E, R>(
  run: Effect.Effect<void, E | Known, R>,
): Effect.Effect<void, Exclude<E, Known>, R> =>
  Effect.catchIf(
    run,
    (error): error is Known => isKnown(error),
    (error) => Effect.andThen(Console.error(`kit-i18n: ${errorText(error)}`), failed),
  );

const countText = (count: number, one: string): string =>
  `${count} ${one}${count === 1 ? "" : "s"}`;

// Catalogs of a module

type Message = Catalog.MessageBase<string>;

type CliCatalog = Catalog.Catalog<string, Readonly<Record<string, Message>>>;

interface Meta {
  readonly id: string;
  readonly locales: ReadonlyArray<string>;
  readonly defaultLocale: string;
  readonly entries: Readonly<Record<string, Message>>;
}

interface Loaded {
  /** As it was given. */
  readonly file: string;
  readonly catalog: CliCatalog;
  readonly meta: Meta;
}

const thrownText = (cause: unknown): string => {
  if (
    cause instanceof CatalogDefinitionError ||
    isTaggedReasonError(cause, "I18nCatalogDefinitionError")
  ) {
    return reasonText(cause);
  }

  return Predicate.isError(cause) ? cause.message : String(cause);
};

const catalogsOf = Effect.fnUntraced(function* (file: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const resolved = path.resolve(file);

  yield* Effect.mapError(
    Effect.filterOrFail(fs.stat(resolved), (info) => info.type === "File"),
    () => new CommandRefused({ reason: `${file} is no file.` }),
  );

  const catalogs = yield* Effect.tryPromise({
    try: async () => {
      const module: unknown = await import(pathToFileURL(resolved).href);

      const values: ReadonlyArray<unknown> = Predicate.isObjectKeyword(module)
        ? Object.values(module)
        : [];

      // One catalog may have two names in a module, such as its own and `default`.
      return [...new Set(values)].filter(Catalog.isCatalog);
    },
    catch: (cause) => new CommandRefused({ reason: `${file} does not load. ${thrownText(cause)}` }),
  });

  return yield* catalogs.length === 0
    ? new CommandRefused({ reason: `${file} exports no catalog.` })
    : Effect.succeed(
        catalogs.map((catalog): Loaded => {
          // SAFETY: Catalog.isCatalog verified runtime metadata shape; commands check locale membership.
          const typed = catalog as CliCatalog;

          return { file, catalog: typed, meta: Catalog.metaOf(typed) };
        }),
      );
});

// Whether `whole` was assembled from `base`, a catalog of the default locale alone. Both have one
// id and the assembled one holds the very messages of its base.
const isBaseOf = (base: Meta, whole: Meta): boolean => {
  const keys = Object.keys(base.entries);

  return (
    base.id === whole.id &&
    base.locales.length < whole.locales.length &&
    keys.length === Object.keys(whole.entries).length &&
    keys.every((key) => {
      const ast = base.entries[key]?.asts[base.defaultLocale];

      return ast !== undefined && ast === whole.entries[key]?.asts[base.defaultLocale];
    })
  );
};

// Each catalog once, without the bases of the assembled ones.
const wholeCatalogs = (loaded: ReadonlyArray<Loaded>): ReadonlyArray<Loaded> => {
  const once = [...new Map(loaded.map((entry) => [entry.catalog, entry])).values()];

  return once.filter(({ meta }) => !once.some((other) => isBaseOf(meta, other.meta)));
};

const duplicatesOf = (loaded: ReadonlyArray<Loaded>): ReadonlyArray<string> =>
  Object.entries(Arr.groupBy(loaded, ({ meta }) => meta.id)).flatMap(([id, same]) =>
    same.length === 1
      ? []
      : [
          `${id}: the id belongs to ${same.length} catalogs, in ${[...new Set(same.map(({ file }) => file))].join(" and ")}.`,
        ],
  );

// check

const Node = Data.taggedEnum<AstNode>();

type Cases = Readonly<Record<string, ReadonlyArray<AstNode>>>;

const joinedCases = (cases: Cases): Cases =>
  Object.fromEntries(Object.entries(cases).map(([key, body]) => [key, joined(body)]));

const joinedNode: (node: AstNode) => AstNode = Node.$match({
  Text: (node): AstNode => node,
  Param: (node): AstNode => node,
  SlotNode: (node): AstNode => node,
  SlotText: (node): AstNode => ({ ...node, body: joined(node.body) }),
  SlotWrap: (node): AstNode => ({ ...node, body: joined(node.body) }),
  Plural: (node): AstNode => ({ ...node, cases: joinedCases(node.cases) }),
  Select: (node): AstNode => ({ ...node, cases: joinedCases(node.cases) }),
  Match: (node): AstNode => ({
    ...node,
    cases: node.cases.map(({ body, keys }) => ({ keys, body: joined(body) })),
  }),
});

// How a message's text is split into nodes means nothing. A parse joins it.
const joined = (nodes: ReadonlyArray<AstNode>): ReadonlyArray<AstNode> =>
  mergeAdjacentText(nodes).map(joinedNode);

const isSameMessage = (a: ReadonlyArray<AstNode>, b: ReadonlyArray<AstNode>): boolean =>
  canonicalJson(joined(a)) === canonicalJson(joined(b));

// What is wrong with one message in one locale, if anything.
const messageProblem = Effect.fnUntraced(function* (
  catalog: string,
  key: string,
  locale: string,
  message: Message,
) {
  const ast = Object.hasOwn(message.asts, locale) ? message.asts[locale] : undefined;
  const origin = { catalog, key, locale };

  if (ast === undefined) {
    return Option.some(reasonText({ ...origin, reason: "The message has no text." }));
  }

  const { params, slots } = message;
  const invalid = validateAst(ast, { ...origin, params, slots });

  if (invalid !== undefined) return Option.some(reasonText(invalid));

  const spec = { params, slots, catalog, key };
  const read = yield* Effect.result(parseMessage(serializeMessage(ast, spec), spec, locale));

  return Result.match(read, {
    onFailure: ({ reason }) =>
      Option.some(reasonText({ ...origin, reason: `MessageFormat 2 cannot hold it: ${reason}` })),
    onSuccess: (back) =>
      isSameMessage(ast, back)
        ? Option.none<string>()
        : Option.some(
            reasonText({
              ...origin,
              reason: "It comes back from MessageFormat 2 as another message.",
            }),
          ),
  });
});

// The params and slots of a message that no locale uses.
const unusedOf = (catalog: string, key: string, message: Message): ReadonlyArray<string> => {
  const asts = Object.values(message.asts);
  const params = new Set(asts.flatMap((ast) => [...collectReferencedParams(ast)]));
  const slots = new Set(asts.flatMap((ast) => [...collectReferencedSlots(ast)]));

  const unused = (
    kind: string,
    declared: Param.ParamMap | Slot.SlotMap,
    used: ReadonlySet<string>,
  ) =>
    Object.keys(declared).flatMap((name) =>
      used.has(name)
        ? []
        : [reasonText({ catalog, key, reason: `No locale uses the ${kind} "${name}".` })],
    );

  return [...unused("param", message.params, params), ...unused("slot", message.slots, slots)];
};

const catalogProblems = ({ meta: { entries, id, locales } }: Loaded) => {
  const places = Object.entries(entries).flatMap(([key, message]) =>
    locales.map((locale) => [key, locale, message] as const),
  );

  return Effect.map(
    Effect.forEach(places, ([key, locale, message]) => messageProblem(id, key, locale, message)),
    Arr.getSomes,
  );
};

const printLines = (lines: ReadonlyArray<string>): Effect.Effect<void> =>
  Effect.forEach(lines, (line) => Console.error(`kit-i18n: ${line}`), { discard: true });

const check = Command.make(
  "check",
  {
    files: Argument.String("files").pipe(
      Argument.withDescription("Modules that export catalogs, as TypeScript or JavaScript"),
      Argument.variadic({ min: 1 }),
    ),
    allowUnused: Flag.Boolean("allow-unused").pipe(
      Flag.withDescription("Report params and slots that no locale uses without failing on them"),
      Flag.withDefault(false),
    ),
  },
  Effect.fnUntraced(function* ({ allowUnused, files }) {
    const loaded = wholeCatalogs((yield* Effect.forEach(files, catalogsOf)).flat());
    const wrong = (yield* Effect.forEach(loaded, catalogProblems)).flat();

    const unused = loaded.flatMap(({ meta: { entries, id } }) =>
      Object.entries(entries).flatMap(([key, message]) => unusedOf(id, key, message)),
    );

    const problems = [...duplicatesOf(loaded), ...wrong];
    const refused = problems.length + (allowUnused ? 0 : unused.length);

    const messages = loaded.reduce(
      (count, { meta }) => count + Object.keys(meta.entries).length,
      0,
    );

    const checked = `${countText(loaded.length, "catalog")}, ${countText(messages, "message")}`;

    yield* printLines([...problems, ...unused]);

    return yield* refused === 0
      ? Console.log(`kit-i18n: ${checked}, nothing refused`)
      : Effect.andThen(
          Console.error(`kit-i18n: ${checked}, ${countText(refused, "problem")}`),
          failed,
        );
  }),
).pipe(
  Command.withDescription(
    "Check every message in every locale and its way through MessageFormat 2",
  ),
);

// export and import

const file = Argument.String("file").pipe(
  Argument.withDescription("A module that exports a catalog, as TypeScript or JavaScript"),
);

const locale = Flag.String("locale").pipe(Flag.withDescription("One of the catalog's locales"));

const format = Flag.Literals("format", ["mf2", "json"]).pipe(
  Flag.withDescription("The file's format: mf2 (the default) or json"),
  Flag.withDefault<"mf2" | "json">("mf2"),
);

const catalogId = Flag.String("catalog").pipe(
  Flag.withDescription("The catalog's id, where the module exports more than one"),
  Flag.optional,
);

// The catalog a command is about, once it is sure to have the locale.
const choose = (
  from: string,
  loaded: ReadonlyArray<Loaded>,
  id: Option.Option<string>,
  wanted: string,
): Result.Result<Loaded, CommandRefused> => {
  const refuse = (reason: string) => Result.fail(new CommandRefused({ reason }));
  const ids = loaded.map(({ meta }) => meta.id).join(", ");

  const named = Option.match(id, {
    onNone: () => loaded,
    onSome: (name) => loaded.filter(({ meta }) => meta.id === name),
  });

  const [only, ...others] = named;

  if (only === undefined) {
    return refuse(`${from} has no catalog "${Option.getOrElse(id, () => "")}". It has ${ids}.`);
  }

  if (others.length > 0) {
    return refuse(
      Option.isNone(id)
        ? `${from} exports ${loaded.length} catalogs. Choose one with --catalog: ${ids}.`
        : `${from} exports ${named.length} catalogs with the id "${id.value}".`,
    );
  }

  const { id: name, locales } = only.meta;

  return locales.includes(wanted)
    ? Result.succeed(only)
    : refuse(`${name} has no locale "${wanted}". It has ${locales.join(", ")}.`);
};

const chosen = (from: string, id: Option.Option<string>, wanted: string) =>
  Effect.flatMap(catalogsOf(from), (loaded) =>
    Effect.fromResult(choose(from, wholeCatalogs(loaded), id, wanted)),
  );

const exported = Command.make(
  "export",
  {
    file,
    locale,
    format,
    catalog: catalogId,
    out: Flag.String("out").pipe(
      Flag.withDescription("The file to write. The output, with no --out"),
      Flag.optional,
    ),
  },
  Effect.fnUntraced(function* (given) {
    const fs = yield* FileSystem.FileSystem;
    const { catalog } = yield* chosen(given.file, given.catalog, given.locale);

    const text = yield* Effect.try({
      try: () => exportCatalog(catalog, { locale: given.locale, format: given.format }),
      catch: (cause) =>
        cause instanceof MessageFormatError
          ? cause
          : new CommandRefused({ reason: thrownText(cause) }),
    });

    return yield* Option.match(given.out, {
      // `log` ends the last line itself.
      onNone: () => Console.log(text.replace(/\n$/, "")),
      onSome: (out) =>
        Effect.mapError(
          fs.writeFileString(out, text),
          ({ message }) => new CommandRefused({ reason: `${out} is not written. ${message}` }),
        ),
    });
  }),
).pipe(Command.withDescription("Write one locale of a catalog as a file for translators"));

const importErrorText = (from: string, error: MessageFormatError): string => {
  const position = [from, error.line, error.column].filter((part) => part !== undefined).join(":");

  return `${position}: ${reasonText(error)}`;
};

const changedKeys = (
  { entries }: Meta,
  wanted: string,
  messages: Readonly<Record<string, ReadonlyArray<AstNode>>>,
): ReadonlyArray<string> =>
  Object.entries(messages).flatMap(([key, ast]) =>
    isSameMessage(ast, entries[key]?.asts[wanted] ?? []) ? [] : [key],
  );

const imported = Command.make(
  "import",
  {
    file,
    locale,
    format,
    catalog: catalogId,
    from: Flag.String("from").pipe(Flag.withDescription("The translated file")),
    checkOnly: Flag.Boolean("check-only").pipe(
      Flag.withDescription("Leave out the messages that differ from the catalog's"),
      Flag.withDefault(false),
    ),
  },
  Effect.fnUntraced(function* (given) {
    const fs = yield* FileSystem.FileSystem;
    const { catalog, meta } = yield* chosen(given.file, given.catalog, given.locale);

    const text = yield* Effect.mapError(
      fs.readFileString(given.from),
      ({ message }) => new CommandRefused({ reason: `${given.from} is not read. ${message}` }),
    );

    const { errors, messages } = yield* Effect.mapError(
      inspectImport(catalog, given.locale, text, { format: given.format }),
      (error) => new CommandRefused({ reason: importErrorText(given.from, error) }),
    );

    const valid = Object.keys(messages).length;
    const summary = `kit-i18n: ${given.from}: ${countText(valid, "valid message")}, ${countText(errors.length, "error")}`;

    yield* printLines(errors.map((error) => importErrorText(given.from, error)));

    const changed = given.checkOnly ? [] : changedKeys(meta, given.locale, messages);

    return yield* errors.length > 0
      ? Effect.andThen(Console.error(summary), failed)
      : Effect.forEach(
          [summary, ...changed.map((key) => `kit-i18n: ${key} differs from the catalog`)],
          (line) => Console.log(line),
          { discard: true },
        );
  }),
).pipe(
  Command.withDescription(
    "Check a translated file against its catalog and name the messages that differ",
  ),
);

/** The `kit-i18n` command. */
export const command = Command.make("kit-i18n").pipe(
  Command.withDescription("Check @kutur-kit/i18n catalogs and carry them to translators and back"),
  Command.withSubcommands([check, exported, imported]),
);
