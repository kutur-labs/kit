// Message ASTs to Unicode MessageFormat 2 and back, one message or a whole catalog at a time.
//
// A flat message is standard MF2. MF2 has no selector inside a pattern, so a selector beside other
// nodes, in a branch or in a slot is written as a complex message in its own braces:
//
//   few {{Masz {{.input {$n :number select=plural} .match $n one {{...}} * {{...}}}} w koszyku}}
//
// A `{{` cannot occur in a standard pattern, so the extension never changes what standard text means.

import type * as Param from "./Param.ts";
import type * as Slot from "./Slot.ts";

import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import * as Catalog from "./Catalog.ts";
import { MessageFormatError } from "./I18nError.ts";
import {
  type AstNode,
  collectReferencedParams,
  isPrunedAst,
  type MatchCase,
  type MatchNode,
  type MatchSelector,
  mergeAdjacentText,
  type PluralNode,
  type SelectNode,
  validateAst,
} from "./internal/ast.ts";
import {
  isExactMatchKey,
  isPluralCategory,
  parseExactMatchValue,
  type PluralKind,
  pluralCategoriesOf,
} from "./internal/cldr-plurals.ts";
import { canonicalizeLocaleTag } from "./Locale.ts";

/** What a message may refer to and where it is from, for its errors. */
export interface MessageFormatSpec {
  readonly params?: Param.ParamMap | undefined;
  readonly slots?: Slot.SlotMap | undefined;
  readonly catalog?: string | undefined;
  readonly key?: string | undefined;
}

type Nodes = ReadonlyArray<AstNode>;

type SelectorNode = PluralNode | SelectNode | MatchNode;

const Node = Data.taggedEnum<AstNode>();

const isText = Node.$is("Text");

const isPlural = Node.$is("Plural");

const isSelect = Node.$is("Select");

const isMatch = Node.$is("Match");

const isSelector = (node: AstNode): node is SelectorNode =>
  isPlural(node) || isSelect(node) || isMatch(node);

// The characters MF2 calls `s` and `bidi`, which separate tokens and mean nothing.
const blank = /[\t\n\r \u3000\u061C\u200E\u200F\u2066-\u2069]*/y;

// MF2's `name-start` and `name-char` subset accepted for bare identifiers ($param, #slot, :fn).
const mf2Name = /[\p{L}_][\p{L}\p{M}\p{N}_.-]*/uy;

const plainText = /[^\\{}]+/y;

const keyword = /\.[a-z]*/y;

// A name every MF2 version reads bare.
const bareName = /^[\p{L}_][\p{L}\p{M}\p{N}_.-]*$/u;

const bareNumber = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;

const own = <A>(record: Readonly<Record<string, A>> | undefined, key: string): A | undefined =>
  record !== undefined && Object.hasOwn(record, key) ? record[key] : undefined;

// Serializer

const quoted = (value: string): string => `|${value.replace(/[\\|]/g, "\\$&")}|`;

const nameText = (name: string): string => {
  if (!bareName.test(name)) {
    throw new MessageFormatError({ reason: `Invalid MessageFormat 2 identifier "${name}".` });
  }

  return name;
};

const optionText = (value: string): string =>
  bareName.test(value) || bareNumber.test(value) ? value : quoted(value);

// MF2's function for each kind. A `kit:` function takes options that MF2's own does not.
const functions: Readonly<Record<Param.ParamKind, string>> = {
  string: "string",
  integer: "integer",
  number: "number",
  percent: "percent",
  currency: "currency",
  dynamicCurrency: "currency",
  unit: "unit",
  date: "kit:datetime",
  zonedDate: "kit:datetime",
  relativeTime: "kit:relativeTime",
  dynamicRelativeTime: "kit:relativeTime",
  list: "kit:list",
  displayName: "kit:displayName",
  enum: "string",
  redacted: "string",
};

// Options the function's name already says or that are the renderer's and not the text's.
const impliedOptions: ReadonlySet<string> = new Set(["style", "bidiIsolate"]);

const isOptionValue = Predicate.some([Predicate.isString, Predicate.isNumber, Predicate.isBoolean]);

const sortedEntries = <A>(record: Readonly<Record<string, A>>): ReadonlyArray<[string, A]> =>
  Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1));

const optionsOf = (param: Param.AnyParamDef): ReadonlyMap<string, string> =>
  new Map(
    sortedEntries(param.options).flatMap(([name, value]) =>
      isOptionValue(value) ? [[name, String(value)] as const] : [],
    ),
  );

const formatDeclaration = (name: string, param: Param.AnyParamDef): string => {
  const isImplied = (option: string): boolean =>
    impliedOptions.has(option) || (param.kind === "integer" && option === "maximumFractionDigits");

  const options = [...optionsOf(param)]
    .flatMap(([option, value]) => (isImplied(option) ? [] : [` ${option}=${optionText(value)}`]))
    .join("");

  return `.input {$${nameText(name)} :${functions[param.kind]}${options}}`;
};

// The bodies directly below a node.
const bodiesOf: (node: AstNode) => ReadonlyArray<Nodes> = Node.$match({
  Text: () => [],
  Param: () => [],
  SlotNode: () => [],
  SlotText: ({ body }) => [body],
  SlotWrap: ({ body }) => [body],
  Plural: ({ cases }) => Object.values(cases),
  Select: ({ cases }) => Object.values(cases),
  Match: ({ cases }) => cases.map(({ body }) => body),
});

const isParam = Node.$is("Param");

const formattedParams = (nodes: Nodes): ReadonlyArray<string> =>
  nodes.flatMap((node) => (isParam(node) ? [node.name] : bodiesOf(node).flatMap(formattedParams)));

// The formatting is the catalog's. It is written for the translator and their tools. The
// parser refuses one that was changed.
const formatDeclarations = (
  nodes: Nodes,
  spec: MessageFormatSpec,
  selected: ReadonlySet<string>,
): ReadonlyArray<string> =>
  [...new Set(formattedParams(nodes))]
    .filter((name) => !selected.has(name))
    .sort()
    .flatMap((name) => {
      const param = own(spec.params, name);

      return param === undefined ? [] : [formatDeclaration(name, param)];
    });

const selectorFunction = (kind: MatchSelector["kind"]): string =>
  kind === "select" ? ":string" : `:number select=${kind === "cardinal" ? "plural" : "ordinal"}`;

interface Selectors {
  readonly declarations: ReadonlyArray<string>;
  /** The variables of `.match`, in order. */
  readonly variables: ReadonlyArray<string>;
}

const freeAlias = (param: string, kind: string, taken: ReadonlySet<string>): string => {
  const base = `${param}_${kind}`;
  let alias = base;

  for (let count = 2; taken.has(alias); count += 1) alias = `${base}${count}`;

  return alias;
};

// MF2 declares a variable once, so a param matched both as a cardinal and as an ordinal has its
// second kind under a `.local` name.
const declareSelectors = (
  selectors: ReadonlyArray<MatchSelector>,
  attribute: string,
  names: ReadonlySet<string>,
): Selectors => {
  const taken = new Set(names);
  const first = new Map<string, MatchSelector["kind"]>();
  const aliases = new Map<string, string>();
  const declarations: Array<string> = [];

  const variables = selectors.map(({ kind, param }) => {
    const known = first.get(param);
    const annotated = `{$${nameText(param)} ${selectorFunction(kind)}${attribute}}`;

    if (known === undefined) {
      first.set(param, kind);
      declarations.push(`.input ${annotated}`);

      return param;
    }

    if (known === kind) return param;

    const existing = aliases.get(param);

    if (existing !== undefined) return existing;

    const alias = freeAlias(param, kind, taken);

    taken.add(alias);
    aliases.set(param, alias);
    declarations.push(`.local $${nameText(alias)} = ${annotated}`);

    return alias;
  });

  return { declarations, variables };
};

const numericKey = (key: string): string => (key.startsWith("=") ? key.slice(1) : key);

const literalKeyText = (key: string): string => (bareName.test(key) ? key : quoted(key));

const matchKeyText = (key: string, selector: MatchSelector | undefined): string => {
  if (key === "*") return key;

  return selector?.kind === "select" ? literalKeyText(key) : numericKey(key);
};

interface Variants {
  readonly selectors: ReadonlyArray<MatchSelector>;
  /** Marks a `Match` of one selector, which `.match` alone would read as a plural or a select. */
  readonly attribute: string;
  readonly cases: ReadonlyArray<readonly [keys: string, body: Nodes]>;
}

const Selector = Data.taggedEnum<SelectorNode>();

const variantsOf: (node: SelectorNode) => Variants = Selector.$match({
  Plural: ({ cases, kind, param }): Variants => ({
    selectors: [{ param, kind }],
    attribute: "",
    cases: Object.entries(cases).map(
      ([key, body]) => [key === "other" ? "*" : numericKey(key), body] as const,
    ),
  }),
  Select: ({ cases, param }): Variants => ({
    selectors: [{ param, kind: "select" }],
    attribute: "",
    // A select names every value, yet MF2 wants a `*` in every matcher. The empty one is never
    // reached and the parser drops it.
    cases: [
      ...Object.entries(cases).map(([key, body]) => [literalKeyText(key), body] as const),
      ["*", []],
    ],
  }),
  Match: ({ cases, selectors }): Variants => ({
    selectors,
    attribute: selectors.length === 1 ? " @match" : "",
    cases: cases.map(
      ({ body, keys }) =>
        [keys.map((key, index) => matchKeyText(key, selectors[index])).join(" "), body] as const,
    ),
  }),
});

const patternText = (nodes: Nodes, spec: MessageFormatSpec): string =>
  nodes.map((node) => nodeText(node, spec)).join("");

const selectorText = (
  node: SelectorNode,
  spec: MessageFormatSpec,
  place: "message" | "nested",
): string => {
  const { attribute, cases, selectors } = variantsOf(node);

  const { declarations, variables } = declareSelectors(
    selectors,
    attribute,
    new Set([...Object.keys(spec.params ?? {}), ...collectReferencedParams([node])]),
  );

  const formatted =
    place === "message"
      ? formatDeclarations([node], spec, new Set(selectors.map((selector) => selector.param)))
      : [];

  return [
    ...declarations,
    ...formatted,
    `.match ${variables.map((name) => `$${nameText(name)}`).join(" ")}`,
    ...cases.map(([keys, body]) => `${keys} {{${patternText(body, spec)}}}`),
  ].join(place === "message" ? "\n" : " ");
};

const slotText = (name: string, body: Nodes, spec: MessageFormatSpec): string =>
  `{#${nameText(name)}}${patternText(body, spec)}{/${nameText(name)}}`;

const nodeText = (node: AstNode, spec: MessageFormatSpec): string => {
  const nested = (selector: SelectorNode) => `{{${selectorText(selector, spec, "nested")}}}`;

  return Node.$match(node, {
    Text: ({ value }) => value.replace(/[\\{}]/g, "\\$&"),
    Param: ({ name }) => `{$${nameText(name)}}`,
    SlotNode: ({ name }) => `{#${nameText(name)} /}`,
    SlotText: ({ body, name }) => slotText(name, body, spec),
    SlotWrap: ({ body, name }) => slotText(name, body, spec),
    Plural: nested,
    Select: nested,
    Match: nested,
  });
};

/**
 * Writes a message as MessageFormat 2. {@link parseMessage} reads it back to the same nodes, with
 * adjacent text joined and empty text dropped.
 *
 * With `spec.params` a message that selects also declares how its other params are formatted.
 */
export const serializeMessage = (
  ast: ReadonlyArray<AstNode>,
  spec: MessageFormatSpec = {},
): string => {
  // A pruned translation holds no nodes, and would be written as the empty message.
  if (isPrunedAst(ast))
    throw messageError(spec, undefined, "Cannot serialize a pruned translation.");

  const [only, ...rest] = ast.filter((node) => !isText(node) || node.value !== "");

  if (only !== undefined && rest.length === 0 && isSelector(only)) {
    return selectorText(only, spec, "message");
  }

  const pattern = patternText(ast, spec);

  if (ast.some(isSelector)) {
    return [...formatDeclarations(ast, spec, new Set()), `{{${pattern}}}`].join("\n");
  }

  // A simple message may not start with a dot, which starts a declaration.
  return pattern.charAt(matchLength(blank, pattern, 0)) === "." ? `{{${pattern}}}` : pattern;
};

// Parser

// How much of `source` a sticky expression matches at `at`.
const matchLength = (expression: RegExp, source: string, at: number): number => {
  expression.lastIndex = at;

  return expression.exec(source)?.[0].length ?? 0;
};

interface Option {
  readonly name: string;
  readonly value: string;
  readonly at: number;
}

interface Annotation {
  /** `undefined` for a bare `{$name}`. */
  readonly name: string | undefined;
  readonly options: ReadonlyArray<Option>;
  readonly at: number;
}

interface Variable {
  readonly param: string;
  /** The plural rules its function selects by, if it has any. */
  readonly plural: PluralKind | undefined;
  /** Whether the declaration has the `@match` attribute. */
  readonly match: boolean;
}

interface Key {
  /** `undefined` for the catch-all `*`. */
  readonly value: string | undefined;
  readonly at: number;
}

interface Variant {
  readonly keys: ReadonlyArray<Key>;
  readonly body: Nodes;
  readonly at: number;
}

interface Chosen {
  readonly selector: MatchSelector;
  readonly match: boolean;
  /** An enum's values. */
  readonly values: ReadonlyArray<string>;
}

// What a pattern ends with and where that was opened: `{/slot}`, or `}}` with no slot.
interface End {
  readonly at: number;
  readonly slot: string | undefined;
}

interface Within {
  /** `undefined` for the end of the message. */
  readonly end: End | undefined;
  readonly textSlot: boolean;
}

const pluralKinds: ReadonlyMap<string, PluralKind> = new Map([
  ["cardinal", "cardinal"],
  // MF2's own name for it and its default.
  ["plural", "cardinal"],
  ["ordinal", "ordinal"],
]);

const listText = (values: ReadonlyArray<string>): string => values.join(", ");

const casesOf = (
  entries: ReadonlyArray<readonly [string, Nodes]>,
): Readonly<Record<string, Nodes>> => Object.freeze(Object.fromEntries(entries));

// MF2 literal tokens allow a wider character set than bare identifiers.
const literalChars = /(?:[\w+.-]|(?![\s\p{Bidi_Control}])[\u{A1}-\u{10FFFF}])+/uy;

const emptyDeclared: ReadonlyMap<string, Variable> = new Map();

class Parser {
  private static readonly MAX_DEPTH = 64;
  private readonly source: string;
  private readonly spec: MessageFormatSpec;
  private readonly locale: string;
  private at = 0;
  private depth = 0;

  constructor(source: string, spec: MessageFormatSpec, locale: string) {
    this.source = source;
    this.spec = spec;
    this.locale = locale;
  }

  message(): Nodes {
    this.skip();

    if (!this.sees("{{") && !this.sees(".")) {
      // The space before a simple message is a part of it.
      this.at = 0;

      return this.pattern({ end: undefined, textSlot: false }, emptyDeclared);
    }

    const nodes = this.complex(false, emptyDeclared);

    this.skip();

    if (this.at < this.source.length) {
      throw this.refuse(this.at, `Unexpected ${this.shown()} after the message.`);
    }

    return nodes;
  }

  refuse(at: number, reason: string): MessageFormatError {
    const before = this.source.slice(0, at);

    return messageError(this.spec, this.locale, reason, {
      line: before.split("\n").length,
      column: at - before.lastIndexOf("\n"),
    });
  }

  // Tokens

  private sees(text: string): boolean {
    return this.source.startsWith(text, this.at);
  }

  private shown(): string {
    const point = this.source.codePointAt(this.at);

    return point === undefined ? "end of message" : JSON.stringify(String.fromCodePoint(point));
  }

  private skip(): void {
    this.at += matchLength(blank, this.source, this.at);
  }

  private take(expression: RegExp): string {
    const start = this.at;

    this.at += matchLength(expression, this.source, start);

    return this.source.slice(start, this.at);
  }

  private expect(text: string, reason: string): void {
    if (!this.sees(text)) throw this.refuse(this.at, `${reason}, not ${this.shown()}.`);

    this.at += text.length;
  }

  private escaped(): string {
    const char = this.source.charAt(this.at + 1);

    if (char === "" || !"\\{}|".includes(char)) {
      throw this.refuse(this.at, String.raw`Invalid escape. Only \\, \{, \} and \| are escapes.`);
    }

    this.at += 2;

    return char;
  }

  private quotedLiteral(): string {
    const opened = this.at;
    let value = "";

    this.at += 1;

    while (!this.sees("|")) {
      if (this.at >= this.source.length) {
        throw this.refuse(opened, "Unclosed quoted literal. It ends with |.");
      }

      if (this.sees("\\")) {
        value += this.escaped();
      } else {
        value += this.source.charAt(this.at);
        this.at += 1;
      }
    }

    this.at += 1;

    return value;
  }

  private withDepth<A>(at: number, run: () => A): A {
    if (this.depth >= Parser.MAX_DEPTH) {
      throw this.refuse(at, "Message nesting is too deep.");
    }

    this.depth += 1;

    try {
      return run();
    } finally {
      this.depth -= 1;
    }
  }

  private literal(what: string): string {
    if (this.sees("|")) return this.quotedLiteral();

    const value = this.take(literalChars);

    if (value === "") throw this.refuse(this.at, `Expected ${what}, not ${this.shown()}.`);

    return value;
  }

  private name(what: string): string {
    const value = this.take(mf2Name);

    if (value === "") throw this.refuse(this.at, `Expected ${what}, not ${this.shown()}.`);

    return value;
  }

  private identifier(what: string): string {
    const name = this.name(what);

    if (!this.sees(":")) return name;

    this.at += 1;

    return `${name}:${this.name(what)}`;
  }

  // Placeholders

  private closePlaceholder(opened: number): void {
    this.skip();

    if (this.at >= this.source.length) throw this.refuse(opened, "Unclosed placeholder.");

    this.expect("}", "Expected } at the end of the placeholder");
  }

  private option(): Option {
    const at = this.at;
    const name = this.identifier("an option name");

    this.skip();
    this.expect("=", `Expected = after the option "${name}"`);
    this.skip();

    return { name, value: this.literal(`a literal value for the option "${name}"`), at };
  }

  private annotation(): Annotation {
    this.skip();

    const at = this.at;

    if (!this.sees(":")) return { name: undefined, options: [], at };

    this.at += 1;

    const name = this.identifier("a function name");
    const options: Array<Option> = [];

    for (this.skip(); this.at < this.source.length && !/[@/}]/.test(this.next()); this.skip()) {
      const option = this.option();

      if (options.some((known) => known.name === option.name)) {
        throw this.refuse(option.at, `The option "${option.name}" is given twice.`);
      }

      options.push(option);
    }

    return { name, options, at };
  }

  private next(): string {
    return this.source.charAt(this.at);
  }

  private attributes(): ReadonlySet<string> {
    const names = new Set<string>();

    for (this.skip(); this.sees("@"); this.skip()) {
      this.at += 1;
      names.add(this.identifier("an attribute name"));
      this.skip();

      if (this.sees("=")) {
        this.at += 1;
        this.skip();
        this.literal("an attribute value");
      }
    }

    return names;
  }

  // `{$name :function option=value @attribute}`, from its `{`.
  private variable(declared: ReadonlyMap<string, Variable> = emptyDeclared): Variable {
    const opened = this.at;

    this.expect("{", "Expected {$name}");
    this.skip();

    const at = this.at;

    this.expect("$", "Expected a $name");

    const name = this.name("a variable name");
    const bound = declared.get(name);
    const param = bound?.param ?? name;
    const def = this.param(param, at);
    const plural = this.formatting(param, def, this.annotation());
    const match = this.attributes().has("match");

    this.closePlaceholder(opened);

    return { param, plural: plural ?? bound?.plural, match: match || (bound?.match ?? false) };
  }

  private param(name: string, at: number): Param.AnyParamDef {
    const def = own(this.spec.params, name);

    if (def !== undefined) return def;

    const known = Object.keys(this.spec.params ?? {});

    throw this.refuse(
      at,
      `Unknown variable "$${name}". ${known.length === 0 ? "The message has none." : `The message has ${listText(known.map((param) => `$${param}`))}.`}`,
    );
  }

  // A param's formatting is declared in the catalog. A change to it here would be lost, so it is
  // refused. Gives the plural rules that the annotation selects by.
  private formatting(
    name: string,
    def: Param.AnyParamDef,
    annotation: Annotation,
  ): PluralKind | undefined {
    if (annotation.name === undefined) return undefined;

    const expected = functions[def.kind];

    if (annotation.name !== expected && !(def.numeric && annotation.name === "number")) {
      throw this.refuse(
        annotation.at,
        `"$${name}" is formatted by :${expected} in the catalog, not by :${annotation.name}.`,
      );
    }

    const given = optionsOf(def);

    const changed = annotation.options.find(
      (option) => option.name !== "select" && given.get(option.name) !== option.value,
    );

    if (changed !== undefined) {
      throw this.refuse(
        changed.at,
        `The option ${changed.name}=${changed.value} of "$${name}" is not the catalog's. Change formatting in the catalog.`,
      );
    }

    const select = annotation.options.find((option) => option.name === "select");

    if (select !== undefined) return this.pluralKind(name, def, select);

    // `:number` and `:integer` select by cardinal rules unless told otherwise.
    return def.numeric && ["number", "integer"].includes(annotation.name) ? "cardinal" : undefined;
  }

  private pluralKind(name: string, def: Param.AnyParamDef, select: Option): PluralKind {
    const kind = pluralKinds.get(select.value);

    if (kind === undefined) {
      throw this.refuse(
        select.at,
        `Invalid select=${select.value}. Use select=cardinal or select=ordinal.`,
      );
    }

    if (!def.numeric) {
      throw this.refuse(select.at, `"$${name}" is not numeric and has no plural forms.`);
    }

    return kind;
  }

  // Patterns

  private pattern(within: Within, declared: ReadonlyMap<string, Variable>): Nodes {
    const nodes: Array<AstNode> = [];

    while (!this.ended(within.end)) nodes.push(this.part(within, declared));

    return mergeAdjacentText(nodes);
  }

  // Whether the pattern ends here. Goes past what ends it.
  private ended(end: End | undefined): boolean {
    if (this.at >= this.source.length) {
      if (end === undefined) return true;

      throw this.unclosed(end);
    }

    if (this.sees("}}") && end !== undefined) {
      if (end.slot !== undefined) throw this.unclosed(end);

      this.at += 2;

      return true;
    }

    return this.closes(end?.slot);
  }

  private unclosed({ at, slot }: End): MessageFormatError {
    return this.refuse(
      at,
      slot === undefined
        ? "Unclosed {{. It ends with }}."
        : `Unclosed slot {#${slot}}. It ends with {/${slot}}.`,
    );
  }

  // Reads a `{/name}`, if one is here.
  private closes(slot: string | undefined): boolean {
    const opened = this.at;

    if (!this.sees("{")) return false;

    this.at += 1;
    this.skip();

    if (!this.sees("/")) {
      this.at = opened;

      return false;
    }

    this.at += 1;

    const name = this.name("a slot name");

    this.attributes();
    this.closePlaceholder(opened);

    if (slot === undefined) {
      throw this.refuse(opened, `{/${name}} closes no slot.`);
    }

    if (name !== slot) {
      throw this.refuse(opened, `Expected {/${slot}}, not {/${name}}.`);
    }

    return true;
  }

  private part(within: Within, declared: ReadonlyMap<string, Variable>): AstNode {
    switch (this.next()) {
      case "\\":
        return Node.Text({ value: this.escaped() });
      case "}":
        throw this.refuse(this.at, String.raw`Unescaped }. Write a literal brace as \}.`);
      case "{":
        return this.sees("{{")
          ? this.nested(within.textSlot, declared)
          : this.placeholder(within.textSlot, declared);
      default:
        return Node.Text({ value: this.take(plainText) });
    }
  }

  private placeholder(textSlot: boolean, declared: ReadonlyMap<string, Variable>): AstNode {
    const opened = this.at;

    this.at += 1;
    this.skip();

    switch (this.next()) {
      case "$":
        return this.reference(opened, declared);
      case "#":
        return this.slot(opened, textSlot, declared);
      case "|":
        return this.literalText(opened);
      case "":
        throw this.refuse(opened, "Unclosed placeholder.");
      default:
        throw this.refuse(
          this.at,
          String.raw`Expected $name, #slot, /slot or |text| after {, not ${this.shown()}. Write a literal brace as \{.`,
        );
    }
  }

  private literalText(opened: number): AstNode {
    const value = this.quotedLiteral();

    this.closePlaceholder(opened);

    return Node.Text({ value });
  }

  private reference(opened: number, declared: ReadonlyMap<string, Variable>): AstNode {
    this.at = opened;

    return Object.freeze(Node.Param({ name: this.variable(declared).param }));
  }

  private slot(
    opened: number,
    textSlot: boolean,
    declared: ReadonlyMap<string, Variable>,
  ): AstNode {
    this.at += 1;

    const name = this.name("a slot name");
    const kind = own(this.spec.slots, name)?.kind;

    if (kind === undefined) throw this.refuse(opened, `Unknown slot "#${name}".`);

    if (textSlot) {
      throw this.refuse(opened, `The slot "#${name}" is inside a text slot, which holds no slots.`);
    }

    this.attributes();

    const standalone = this.sees("/");

    if (standalone) this.at += 1;

    this.closePlaceholder(opened);

    if (standalone !== (kind === "node")) {
      throw this.refuse(
        opened,
        standalone
          ? `The slot "#${name}" wraps text. Write it as {#${name}}...{/${name}}.`
          : `The slot "#${name}" stands alone. Write it as {#${name} /}.`,
      );
    }

    if (kind === "node") return Object.freeze(Node.SlotNode({ name }));

    const body = this.withDepth(opened, () =>
      this.pattern(
        {
          end: { at: opened, slot: name },
          textSlot: kind === "text",
        },
        declared,
      ),
    );

    return Object.freeze(
      kind === "text" ? Node.SlotText({ name, body }) : Node.SlotWrap({ name, body }),
    );
  }

  private nested(textSlot: boolean, declared: ReadonlyMap<string, Variable>): AstNode {
    const opened = this.at;

    this.at += 2;
    this.skip();

    const [node] = this.withDepth(opened, () =>
      this.sees(".") ? this.complex(textSlot, declared) : [],
    );

    if (node === undefined || !isSelector(node)) {
      throw this.refuse(opened, "A {{ inside a pattern holds .input declarations and a .match.");
    }

    this.skip();

    if (!this.sees("}}")) throw this.refuse(opened, "Unclosed {{. It ends with }}.");

    this.at += 2;

    return node;
  }

  // Declarations and matchers

  private complex(textSlot: boolean, outerDeclared: ReadonlyMap<string, Variable>): Nodes {
    const blockDeclared = new Set<string>();
    const declared = new Map(outerDeclared);

    for (;;) {
      this.skip();

      const at = this.at;

      if (this.sees("{{")) {
        this.at += 2;

        return this.pattern({ end: { at, slot: undefined }, textSlot }, declared);
      }

      const word = this.take(keyword);

      switch (word) {
        case ".input":
          this.input(blockDeclared, declared);
          break;
        case ".local":
          this.local(blockDeclared, declared);
          break;
        case ".match":
          return Object.freeze([this.matcher(at, declared, textSlot)]);
        case "":
          throw this.refuse(
            at,
            `Expected .input, .local, .match or a {{pattern}}, not ${this.shown()}.`,
          );
        default:
          throw this.refuse(
            at,
            `Unknown statement "${word}". Quote a message that starts with a dot as {{...}}.`,
          );
      }
    }
  }

  private define(
    blockDeclared: Set<string>,
    declared: Map<string, Variable>,
    name: string,
    variable: Variable,
    at: number,
  ): void {
    if (blockDeclared.has(name)) throw this.refuse(at, `"$${name}" is declared twice.`);

    blockDeclared.add(name);
    declared.set(name, variable);
  }

  private input(blockDeclared: Set<string>, declared: Map<string, Variable>): void {
    this.skip();

    const at = this.at;
    const variable = this.variable();

    this.define(blockDeclared, declared, variable.param, variable, at);
  }

  private local(blockDeclared: Set<string>, declared: Map<string, Variable>): void {
    this.skip();

    const at = this.at;

    this.expect("$", "Expected a $name after .local");

    const name = this.name("a variable name");

    if (own(this.spec.params, name) !== undefined) {
      throw this.refuse(at, `"$${name}" is a param of the message. Give the .local another name.`);
    }

    this.skip();
    this.expect("=", `Expected = after .local $${name}`);
    this.skip();
    this.define(blockDeclared, declared, name, this.variable(declared), at);
  }

  private matcher(
    at: number,
    declared: ReadonlyMap<string, Variable>,
    textSlot: boolean,
  ): SelectorNode {
    const chosen: Array<Chosen> = [];

    for (this.skip(); this.sees("$"); this.skip()) chosen.push(this.chosen(declared));

    const [first, ...others] = chosen;

    if (first === undefined) throw this.refuse(at, "A .match needs at least one $name.");

    const variants = this.variants(chosen, textSlot, declared);

    if (others.length > 0 || first.match) return this.match(at, chosen, variants);

    return first.selector.kind === "select"
      ? this.select(at, first, variants)
      : this.plural(at, first.selector.param, first.selector.kind, variants);
  }

  private chosen(declared: ReadonlyMap<string, Variable>): Chosen {
    const at = this.at;

    this.at += 1;

    const name = this.name("a variable name");
    const variable = declared.get(name);
    const param = variable?.param ?? name;
    const def = this.param(param, at);
    const match = variable?.match ?? false;

    if (def.kind === "enum") {
      return { selector: { param, kind: "select" }, match, values: (def.values ?? []).map(String) };
    }

    if (!def.numeric) {
      throw this.refuse(at, `"$${name}" is neither numeric nor an enum and cannot be matched.`);
    }

    if (variable?.plural === undefined) {
      throw this.refuse(
        at,
        `"$${name}" has no plural rules. Declare .input {$${name} :number select=cardinal} or select=ordinal before .match.`,
      );
    }

    return { selector: { param, kind: variable.plural }, match, values: [] };
  }

  private variants(
    chosen: ReadonlyArray<Chosen>,
    textSlot: boolean,
    declared: ReadonlyMap<string, Variable>,
  ): ReadonlyArray<Variant> {
    const variants: Array<Variant> = [];
    const seen = new Set<string>();

    for (this.skip(); this.at < this.source.length && !this.sees("}}"); this.skip()) {
      const variant = this.variant(chosen, textSlot, declared);

      const identity = JSON.stringify(
        variant.keys.map((key, index) => {
          if (key.value === undefined) return null;

          if (chosen[index]?.selector.kind === "select") return key.value;

          const num = parseExactMatchValue(key.value);

          return num === undefined ? key.value : `=${num === 0 ? 0 : num}`;
        }),
      );

      if (seen.has(identity)) throw this.refuse(variant.at, "The same variant is given twice.");

      seen.add(identity);
      variants.push(variant);
    }

    return variants;
  }

  private variant(
    chosen: ReadonlyArray<Chosen>,
    textSlot: boolean,
    declared: ReadonlyMap<string, Variable>,
  ): Variant {
    const at = this.at;
    const keys: Array<Key> = [];

    while (this.at < this.source.length && !this.sees("{{")) {
      keys.push(this.key(chosen[keys.length]));
      this.skip();
    }

    if (keys.length !== chosen.length) {
      throw this.refuse(
        at,
        `A variant has ${keys.length} ${keys.length === 1 ? "key" : "keys"} where .match has ${chosen.length}.`,
      );
    }

    const opened = this.at;

    if (!this.sees("{{")) throw this.refuse(at, "A variant has no {{pattern}}.");

    this.at += 2;

    return {
      keys,
      body: this.pattern({ end: { at: opened, slot: undefined }, textSlot }, declared),
      at,
    };
  }

  private key(chosen: Chosen | undefined): Key {
    const at = this.at;

    if (this.sees("*")) {
      this.at += 1;

      return { value: undefined, at };
    }

    const value = this.literal("a key, * or a {{pattern}}");

    // A key too many is reported with the variant.
    if (chosen === undefined) return { value, at };

    const { param, kind } = chosen.selector;

    if (kind === "select") {
      if (chosen.values.includes(value)) return { value, at };

      throw this.refuse(
        at,
        `"${value}" is no value of "$${param}". It is one of ${listText(chosen.values)}.`,
      );
    }

    if (isPluralCategory(value)) return { value, at };

    const exact = `=${value}`;

    if (isExactMatchKey(exact)) return { value: exact, at };

    throw this.refuse(at, `"${value}" is neither a ${kind} plural category nor a number.`);
  }

  private plural(
    at: number,
    param: string,
    kind: PluralKind,
    variants: ReadonlyArray<Variant>,
  ): PluralNode {
    const other = variants.find((variant) => variant.keys[0]?.value === "other");

    if (other !== undefined) {
      throw this.refuse(other.at, 'The plural category "other" is written as *.');
    }

    const cases = variants.map(({ body, keys }) => [keys[0]?.value ?? "other", body] as const);
    const given = new Set(cases.map(([key]) => key));

    if (!given.has("other")) throw this.refuse(at, `The plural of "$${param}" has no catch-all *.`);

    const missing = pluralCategoriesOf(this.locale, kind).filter((key) => !given.has(key));

    if (missing.length > 0) {
      throw this.refuse(
        at,
        `The ${kind} plural of "$${param}" in "${this.locale}" has no ${listText(missing)}.`,
      );
    }

    return Object.freeze(Selector.Plural({ param, kind, cases: casesOf(cases) }));
  }

  // One enum with no `@match`. It is a select when it names every value and a match when what it
  // leaves out has a text under `*`.
  private select(
    at: number,
    chosen: Chosen,
    variants: ReadonlyArray<Variant>,
  ): SelectNode | MatchNode {
    const cases = variants.flatMap(({ body, keys: [key] }) =>
      key?.value === undefined ? [] : [[key.value, body] as const],
    );

    const rest = variants.find((variant) => variant.keys[0]?.value === undefined);

    if (rest === undefined) {
      throw this.refuse(at, "The .match has no catch-all *.");
    }

    const given = new Set(cases.map(([key]) => key));
    const missing = chosen.values.filter((value) => !given.has(value));

    if (rest.body.length > 0 || missing.length > 0) return this.match(at, [chosen], variants);

    return Object.freeze(Selector.Select({ param: chosen.selector.param, cases: casesOf(cases) }));
  }

  private match(
    at: number,
    chosen: ReadonlyArray<Chosen>,
    variants: ReadonlyArray<Variant>,
  ): MatchNode {
    const cases = variants.map(({ body, keys }): MatchCase =>
      Object.freeze({ keys: Object.freeze(keys.map((key) => this.matchKey(key))), body }),
    );

    if (!cases.some(({ keys }) => keys.every((key) => key === "*"))) {
      throw this.refuse(at, `The .match has no catch-all ${chosen.map(() => "*").join(" ")}.`);
    }

    return Object.freeze(
      Selector.Match({
        selectors: Object.freeze(chosen.map(({ selector }) => Object.freeze(selector))),
        cases: Object.freeze(cases),
      }),
    );
  }

  private matchKey(key: Key): string {
    if (key.value !== "*") return key.value ?? "*";

    throw this.refuse(key.at, 'The enum value "*" cannot be told from the catch-all in a .match.');
  }
}

interface Position {
  readonly line: number;
  readonly column: number;
}

// The error's fields are absent and not `undefined`, as its schema has them.
interface Origin {
  catalog?: string;
  key?: string;
  locale?: string;
}

const messageError = (
  { catalog, key }: MessageFormatSpec,
  locale: string | undefined,
  reason: string,
  position?: Position,
): MessageFormatError => {
  const origin: Origin = {};

  if (catalog !== undefined) origin.catalog = catalog;

  if (key !== undefined) origin.key = key;

  if (locale !== undefined) origin.locale = locale;

  return new MessageFormatError({ ...origin, ...position, reason });
};

const parsed = (
  source: string,
  spec: MessageFormatSpec,
  locale: string,
): Result.Result<Nodes, MessageFormatError> => {
  if (canonicalizeLocaleTag(locale) === undefined) {
    return Result.fail(messageError(spec, locale, `"${locale}" is not a locale.`));
  }

  const parser = new Parser(source, spec, locale);

  const nodes = Result.try({
    try: () => parser.message(),
    catch: (error) => {
      if (error instanceof MessageFormatError) return error;

      // A defect of the parser, which is no fault of the message.
      throw error;
    },
  });

  return Result.flatMap(nodes, (ast) => {
    // The catalog's own rules have the last word, whatever this parser lets through.
    const refused = validateAst(ast, {
      catalog: spec.catalog ?? "<message>",
      key: spec.key,
      locale,
      params: spec.params ?? {},
      slots: spec.slots ?? {},
    });

    return refused === undefined
      ? Result.succeed(ast)
      : Result.fail(parser.refuse(0, refused.reason));
  });
};

/**
 * Reads a MessageFormat 2 message against what it may refer to and against the plural categories
 * `locale` has. An error has the line and the column, both from 1 and the column in UTF-16 units.
 */
export const parseMessage = (
  source: string,
  spec: MessageFormatSpec,
  locale: string,
): Effect.Effect<ReadonlyArray<AstNode>, MessageFormatError> =>
  Effect.suspend(() => Effect.fromResult(parsed(source, spec, locale)));

// Catalogs

type Format = "mf2" | "json";

export interface ExportCatalogOptions<L extends string> {
  readonly locale: L;
  /** Sections of plain text by default. */
  readonly format?: Format | undefined;
}

export interface ImportCatalogOptions {
  readonly format?: Format | undefined;
}

interface SourceEntry {
  readonly key: string;
  readonly description: string | undefined;
  readonly params: Param.ParamMap;
  readonly slots: Slot.SlotMap;
  readonly ast: ReadonlyArray<AstNode> | undefined;
}

interface Source {
  readonly id: string;
  readonly locale: string;
  /** Sorted, so that a file does not change when a catalog is rearranged. */
  readonly entries: ReadonlyArray<SourceEntry>;
}

const sourceOf = <L extends string>(
  catalog: Catalog.Catalog<L, Readonly<Record<string, Catalog.MessageBase<L>>>>,
  locale: NoInfer<L>,
): Source => {
  const meta = Catalog.metaOf(catalog);

  return {
    id: meta.id,
    locale,
    entries: sortedEntries(meta.entries).map(([key, entry]) => ({
      key,
      description: entry.description,
      params: entry.params,
      slots: entry.slots,
      ast: own(entry.asts, locale),
    })),
  };
};

const specOf = (source: Source, entry: SourceEntry): MessageFormatSpec => ({
  params: entry.params,
  slots: entry.slots,
  catalog: source.id,
  key: entry.key,
});

const entryText = (source: Source, entry: SourceEntry): string => {
  const spec = specOf(source, entry);

  if (entry.ast === undefined) {
    throw messageError(spec, source.locale, `The message has no "${source.locale}".`);
  }

  if (isPrunedAst(entry.ast)) {
    throw messageError(
      spec,
      source.locale,
      `Translation for locale "${source.locale}" was pruned.`,
    );
  }

  return serializeMessage(entry.ast, spec);
};

const title = "# @kutur-kit/i18n mf2 v1";

const descriptionPrefix = "# description: ";

// Body lines that would read as a marker. Each has one more backslash in the file.
const marker = /^\\*(?:@end|@message )/;

// The first line of a body may read as the description too.
const firstMarker = /^\\*(?:@end|@message |# description:)/;

const markerAt = (index: number): RegExp => (index === 0 ? firstMarker : marker);

const escapedBody = (body: string): string =>
  body
    .split("\n")
    .map((line, index) => (markerAt(index).test(line) ? `\\${line}` : line))
    .join("\n");

// A name on a line of its own. One that a line would change is written as a JSON string.
const lineText = (value: string): string =>
  /^[^\s"](?:.*\S)?$/.test(value) ? value : JSON.stringify(value);

const readLine = (text: string): string => {
  const trimmed = text.trim();

  return trimmed.startsWith('"')
    ? Result.getOrElse(
        Schema.decodeResult(Schema.fromJsonString(Schema.String))(trimmed),
        () => trimmed,
      )
    : trimmed;
};

const sections = (source: Source): string =>
  [
    `${title}\n# catalog: ${lineText(source.id)}\n# locale: ${source.locale}\n`,
    ...source.entries.map((entry) =>
      [
        `@message ${lineText(entry.key)}`,
        ...(entry.description === undefined
          ? []
          : [
              descriptionPrefix +
                entry.description.trim().replace(/\s*[\n\r\u2028\u2029]\s*/g, " "),
            ]),
        escapedBody(entryText(source, entry)),
        "@end\n",
      ].join("\n"),
    ),
  ].join("\n");

// JSON leaves out what is undefined.
const paramJson = (param: Param.AnyParamDef) => ({
  kind: param.kind,
  currency: param.currency,
  unit: param.unit,
  values: param.values?.map(String),
});

const mapped = <A, B>(
  record: Readonly<Record<string, A>>,
  to: (value: A) => B,
): Readonly<Record<string, B>> | undefined => {
  const entries = sortedEntries(record).map(([key, value]) => [key, to(value)] as const);

  return entries.length === 0 ? undefined : Object.fromEntries(entries);
};

const json = (source: Source): string => {
  const messages = source.entries.map(
    (entry) =>
      [
        entry.key,
        {
          description: entry.description,
          params: mapped(entry.params, paramJson),
          slots: mapped(entry.slots, (slot) => slot.kind),
          message: entryText(source, entry),
        },
      ] as const,
  );

  return `${JSON.stringify(
    {
      version: 1,
      catalog: source.id,
      locale: source.locale,
      messages: Object.fromEntries(messages),
    },
    undefined,
    2,
  )}\n`;
};

/**
 * Writes one locale of a catalog as a file for translators, with its messages sorted by key.
 *
 * Throws a {@link MessageFormatError} for a locale the catalog does not have, which its type
 * refuses first.
 */
export const exportCatalog = <L extends string>(
  catalog: Catalog.Catalog<L, Readonly<Record<string, Catalog.MessageBase<L>>>>,
  options: ExportCatalogOptions<NoInfer<L>>,
): string => {
  const source = sourceOf(catalog, options.locale);

  return options.format === "json" ? json(source) : sections(source);
};

interface Imported {
  readonly key: string;
  readonly message: string;
  /** Where a position in the message is in the file. */
  readonly place: (position: Position) => Position;
  /** Where the message starts, for what is wrong with its key. */
  readonly start: Position | undefined;
}

interface Body {
  readonly message: string;
  /** The line after its `@end`. */
  readonly next: number;
  readonly place: (position: Position) => Position;
}

class Sections {
  private readonly lines: ReadonlyArray<string>;
  private readonly source: Source;

  constructor(lines: ReadonlyArray<string>, source: Source) {
    this.lines = lines;
    this.source = source;
  }

  read(): ReadonlyArray<Imported> {
    const out: Array<Imported> = [];

    for (let index = this.skip(this.headers()); index < this.lines.length;) {
      const line = this.line(index);

      if (!line.startsWith("@message ")) {
        throw this.refuse(index, `Expected "@message key", not ${JSON.stringify(line)}.`);
      }

      const key = readLine(line.slice("@message ".length));
      const body = this.body(index, key);

      out.push({
        key,
        message: body.message,
        place: body.place,
        start: { line: index + 1, column: 1 },
      });

      index = this.skip(body.next);
    }

    return out;
  }

  private line(index: number): string {
    return this.lines[index] ?? "";
  }

  private refuse(index: number, reason: string, key?: string): MessageFormatError {
    return messageError({ catalog: this.source.id, key }, this.source.locale, reason, {
      line: index + 1,
      column: 1,
    });
  }

  // The next line that is neither blank nor a comment.
  private skip(from: number): number {
    let index = from;

    while (index < this.lines.length && /^(?:#.*|\s*)$/.test(this.line(index).trimEnd())) {
      index += 1;
    }

    return index;
  }

  private headers(): number {
    const first = this.lines.findIndex((line) => line.trim() !== "");

    if (first === -1 || this.line(first).trimEnd() !== title) {
      throw this.refuse(Math.max(first, 0), `The file does not start with "${title}".`);
    }

    this.header(first + 1, "catalog", this.source.id);
    this.header(first + 2, "locale", this.source.locale);

    return first + 3;
  }

  private header(index: number, name: string, expected: string): void {
    const prefix = `# ${name}: `;
    const line = this.line(index);

    if (!line.startsWith(prefix)) throw this.refuse(index, `Expected "${prefix}${expected}".`);

    const given = readLine(line.slice(prefix.length));

    if (given !== expected) {
      throw this.refuse(index, `The file is of the ${name} "${given}", not "${expected}".`);
    }
  }

  private body(opened: number, key: string): Body {
    const first = this.line(opened + 1).startsWith(descriptionPrefix.trimEnd())
      ? opened + 2
      : opened + 1;

    const escaped = new Set<number>();
    const lines: Array<string> = [];

    for (let index = first; !/^@end\s*$/.test(this.line(index)); index += 1) {
      const line = this.line(index);

      if (index >= this.lines.length || line.startsWith("@message ")) {
        throw this.refuse(opened, "The message has no @end.", key);
      }

      const isEscaped = line.startsWith("\\") && markerAt(lines.length).test(line);

      if (isEscaped) escaped.add(lines.length);

      lines.push(isEscaped ? line.slice(1) : line);
    }

    return {
      message: lines.join("\n"),
      next: first + lines.length + 1,
      place: ({ column, line }) => ({
        line: first + line,
        column: escaped.has(line - 1) ? column + 1 : column,
      }),
    };
  }
}

const importedSections = (input: string, source: Source): ReadonlyArray<Imported> => {
  // An editor that writes CRLF writes it on every line. A message's own CRLF is left alone.
  const text = /^[^\n]*\r\n/.test(input) ? input.replaceAll("\r\n", "\n") : input;

  return new Sections(text.split("\n"), source).read();
};

const JsonCatalog = Schema.fromJsonString(
  Schema.Struct({
    version: Schema.Literal(1),
    catalog: Schema.String,
    locale: Schema.String,
    messages: Schema.Record(Schema.String, Schema.Struct({ message: Schema.String })),
  }),
);

const decodeJson = Schema.decodeResult(JsonCatalog);

const jsonPosition = (text: string, offset: number): Position => {
  const before = text.slice(0, offset);

  return { line: before.split("\n").length, column: offset - before.lastIndexOf("\n") };
};

const skipJsonWs = (text: string, start: number): number => {
  let pos = start;

  while (pos < text.length && " \t\n\r".includes(text.charAt(pos))) pos += 1;

  return pos;
};

interface JsonStringToken {
  readonly value: string;
  readonly next: number;
}

interface JsonMessageToken {
  readonly imported: Imported;
  readonly next: number;
}

const readJsonString = (text: string, start: number): JsonStringToken => {
  let pos = start + 1;

  while (pos < text.length) {
    const ch = text.charAt(pos);

    if (ch === "\\") {
      pos += 2;
      continue;
    }

    if (ch === '"') {
      const next = pos + 1;

      return { value: String(JSON.parse(text.slice(start, next))), next };
    }

    pos += 1;
  }

  return { value: "", next: pos };
};

const skipJsonStringOrAtom = (text: string, start: number): number => {
  if (text.charAt(start) === '"') return readJsonString(text, start).next;

  let pos = start;

  while (pos < text.length && !",]} \t\n\r".includes(text.charAt(pos))) pos += 1;

  return pos;
};

const skipJsonValue = (text: string, start: number): number => {
  const stack: Array<string> = [];
  let pos = skipJsonWs(text, start);

  do {
    pos = skipJsonWs(text, pos);
    const ch = text.charAt(pos);

    if (ch === "{" || ch === "[") {
      stack.push(ch === "{" ? "}" : "]");
      pos += 1;
      continue;
    }

    if (ch === "}" || ch === "]") {
      stack.pop();
      pos += 1;
      continue;
    }

    if (ch === "," || ch === ":") {
      pos += 1;
      continue;
    }

    pos = skipJsonStringOrAtom(text, pos);
  } while (stack.length > 0 && pos < text.length);

  return pos;
};

const readJsonMessageEntry = (
  text: string,
  start: number,
  key: string,
  keyStart: number,
): JsonMessageToken => {
  let pos = skipJsonWs(text, start);
  let message = "";

  if (text.charAt(pos) === "{") {
    pos = skipJsonWs(text, pos + 1);

    while (pos < text.length && text.charAt(pos) !== "}") {
      const prop = readJsonString(text, pos);
      const colon = skipJsonWs(text, prop.next);
      const valueStart = skipJsonWs(text, colon + 1);

      if (prop.value === "message" && text.charAt(valueStart) === '"') {
        const parsedMessage = readJsonString(text, valueStart);
        message = parsedMessage.value;
        pos = parsedMessage.next;
      } else {
        pos = skipJsonValue(text, valueStart);
      }

      pos = skipJsonWs(text, pos);

      if (text.charAt(pos) === ",") pos = skipJsonWs(text, pos + 1);
    }

    pos += 1;
  } else {
    pos = skipJsonValue(text, pos);
  }

  return {
    imported: {
      key,
      message,
      place: (position) => position,
      start: jsonPosition(text, keyStart),
    },
    next: pos,
  };
};

const scanJsonMessagesObject = (
  text: string,
  valueStart: number,
  entries: Array<Imported>,
): number => {
  let pos = skipJsonWs(text, valueStart + 1);

  while (pos < text.length && text.charAt(pos) !== "}") {
    const memberStart = pos;
    const memberKey = readJsonString(text, pos);
    const memberValue = skipJsonWs(text, skipJsonWs(text, memberKey.next) + 1);
    const entry = readJsonMessageEntry(text, memberValue, memberKey.value, memberStart);
    entries.push(entry.imported);
    pos = skipJsonWs(text, entry.next);

    if (text.charAt(pos) === ",") pos = skipJsonWs(text, pos + 1);
  }

  return pos + 1;
};

const scanJsonMessages = (
  text: string,
  spec: MessageFormatSpec,
  locale: string,
): ReadonlyArray<Imported> => {
  const entries: Array<Imported> = [];
  let seenMessages = false;
  let pos = skipJsonWs(text, 0);

  if (text.charAt(pos) !== "{") return entries;

  pos = skipJsonWs(text, pos + 1);

  while (pos < text.length && text.charAt(pos) !== "}") {
    const keyStart = pos;
    const key = readJsonString(text, pos);
    const valueStart = skipJsonWs(text, skipJsonWs(text, key.next) + 1);

    if (key.value === "messages" && text.charAt(valueStart) === "{") {
      if (seenMessages) {
        throw messageError(
          spec,
          locale,
          'The file has duplicate "messages" objects.',
          jsonPosition(text, keyStart),
        );
      }

      seenMessages = true;
      pos = scanJsonMessagesObject(text, valueStart, entries);
    } else {
      pos = skipJsonValue(text, valueStart);
    }

    pos = skipJsonWs(text, pos);

    if (text.charAt(pos) === ",") pos = skipJsonWs(text, pos + 1);
  }

  return entries;
};

const importedJson = (input: string, source: Source): ReadonlyArray<Imported> => {
  const spec = { catalog: source.id };

  const file = Result.getOrThrowWith(decodeJson(input), (error) =>
    messageError(spec, source.locale, `The file is no exported catalog: ${error.message}`),
  );

  for (const [name, given, expected] of [
    ["catalog", file.catalog, source.id],
    ["locale", file.locale, source.locale],
  ] as const) {
    if (given !== expected) {
      throw messageError(
        spec,
        source.locale,
        `The file is of the ${name} "${given}", not "${expected}".`,
      );
    }
  }

  return scanJsonMessages(input, spec, source.locale);
};

/** Every message of an imported file that is right and every reason one is not. */
export interface ImportReport {
  readonly messages: Readonly<Record<string, ReadonlyArray<AstNode>>>;
  /** In the file's order, with the messages it lacks last. */
  readonly errors: ReadonlyArray<MessageFormatError>;
}

const placed = (
  error: MessageFormatError,
  { place }: Imported,
  spec: MessageFormatSpec,
): MessageFormatError =>
  error.line === undefined || error.column === undefined
    ? error
    : messageError(
        spec,
        error.locale,
        error.reason,
        place({ line: error.line, column: error.column }),
      );

const reported = (imported: ReadonlyArray<Imported>, source: Source): ImportReport => {
  const entries = new Map(source.entries.map((entry) => [entry.key, entry] as const));
  const seen = new Set<string>();
  const messages: Array<readonly [string, Nodes]> = [];
  const errors: Array<MessageFormatError> = [];

  for (const message of imported) {
    const { key, start } = message;
    const entry = entries.get(key);
    const again = seen.has(key);

    seen.add(key);

    if (entry === undefined || again) {
      const reason = again ? "The message is given twice." : `The catalog has no message "${key}".`;

      errors.push(messageError({ catalog: source.id, key }, source.locale, reason, start));

      continue;
    }

    const spec = specOf(source, entry);

    Result.match(parsed(message.message, spec, source.locale), {
      onSuccess: (ast) => messages.push([key, ast]),
      onFailure: (error) => errors.push(placed(error, message, spec)),
    });
  }

  const missing = source.entries
    .filter((entry) => !seen.has(entry.key))
    .map((entry) =>
      messageError(
        { catalog: source.id, key: entry.key },
        source.locale,
        "The file lacks the message.",
      ),
    );

  return { messages: Object.fromEntries(messages), errors: [...errors, ...missing] };
};

/**
 * Reads a file {@link exportCatalog} wrote and reports every message, right or wrong. It fails
 * alone where the file is not of this catalog and locale or is not in the format.
 */
export const inspectImport = <L extends string>(
  catalog: Catalog.Catalog<L, Readonly<Record<string, Catalog.MessageBase<L>>>>,
  locale: NoInfer<L>,
  input: string,
  options: ImportCatalogOptions = {},
): Effect.Effect<ImportReport, MessageFormatError> =>
  Effect.suspend(() => {
    const source = sourceOf(catalog, locale);
    const text = input.replace(/^\uFEFF/, "");

    return Effect.fromResult(
      Result.try({
        try: () =>
          reported(
            options.format === "json" ? importedJson(text, source) : importedSections(text, source),
            source,
          ),
        catch: (error) => {
          if (error instanceof MessageFormatError) return error;

          // A defect of the reader, which is no fault of the file.
          throw error;
        },
      }),
    );
  });

/**
 * Reads a file {@link exportCatalog} wrote into the messages of one locale. It fails with the
 * first error when a message is wrong, unknown, given twice or missing.
 *
 * A position in a file of sections is the file's. One in a JSON file is the message's own.
 */
export const importCatalog = <L extends string>(
  catalog: Catalog.Catalog<L, Readonly<Record<string, Catalog.MessageBase<L>>>>,
  locale: NoInfer<L>,
  input: string,
  options: ImportCatalogOptions = {},
): Effect.Effect<Readonly<Record<string, ReadonlyArray<AstNode>>>, MessageFormatError> =>
  Effect.flatMap(inspectImport(catalog, locale, input, options), ({ errors: [first], messages }) =>
    first === undefined ? Effect.succeed(messages) : Effect.fail(first),
  );
