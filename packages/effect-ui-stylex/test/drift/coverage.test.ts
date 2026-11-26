import { readFileSync } from "node:fs";
import path from "node:path";

// Every @effect/ui-kit module is either styled by a namespace, waiting for one or has nothing to
// style. The list is what its entry exports, which is what an app can import.
import * as Ui from "@effect/ui-kit";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import * as Kit from "../../src/index.ts";

// Exports of @effect/ui-kit with no element of their own to style, each with why. A name that gains
// a part moves to a namespace: its reason then no longer holds.
const unstyled = {
  DirectionProvider: "A provider with no parts: its view returns the app's content as it is.",
  ListNavigation: "A module of functions that move an index across a list.",
  Positioning:
    "A module of functions and a mount that place a popup, on parts of other components.",
  TooltipProvider: "A provider with no parts: its view returns the app's content as it is.",
  Typeahead: "A module of functions that match typed text against a list.",
  VirtualKeyboard: "A module with a mount that writes --keyboard-inset on the app's own element.",
};

// Exports with elements to style that have no namespace yet, each with what its namespace waits
// for. Empty since the port from Foldkit: a component a later @effect/ui-kit adds goes here until
// the change that adds its namespace.
const notYet: Readonly<Record<string, string>> = {};

// Exports styled by another function of a namespace than `styled`: a detached trigger by its
// popup's `styledTrigger`, and the second component of a module, such as AccordionItem, by a
// function named after it. Each is listed with that function, so the compiler checks it is there.
const coveredBy = {
  AccordionItem: Kit.AccordionStyle.styledItem,
  ContextMenu: Kit.MenuStyle.styledContext,
  DialogTrigger: Kit.DialogStyle.styledTrigger,
  DrawerProvider: Kit.DrawerStyle.styledProvider,
  MenuTrigger: Kit.MenuStyle.styledTrigger,
  PopoverTrigger: Kit.PopoverStyle.styledTrigger,
  PreviewCardTrigger: Kit.PreviewCardStyle.styledTrigger,
};

const namespaces = Object.keys(Kit).flatMap((name) =>
  name.endsWith("Style") ? [name.slice(0, -"Style".length)] : [],
);

// A namespace named after its module, where the module's one component has another name:
// `ToastStyle` styles `ToastProvider`.
const exportOf = new Map([["Toast", "ToastProvider"]]);

// The export each namespace's `styled` takes.
const styled = namespaces.map((name) => exportOf.get(name) ?? name);

// What @effect/ui-kit exports to use in a view: components, view functions and helper modules.
// Its Schemas, such as DialogProps, describe their props, and its lower-case exports are plain
// functions.
const components = Object.entries(Ui).flatMap(([name, value]) =>
  /^[A-Z]/.test(name) && !Schema.isSchema(value) ? [name] : [],
);

describe("coverage", () => {
  it("accounts for every component @effect/ui-kit exports", () => {
    const known = new Set([
      ...styled,
      ...Object.keys(coveredBy),
      ...Object.keys(notYet),
      ...Object.keys(unstyled),
    ]);

    expect(
      components.filter((name) => !known.has(name)),
      "@effect/ui-kit exports these and no list names them. Add a namespace for each, after src/dialog-style.ts or src/tabs-style.ts and their tests, or list it in notYet or unstyled with the reason.",
    ).toEqual([]);
  });

  it("lists nothing that @effect/ui-kit no longer exports, and nothing twice", () => {
    const listed = [
      ...styled,
      ...Object.keys(coveredBy),
      ...Object.keys(notYet),
      ...Object.keys(unstyled),
    ];

    expect(listed.filter((name) => !components.includes(name))).toEqual([]);
    expect(listed.filter((name, index) => listed.indexOf(name) !== index)).toEqual([]);
  });

  it("lists each namespace in the README's components table", () => {
    const readme = readFileSync(path.join(import.meta.dirname, "../../README.md"), "utf8");

    const section = readme.split(/^## /m).find((part) => part.startsWith("Components")) ?? "";

    // The first cell of each table row but the header.
    const rows = [...section.matchAll(/^\| (\w+) +\|/gm)].flatMap(([, name]) =>
      name === undefined || name === "Component" ? [] : [name],
    );

    expect(rows).toEqual(namespaces);
  });
});
