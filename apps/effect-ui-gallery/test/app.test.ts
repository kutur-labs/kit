// The gallery on Effect UI's test host: the whole tree runs, with a Router in memory, and its
// view is data. Its routes, titles and links, and the theme its picker writes on <html>.
import type { HtmlHead } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import { App } from "../src/app.ts";
import { AppRoute } from "../src/routes.ts";

const at = (url: string) =>
  Layer.mergeAll(Router.memory({ routes: AppRoute, url }), TestHost.layer());

const play = HtmlPlay.make(App, Router.props(AppRoute));

const navigate = (href: string) => Effect.flatMap(Router.Router, (router) => router.navigate(href));

const heading = (name: string) => HtmlLocator.role("heading", { name, level: 1 });

// The header's link to the page being shown.
const current = Locator.inside(
  HtmlLocator.role("navigation", { name: "Pages" }),
  Locator.attr("aria-current", "page"),
);

// A choice of the picker beside the page.
const choice = (group: string, name: string) =>
  Locator.inside(
    Locator.inside(HtmlLocator.role("complementary"), HtmlLocator.role("group", { name: group })),
    HtmlLocator.role("button", { name }),
  );

const pages = [
  { path: "/", title: "Overview", heading: "Effect UI's components, drawn with strict-css" },
  { path: "/button", title: "Button", heading: "Button" },
  { path: "/dialog", title: "Dialog", heading: "Dialog" },
  { path: "/field", title: "Field", heading: "Field" },
  { path: "/input", title: "Input", heading: "Input" },
  { path: "/select", title: "Select", heading: "Select" },
  { path: "/autocomplete", title: "Autocomplete", heading: "Autocomplete" },
  { path: "/combobox", title: "Combobox", heading: "Combobox" },
  { path: "/fieldset", title: "Fieldset", heading: "Fieldset" },
  { path: "/file-drop", title: "FileDrop", heading: "FileDrop" },
  { path: "/form", title: "Form", heading: "Form" },
  { path: "/number-field", title: "NumberField", heading: "NumberField" },
  { path: "/otp-field", title: "OTPField", heading: "OTPField" },
  { path: "/checkbox", title: "Checkbox", heading: "Checkbox" },
  { path: "/checkbox-group", title: "CheckboxGroup", heading: "CheckboxGroup" },
  { path: "/radio-group", title: "RadioGroup", heading: "RadioGroup" },
  { path: "/slider", title: "Slider", heading: "Slider" },
  { path: "/switch", title: "Switch", heading: "Switch" },
  { path: "/toggle", title: "Toggle", heading: "Toggle" },
  { path: "/toggle-group", title: "ToggleGroup", heading: "ToggleGroup" },
  { path: "/avatar", title: "Avatar", heading: "Avatar" },
  { path: "/calendar", title: "Calendar", heading: "Calendar" },
  { path: "/date-field", title: "DateField", heading: "DateField" },
  { path: "/date-picker", title: "DatePicker", heading: "DatePicker" },
  { path: "/time-field", title: "TimeField", heading: "TimeField" },
  { path: "/meter", title: "Meter", heading: "Meter" },
  { path: "/progress", title: "Progress", heading: "Progress" },
  { path: "/range-calendar", title: "RangeCalendar", heading: "RangeCalendar" },
  { path: "/alert-dialog", title: "AlertDialog", heading: "AlertDialog" },
  { path: "/drawer", title: "Drawer", heading: "Drawer" },
  { path: "/menu", title: "Menu", heading: "Menu" },
  { path: "/menubar", title: "Menubar", heading: "Menubar" },
  { path: "/popover", title: "Popover", heading: "Popover" },
  { path: "/preview-card", title: "PreviewCard", heading: "PreviewCard" },
  { path: "/toast", title: "Toast", heading: "Toast" },
  { path: "/tooltip", title: "Tooltip", heading: "Tooltip" },
  { path: "/accordion", title: "Accordion", heading: "Accordion" },
  { path: "/collapsible", title: "Collapsible", heading: "Collapsible" },
  { path: "/navigation-menu", title: "NavigationMenu", heading: "NavigationMenu" },
  { path: "/scroll-area", title: "ScrollArea", heading: "ScrollArea" },
  { path: "/separator", title: "Separator", heading: "Separator" },
  { path: "/tabs", title: "Tabs", heading: "Tabs" },
  { path: "/toolbar", title: "Toolbar", heading: "Toolbar" },
  { path: "/virtual-list", title: "VirtualList", heading: "VirtualList" },
];

describe("the gallery", () => {
  it.layer(at("/"), { buildPerTest: true })((it) => {
    // Visits every gallery page sequentially; needs more than Vitest's 5s default on busy runners.
    it.effect(
      "shows each page, titled and with its link alone marked current",
      () =>
        Effect.gen(function* () {
          const app = yield* play;

          for (const page of pages) {
            yield* navigate(page.path);
            yield* app.expect(heading(page.heading)).toExist();
            yield* app.expect(current).toHaveCount(1);
            yield* app.expect(current).toHaveText(page.title);
            expect(app.root.head().title, page.path).toBe(`${page.title} · @kutur-kit/effect-ui`);
          }
        }),
      15_000,
    );

    it.effect("shows Not found for a path that names no page, with no link marked current", () =>
      Effect.gen(function* () {
        const app = yield* play;

        for (const url of ["/no-such-component", "/button/extra"]) {
          yield* navigate(url);
          yield* app.expect(heading("Not found")).toExist();
          yield* app.expect(current).toBeAbsent();
          expect(app.root.head().title, url).toBe("Not found · @kutur-kit/effect-ui");
        }
      }),
    );

    it.effect("writes the picked theme on <html>, and keeps it from page to page", () =>
      Effect.gen(function* () {
        const app = yield* play;
        const written = () => [...app.root.head<HtmlHead.HtmlHead>().html.class].sort();

        yield* app.expect(choice("Scheme", "System")).toHaveAttribute("aria-pressed", "true");

        const initial = written();

        expect(initial).not.toEqual([]);

        yield* app.click(choice("Scheme", "Dark"));

        const dark = written();

        // The system's scheme is the build's on the root and draws no class: the dark one adds
        // its own, and keeps every other.
        expect(dark).toHaveLength(initial.length + 1);
        expect(dark).toEqual(expect.arrayContaining(initial));

        yield* app.click(choice("Accent", "Violet"));
        yield* app.click(choice("Radius", "Full"));
        yield* app.click(choice("Density", "Roomy"));

        const picked = written();

        yield* app.expect(choice("Accent", "Violet")).toHaveAttribute("aria-pressed", "true");
        yield* app.expect(choice("Accent", "Blue")).toHaveAttribute("aria-pressed", "false");
        // The defaults of the accent, the radius and the density are the package's own, and
        // draw no class: each of the three picked adds its theme's.
        expect(picked.length).toBeGreaterThan(dark.length);
        expect(picked).toEqual(expect.arrayContaining(dark));

        yield* navigate("/select");
        yield* app.expect(heading("Select")).toExist();
        expect(written()).toEqual(picked);

        yield* app.click(choice("Accent", "Blue"));
        yield* app.click(choice("Radius", "6"));
        yield* app.click(choice("Density", "Compact"));
        expect(written()).toEqual(dark);
      }),
    );
  });
});
