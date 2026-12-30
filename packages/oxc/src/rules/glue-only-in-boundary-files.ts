import { defineRule, type ESTree, type SourceCode } from "@oxlint/plugins";

import {
  effectMemberOf,
  type Imported,
  type Imports,
  isImportedRoot,
  keyOf,
  resolve,
  valueImportsOf,
} from "./imports.ts";

const move =
  "Move host integration code to a `*.glue.ts` or `*.boundary.ts` file that exports an Effect or a Layer.";

const messages = {
  foreign: `This file imports value code from "{{source}}" outside a boundary file. Use an Effect module/service or \`import type\`, or add the package to \`allowImports\`. ${move}`,
  run: `\`{{name}}\` runs an Effect outside the app entrypoint. Return the Effect and let \`main.ts\` run it. ${move}`,
  runMain: "`{{name}}` starts the process. Call it only in `main.ts` or `bin.ts`.",
  wrap: `\`{{name}}\` wraps non-Effect code. Use an Effect module/service, or move the bridge to a boundary file. ${move}`,
  promise: `\`{{name}}\` uses Promises or top-level \`await\` outside a boundary file. Use \`Effect.gen\` and \`yield*\`. ${move}`,
  throw: `\`throw\` hides failures from the types. Fail with a typed Effect error or return \`Option\`/\`Result\`. ${move}`,
  try: `\`try\` handles thrown exceptions. Handle typed Effect errors with \`Effect.catchTag\`, or use \`Option.liftThrowable\`/\`Result.try\`. ${move}`,
  process: `\`process\` bypasses Effect services. Use \`Config\`, \`Stdio\` or a \`Scope\` finalizer. ${move}`,
  webHandler: `\`{{name}}\` adapts Effect HTTP code to a Web handler. ${move}`,
};

type Kind = keyof typeof messages;

interface ResolvedOptions {
  readonly allowImports: ReadonlyArray<string>;
  readonly allow: ReadonlyArray<Kind>;
}

const defaultAllowed = /^(?:[.#]|virtual:|(?:effect)(?:\/|$)|@(?:effect|kutur-kit)\/)/;
const processSource = /^(?:node:)?process$/;
const typeParents = new Set<ESTree.Node["type"]>([
  "TSTypeReference",
  "TSTypeQuery",
  "TSQualifiedName",
]);

const runEffect = /^run(?:Callback|Fork|Promise|PromiseExit|Sync|SyncExit)(?:With)?$/;
const wrapEffect = /^(?:callback|promise|tryPromise)$/;
const wrapStream = /^(?:callback(?:Array)?|from(?:AsyncIterable|EventListener|ReadableStream)\w*)$/;
const runStream = /^to(?:AsyncIterable|ReadableStream)(?:Effect|With)?$/;
const runFiber = /^(?:makeRuntime|runtime)(?:Promise)?$/;
const runMainRuntime = /^@effect\/platform-(?:node|bun)(?:\/(?:Node|Bun)Runtime)?$/;
const webHandlerExport = /^(?:from|to)WebHandler/;

const matchesAllow = (source: string, allowImports: ReadonlyArray<string>): boolean => {
  if (defaultAllowed.test(source)) return true;

  return allowImports.some((entry) => {
    if (entry.endsWith("/*")) {
      const prefix = entry.slice(0, -2);

      return source === prefix || source.startsWith(`${prefix}/`);
    }

    return source === entry;
  });
};

const classifyEffectImport = (imported: Imported): Kind | undefined => {
  const effectName = effectMemberOf(imported, "Effect");

  if (effectName !== undefined) {
    if (runEffect.test(effectName)) return "run";

    if (wrapEffect.test(effectName)) return "wrap";
  }

  if (effectMemberOf(imported, "ManagedRuntime") === "make") return "run";

  if (effectMemberOf(imported, "Runtime") === "makeRunMain") return "runMain";

  if (
    runFiber.test(effectMemberOf(imported, "FiberHandle") ?? "") ||
    runFiber.test(effectMemberOf(imported, "FiberMap") ?? "") ||
    runFiber.test(effectMemberOf(imported, "FiberSet") ?? "")
  ) {
    return "run";
  }

  const streamName = effectMemberOf(imported, "Stream");

  if (streamName !== undefined) {
    if (runStream.test(streamName)) return "run";

    if (wrapStream.test(streamName)) return "wrap";
  }

  if (wrapStream.test(effectMemberOf(imported, "Channel") ?? "")) return "wrap";

  if (
    (effectMemberOf(imported, "Schema") ?? "").endsWith("Promise") ||
    (effectMemberOf(imported, "SchemaParser") ?? "").endsWith("Promise")
  ) {
    return "run";
  }

  return undefined;
};

const classifyImport = (imported: Imported | undefined): Kind | undefined => {
  if (imported === undefined) return undefined;

  const effectKind = classifyEffectImport(imported);

  if (effectKind !== undefined) return effectKind;

  if (
    runMainRuntime.test(imported.source) &&
    (imported.path === "runMain" || imported.path.endsWith(".runMain"))
  ) {
    return "runMain";
  }

  if (imported.source.startsWith("effect/http/") && webHandlerExport.test(imported.path)) {
    return "webHandler";
  }

  if (imported.source === "effect" && /^Http\w*\.(?:from|to)WebHandler/.test(imported.path)) {
    return "webHandler";
  }

  return undefined;
};

const isInFunction = (node: ESTree.Node): boolean =>
  node.type !== "Program" &&
  (node.type === "FunctionDeclaration" ||
    node.type === "FunctionExpression" ||
    node.type === "ArrowFunctionExpression" ||
    isInFunction(node.parent));

const isHandledGlobal = (node: ESTree.Node, name: string): boolean => {
  const { parent } = node;

  if (parent === null || typeParents.has(parent.type)) return true;

  if (name === "Promise" && parent.type === "NewExpression" && parent.callee === node) return true;

  if (
    name === "process" &&
    parent.type === "MemberExpression" &&
    !parent.computed &&
    parent.property.type === "Identifier" &&
    parent.property.name === "env"
  ) {
    return true;
  }

  return false;
};

const globalReads = (sourceCode: SourceCode, name: string): ReadonlyArray<ESTree.Node> => {
  const scope = sourceCode.scopeManager.globalScope;
  const declared = scope?.set.get(name);

  return [
    ...(declared?.defs.length === 0 ? declared.references : []),
    ...(scope?.through ?? []).filter(({ identifier }) => identifier.name === name),
  ].flatMap(({ identifier }) => (isHandledGlobal(identifier, name) ? [] : [identifier]));
};

const hasValueSpecifier = (specifiers: ReadonlyArray<ESTree.ExportSpecifier>): boolean =>
  specifiers.some((specifier) => specifier.exportKind !== "type");

const parseOptions = (raw: unknown): ResolvedOptions => {
  if (typeof raw !== "object" || raw === null) return { allowImports: [], allow: [] };

  const allowImports =
    "allowImports" in raw && Array.isArray(raw.allowImports)
      ? raw.allowImports.filter((item): item is string => typeof item === "string")
      : [];

  const allow =
    "allow" in raw && Array.isArray(raw.allow)
      ? raw.allow.filter((item): item is Kind => typeof item === "string" && item in messages)
      : [];

  return { allowImports, allow };
};

export const glueOnlyInBoundaryFiles = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep non-Effect host integration code inside `*.glue.ts` or `*.boundary.ts` files.",
    },
    schema: [
      {
        type: "object",
        properties: {
          allowImports: { type: "array", items: { type: "string" }, uniqueItems: true },
          allow: {
            type: "array",
            items: { enum: Object.keys(messages) },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{}],
    messages,
  },
  createOnce(context) {
    let options: ResolvedOptions = { allowImports: [], allow: [] };
    let allowedKinds = new Set<Kind>();
    let imports: Imports = new Map();

    const report = (kind: Kind, node: ESTree.Node, data: Readonly<Record<string, string>> = {}) => {
      if (allowedKinds.has(kind)) return;

      context.report({
        node,
        messageId: kind,
        data: { name: context.sourceCode.getText(node), ...data },
      });
    };

    const reportForeign = (node: ESTree.Node, source: string) => {
      if (processSource.test(source)) report("process", node);
      else if (!matchesAllow(source, options.allowImports)) report("foreign", node, { source });
    };

    return {
      Program(program) {
        options = parseOptions(context.options[0]);
        allowedKinds = new Set(options.allow);
        imports = valueImportsOf(program);

        for (const read of globalReads(context.sourceCode, "process")) report("process", read);

        for (const read of globalReads(context.sourceCode, "Promise")) report("promise", read);

        for (const [local, imported] of imports) {
          const kind = classifyImport(imported);

          if (kind !== undefined) {
            const name = imported.path === "" ? local : imported.path;
            report(
              kind,
              program.body.find(
                (s) =>
                  s.type === "ImportDeclaration" &&
                  s.specifiers.some((sp) => sp.local.name === local),
              ) ?? program,
              { name },
            );
          }
        }
      },
      MemberExpression(node) {
        if (node.parent?.type === "MemberExpression") return;

        if (!isImportedRoot(context.sourceCode, node)) return;

        const kind = classifyImport(resolve(node, imports));

        if (kind !== undefined) report(kind, node);
      },
      ImportDeclaration(node) {
        if (node.importKind === "type") return;

        const hasValue =
          node.specifiers.length === 0 ||
          node.specifiers.some((sp) => sp.type !== "ImportSpecifier" || sp.importKind !== "type");

        if (hasValue) reportForeign(node, node.source.value);
      },
      ExportAllDeclaration(node) {
        if (node.exportKind !== "type") reportForeign(node, node.source.value);
      },
      ExportNamedDeclaration(node) {
        if (node.source === null || node.exportKind === "type") return;

        if (hasValueSpecifier(node.specifiers)) reportForeign(node, node.source.value);
      },
      VariableDeclarator({ id, init }) {
        if (
          id.type !== "ObjectPattern" ||
          init === null ||
          !isImportedRoot(context.sourceCode, init)
        ) {
          return;
        }

        const base = resolve(init, imports);

        if (base === undefined) return;

        for (const property of id.properties) {
          if (property.type !== "Property") continue;

          const name = keyOf(property);

          if (name === undefined) continue;

          const path = base.path === "" ? name : `${base.path}.${name}`;
          const kind = classifyImport({ source: base.source, path });

          if (kind !== undefined) report(kind, property.key);
        }
      },
      ImportExpression(node) {
        report("promise", node);
      },
      AwaitExpression(node) {
        if (!isInFunction(node)) report("promise", node);
      },
      ForOfStatement(node) {
        if (node.await && !isInFunction(node)) report("promise", node.right);
      },
      ThrowStatement(node) {
        report("throw", node);
      },
      TryStatement(node) {
        report("try", node);
      },
    };
  },
});
