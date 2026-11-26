import { readFileSync } from "node:fs";
import path from "node:path";

// Every @effect/ui-kit module is either styled by a namespace, waiting for one or has nothing to
// style. The list is what its entry exports, which is what an app can import.
import * as Ui from "@effect/ui-kit";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import * as Kit from "../../src/index.ts";

// Exports of @effect/ui-kit that draw no element of their own: helpers a component is built with,
// and providers whose view only passes a value down.
const unstyled = new Set([
  "DirectionProvider",
  "ListNavigation",
  "Positioning",
  "Typeahead",
  "VirtualKeyboard",
]);

// Exports with elements to style that have no namespace yet. Delete a name in the change that
// adds its namespace; the port is done when the list is empty.
const notYet = new Set([
  "Accordion",
  "AccordionItem",
  "AlertDialog",
  "Autocomplete",
  "Avatar",
  "Calendar",
  "Checkbox",
  "CheckboxGroup",
  "Collapsible",
  "Combobox",
  "ContextMenu",
  "DateField",
  "DatePicker",
  "DialogTrigger",
  "Drawer",
  "DrawerProvider",
  "Field",
  "Fieldset",
  "FileDrop",
  "Form",
  "Input",
  "Menu",
  "MenuTrigger",
  "Menubar",
  "Meter",
  "NavigationMenu",
  "NumberField",
  "OTPField",
  "Popover",
  "PopoverTrigger",
  "PreviewCard",
  "PreviewCardTrigger",
  "Progress",
  "RadioGroup",
  "RangeCalendar",
  "ScrollArea",
  "Select",
  "Separator",
  "Slider",
  "ToastProvider",
  "Toggle",
  "ToggleGroup",
  "Toolbar",
  "Tooltip",
  "TooltipProvider",
  "VirtualList",
]);

const namespaces = Object.keys(Kit).flatMap((name) =>
  name.endsWith("Style") ? [name.slice(0, -"Style".length)] : [],
);

// What @effect/ui-kit exports to use in a view: components, view functions and helper modules.
// Its Schemas, such as DialogProps, describe their props, and its lower-case exports are plain
// functions.
const components = Object.entries(Ui).flatMap(([name, value]) =>
  /^[A-Z]/.test(name) && !Schema.isSchema(value) ? [name] : [],
);

describe("coverage", () => {
  it("accounts for every component @effect/ui-kit exports", () => {
    const known = new Set([...namespaces, ...notYet, ...unstyled]);

    expect(
      components.filter((name) => !known.has(name)),
      "@effect/ui-kit exports these and no list names them. Add a namespace for each, after src/dialog-style.ts or src/tabs-style.ts and their tests, or list it in notYet or unstyled.",
    ).toEqual([]);
  });

  it("lists nothing that @effect/ui-kit no longer exports, and nothing twice", () => {
    const listed = [...namespaces, ...notYet, ...unstyled];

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
