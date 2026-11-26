import { Tabs } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { TabsStyle } from "../../src/index.ts";
import { hidden, tabs as rules } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { color: "black" },
  list: { gap: 4 },
  tab: { padding: 8 },
  // An author display, which beats the user agent's rule for the hidden attribute.
  panel: { display: "grid" },
  indicator: { display: "block" },
  horizontal: { flexDirection: "row" },
  vertical: { flexDirection: "column" },
  none: { transformOrigin: "center" },
  left: { transformOrigin: "right" },
  right: { transformOrigin: "left" },
  up: { transformOrigin: "bottom" },
  down: { transformOrigin: "top" },
  active: { fontWeight: 700 },
  disabled: { opacity: 0.5 },
  hidden: { visibility: "hidden" },
  starting: { translate: "8px 0" },
  ending: { scale: "0.9" },
  first: { borderTopWidth: 1 },
  third: { borderBottomWidth: 1 },
});

// A style for each value an enumerated attribute takes, so a value read wrongly shows.
const common = (state: TabsStyle.State) => [s[state.orientation], s[state.activationDirection]];

const look = {
  root: (state) => [s.root, common(state)],
  list: (state) => [s.list, common(state)],
  tab: (state) => [s.tab, common(state), state.active && s.active, state.disabled && s.disabled],
  panel: (state) => [
    s.panel,
    common(state),
    state.index === 0 && s.first,
    state.index === 2 && s.third,
    state.hidden && s.hidden,
    state.transitionStatus === "starting" && s.starting,
    state.transitionStatus === "ending" && s.ending,
  ],
  indicator: (state) => [s.indicator, common(state)],
} satisfies TabsStyle.Styles;

const Sections = TabsStyle.styled(Tabs, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { color: "navy" },
  // Also the property this package's rule sets there: the rule's class shows beside the first
  // styles object's, and this one replaces it, as a rule applied before the app's styles must.
  list: { gap: 8, position: "sticky" },
  tab: { padding: 12 },
  panel: { display: "flex" },
  indicator: { display: "inline" },
});

const Relooked = TabsStyle.styled(Tabs, look, {
  root: later.root,
  list: later.list,
  tab: later.tab,
  panel: later.panel,
  indicator: later.indicator,
});

const values = ["overview", "projects", "account"] as const;

const entries = [
  { value: "overview" },
  { value: "projects", disabled: true },
  { value: "account" },
];

const Props = Schema.Struct({
  value: Schema.NullOr(Schema.Literals(values)),
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
  keepMounted: Schema.optional(Schema.Boolean),
});

const settings = (Styled: typeof Sections) =>
  Html.component({
    name: "Settings",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: { ...h.props, tabs: entries },
        onEmit: { Selected: () => undefined },
        view: (tabs) =>
          tabs.root(h.div.attr("data-testid", "root")).children(
            tabs.list(h.div.attr("data-testid", "list")).children(
              values.map((value) =>
                tabs
                  .tab({
                    element: h.button.class("before").attr("data-testid", `tab-${value}`),
                    value,
                  })
                  .class("after")
                  .children(value),
              ),
              tabs.indicator(h.span.attr("data-testid", "indicator")),
            ),
            values.map((value) =>
              tabs.panel({ element: h.div.attr("data-testid", `panel-${value}`), value }),
            ),
          ),
      }),
  });

const Settings = settings(Sections);

// The Model of tabs that showed `value` last. A Scene expands a headless child from the Model its
// `init` gives the current props unless it is given one.
const showing = (value: (typeof values)[number]) => initialModel(Tabs, { value, tabs: entries });

// What every part of a horizontal list shows before the active tab first changes.
const rest = [s.horizontal, s.none];

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// A tab's classes, without the class the app chained on the part's result.
const tabClasses = (scene: Scene.Steps.Any, value: (typeof values)[number]) =>
  classes(scene, `tab-${value}`).filter((token) => token !== "after");

describe("TabsStyle.styled", () => {
  it("styles each tab by whether it is active and disabled", () => {
    const scene = Scene.start(Settings, { value: "overview" });

    expect(tabClasses(scene, "overview")).toEqual(tokensOf(s.tab, rest, s.active));
    expect(tabClasses(scene, "projects")).toEqual(tokensOf(s.tab, rest, s.disabled));
    expect(tabClasses(scene, "account")).toEqual(tokensOf(s.tab, rest));
  });

  it("styles every part by the orientation", () => {
    const scene = Scene.start(Settings, { value: "overview", orientation: "vertical" });
    const vertical = [s.vertical, s.none];

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, vertical));
    expect(classes(scene, "list")).toEqual(tokensOf(rules.list, s.list, vertical));
    expect(tabClasses(scene, "account")).toEqual(tokensOf(s.tab, vertical));
    expect(classes(scene, "panel-overview")).toEqual(tokensOf(s.panel, vertical, s.first));
    expect(classes(scene, "indicator")).toEqual(tokensOf(s.indicator, vertical, hidden.element));
  });

  it.each([
    { from: "overview", to: "account", orientation: "horizontal", moved: [s.horizontal, s.right] },
    { from: "account", to: "overview", orientation: "horizontal", moved: [s.horizontal, s.left] },
    { from: "overview", to: "account", orientation: "vertical", moved: [s.vertical, s.down] },
    { from: "account", to: "overview", orientation: "vertical", moved: [s.vertical, s.up] },
  ] as const)(
    "styles the panel that enters, the one that leaves and every part's direction from $from to $to in a $orientation list",
    ({ from, to, orientation, moved }) => {
      const scene = Scene.start(Settings, { value: to, orientation }).givenChild(
        Tabs,
        showing(from),
      );

      const edge = { overview: s.first, projects: [], account: s.third };

      expect(classes(scene, `panel-${to}`)).toEqual(tokensOf(s.panel, moved, edge[to], s.starting));
      expect(classes(scene, `panel-${from}`)).toEqual(
        tokensOf(s.panel, moved, edge[from], s.ending),
      );
      expect(classes(scene, "root")).toEqual(tokensOf(s.root, moved));
      expect(tabClasses(scene, to)).toEqual(tokensOf(s.tab, moved, s.active));
      expect(scene.query(Locator.testId("panel-projects"))).toBeUndefined();
    },
  );

  it("hides a panel that is kept mounted, whatever display its styles set", () => {
    const scene = Scene.start(Settings, { value: "overview", keepMounted: true });

    expect(classes(scene, "panel-overview")).toEqual(tokensOf(s.panel, rest, s.first));
    expect(classes(scene, "panel-account")).toEqual(
      tokensOf(s.panel, rest, s.third, s.hidden, hidden.element),
    );
    // The same number of classes: this package's display replaced the styles' own.
    expect(classes(scene, "panel-account")).toHaveLength(
      tokensOf(s.panel, rest, s.third, s.hidden).length,
    );
  });

  it("hides the indicator until the active tab is measured", () => {
    const scene = Scene.start(Settings, { value: "overview" });

    expect(classes(scene, "indicator")).toEqual(tokensOf(s.indicator, rest, hidden.element));

    scene.givenChild(Tabs, { ...showing("overview"), indicator: true });
    expect(classes(scene, "indicator")).toEqual(tokensOf(s.indicator, rest));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(settings(Relooked), { value: "overview" }).givenChild(Tabs, {
      ...showing("overview"),
      indicator: true,
    });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root, rest));
    expect(classes(scene, "list")).toEqual(tokensOf(rules.list, later.list, rest));
    expect(tabClasses(scene, "overview")).toEqual(tokensOf(later.tab, rest, s.active));
    expect(classes(scene, "panel-overview")).toEqual(tokensOf(later.panel, rest, s.first));
    expect(classes(scene, "indicator")).toEqual(tokensOf(later.indicator, rest));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "list", "tab", "panel", "indicator"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a tab's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Settings, { value: "overview" });

    expect(classes(scene, "tab-account")).toEqual(["after", ...tokensOf(s.tab, rest)].sort());
  });
});
