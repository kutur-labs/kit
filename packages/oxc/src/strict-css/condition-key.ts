import { defineRule, type ESTree } from "@oxlint/plugins";

import { type Imported, importsOf, keyOf, resolve } from "../rules/imports.ts";
import { aliasesIn, bare, isAuthoringCall, objectsIn, textOf } from "./calls.ts";

// A condition's text: state (`:hover`), query (`@min-width:48rem`), attribute (`[data-open]`),
// mark (`~within(row)`), negation (`!:hover`) or own token (`style(--tone=loud)`).
const condition = /^(?:[@[~!]|:(?!:)|style\()/;

// Named pseudo-elements created via Highlight, ShadowPart or ViewTransition constructors.
const named = /^::(?:highlight|part|view-transition-(?:group|group-children|image-pair|old|new))\(/;

const combinators: ReadonlyMap<string, number> = new Map([
  ["and", 0],
  ["not", 0],
  ["supportsSelector", 0],
  ["within", 1],
  ["beside", 1],
  ["has", 1],
]);

const combinatorOf = (imported: Imported | undefined): string | undefined => {
  if (imported === undefined) return undefined;

  const name = imported.source.endsWith("/Cond")
    ? imported.path
    : imported.source === "@kutur-kit/strict-css"
      ? imported.path.replace(/^Cond\./, "")
      : undefined;

  return name !== undefined && combinators.has(name) ? name : undefined;
};

const isWhen = (imported: Imported | undefined): boolean =>
  imported !== undefined &&
  ((imported.source.endsWith("/Css") && imported.path === "when") ||
    (imported.source === "@kutur-kit/strict-css" && imported.path === "Css.when"));

const kindOfText = (text: string): "text" | "named" | undefined =>
  condition.test(text) ? "text" : named.test(text) ? "named" : undefined;

const literalCondition = (node: ESTree.Node): boolean => {
  const text = textOf(bare(node));

  return text !== undefined && condition.test(text);
};

const reportCombinatorArgs = (
  node: ESTree.CallExpression,
  imports: ReadonlyMap<string, Imported>,
  report: (argument: ESTree.Node, name: string) => void,
) => {
  const combinator = combinatorOf(resolve(node.callee, imports));

  if (combinator !== undefined) {
    for (const argument of node.arguments.slice(combinators.get(combinator))) {
      if (literalCondition(argument)) report(argument, combinator);
    }

    return;
  }

  if (node.callee.type !== "CallExpression") return;

  const curried = combinatorOf(resolve(node.callee.callee, imports));
  const [self] = node.arguments;

  if (curried !== undefined && self !== undefined && literalCondition(self)) {
    report(self, curried);
  }
};

const reportWhenTests = (
  node: ESTree.CallExpression,
  imports: ReadonlyMap<string, Imported>,
  report: (test: ESTree.Node) => void,
) => {
  const [branches] = node.arguments;

  if (!isWhen(resolve(node.callee, imports)) || branches?.type !== "ArrayExpression") return;

  for (const branch of branches.elements) {
    if (branch?.type !== "ArrayExpression") continue;

    const [test] = branch.elements;

    if (test !== null && test !== undefined && literalCondition(test)) report(test);
  }
};

const checkProperty = (
  property: Extract<ESTree.ObjectExpression["properties"][number], { type: "Property" }>,
  report: (key: ESTree.PropertyKey, messageId: "text" | "named") => void,
) => {
  const text = property.computed ? textOf(bare(property.key)) : keyOf(property);
  const found = text === undefined ? undefined : kindOfText(text);

  if (found !== undefined) report(property.key, found);
};

const reportAuthoringKeys = (
  node: ESTree.CallExpression,
  imports: ReadonlyMap<string, Imported>,
  report: (key: ESTree.PropertyKey, messageId: "text" | "named") => void,
) => {
  if (!isAuthoringCall(node, imports)) return;

  for (const object of objectsIn(node.arguments)) {
    for (const property of object.properties) {
      if (property.type === "Property") checkProperty(property, report);
    }
  }
};

export const conditionKey = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require literal condition keys and named pseudo-elements in @kutur-kit/strict-css calls to use their constructors.",
    },
    schema: [],
    messages: {
      text: "Key this branch with the value Cond makes, as `[Cond.hover]` or `[facts.states.open]`. The text typed by hand is the same condition, and what its constructor checks of a mark or of an @supports value is then met when the style module runs, not here.",
      named:
        'Key this pseudo-element with the value its constructor makes from a name: `[Highlight.pseudoElement(hit)]`, `[ShadowPart.pseudoElement(label)]` or `[ViewTransition.pseudoElement(hero, "old")]`.',
      test: 'Give Css.when a condition Cond makes, as `Cond.minWidth("48rem")` or `Cond.ownToken(token, value)`.',
      argument:
        "Give Cond.{{name}} a condition Cond makes, as `Cond.hover` or `facts.states.open`.",
    },
  },
  createOnce(context) {
    let imports = new Map<string, Imported>();

    return {
      Program(program) {
        imports = new Map(importsOf(program));
      },
      VariableDeclarator(node) {
        for (const [name, imported] of aliasesIn(node, imports)) imports.set(name, imported);
      },
      CallExpression(node) {
        reportCombinatorArgs(node, imports, (argument, name) => {
          context.report({ node: argument, messageId: "argument", data: { name } });
        });
        reportWhenTests(node, imports, (test) => {
          context.report({ node: test, messageId: "test" });
        });
        reportAuthoringKeys(node, imports, (key, messageId) => {
          context.report({ node: key, messageId });
        });
      },
    };
  },
});
