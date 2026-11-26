import { Accordion, AccordionItem, Collapsible } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { AccordionStyle } from "../../src/index.ts";
import { hidden } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { color: "black" },
  item: { gap: 4 },
  header: { fontSize: 20 },
  trigger: { cursor: "pointer" },
  // An author display, which beats the user agent's rule for the hidden attribute.
  panel: { display: "grid" },
  vertical: { flexDirection: "column" },
  horizontal: { flexDirection: "row" },
  disabled: { opacity: 0.5 },
  open: { visibility: "visible" },
  panelOpen: { fontWeight: 700 },
  starting: { translate: "0 -8px" },
  ending: { scale: "0.9" },
  first: { borderTopWidth: 1 },
  third: { borderBottomWidth: 1 },
  unnumbered: { outlineWidth: 1 },
});

// A style for each value the orientation takes, and for the positions an index is read at.
const common = (state: AccordionStyle.ItemPartState) => [
  s[state.orientation],
  state.disabled && s.disabled,
  state.index === 0 && s.first,
  state.index === 2 && s.third,
  state.index === null && s.unnumbered,
];

const transition = (state: Pick<AccordionStyle.ItemState, "transitionStatus">) => [
  state.transitionStatus === "starting" && s.starting,
  state.transitionStatus === "ending" && s.ending,
];

const look = {
  root: (state) => [s.root, s[state.orientation], state.disabled && s.disabled],
  item: (state) => [s.item, common(state), state.open && s.open, transition(state)],
  header: (state) => [s.header, common(state), state.open && s.open],
  trigger: (state) => [s.trigger, common(state), state.panelOpen && s.panelOpen, transition(state)],
  panel: (state) => [s.panel, common(state), state.open && s.open, transition(state)],
} satisfies AccordionStyle.Styles;

const Questions = AccordionStyle.styled(Accordion, look);

const Question = AccordionStyle.styledItem(AccordionItem, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { color: "navy" },
  item: { gap: 8 },
  header: { fontSize: 24 },
  trigger: { cursor: "default" },
  panel: { display: "flex" },
});

const relook = {
  root: later.root,
  item: later.item,
  header: later.header,
  trigger: later.trigger,
  panel: later.panel,
} satisfies AccordionStyle.Styles;

const Relooked = AccordionStyle.styled(Accordion, look, relook);

const RelookedQuestion = AccordionStyle.styledItem(AccordionItem, look, relook);

const values = ["shipping", "returns", "sizes"] as const;

const Props = Schema.Struct({
  value: Schema.Array(Schema.String),
  // The items the root holds, all three unless set, and whether one more is drawn outside it.
  items: Schema.optional(Schema.Array(Schema.String)),
  loose: Schema.optional(Schema.Boolean),
  orientation: Schema.optional(Schema.Literals(["vertical", "horizontal"])),
  disabled: Schema.optional(Schema.Boolean),
  keepMounted: Schema.optional(Schema.Boolean),
});

// The second item is disabled. The root numbers only the items it holds.
const faq = (StyledAccordion: typeof Questions, StyledItem: typeof Question) =>
  Html.component({
    name: "Faq",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) => {
      const question = (value: string) =>
        StyledItem(h, {
          key: value,
          props: { value, disabled: value === "returns" },
          view: (item) =>
            item.root(h.div.attr("data-testid", `item-${value}`)).children(
              item.header(h.h3.attr("data-testid", `header-${value}`)).children(
                item
                  .trigger(h.button.class("before").attr("data-testid", `trigger-${value}`))
                  .class("after")
                  .children(value),
              ),
              item.panel(h.div.attr("data-testid", `panel-${value}`))?.children("Answer"),
            ),
        });

      return StyledAccordion(h, {
        props: h.props,
        onEmit: { Toggled: () => undefined },
        view: (accordion) =>
          h.div(
            accordion
              .root(h.div.attr("data-testid", "root"))
              .children((h.props.items ?? values).map(question)),
            h.props.loose === true ? question("loose") : [],
          ),
      });
    },
  });

const Faq = faq(Questions, Question);

const closed = initialModel(Collapsible, { open: false });

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// A trigger's classes, without the class the app chained on the part's result.
const triggerClasses = (scene: Scene.Steps.Any, value: string) =>
  classes(scene, `trigger-${value}`).filter((token) => token !== "after");

describe("AccordionStyle.styled", () => {
  it.each([
    { props: { value: [] }, expected: [s.vertical] },
    { props: { value: [], orientation: "horizontal" }, expected: [s.horizontal] },
    { props: { value: [], disabled: true }, expected: [s.vertical, s.disabled] },
  ] as const)("styles the root of an accordion with $props", ({ props, expected }) => {
    const scene = Scene.start(Faq, props);

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, expected));
  });

  it("lets a later styles object win on the root", () => {
    const scene = Scene.start(faq(Relooked, RelookedQuestion), { value: [] });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root, s.vertical));
    expect(tokensOf(s.root, later.root)).toEqual(tokensOf(later.root));
    expect(tokensOf(later.root)).not.toEqual(tokensOf(s.root));
  });
});

describe("AccordionStyle.styledItem", () => {
  it("styles each part of an open item, a disabled one and a closed one by its position", () => {
    const scene = Scene.start(Faq, { value: ["shipping"] });

    const first = [s.vertical, s.first];

    expect(classes(scene, "item-shipping")).toEqual(tokensOf(s.item, first, s.open));
    expect(classes(scene, "header-shipping")).toEqual(tokensOf(s.header, first, s.open));
    expect(triggerClasses(scene, "shipping")).toEqual(tokensOf(s.trigger, first, s.panelOpen));
    expect(classes(scene, "panel-shipping")).toEqual(tokensOf(s.panel, first, s.open));

    const second = [s.vertical, s.disabled];

    expect(classes(scene, "item-returns")).toEqual(tokensOf(s.item, second));
    expect(classes(scene, "header-returns")).toEqual(tokensOf(s.header, second));
    expect(triggerClasses(scene, "returns")).toEqual(tokensOf(s.trigger, second));
    expect(scene.query(Locator.testId("panel-returns"))).toBeUndefined();

    const third = [s.vertical, s.third];

    expect(classes(scene, "item-sizes")).toEqual(tokensOf(s.item, third));
    expect(classes(scene, "header-sizes")).toEqual(tokensOf(s.header, third));
    expect(triggerClasses(scene, "sizes")).toEqual(tokensOf(s.trigger, third));
  });

  it("styles an item the root does not hold as one without a position", () => {
    const scene = Scene.start(Faq, { value: ["loose"], loose: true });

    const loose = [s.vertical, s.unnumbered];

    expect(classes(scene, "item-loose")).toEqual(tokensOf(s.item, loose, s.open));
    expect(classes(scene, "header-loose")).toEqual(tokensOf(s.header, loose, s.open));
    expect(triggerClasses(scene, "loose")).toEqual(tokensOf(s.trigger, loose, s.panelOpen));
    expect(classes(scene, "panel-loose")).toEqual(tokensOf(s.panel, loose, s.open));
  });

  it("styles every part of an item by the accordion's orientation and disabled", () => {
    const scene = Scene.start(Faq, {
      value: ["sizes"],
      orientation: "horizontal",
      disabled: true,
    });

    const third = [s.horizontal, s.disabled, s.third];

    expect(classes(scene, "item-sizes")).toEqual(tokensOf(s.item, third, s.open));
    expect(classes(scene, "header-sizes")).toEqual(tokensOf(s.header, third, s.open));
    expect(triggerClasses(scene, "sizes")).toEqual(tokensOf(s.trigger, third, s.panelOpen));
    expect(classes(scene, "panel-sizes")).toEqual(tokensOf(s.panel, third, s.open));
  });

  it("styles the item, its trigger and its panel, not its header, in the panel's first frame open", () => {
    // A Scene can set the Model of an item's Collapsible only while one item is drawn.
    const scene = Scene.start(Faq, { value: ["shipping"], items: ["shipping"] }).givenChild(
      Collapsible,
      closed,
    );

    const first = [s.vertical, s.first];

    expect(classes(scene, "item-shipping")).toEqual(tokensOf(s.item, first, s.open, s.starting));
    expect(classes(scene, "header-shipping")).toEqual(tokensOf(s.header, first, s.open));
    expect(triggerClasses(scene, "shipping")).toEqual(
      tokensOf(s.trigger, first, s.panelOpen, s.starting),
    );
    expect(classes(scene, "panel-shipping")).toEqual(tokensOf(s.panel, first, s.open, s.starting));
  });

  it("styles the item, its trigger and its panel, not its header, while the panel closes", () => {
    const scene = Scene.start(Faq, { value: [], items: ["sizes"] }).givenChild(Collapsible, {
      ...closed,
      mounted: true,
      started: true,
      ending: true,
    });

    const first = [s.vertical, s.first];

    expect(classes(scene, "item-sizes")).toEqual(tokensOf(s.item, first, s.ending));
    expect(classes(scene, "header-sizes")).toEqual(tokensOf(s.header, first));
    expect(triggerClasses(scene, "sizes")).toEqual(tokensOf(s.trigger, first, s.ending));
    expect(classes(scene, "panel-sizes")).toEqual(tokensOf(s.panel, first, s.ending));
  });

  it("hides a closed panel that is kept mounted, whatever display its styles set", () => {
    const scene = Scene.start(Faq, { value: [], keepMounted: true });

    const third = [s.vertical, s.third];

    expect(classes(scene, "panel-sizes")).toEqual(tokensOf(s.panel, third, hidden.element));
    // The same number of classes: this package's display replaced the styles' own.
    expect(classes(scene, "panel-sizes")).toHaveLength(tokensOf(s.panel, third).length);
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(faq(Relooked, RelookedQuestion), { value: ["shipping"] });

    const first = [s.vertical, s.first];

    expect(classes(scene, "item-shipping")).toEqual(tokensOf(later.item, first, s.open));
    expect(classes(scene, "header-shipping")).toEqual(tokensOf(later.header, first, s.open));
    expect(triggerClasses(scene, "shipping")).toEqual(tokensOf(later.trigger, first, s.panelOpen));
    expect(classes(scene, "panel-shipping")).toEqual(tokensOf(later.panel, first, s.open));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["item", "header", "trigger", "panel"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a trigger's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Faq, { value: [] });

    expect(classes(scene, "trigger-sizes")).toEqual(
      ["after", ...tokensOf(s.trigger, s.vertical, s.third)].sort(),
    );
  });
});
