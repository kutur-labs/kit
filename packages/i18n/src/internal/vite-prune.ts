// What the Vite plugin reads and rewrites in one module. It parses the module, finds the calls
// that define translations, and puts the `pruned` sentinel in place of those a build does not
// serve. Nothing here reads a file or a config.

import * as Predicate from "effect/Predicate";
import { parseSync, Visitor, type ESTree, type ParserOptions } from "vite";

const defaultCatalogModule = "@kutur-kit/i18n/Catalog";

/** Which translations a build keeps, and which calls define them. */
export interface PruneRules {
  /** The locale the build serves. Locales it inherits from are kept with it. */
  readonly locale: string;
  readonly locales: ReadonlyArray<string>;
  readonly defaultLocale: string;
  /** The `inherits` of the catalog service: a pruned parent would leave its child untranslated. */
  readonly inherits?: Readonly<Record<string, string | undefined>> | undefined;
  /**
   * The receivers whose calls are pruned, such as `App` for `App.message(...)`. A path that ends
   * in the name, as `i18n.App`, matches too, and `App.nested` does not. A service declared at the
   * top of the same file is always recognized.
   *
   * Left out, a call on any identifier is pruned if it is `.message`, `.catalog`,
   * `.assembleCatalog` or `.localizedModule`. `.defineCatalog` has message keys, which say nothing
   * of locales, so it is pruned only on a listed service or one the same file declares.
   *
   * Either way the name must be imported or the service's own: a parameter, a local variable or
   * another value of the module that has it is not taken for a service.
   */
  readonly services?: ReadonlyArray<string> | undefined;
  /** The module `pruned` is imported from. The default is `@kutur-kit/i18n/Catalog`. */
  readonly catalogModule?: string | undefined;
}

export interface PruneSourceOptions extends PruneRules {
  /** The module's path. Its extension picks the syntax. */
  readonly fileName: string;
}

export interface PruneResult {
  readonly code: string;
  readonly changed: boolean;
  /** How many translations were replaced. */
  readonly edits: number;
}

interface Edit {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/**
 * What a name is bound to. Only a name at the top of a module is a `service`, a `text` or an
 * `import`. Every other one is `other`, as is a name that is bound twice.
 */
type Binding = "service" | "text" | "import" | "other";

// Names are looked up after the whole module is read, since a declaration counts in all of its
// scope, above it too.
interface Scope {
  readonly parent: Scope | undefined;
  /** Whether a `var` inside it, at any depth of blocks, belongs to it. */
  readonly holdsVar: boolean;
  readonly bindings: Map<string, Binding>;
}

interface ScopedCall {
  readonly call: ESTree.CallExpression;
  readonly scope: Scope;
}

/** A parsed module, as far as translations concern it. */
export interface ModuleFacts {
  readonly program: ESTree.Program;
  /** Every call, an outer one before those inside it. */
  readonly calls: ReadonlyArray<ScopedCall>;
  /** Whether the module declares a catalog service, at any depth. */
  readonly declaresService: boolean;
}

/** The locales a build for `locale` needs: itself and each one it inherits from. */
export const inheritanceClosure = (
  locale: string,
  inherits: PruneRules["inherits"],
): ReadonlySet<string> => {
  const keep = new Set<string>();
  let next: string | undefined = locale;

  while (next !== undefined && !keep.has(next)) {
    keep.add(next);
    next = inherits !== undefined && Object.hasOwn(inherits, next) ? inherits[next] : undefined;
  }

  return keep;
};

const syntaxOf = (fileName: string): NonNullable<ParserOptions["lang"]> => {
  const language = /\.[cm]?([jt])s(x?)$/i.exec(fileName);

  if (language?.[1]?.toLowerCase() === "j") return language[2] === "" ? "js" : "jsx";

  return language === null || language[2] === "" ? "ts" : "tsx";
};

// The expression under TypeScript's wrappers, as `{ ... } as const` and `{ ... } satisfies T`.
const unwrap = (expression: ESTree.Expression): ESTree.Expression => {
  let inner = expression;

  while (
    inner.type === "TSAsExpression" ||
    inner.type === "TSSatisfiesExpression" ||
    inner.type === "TSNonNullExpression" ||
    inner.type === "TSTypeAssertion"
  ) {
    inner = inner.expression;
  }

  return inner;
};

const textOf = (expression: ESTree.Expression): string | undefined => {
  const inner = unwrap(expression);

  if (inner.type === "Literal") return Predicate.isString(inner.value) ? inner.value : undefined;

  return inner.type === "TemplateLiteral" && inner.expressions.length === 0
    ? (inner.quasis[0]?.value.cooked ?? undefined)
    : undefined;
};

const isText = (expression: ESTree.Expression): boolean =>
  unwrap(expression).type === "TemplateLiteral" || textOf(expression) !== undefined;

const lookup = (scope: Scope, name: string): Binding | undefined => {
  for (let at: Scope | undefined = scope; at !== undefined; at = at.parent) {
    const binding = at.bindings.get(name);

    if (binding !== undefined) return binding;
  }

  return undefined;
};

const declare = (scope: Scope, name: string, binding: Binding): void => {
  const isOnly = scope.parent === undefined && !scope.bindings.has(name);
  scope.bindings.set(name, isOnly ? binding : "other");
};

// The scope a `var` belongs to. The module's own holds them too, so the walk ends there.
const varScope = (scope: Scope): Scope =>
  scope.holdsVar || scope.parent === undefined ? scope : varScope(scope.parent);

// Every name a pattern binds: `a`, `b` and `c` of `{ a, x: [b = 1, ...c] }`.
const boundNames = (
  pattern: ESTree.ParamPattern | ESTree.BindingRestElement,
): ReadonlyArray<string> => {
  switch (pattern.type) {
    case "Identifier":
      return [pattern.name];
    case "AssignmentPattern":
      return boundNames(pattern.left);
    case "RestElement":
      return boundNames(pattern.argument);
    case "TSParameterProperty":
      return boundNames(pattern.parameter);
    case "ArrayPattern":
      return pattern.elements.flatMap((element) => (element === null ? [] : boundNames(element)));
    case "ObjectPattern":
      return pattern.properties.flatMap((property) =>
        boundNames(property.type === "Property" ? property.value : property),
      );
  }
};

// `App`, or `i18n.App` for a member of a namespace.
const pathOf = (expression: ESTree.Expression): string | undefined => {
  const inner = unwrap(expression);

  if (inner.type === "Identifier") return inner.name;

  if (inner.type !== "MemberExpression" || inner.property.type !== "Identifier" || inner.computed) {
    return undefined;
  }

  const object = pathOf(inner.object);

  return object === undefined ? undefined : `${object}.${inner.property.name}`;
};

const isCatalogModule = (source: string, catalogModule: string): boolean =>
  source === catalogModule ||
  source === defaultCatalogModule ||
  /(?:^|\/)Catalog(?:\.[cm]?[jt]s)?$/.test(source);

const importedName = (name: ESTree.ModuleExportName): string =>
  name.type === "Literal" ? name.value : name.name;

// How a module can write `Catalog.Service` after one import, under the names it gives.
const constructorsOf = (
  specifier: ESTree.ImportDeclarationSpecifier,
  fromCatalog: boolean,
): ReadonlyArray<string> => {
  const local = specifier.local.name;

  if (specifier.type === "ImportNamespaceSpecifier") {
    return fromCatalog ? [`${local}.Service`] : [`${local}.Catalog.Service`];
  }

  if (specifier.type !== "ImportSpecifier") return [];

  const imported = importedName(specifier.imported);

  if (imported === "Catalog") return [`${local}.Service`];

  return imported === "Service" && fromCatalog ? [local] : [];
};

// The `Catalog.Service` of `Catalog.Service<App>()("app", { ... })`.
const constructorPath = (expression: ESTree.Expression): string | undefined => {
  const outer = unwrap(expression);

  if (outer.type !== "CallExpression") return undefined;

  const inner = unwrap(outer.callee);

  return inner.type === "CallExpression" ? pathOf(inner.callee) : undefined;
};

/**
 * Parses a module. `undefined` for one with a syntax error, which the bundler reports with its
 * own message.
 */
export const readModule = (
  fileName: string,
  code: string,
  catalogModule: string = defaultCatalogModule,
): ModuleFacts | undefined => {
  const { errors, program } = parseSync(fileName, code, {
    lang: syntaxOf(fileName),
    preserveParens: false,
  });

  if (errors.length > 0) return undefined;

  const calls: Array<ScopedCall> = [];
  const constructors = new Set<string>();
  const top: Scope = { parent: undefined, holdsVar: true, bindings: new Map() };
  let scope = top;
  let declaresService = false;

  // Imports come first: a class may stand above the import it extends.
  for (const node of program.body) {
    if (node.type !== "ImportDeclaration") continue;

    const fromCatalog = isCatalogModule(node.source.value, catalogModule);

    for (const specifier of node.specifiers) {
      declare(top, specifier.local.name, "import");

      for (const name of constructorsOf(specifier, fromCatalog)) constructors.add(name);
    }
  }

  const isService = (value: ESTree.Expression | null): boolean => {
    const path = value === null ? undefined : constructorPath(value);
    const found = path !== undefined && constructors.has(path);
    declaresService ||= found;

    return found;
  };

  const enter = (holdsVar = false): void => {
    scope = { parent: scope, holdsVar, bindings: new Map() };
  };

  const leave = (): void => {
    scope = scope.parent ?? top;
  };

  const enterBlock = (): void => enter();
  const enterBody = (): void => enter(true);

  const declareOther = (name: string | undefined): void => {
    if (name !== undefined) declare(scope, name, "other");
  };

  const enterFunction = (node: ESTree.Function | ESTree.ArrowFunctionExpression): void => {
    // A declaration's name belongs to the scope around it, an expression's to its own.
    const isDeclaration = node.type === "FunctionDeclaration" || node.type === "TSDeclareFunction";

    if (isDeclaration) declareOther(node.id?.name);

    enter(true);

    if (!isDeclaration) declareOther(node.id?.name);

    for (const param of node.params) boundNames(param).forEach(declareOther);
  };

  const bindingOf = (
    kind: ESTree.VariableDeclarationKind,
    { id, init }: ESTree.VariableDeclarator,
  ): Binding => {
    if (id.type !== "Identifier" || init === null) return "other";

    const value = unwrap(init);

    // `const App = class extends Catalog.Service<...>()(...) {}`
    if (isService(value.type === "ClassExpression" ? value.superClass : value)) return "service";

    return kind === "const" && textOf(value) !== undefined ? "text" : "other";
  };

  new Visitor({
    CallExpression: (call) => {
      calls.push({ call, scope });
    },
    VariableDeclaration: ({ declarations, kind }) => {
      const target = kind === "var" ? varScope(scope) : scope;

      for (const declarator of declarations) {
        const binding = bindingOf(kind, declarator);

        for (const name of boundNames(declarator.id)) declare(target, name, binding);
      }
    },
    ClassDeclaration: ({ id, superClass }) => {
      const binding = isService(superClass) ? "service" : "other";

      if (id !== null) declare(scope, id.name, binding);
    },
    ClassExpression: ({ id }) => {
      enter();
      declareOther(id?.name);
    },
    "ClassExpression:exit": leave,
    FunctionDeclaration: enterFunction,
    "FunctionDeclaration:exit": leave,
    FunctionExpression: enterFunction,
    "FunctionExpression:exit": leave,
    ArrowFunctionExpression: enterFunction,
    "ArrowFunctionExpression:exit": leave,
    TSDeclareFunction: enterFunction,
    "TSDeclareFunction:exit": leave,
    CatchClause: ({ param }) => {
      enter();

      if (param !== null) boundNames(param).forEach(declareOther);
    },
    "CatchClause:exit": leave,
    BlockStatement: enterBlock,
    "BlockStatement:exit": leave,
    ForStatement: enterBlock,
    "ForStatement:exit": leave,
    ForInStatement: enterBlock,
    "ForInStatement:exit": leave,
    ForOfStatement: enterBlock,
    "ForOfStatement:exit": leave,
    SwitchStatement: enterBlock,
    "SwitchStatement:exit": leave,
    StaticBlock: enterBody,
    "StaticBlock:exit": leave,
    TSEnumDeclaration: ({ id }) => {
      declareOther(id.name);
    },
    TSImportEqualsDeclaration: ({ id }) => {
      declareOther(id.name);
    },
    TSModuleDeclaration: ({ id }) => {
      // A namespace may share its name with a class, and adds to it.
      if (id.type === "Identifier" && !scope.bindings.has(id.name)) declareOther(id.name);
    },
    TSModuleBlock: enterBody,
    "TSModuleBlock:exit": leave,
  }).visit(program);

  return { program, calls, declaresService };
};

interface MethodCall extends ScopedCall {
  readonly receiver: ESTree.Expression;
  readonly method: string;
}

const methodCall = ({ call, scope }: ScopedCall): MethodCall | undefined => {
  const callee = unwrap(call.callee);

  if (callee.type !== "MemberExpression" || callee.computed) return undefined;

  return callee.property.type === "Identifier"
    ? { call, scope, receiver: callee.object, method: callee.property.name }
    : undefined;
};

// An argument by its place, unless a spread before it hides which place it has.
const argumentAt = (call: ESTree.CallExpression, index: number): ESTree.Expression | undefined => {
  for (const [at, argument] of call.arguments.entries()) {
    if (argument.type === "SpreadElement") return undefined;

    if (at === index) return unwrap(argument);
  }

  return undefined;
};

const objectAt = (
  call: ESTree.CallExpression,
  index: number,
): ESTree.ObjectExpression | undefined => {
  const argument = argumentAt(call, index);

  return argument?.type === "ObjectExpression" ? argument : undefined;
};

type Property = Exclude<ESTree.ObjectPropertyKind, ESTree.SpreadElement>;

const keyOf = (property: Property): string | undefined => {
  const { computed, key } = property;

  if (key.type === "PrivateIdentifier") return undefined;

  return !computed && key.type === "Identifier" ? key.name : textOf(key);
};

const propertiesOf = (object: ESTree.ObjectExpression): ReadonlyArray<Property> =>
  object.properties.filter((property) => property.type === "Property");

// The first argument of a service's `message` is a definition. A logger's is its level or its text.
const startsWithLiteral = (call: ESTree.CallExpression): boolean => {
  const first = argumentAt(call, 0);

  return first?.type === "Literal" || first?.type === "TemplateLiteral";
};

// The objects of a call that stand where a service takes a record keyed by locale.
const localeMaps = ({ call, method }: MethodCall): ReadonlyArray<ESTree.ObjectExpression> => {
  const map = objectAt(call, method === "localizedModule" ? 0 : 1);

  if (map === undefined) return [];

  switch (method) {
    case "message":
      return startsWithLiteral(call) ? [] : [map];
    case "assembleCatalog":
    case "localizedModule":
      return [map];
    case "catalog":
      // An entry that is a call, as `App.message(...)`, is one of the module's calls itself.
      return propertiesOf(map).flatMap((property) => {
        const value = unwrap(property.value);

        return value.type === "ObjectExpression" ? [value] : [];
      });
    default:
      return [];
  }
};

// The calls whose texts or loaders are of every locale.
const sharedMethods: ReadonlySet<string> = new Set([
  "message",
  "catalog",
  "defineCatalog",
  "assembleCatalog",
  "localizedModule",
]);

/**
 * The one locale a module translates to with `localeTranslations`. `undefined` for a module that
 * also declares a service or calls one of its other methods: every locale needs that one.
 */
export const translatedLocale = (
  facts: ModuleFacts,
  locales: ReadonlyArray<string>,
): string | undefined => {
  if (facts.declaresService) return undefined;

  const found = new Set<string>();

  for (const scoped of facts.calls) {
    const method = methodCall(scoped)?.method;

    if (method !== undefined && sharedMethods.has(method)) return undefined;

    const target = method === "localeTranslations" ? targetOf(scoped.call, locales) : undefined;

    if (target !== undefined) found.add(target);
  }

  const [only] = found;

  return found.size === 1 ? only : undefined;
};

const targetOf = (
  call: ESTree.CallExpression,
  locales: ReadonlyArray<string>,
): string | undefined => {
  const argument = argumentAt(call, 1);
  const target = argument === undefined ? undefined : textOf(argument);

  return target !== undefined && locales.includes(target) ? target : undefined;
};

const unusedName = (code: string): string => {
  const base = "__kitI18nPruned";
  let name = base;

  for (let i = 1; code.includes(name); i++) name = `${base}_${i}`;

  return name;
};

// The import goes after a `#!` line and after directives, which count only at the top.
const importEdit = (program: ESTree.Program, code: string, statement: string): Edit => {
  let end = program.hashbang?.end;

  for (const node of program.body) {
    if (node.type !== "ExpressionStatement" || node.directive == null) break;

    end = node.end;
  }

  if (end === undefined) return { start: 0, end: 0, text: `${statement}\n` };

  const lineBreak = /^[ \t]*\r?\n/.exec(code.slice(end));

  if (lineBreak === null) return { start: end, end, text: `\n${statement}\n` };

  const at = end + lineBreak[0].length;

  return { start: at, end: at, text: `${statement}\n` };
};

const applied = (code: string, edits: ReadonlyArray<Edit>): string => {
  let result = code;

  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  }

  return result;
};

const collectEdits = (facts: ModuleFacts, rules: PruneRules, sentinel: string) => {
  const keep = inheritanceClosure(rules.locale, rules.inherits);
  const dropped = new Set(rules.locales.filter((locale) => !keep.has(locale)));
  const { services } = rules;
  const edits: Array<Edit> = [];
  const annotations: Array<Edit> = [];

  // Whether a name can be a service's where a call uses it. An imported one can, as can one that
  // nothing in the module binds.
  const canBeService = (scope: Scope, name: string): boolean => {
    const binding = lookup(scope, name);

    return binding === undefined || binding === "import" || binding === "service";
  };

  const isKnown = ({ receiver, scope }: MethodCall): boolean => {
    const path = pathOf(receiver);

    if (path === undefined || !canBeService(scope, path.split(".", 1)[0] ?? path)) return false;

    return (
      lookup(scope, path) === "service" ||
      (services ?? []).some((name) => path === name || path.endsWith(`.${name}`))
    );
  };

  // With no services listed, an identifier can be one that another module declares.
  const isCandidate = (found: MethodCall): boolean => {
    if (isKnown(found)) return true;

    const receiver = unwrap(found.receiver);

    return (
      services === undefined &&
      receiver.type === "Identifier" &&
      canBeService(found.scope, receiver.name)
    );
  };

  // A spread or a key that is computed at run time could hold anything, so a map with one is left.
  const isLocaleMap = ({ properties }: ESTree.ObjectExpression): boolean =>
    properties.length > 0 &&
    properties.every((property) => {
      const key = property.type === "Property" ? keyOf(property) : undefined;

      return key !== undefined && rules.locales.includes(key);
    });

  const replaceProperty = (property: Property, key: string): void => {
    edits.push({
      start: property.start,
      end: property.end,
      text: `${JSON.stringify(key)}: ${sentinel}`,
    });
  };

  const pruneMap = (object: ESTree.ObjectExpression): void => {
    for (const property of propertiesOf(object)) {
      const key = keyOf(property);

      if (key !== undefined && dropped.has(key)) replaceProperty(property, key);
    }
  };

  // An entry of `defineCatalog`. Its parameters and slots stay, since the translations are checked
  // against them. An identifier is replaced only if it is a constant text of the module: any other
  // could hold parameters, and the catalog would fail to load without them.
  const pruneDefault = (property: Property, scope: Scope): void => {
    const value = unwrap(property.value);

    if (value.type === "ObjectExpression") {
      for (const inner of propertiesOf(value)) {
        if (keyOf(inner) === "message") replaceProperty(inner, "message");
      }

      return;
    }

    const isConstant = value.type === "Identifier" && lookup(scope, value.name) === "text";

    if (!isText(value) && !isConstant) return;

    if (property.shorthand && value.type === "Identifier") replaceProperty(property, value.name);
    else edits.push({ start: property.value.start, end: property.value.end, text: sentinel });
  };

  const pruneDefaults = (found: MethodCall): void => {
    const entries = objectAt(found.call, 1);

    if (entries === undefined || !dropped.has(rules.defaultLocale) || !isKnown(found)) return;

    for (const property of propertiesOf(entries)) pruneDefault(property, found.scope);
  };

  const pruneCall = (found: MethodCall): void => {
    const { call, method } = found;

    if (method === "defineCatalog") {
      pruneDefaults(found);

      return;
    }

    if (!isCandidate(found)) return;

    if (method === "localeTranslations") {
      const target = targetOf(call, rules.locales);

      if (target !== undefined && dropped.has(target)) {
        annotations.push({ start: call.start, end: call.start, text: "/* @__PURE__ */ " });
      }

      return;
    }

    const maps = localeMaps(found);
    const valid = maps.filter(isLocaleMap);

    // A `catalog` with an entry that is no locale map may be another object's method, unless the
    // receiver is known.
    if (valid.length === maps.length || isKnown(found)) valid.forEach(pruneMap);
  };

  const isReplaced = (call: ESTree.CallExpression): boolean =>
    edits.some((edit) => edit.start <= call.start && call.end <= edit.end);

  for (const scoped of facts.calls) {
    const found = methodCall(scoped);

    if (found !== undefined && !isReplaced(scoped.call)) pruneCall(found);
  }

  return { edits, annotations };
};

export interface PruneModuleOptions extends PruneRules {
  /**
   * Also marks the `localeTranslations` calls of pruned locales as pure. A bundler keeps an unused
   * call otherwise, and with it every text of the locale.
   */
  readonly annotate?: boolean | undefined;
}

/** Prunes a module that `readModule` parsed. */
export const pruneModule = (
  code: string,
  facts: ModuleFacts,
  options: PruneModuleOptions,
): PruneResult => {
  const sentinel = unusedName(code);
  const { annotations, edits } = collectEdits(facts, options, sentinel);
  const all = options.annotate === true ? [...edits, ...annotations] : [...edits];

  if (all.length === 0) return { code, changed: false, edits: 0 };

  if (edits.length > 0) {
    const source = JSON.stringify(options.catalogModule ?? defaultCatalogModule);

    all.push(importEdit(facts.program, code, `import { pruned as ${sentinel} } from ${source};`));
  }

  return { code: applied(code, all), changed: true, edits: edits.length };
};

/**
 * Replaces the translations of every locale but `options.locale`, and those it inherits from, with
 * the `pruned` sentinel of `@kutur-kit/i18n/Catalog`. The keys stay, so a catalog still checks that
 * it has each locale.
 *
 * It rewrites the arguments of `.message`, `.catalog`, `.assembleCatalog`, `.defineCatalog` and
 * `.localizedModule`, and no other object. See `PruneRules.services` for the receivers it
 * recognizes.
 */
export const pruneSource = (code: string, options: PruneSourceOptions): PruneResult => {
  const facts = readModule(options.fileName, code, options.catalogModule);

  return facts === undefined
    ? { code, changed: false, edits: 0 }
    : pruneModule(code, facts, options);
};
