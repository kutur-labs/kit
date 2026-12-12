// The gallery: @kutur-kit/effect-ui on pages of its own, in a shell drawn with that package. It
// holds the route, and the theme its picker chooses, which it writes on <html> as the props of
// one recipe.

import { Button } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogTitle,
  DialogViewport,
} from "@kutur-kit/effect-ui/dialog";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Match, Schema } from "effect";
import { Head, Router, UiSchema, type View } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";

import { dot, looks, overrides, themeDialog } from "./app.css.ts";
import { entries, families } from "./catalog.ts";
import { Sliders, pageHeader, stack } from "./kit.ts";
import { AccordionPage } from "./pages/accordion.ts";
import { AlertDialogPage } from "./pages/alert-dialog.ts";
import { AutocompletePage } from "./pages/autocomplete.ts";
import { AvatarPage } from "./pages/avatar.ts";
import { ButtonPage } from "./pages/button.ts";
import { CalendarPage } from "./pages/calendar.ts";
import { CheckboxGroupPage } from "./pages/checkbox-group.ts";
import { CheckboxPage } from "./pages/checkbox.ts";
import { CollapsiblePage } from "./pages/collapsible.ts";
import { ComboboxPage } from "./pages/combobox.ts";
import { DateFieldPage } from "./pages/date-field.ts";
import { DatePickerPage } from "./pages/date-picker.ts";
import { DialogPage } from "./pages/dialog.ts";
import { DrawerPage } from "./pages/drawer.ts";
import { FieldPage } from "./pages/field.ts";
import { FieldsetPage } from "./pages/fieldset.ts";
import { FileDropPage } from "./pages/file-drop.ts";
import { FormPage } from "./pages/form.ts";
import { InputPage } from "./pages/input.ts";
import { MenuPage } from "./pages/menu.ts";
import { MenubarPage } from "./pages/menubar.ts";
import { MeterPage } from "./pages/meter.ts";
import { NavigationMenuPage } from "./pages/navigation-menu.ts";
import { NumberFieldPage } from "./pages/number-field.ts";
import { OTPFieldPage } from "./pages/otp-field.ts";
import { OverviewPage } from "./pages/overview.ts";
import { PopoverPage } from "./pages/popover.ts";
import { PreviewCardPage } from "./pages/preview-card.ts";
import { ProgressPage } from "./pages/progress.ts";
import { RadioGroupPage } from "./pages/radio-group.ts";
import { RangeCalendarPage } from "./pages/range-calendar.ts";
import { ScrollAreaPage } from "./pages/scroll-area.ts";
import { SelectPage } from "./pages/select.ts";
import { SeparatorPage } from "./pages/separator.ts";
import { SliderPage } from "./pages/slider.ts";
import { SwitchPage } from "./pages/switch.ts";
import { TabsPage } from "./pages/tabs.ts";
import { TimeFieldPage } from "./pages/time-field.ts";
import { ToastPage } from "./pages/toast.ts";
import { ToggleGroupPage } from "./pages/toggle-group.ts";
import { TogglePage } from "./pages/toggle.ts";
import { ToolbarPage } from "./pages/toolbar.ts";
import { TooltipPage } from "./pages/tooltip.ts";
import { VirtualListPage } from "./pages/virtual-list.ts";
import { AppRoute, ComponentPage } from "./routes.ts";
import { body, html } from "./theme.css.ts";
import { Accent, Corner, Density, Scheme, Theme, initial } from "./theme.ts";

import { button } from "@kutur-kit/effect-ui/button.css";

/** A page of the gallery: the overview at `/`, or one component's. */
const Shown = Schema.Literals(["overview", ...ComponentPage.literals]);

type Shown = typeof Shown.Type;

// Each page's name: its link's text and the document's title.
const titles: ReadonlyMap<Shown, string> = new Map<Shown, string>([
  ["overview", "Overview"],
  ...entries.map(({ page, title }) => [page, title] as const),
]);

const titleOf = (shown: Shown) => titles.get(shown) ?? shown;

// The navigation's groups, in the order it lists them: the overview, then each family.
const groups: ReadonlyArray<Readonly<{ name: string; pages: ReadonlyArray<Shown> }>> = [
  { name: "Start", pages: ["overview"] },
  ...families.map(({ name, pages }) => ({ name, pages: pages.map(({ page }) => page) })),
];

const hrefOf = (shown: Shown) =>
  AppRoute.print(
    shown === "overview" ? AppRoute.Home() : AppRoute.Component({ params: { page: shown } }),
  );

// The page a route names, or none for a path the gallery has no page at.
const shownOf = (route: AppRoute): Shown | undefined =>
  AppRoute.match(route, {
    Home: () => "overview" as const,
    Component: ({ params }) => params.page,
    NotFound: () => undefined,
  });

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  ChoseScheme: { scheme: Scheme },
  ChoseAccent: { accent: Accent },
  ChoseCorner: { corner: Corner },
  ChoseDensity: { density: Density },
  OpenedTheme: {},
  ClosedTheme: {},
});

export type AppMessage = typeof AppMessage.Type;

type Choice<Value extends string> = Readonly<{ value: Value; label: string }>;

const schemes: ReadonlyArray<Choice<Scheme>> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const accents: ReadonlyArray<Choice<Accent>> = [
  { value: "blue", label: "Blue" },
  { value: "mono", label: "Mono" },
  { value: "violet", label: "Violet" },
  { value: "green", label: "Green" },
  { value: "amber", label: "Amber" },
  { value: "rose", label: "Rose" },
];

const corners: ReadonlyArray<Choice<Corner>> = [
  { value: "none", label: "0" },
  { value: "small", label: "6" },
  { value: "medium", label: "12" },
  { value: "large", label: "16" },
  { value: "full", label: "Full" },
];

const densities: ReadonlyArray<Choice<Density>> = [
  { value: "compact", label: "Compact" },
  { value: "regular", label: "Regular" },
  { value: "roomy", label: "Roomy" },
];

// One choice of several as a row of buttons, the chosen one pressed.
const segmented = <Value extends string>(
  h: Html.H<AppMessage>,
  name: string,
  choices: ReadonlyArray<Choice<Value>>,
  chosen: Value,
  onChoose: (value: Value) => AppMessage,
) =>
  Style.on(h, "div", looks.segments)
    .attrs({ role: "group", "aria-label": name })
    .children(
      choices.map(({ value, label }) =>
        Button(h, {
          variant: value === chosen ? "outline" : "ghost",
          style: value === chosen ? overrides.segmentChosen : overrides.segmentIdle,
          onPress: onChoose(value),
        })
          .key(value)
          .attr("aria-pressed", value === chosen ? "true" : "false")
          .children(label),
      ),
    );

const group = (h: Html.H<AppMessage>, name: string, control: View.Content<AppMessage, never>) =>
  Style.on(h, "div", looks.group).children(Style.on(h, "div", looks.label).children(name), control);

// The picker: the scheme, and one theme for each group of the package's knobs.
const themePanel = (h: Html.H<AppMessage>, theme: Theme) =>
  Style.on(h, "div", looks.panel).children(
    group(
      h,
      "Scheme",
      segmented(h, "Scheme", schemes, theme.scheme, (scheme) => AppMessage.ChoseScheme({ scheme })),
    ),
    group(
      h,
      "Accent",
      Style.on(h, "div", looks.swatches)
        .attrs({ role: "group", "aria-label": "Accent" })
        .children(
          accents.map(({ value, label }) =>
            Button(h, {
              variant: value === theme.accent ? "outline" : "ghost",
              size: "sm",
              icon: "only",
              onPress: AppMessage.ChoseAccent({ accent: value }),
            })
              .key(value)
              .attrs({
                "aria-label": label,
                "aria-pressed": value === theme.accent ? "true" : "false",
              })
              .children(Style.on(h, "span", dot, { props: { accent: value } })),
          ),
        ),
    ),
    group(
      h,
      "Radius",
      segmented(h, "Radius", corners, theme.corner, (corner) => AppMessage.ChoseCorner({ corner })),
    ),
    group(
      h,
      "Density",
      segmented(h, "Density", densities, theme.density, (density) =>
        AppMessage.ChoseDensity({ density }),
      ),
    ),
    Style.on(h, "p", looks.note).children(
      "Each choice is a ",
      Style.on(h, "code", looks.mono).children("Token.theme"),
      " class on <html>. Every page follows, and what the top layer holds.",
    ),
  );

const notFound = (h: Html.H<AppMessage>) =>
  stack(h).children(
    pageHeader(h, {
      eyebrow: "404",
      title: "Not found",
      lead: "The gallery has no page at this path.",
    }),
    h.p.children(
      Style.on(h, "a", button, {
        props: {
          variant: "outline",
          tone: undefined,
          size: undefined,
          icon: undefined,
          active: undefined,
          disabled: undefined,
        },
      })
        .attr("href", hrefOf("overview"))
        .children("Overview"),
    ),
  );

/**
 * The gallery: a header with its pages' links, the page the route names and the theme picker,
 * beside the page where there is room and in a dialog where there is not. The server renders it
 * at the request's URL and the browser hydrates it, then follows links without loading a
 * document.
 */
export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  // The server knows no theme, so every page starts at `initial`.
  model: Schema.Struct({ route: AppRoute, theme: Theme, themeOpen: Schema.Boolean }),
  message: AppMessage,
}).make({
  init: ($) => ({ route: $.props.route, theme: initial, themeOpen: false }),

  update: {
    // A link followed from the Theme dialog would leave it open over the new page otherwise.
    ChangedRoute: ($, { route }) => $.evolve({ route, themeOpen: false }),
    ChoseScheme: ($, { scheme }) => $.evolve({ theme: (theme) => ({ ...theme, scheme }) }),
    ChoseAccent: ($, { accent }) => $.evolve({ theme: (theme) => ({ ...theme, accent }) }),
    ChoseCorner: ($, { corner }) => $.evolve({ theme: (theme) => ({ ...theme, corner }) }),
    ChoseDensity: ($, { density }) => $.evolve({ theme: (theme) => ({ ...theme, density }) }),
    OpenedTheme: ($) => $.evolve({ themeOpen: true }),
    ClosedTheme: ($) => $.evolve({ themeOpen: false }),
  },

  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route })),
  ],

  head: ({ model }) => {
    const shown = shownOf(model.route);

    return [
      Head.title(`${shown === undefined ? "Not found" : titleOf(shown)} · @kutur-kit/effect-ui`),
      HtmlHead.lang("en"),
      Style.htmlClass(html, model.theme),
      Style.bodyClass(body),
    ];
  },

  view: (h, model) => {
    const current = shownOf(model.route);

    return Style.on(h, "div", looks.root).children(
      Style.on(h, "header", looks.header).children(
        Style.on(h, "div", looks.bar).children(
          Style.on(h, "a", looks.wordmark)
            .attr("href", hrefOf("overview"))
            .children(
              Style.on(h, "span", looks.mark)
                .attr("aria-hidden", "true")
                .children(Style.on(h, "span", looks.notch)),
              "effect-ui",
              Style.on(h, "span", looks.version).children("alpha"),
            ),
          Style.on(h, "div", looks.end).children(
            Dialog(h, {
              props: { open: model.themeOpen },
              onEmit: {
                RequestedOpen: () => AppMessage.OpenedTheme(),
                RequestedClose: () => AppMessage.ClosedTheme(),
                Settled: () => undefined,
              },
              view: (dialog) =>
                Style.on(h, "div", looks.themeButton).children(
                  dialog
                    .trigger(
                      Button(h, {
                        variant: "ghost",
                        size: "sm",
                        icon: "start",
                        active: dialog.open,
                      }),
                    )
                    .children(Sliders(h), "Theme"),
                  dialog.portal(h.div)?.children(
                    DialogBackdrop(h, dialog),
                    DialogViewport(h, dialog, { style: themeDialog.viewport }).children(
                      DialogPopup(h, dialog, {
                        style:
                          dialog.transitionStatus === null
                            ? themeDialog.sheet
                            : themeDialog.sheetAway,
                      }).children(
                        DialogTitle(h, dialog).children("Theme"),
                        DialogClose(h, dialog),
                        themePanel(h, model.theme),
                      ),
                    ),
                  ),
                ),
            }),
          ),
        ),
      ),
      Style.on(h, "div", looks.layout).children(
        Style.on(h, "nav", looks.nav)
          .attr("aria-label", "Pages")
          .children(
            groups.map(({ name, pages }) =>
              Style.on(h, "div", looks.navGroup)
                .key(name)
                .children(
                  Style.on(h, "div", looks.navLabel).children(name),
                  pages.map((shown) =>
                    Style.on(h, "a", button, {
                      props: {
                        variant: "ghost",
                        tone: undefined,
                        size: "sm",
                        icon: undefined,
                        active: undefined,
                        disabled: undefined,
                      },
                      override: shown === current ? overrides.current : overrides.link,
                    })
                      .key(shown)
                      .attrs({
                        href: hrefOf(shown),
                        "aria-current": shown === current ? "page" : undefined,
                      })
                      .children(titleOf(shown)),
                  ),
                ),
            ),
          ),
        Style.on(h, "main", looks.main).children(
          Match.value(current)
            .pipe(
              Match.when("overview", () => OverviewPage(h, {})),
              Match.when("accordion", () => AccordionPage(h, {})),
              Match.when("alert-dialog", () => AlertDialogPage(h, {})),
              Match.when("autocomplete", () => AutocompletePage(h, {})),
              Match.when("avatar", () => AvatarPage(h, {})),
              Match.when("button", () => ButtonPage(h, {})),
              Match.when("calendar", () => CalendarPage(h, {})),
              Match.when("checkbox", () => CheckboxPage(h, {})),
              Match.when("checkbox-group", () => CheckboxGroupPage(h, {})),
              Match.when("collapsible", () => CollapsiblePage(h, {})),
              Match.when("combobox", () => ComboboxPage(h, {})),
              Match.when("date-field", () => DateFieldPage(h, {})),
              Match.when("date-picker", () => DatePickerPage(h, {})),
              Match.when("dialog", () => DialogPage(h, {})),
              Match.when("drawer", () => DrawerPage(h, {})),
              // A pipe takes 20 functions at most: the pages go on in a second one.
            )
            .pipe(
              Match.when("field", () => FieldPage(h, {})),
              Match.when("fieldset", () => FieldsetPage(h, {})),
              Match.when("file-drop", () => FileDropPage(h, {})),
              Match.when("form", () => FormPage(h, {})),
              Match.when("input", () => InputPage(h, {})),
              Match.when("menu", () => MenuPage(h, {})),
              Match.when("menubar", () => MenubarPage(h, {})),
              Match.when("meter", () => MeterPage(h, {})),
              Match.when("navigation-menu", () => NavigationMenuPage(h, {})),
              Match.when("number-field", () => NumberFieldPage(h, {})),
              Match.when("otp-field", () => OTPFieldPage(h, {})),
              Match.when("popover", () => PopoverPage(h, {})),
              Match.when("preview-card", () => PreviewCardPage(h, {})),
              Match.when("progress", () => ProgressPage(h, {})),
              Match.when("radio-group", () => RadioGroupPage(h, {})),
            )
            .pipe(
              Match.when("range-calendar", () => RangeCalendarPage(h, {})),
              Match.when("scroll-area", () => ScrollAreaPage(h, {})),
              Match.when("select", () => SelectPage(h, {})),
              Match.when("separator", () => SeparatorPage(h, {})),
              Match.when("slider", () => SliderPage(h, {})),
              Match.when("switch", () => SwitchPage(h, {})),
              Match.when("tabs", () => TabsPage(h, {})),
              Match.when("time-field", () => TimeFieldPage(h, {})),
              Match.when("toast", () => ToastPage(h, {})),
              Match.when("toggle", () => TogglePage(h, {})),
              Match.when("toggle-group", () => ToggleGroupPage(h, {})),
              Match.when("toolbar", () => ToolbarPage(h, {})),
              Match.when("tooltip", () => TooltipPage(h, {})),
              Match.when("virtual-list", () => VirtualListPage(h, {})),
              Match.when(undefined, () => notFound(h)),
              Match.exhaustive,
            ),
        ),
        Style.on(h, "aside", looks.aside)
          .attr("aria-labelledby", "theme-panel")
          .children(
            Style.on(h, "div", looks.panel).children(
              Style.on(h, "h2", looks.panelTitle).id("theme-panel").children("Theme"),
              themePanel(h, model.theme),
            ),
          ),
      ),
    );
  },
});
