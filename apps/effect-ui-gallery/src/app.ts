// The gallery: @kutur-kit/effect-ui on pages of its own, in a shell drawn with that package. It
// holds the route, and the theme its picker chooses, which it writes on <html> as
// `stylex.createTheme` classes.
import { Head, Router, UiSchema, type View } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Button, buttonStyles } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogTitle,
  DialogViewport,
} from "@kutur-kit/effect-ui/dialog";
import { corner, focus, sizes } from "@kutur-kit/effect-ui/looks";
import { color, font, radius, space } from "@kutur-kit/effect-ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Match, Schema } from "effect";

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
import { ToastPage } from "./pages/toast.ts";
import { ToggleGroupPage } from "./pages/toggle-group.ts";
import { TogglePage } from "./pages/toggle.ts";
import { ToolbarPage } from "./pages/toolbar.ts";
import { TooltipPage } from "./pages/tooltip.ts";
import { VirtualListPage } from "./pages/virtual-list.ts";
import { AppRoute, ComponentPage } from "./routes.ts";
import {
  Accent,
  Corner,
  Density,
  Scheme,
  Theme,
  bodyClass,
  htmlClass,
  initial,
  swatches,
} from "./theme.ts";

/** A page of the gallery: the overview at `/`, or one component's. */
const Shown = Schema.Literals(["overview", ...ComponentPage.literals]);

type Shown = typeof Shown.Type;

const titles = {
  overview: "Overview",
  button: "Button",
  dialog: "Dialog",
  field: "Field",
  input: "Input",
  select: "Select",
  checkbox: "Checkbox",
  "checkbox-group": "CheckboxGroup",
  "radio-group": "RadioGroup",
  slider: "Slider",
  switch: "Switch",
  toggle: "Toggle",
  "toggle-group": "ToggleGroup",
  autocomplete: "Autocomplete",
  combobox: "Combobox",
  fieldset: "Fieldset",
  "file-drop": "FileDrop",
  form: "Form",
  "number-field": "NumberField",
  "otp-field": "OTPField",
  avatar: "Avatar",
  calendar: "Calendar",
  "date-field": "DateField",
  "date-picker": "DatePicker",
  meter: "Meter",
  progress: "Progress",
  "range-calendar": "RangeCalendar",
  "alert-dialog": "AlertDialog",
  drawer: "Drawer",
  menu: "Menu",
  menubar: "Menubar",
  popover: "Popover",
  "preview-card": "PreviewCard",
  toast: "Toast",
  tooltip: "Tooltip",
  accordion: "Accordion",
  collapsible: "Collapsible",
  "navigation-menu": "NavigationMenu",
  "scroll-area": "ScrollArea",
  separator: "Separator",
  tabs: "Tabs",
  toolbar: "Toolbar",
  "virtual-list": "VirtualList",
} satisfies Record<Shown, string>;

// The navigation's groups, in the order it lists them.
const groups: ReadonlyArray<Readonly<{ name: string; pages: ReadonlyArray<Shown> }>> = [
  { name: "Start", pages: ["overview"] },
  { name: "Components", pages: ComponentPage.literals },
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

// Where the sticky header ends, which the theme panel's offset counts on.
const headerSize = "3.5rem";

const s = stylex.create({
  root: { minBlockSize: "100dvh", backgroundColor: color.bg, color: color.fg },
  header: {
    position: "sticky",
    insetBlockStart: 0,
    zIndex: 1,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: "solid",
    borderBlockEndColor: color.border,
    backgroundColor: `color-mix(in oklab, ${color.bg} 80%, transparent)`,
    backdropFilter: "saturate(180%) blur(12px)",
  },
  bar: {
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.x4,
    minBlockSize: headerSize,
    maxInlineSize: "88rem",
    marginInline: "auto",
    paddingInline: { default: space.x6, "@media (max-width: 40rem)": space.x4 },
  },
  wordmark: {
    display: "inline-flex",
    gap: space.x2,
    alignItems: "center",
    minBlockSize: { default: "2rem", "@media (pointer: coarse)": "2.75rem" },
    color: color.fg,
    fontSize: font.md,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineMd,
    textDecorationLine: "none",
  },
  // The mark: the page's text color with a notch in the page's own.
  mark: {
    display: "grid",
    placeItems: "center",
    inlineSize: "1.25rem",
    blockSize: "1.25rem",
    backgroundColor: { default: color.fg, "@media (forced-colors: active)": "CanvasText" },
    forcedColorAdjust: "none",
  },
  notch: {
    inlineSize: "0.375rem",
    blockSize: "0.375rem",
    borderRadius: radius.full,
    backgroundColor: { default: color.bg, "@media (forced-colors: active)": "Canvas" },
  },
  version: {
    color: color.fgMuted,
    fontFamily: font.mono,
    fontSize: font.xs,
    fontWeight: font.regular,
    letterSpacing: 0,
  },
  end: { display: "flex", alignItems: "center", gap: space.x1 },
  // The panel replaces the Theme dialog where it fits.
  themeButton: { display: { default: "inline-flex", "@media (min-width: 72rem)": "none" } },
  // The pages' links beside the page, the page, and the picker beside it. Below 72rem the links
  // are a row over the page and the picker is the Theme dialog.
  layout: {
    boxSizing: "border-box",
    display: { default: "block", "@media (min-width: 72rem)": "grid" },
    gridTemplateColumns: {
      default: null,
      "@media (min-width: 72rem)": "11rem minmax(0, 1fr) 15rem",
    },
    columnGap: space.x12,
    maxInlineSize: "88rem",
    marginInline: "auto",
    paddingInline: { default: space.x6, "@media (max-width: 40rem)": space.x4 },
  },
  // Beside the page it is a column that stays while the page scrolls. Over the page it is one
  // row that scrolls sideways, out to the screen's edges.
  nav: {
    position: { default: null, "@media (min-width: 72rem)": "sticky" },
    insetBlockStart: headerSize,
    display: "flex",
    flexDirection: { default: "row", "@media (min-width: 72rem)": "column" },
    gap: { default: space.x1, "@media (min-width: 72rem)": space.x6 },
    alignSelf: "start",
    boxSizing: "border-box",
    maxBlockSize: { default: null, "@media (min-width: 72rem)": `calc(100dvh - ${headerSize})` },
    marginInline: {
      default: `calc(-1 * ${space.x6})`,
      "@media (max-width: 40rem)": `calc(-1 * ${space.x4})`,
      "@media (min-width: 72rem)": `calc(-1 * ${space.x2}) 0`,
    },
    paddingBlock: { default: space.x3, "@media (min-width: 72rem)": "3rem" },
    paddingInline: {
      default: space.x6,
      "@media (max-width: 40rem)": space.x4,
      "@media (min-width: 72rem)": 0,
    },
    overflowX: { default: "auto", "@media (min-width: 72rem)": "visible" },
    overflowY: { default: "visible", "@media (min-width: 72rem)": "auto" },
    scrollbarWidth: "none",
  },
  navGroup: {
    display: "flex",
    flexDirection: { default: "row", "@media (min-width: 72rem)": "column" },
    gap: { default: space.x1, "@media (min-width: 72rem)": 2 },
  },
  // A group's name shows where the links are a column.
  navLabel: {
    display: { default: "none", "@media (min-width: 72rem)": "block" },
    paddingBlock: space.x1,
    paddingInline: space.x2,
    color: color.fgMuted,
    fontSize: font.xs,
    fontWeight: font.quiet,
    lineHeight: font.lineXs,
  },
  // A link to another page rests muted and light, so the current one reads as the place.
  link: {
    justifyContent: "flex-start",
    paddingInline: space.x2,
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
    fontWeight: font.text,
  },
  // Forced colors keep neither the fill nor the text color, so there the current page takes the
  // system's selection colors.
  current: {
    justifyContent: "flex-start",
    paddingInline: space.x2,
    backgroundColor: { default: color.bgHover, "@media (forced-colors: active)": "Highlight" },
    color: { default: color.fg, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
  main: {
    boxSizing: "border-box",
    minInlineSize: 0,
    paddingBlock: {
      default: "1.5rem 4rem",
      "@media (min-width: 72rem)": "3rem 6rem",
    },
  },
  // Beside the page, below the header, and still while the page scrolls.
  aside: {
    display: { default: "none", "@media (min-width: 72rem)": "block" },
    position: "sticky",
    insetBlockStart: headerSize,
    alignSelf: "start",
    boxSizing: "border-box",
    maxBlockSize: `calc(100dvh - ${headerSize})`,
    paddingBlock: "3rem",
    overflowY: "auto",
  },
  panel: { display: "grid", gap: space.x5 },
  panelTitle: {
    margin: 0,
    fontSize: font.md,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineMd,
  },
  group: { display: "grid", gap: space.gap },
  label: {
    color: color.fgMuted,
    fontSize: font.sm,
    fontWeight: font.quiet,
    lineHeight: font.lineSm,
  },
  // A track of small choices, the chosen one raised off it. It takes their size, so its corner
  // is theirs and 2px: the two are concentric across the track's padding.
  segments: {
    boxSizing: "border-box",
    display: "grid",
    gridAutoColumns: "minmax(0, 1fr)",
    gridAutoFlow: "column",
    gap: 2,
    paddingBlock: 2,
    paddingInline: 2,
    borderRadius: {
      default: `calc(${radius.control} + 2px)`,
      "@supports (corner-shape: squircle)": `calc(${radius.controlSmooth} + 2px)`,
    },
    cornerShape: radius.curve,
    backgroundColor: color.field,
  },
  segment: { minInlineSize: 0, paddingInline: space.x1 },
  // A choice not taken rests muted on the track.
  idle: {
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
    fontWeight: font.text,
  },
  // The chosen one. Forced colors draw every edge alike, so there it takes the system's
  // selection colors.
  chosen: {
    backgroundColor: { default: color.control, "@media (forced-colors: active)": "Highlight" },
    color: { default: color.fg, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
  swatches: { display: "flex", flexWrap: "wrap", gap: space.x1 },
  // An accent's own color, which forced colors would replace with the page's.
  dot: {
    inlineSize: "0.875rem",
    blockSize: "0.875rem",
    borderRadius: radius.full,
    forcedColorAdjust: "none",
  },
  note: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.sm,
    fontWeight: font.quiet,
    lineHeight: font.lineSm,
    textWrap: "pretty",
  },
  mono: { fontFamily: font.mono, fontSize: font.xs },
  // The Theme dialog rises from the screen's end edge, as wide as the screen.
  sheetViewport: { placeItems: "end center", paddingBlock: 0, paddingInline: 0 },
  sheet: {
    gap: space.x5,
    maxInlineSize: "none",
    borderEndStartRadius: 0,
    borderEndEndRadius: 0,
    paddingBlockEnd: `max(${space.x6}, env(safe-area-inset-bottom))`,
  },
  // It slides where a dialog grows: its own first frame and exit, after the library's.
  slides: { transitionProperty: "translate, opacity" },
  below: {
    translate: { default: "0 100%", "@media (prefers-reduced-motion: reduce)": "none" },
    scale: "none",
    opacity: { default: 1, "@media (prefers-reduced-motion: reduce)": 0 },
  },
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
  { value: "default", label: "Default" },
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
  h.div
    .attrs({ role: "group", "aria-label": name, ...stylex.attrs(sizes.sm, s.segments) })
    .children(
      choices.map(({ value, label }) =>
        Button(h, {
          element: h.button.key(value),
          variant: value === chosen ? "outline" : "ghost",
          style: [s.segment, value === chosen ? s.chosen : s.idle],
          onPress: onChoose(value),
        })
          .attr("aria-pressed", value === chosen ? "true" : "false")
          .children(label),
      ),
    );

const group = (h: Html.H<AppMessage>, name: string, control: View.Content<AppMessage, never>) =>
  h.div
    .attrs(stylex.attrs(s.group))
    .children(h.div.attrs(stylex.attrs(s.label)).children(name), control);

// The picker: the scheme, and one theme for each group of the package's knobs.
const themePanel = (h: Html.H<AppMessage>, theme: Theme) =>
  h.div.attrs(stylex.attrs(s.panel)).children(
    group(
      h,
      "Scheme",
      segmented(h, "Scheme", schemes, theme.scheme, (scheme) => AppMessage.ChoseScheme({ scheme })),
    ),
    group(
      h,
      "Accent",
      h.div.attrs({ role: "group", "aria-label": "Accent", ...stylex.attrs(s.swatches) }).children(
        accents.map(({ value, label }) =>
          Button(h, {
            element: h.button.key(value),
            variant: value === theme.accent ? "outline" : "ghost",
            size: "sm",
            icon: "only",
            onPress: AppMessage.ChoseAccent({ accent: value }),
          })
            .attrs({
              "aria-label": label,
              "aria-pressed": value === theme.accent ? "true" : "false",
            })
            .children(h.span.attrs(stylex.attrs(s.dot, swatches[value]))),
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
    h.p
      .attrs(stylex.attrs(s.note))
      .children(
        "Each choice is a ",
        h.code.attrs(stylex.attrs(s.mono)).children("createTheme"),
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
      h.a
        .attrs({ href: hrefOf("overview"), ...stylex.attrs(buttonStyles({ variant: "outline" })) })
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
      Head.title(`${shown === undefined ? "Not found" : titles[shown]} · @kutur-kit/effect-ui`),
      HtmlHead.lang("en"),
      HtmlHead.htmlClass(htmlClass(model.theme)),
      HtmlHead.bodyClass(bodyClass),
    ];
  },

  view: (h, model) => {
    const current = shownOf(model.route);

    return h.div.attrs(stylex.attrs(s.root)).children(
      h.header.attrs(stylex.attrs(s.header)).children(
        h.div.attrs(stylex.attrs(s.bar)).children(
          h.a
            .attrs({
              href: hrefOf("overview"),
              ...stylex.attrs(focus.ring, corner.control, s.wordmark),
            })
            .children(
              h.span
                .attrs({ "aria-hidden": "true", ...stylex.attrs(corner.item, s.mark) })
                .children(h.span.attrs(stylex.attrs(s.notch))),
              "effect-ui",
              h.span.attrs(stylex.attrs(s.version)).children("alpha"),
            ),
          h.div.attrs(stylex.attrs(s.end)).children(
            Dialog(h, {
              props: { open: model.themeOpen },
              onEmit: {
                RequestedOpen: () => AppMessage.OpenedTheme(),
                RequestedClose: () => AppMessage.ClosedTheme(),
                Settled: () => undefined,
              },
              view: (dialog) =>
                h.div.attrs(stylex.attrs(s.themeButton)).children(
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
                  dialog.portal(h.dialog)?.children(
                    DialogBackdrop(h, dialog),
                    DialogViewport(h, dialog, { style: s.sheetViewport }).children(
                      DialogPopup(h, dialog, {
                        style: [s.sheet, s.slides, dialog.transitionStatus !== null && s.below],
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
      h.div.attrs(stylex.attrs(s.layout)).children(
        h.nav.attrs({ "aria-label": "Pages", ...stylex.attrs(s.nav) }).children(
          groups.map(({ name, pages }) =>
            h.div
              .key(name)
              .attrs(stylex.attrs(s.navGroup))
              .children(
                h.div.attrs(stylex.attrs(s.navLabel)).children(name),
                pages.map((shown) =>
                  h.a
                    .key(shown)
                    .attrs({
                      href: hrefOf(shown),
                      "aria-current": shown === current ? "page" : undefined,
                      ...stylex.attrs(
                        buttonStyles({ variant: "ghost", size: "sm" }),
                        shown === current ? s.current : s.link,
                      ),
                    })
                    .children(titles[shown]),
                ),
              ),
          ),
        ),
        h.main.attrs(stylex.attrs(s.main)).children(
          Match.value(current)
            .pipe(
              Match.when("overview", () => OverviewPage(h, {})),
              Match.when("button", () => ButtonPage(h, {})),
              Match.when("dialog", () => DialogPage(h, {})),
              Match.when("field", () => FieldPage(h, {})),
              Match.when("input", () => InputPage(h, {})),
              Match.when("select", () => SelectPage(h, {})),
              Match.when("checkbox", () => CheckboxPage(h, {})),
              Match.when("checkbox-group", () => CheckboxGroupPage(h, {})),
              Match.when("radio-group", () => RadioGroupPage(h, {})),
              Match.when("slider", () => SliderPage(h, {})),
              Match.when("switch", () => SwitchPage(h, {})),
              Match.when("toggle", () => TogglePage(h, {})),
              Match.when("toggle-group", () => ToggleGroupPage(h, {})),
              // A pipe takes 20 functions at most: the pages go on in a second one.
            )
            .pipe(
              Match.when("autocomplete", () => AutocompletePage(h, {})),
              Match.when("combobox", () => ComboboxPage(h, {})),
              Match.when("fieldset", () => FieldsetPage(h, {})),
              Match.when("file-drop", () => FileDropPage(h, {})),
              Match.when("form", () => FormPage(h, {})),
              Match.when("number-field", () => NumberFieldPage(h, {})),
              Match.when("otp-field", () => OTPFieldPage(h, {})),
              Match.when("avatar", () => AvatarPage(h, {})),
              Match.when("calendar", () => CalendarPage(h, {})),
              Match.when("date-field", () => DateFieldPage(h, {})),
              Match.when("date-picker", () => DatePickerPage(h, {})),
              Match.when("meter", () => MeterPage(h, {})),
              Match.when("progress", () => ProgressPage(h, {})),
              Match.when("range-calendar", () => RangeCalendarPage(h, {})),
            )
            .pipe(
              Match.when("alert-dialog", () => AlertDialogPage(h, {})),
              Match.when("drawer", () => DrawerPage(h, {})),
              Match.when("menu", () => MenuPage(h, {})),
              Match.when("menubar", () => MenubarPage(h, {})),
              Match.when("popover", () => PopoverPage(h, {})),
              Match.when("preview-card", () => PreviewCardPage(h, {})),
              Match.when("toast", () => ToastPage(h, {})),
              Match.when("tooltip", () => TooltipPage(h, {})),
              Match.when("accordion", () => AccordionPage(h, {})),
              Match.when("collapsible", () => CollapsiblePage(h, {})),
              Match.when("navigation-menu", () => NavigationMenuPage(h, {})),
              Match.when("scroll-area", () => ScrollAreaPage(h, {})),
              Match.when("separator", () => SeparatorPage(h, {})),
              Match.when("tabs", () => TabsPage(h, {})),
              Match.when("toolbar", () => ToolbarPage(h, {})),
              Match.when("virtual-list", () => VirtualListPage(h, {})),
              Match.when(undefined, () => notFound(h)),
              Match.exhaustive,
            ),
        ),
        h.aside
          .attrs({ "aria-labelledby": "theme-panel", ...stylex.attrs(s.aside) })
          .children(
            h.div
              .attrs(stylex.attrs(s.panel))
              .children(
                h.h2.id("theme-panel").attrs(stylex.attrs(s.panelTitle)).children("Theme"),
                themePanel(h, model.theme),
              ),
          ),
      ),
    );
  },
});
