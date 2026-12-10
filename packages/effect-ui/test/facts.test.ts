// What `facts.css.ts` says effect/ui/kit writes on a part, held to the effect that is installed.
// A fact is written by hand from effect/ui/kit's source: its types name a part's function and
// no attribute or custom property it writes, so nothing derives one. This reads the JavaScript
// effect ships for each part's module and fails where a state or a custom property a fact names
// is no longer written there, which is what a release that renames one does.
//
// The longhands a part writes inline (`writes`) are held in a browser: test/browser/audit.test.ts
// draws every component and fails where a look sets a property its element's `style` attribute
// declares.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as Part from "@kutur-kit/strict-css/Part";
import { expect, it } from "vitest";

import * as Facts from "../src/design/facts.css.ts";

// The modules of effect/ui/kit that write each fact's part, by the fact's path in facts.css.ts.
// `Positioning` places every positioner, and `internal/combobox` is Combobox's and
// Autocomplete's shared part.
const writers = new Map<string, ReadonlyArray<string>>([
  ["positioner", ["Positioning", "Popover", "Select", "Menu"]],
  ["popup", ["Positioning"]],
  ["popoverPopup", ["Positioning", "Dialog"]],
  ["menuItem", ["Menu"]],
  ["menuBackdrop", ["Menu", "internal/blocker"]],
  ["contextArea", ["Menu"]],
  ["datePopup", ["Positioning", "Dialog"]],
  ["menuPopup", ["Positioning", "Menu"]],
  ["arrow.block", ["Positioning"]],
  ["arrow.inline", ["Positioning"]],
  ["backdrop", ["Dialog", "Popover", "Menu"]],
  ["dialog.popup", ["Dialog"]],
  ["dialog.viewport", ["Dialog"]],
  ["tabs.panel", ["Tabs"]],
  ["tabs.indicator", ["Tabs"]],
  ["accordionPanel", ["Accordion", "Collapsible"]],
  ["collapsiblePanel", ["Collapsible"]],
  ["drawer.backdrop", ["Drawer"]],
  ["drawer.popup", ["Drawer", "Dialog"]],
  ["drawer.area", ["Drawer"]],
  ["drawerIndent", ["Drawer"]],
  ["day", ["Calendar"]],
  ["rangeDay", ["Calendar", "RangeCalendar"]],
  ["clear", ["internal/combobox"]],
  ["meterIndicator", ["Meter"]],
  ["progressIndicator", ["Progress"]],
  ["select.popup", ["Positioning", "Select"]],
  ["select.list", ["Select"]],
  ["virtualList.viewport", ["VirtualList"]],
  ["virtualList.list", ["VirtualList"]],
  ["virtualList.item", ["VirtualList"]],
  ["numberField.stepper", ["NumberField"]],
  ["numberField.scrubArea", ["NumberField"]],
  ["numberField.scrubAreaCursor", ["NumberField"]],
  ["slider.thumb", ["Slider"]],
  ["slider.indicator", ["Slider"]],
  ["radio.indicator", ["RadioGroup"]],
  ["scrollArea.root", ["ScrollArea"]],
  ["scrollArea.viewport", ["ScrollArea"]],
  ["scrollArea.content", ["ScrollArea"]],
  ["scrollArea.scrollbar", ["ScrollArea"]],
  ["scrollArea.thumb", ["ScrollArea"]],
  ["scrollArea.corner", ["ScrollArea"]],
  ["toast.viewport", ["Toast"]],
  ["toast.root", ["Toast"]],
  ["toast.content", ["Toast"]],
]);

// What the tests read of a fact: the names of its states and of its custom properties, and
// whether its part takes focus.
interface Stated extends Part.AnyFacts {
  readonly states: object;
  readonly vars: object;
}

const named = (name: string, fact: Stated) => ({
  name,
  states: Object.keys(fact.states),
  vars: Object.keys(fact.vars),
  focusable: Part.takesFocus(fact),
});

// facts.css.ts exports a fact, or a record of the facts of one component's parts.
const {
  arrow,
  dialog,
  tabs,
  drawer,
  numberField,
  slider,
  radio,
  scrollArea,
  toast,
  select,
  virtualList,
  ...alone
} = Facts;

const grouped = {
  arrow,
  dialog,
  tabs,
  drawer,
  numberField,
  slider,
  radio,
  scrollArea,
  toast,
  select,
  virtualList,
};

// The facts of facts.css.ts by their path.
const facts = [
  ...Object.entries<Stated>(alone).map(([name, fact]) => named(name, fact)),
  ...Object.entries<Readonly<Record<string, Stated>>>(grouped).flatMap(([group, parts]) =>
    Object.entries(parts).map(([part, fact]) => named(`${group}.${part}`, fact)),
  ),
];

it("reads every export of facts.css.ts as a fact, or as a record of them", () => {
  expect(Object.values(alone).every((fact) => Part.isFacts(fact))).toBe(true);
  expect(
    Object.values(grouped).flatMap((parts) =>
      Object.values(parts).map((fact) => Part.isFacts(fact)),
    ),
  ).not.toContain(false);
});

const kit = path.dirname(fileURLToPath(import.meta.resolve("effect/ui/kit")));

const source = (module: string) => readFileSync(path.join(kit, `${module}.js`), "utf8");

// `activeTabLeft` is `--active-tab-left`.
const customProperty = (name: string) =>
  `--${name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;

it("names the modules of effect/ui/kit that write each fact", () => {
  expect(facts.map(({ name }) => name).sort()).toEqual([...writers.keys()].sort());
});

// The JavaScript of the modules that write a fact's part.
const written = (name: string) => (writers.get(name) ?? []).map(source).join("\n");

const states = facts.flatMap((fact) => fact.states.map((state) => [fact.name, state] as const));

const variables = facts.flatMap((fact) =>
  fact.vars.map((variable) => [fact.name, customProperty(variable)] as const),
);

// As an attribute's name in an object or a call: `"data-instant"`.
it.each(states)("effect/ui/kit writes the state of %s: data-%s", (name, state) => {
  expect(written(name)).toMatch(new RegExp(`["'\`]data-${state}["'\`]`));
});

it.each(variables)("effect/ui/kit writes the custom property of %s: %s", (name, property) => {
  expect(written(name)).toContain(property);
});

// A part that takes focus gives its element a tabindex of "0" in some state: a stop of the
// keyboard, which `Style.on` asks to show its focus.
const focusable = facts.flatMap((fact) => (fact.focusable ? [fact.name] : []));

const tabStop = /tabindex:[^,\n]*"0"/;

it.each(focusable)("effect/ui/kit makes the element of %s a stop of the keyboard", (name) => {
  expect(written(name)).toMatch(tabStop);
});

it("says which parts take focus", () => {
  expect(focusable.sort()).toEqual([
    "contextArea",
    "menuItem",
    "scrollArea.viewport",
    "tabs.panel",
    "toast.root",
    "virtualList.viewport",
  ]);
  // A part whose module gives no element a tabindex of "0".
  expect(written("meterIndicator")).not.toMatch(tabStop);
});

it("reads a state and a custom property that are not there as missing", () => {
  expect(written("tabs.panel")).not.toMatch(/["'`]data-started-style["'`]/);
  expect(written("tabs.indicator")).not.toContain("--active-tab-middle");
});
