import { Head, Router, UiSchema } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Dialog } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  radius,
  size,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Option, Schema } from "effect";

import { header as headerCover } from "./header.stylex.ts";
import { media } from "./media.stylex.ts";
import { links } from "./nav.ts";
import { pageAt, pagesByGroup, type Page } from "./pages.ts";
import { AppRoute } from "./routes.ts";
import { Scheme, schemeData, schemeSwitch } from "./scheme.ts";
import { UiGallery, type Shown } from "./ui/shell.ts";

// A shade below the surface, so a canvas reads as a surface on the page without a heavy edge. Dark
// takes black rather than text, which would lighten it.
const page = `light-dark(color-mix(in oklab, ${color.text} 1.5%, ${color.surface}), color-mix(in oklab, #000 25%, ${color.surface}))`;

// Titles track a little tighter than text, as large type reads loose.
const titleTracking = "-0.011em";

// Where the sticky header ends, which the sidebar's offset and the document's scroll padding count
// on.
const headerSize = headerCover["--gallery-header-cover"];

const styles = stylex.create({
  root: {
    minBlockSize: "100dvh",
    backgroundColor: page,
    color: color.text,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // The theme's focus ring, for the gallery's own links.
  focusRing: {
    outlineColor: color.accent,
    outlineOffset: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
  },
  // Below 40rem the header's controls wrap to a second row, which would cover too much of a
  // phone's screen to stay in view.
  header: {
    boxSizing: "border-box",
    position: { default: "sticky", [media.narrow]: "static" },
    insetBlockStart: 0,
    zIndex: 1,
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space.md,
    rowGap: space.sm,
    minBlockSize: headerSize,
    paddingBlock: { default: space.sm, [media.narrow]: space.md },
    paddingInline: { default: space.lg, [media.narrow]: space.md },
    borderBlockEndWidth: 1,
    borderBlockEndStyle: "solid",
    borderBlockEndColor: color.border,
    backgroundColor: `color-mix(in oklab, ${page} 85%, transparent)`,
    backdropFilter: "blur(12px)",
  },
  wordmark: {
    display: "inline-flex",
    alignItems: "center",
    minBlockSize: size.target,
    marginInlineEnd: "auto",
    color: color.text,
    fontWeight: fontWeight.strong,
    letterSpacing: titleTracking,
    textDecorationLine: "none",
    borderRadius: radius.control,
  },
  // The sidebar replaces the Components dialog where it fits.
  components: { display: { default: "block", [media.wide]: "none" } },
  // The dialog's links scroll inside the popup, which is as tall as the screen allows.
  componentsPopup: { gap: space.md },
  layout: {
    display: { default: "block", [media.wide]: "grid" },
    gridTemplateColumns: { default: null, [media.wide]: "14rem minmax(0, 1fr)" },
  },
  // Below the header, scrolling on its own.
  sidebar: {
    display: { default: "none", [media.wide]: "block" },
    position: "sticky",
    insetBlockStart: headerSize,
    alignSelf: "start",
    boxSizing: "border-box",
    blockSize: `calc(100dvh - ${headerSize})`,
    overflowY: "auto",
    overscrollBehavior: "contain",
    paddingBlock: space.lg,
    paddingInline: space.md,
    borderInlineEndWidth: 1,
    borderInlineEndStyle: "solid",
    borderInlineEndColor: color.border,
  },
  // The layout stretches it to the sidebar's height; its rows keep their own heights at the top.
  main: {
    boxSizing: "border-box",
    display: "grid",
    alignContent: "start",
    gap: "2.5rem",
    // As wide as its column up to the limit: auto margins alone would shrink it to its content.
    inlineSize: "100%",
    maxInlineSize: "52rem",
    marginInline: "auto",
    paddingBlock: { default: "2.5rem 4rem", [media.narrow]: `${space.xl} 3rem` },
    paddingInline: { default: "2rem", [media.narrow]: space.md },
  },
  pageHeader: { display: "grid", gap: space.xs },
  title: {
    margin: 0,
    fontSize: "1.5rem",
    fontWeight: fontWeight.strong,
    letterSpacing: titleTracking,
    lineHeight: "2rem",
  },
  summary: { margin: 0, color: color.muted, textWrap: "pretty" },
  section: { display: "grid", gap: space.md },
  heading: { margin: 0, fontSize: fontSize.md, fontWeight: fontWeight.strong },
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(min(15rem, 100%), 1fr))",
    gap: space.sm,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  card: {
    boxSizing: "border-box",
    display: "grid",
    alignContent: "start",
    gap: space.xs,
    blockSize: "100%",
    paddingBlock: space.md,
    paddingInline: space.lg,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.panel,
    backgroundColor: {
      default: color.surface,
      ":hover": { default: null, "@media (hover: hover)": color.subtle },
    },
    color: color.text,
    textDecorationLine: "none",
  },
  cardName: { fontWeight: fontWeight.medium },
  cardSummary: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
  link: { color: color.text },
});

const Components = Dialog.restyle({ popup: styles.componentsPopup });

const hrefOf = (route: AppRoute) => AppRoute.print(route);

const pageOf = (route: AppRoute): Option.Option<Page> =>
  AppRoute.guards.Component(route) ? pageAt(route.params.slug) : Option.none();

// The page of the /ui section a route names, which draws its own shell and sets its own title.
const shownOf = (route: AppRoute): Option.Option<Shown> =>
  AppRoute.match(route, {
    Home: () => Option.none<Shown>(),
    Ui: () => Option.some<Shown>("overview"),
    UiComponent: ({ params }) => Option.some<Shown>(params.page),
    Component: () => Option.none(),
    NotFound: () => Option.none(),
  });

const titleOf = (route: AppRoute): string =>
  AppRoute.match(route, {
    Home: () => "Components",
    Ui: () => "@kutur-kit/ui",
    UiComponent: () => "@kutur-kit/ui",
    Component: () =>
      Option.match(pageOf(route), {
        onNone: () => "Not found",
        onSome: ({ component }) => component,
      }),
    NotFound: () => "Not found",
  });

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  ChoseScheme: { scheme: Scheme },
  RequestedComponentsOpen: {},
  RequestedComponentsClose: {},
});

export type AppMessage = typeof AppMessage.Type;

const AppModel = Schema.Struct({
  route: AppRoute,
  // The server knows no scheme, so every page starts at the system's.
  scheme: Scheme,
  componentsOpen: Schema.Boolean,
});

type AppModel = typeof AppModel.Type;

const pageHeader = (h: Html.H<AppMessage>, title: string, summary: string) =>
  h.div
    .class(sx(styles.pageHeader))
    .children(
      h.h1.class(sx(styles.title)).children(title),
      h.p.class(sx(styles.summary)).children(summary),
    );

const index = (h: Html.H<AppMessage>) => [
  pageHeader(h, "Components", "@effect/ui-kit's components, styled by the theme."),
  ...pagesByGroup.map(({ group, pages }) =>
    h.section
      .key(group)
      .class(sx(styles.section))
      .children(
        h.h2.class(sx(styles.heading)).children(group),
        h.ul.class(sx(styles.cards)).children(
          pages.map(({ component, slug, demo }) =>
            h.li.key(slug).children(
              h.a
                .attr("href", hrefOf(AppRoute.Component({ params: { slug } })))
                .class(sx(styles.card, styles.focusRing))
                .children(
                  h.span.class(sx(styles.cardName)).children(component),
                  h.span.class(sx(styles.cardSummary)).children(demo.summary),
                ),
            ),
          ),
        ),
      ),
  ),
];

const notFound = (h: Html.H<AppMessage>) => [
  pageHeader(h, "Not found", "No component has this page."),
  h.p.children(
    h.a
      .attr("href", hrefOf(AppRoute.Home()))
      .class(sx(styles.link, styles.focusRing))
      .children("All components"),
  ),
];

// The pages that show the theme: a header with the scheme switch, the pages' links and the page
// the route names.
const classic = (h: Html.H<AppMessage>, model: AppModel) =>
  h.div
    .key("classic")
    .class(sx(styles.root))
    .children(
      h.header.class(sx(styles.header)).children(
        h.a
          .attr("href", hrefOf(AppRoute.Home()))
          .class(sx(styles.wordmark, styles.focusRing))
          .children("effect-ui-stylex"),
        Components(h, {
          props: { open: model.componentsOpen },
          onEmit: {
            RequestedOpen: () => AppMessage.RequestedComponentsOpen(),
            RequestedClose: () => AppMessage.RequestedComponentsClose(),
            Settled: () => undefined,
          },
          view: (dialog) =>
            h.div.class(sx(styles.components)).children(
              dialog.trigger(h.button).children("Components"),
              dialog.portal(h.dialog)?.children(
                dialog.backdrop(h.div),
                dialog.viewport(h.div).children(
                  dialog.popup(h.div).children(
                    dialog.title(h.h2).children("Components"),
                    dialog.close(Dialog.closeButton(h)).attr("aria-label", "Close"),
                    links(h, {
                      key: "dialog",
                      label: "All components",
                      route: model.route,
                    }),
                  ),
                ),
              ),
            ),
        }),
        schemeSwitch(h, model.scheme, (scheme) => AppMessage.ChoseScheme({ scheme })),
      ),
      h.div.class(sx(styles.layout)).children(
        h.aside
          .id("sidebar")
          .class(sx(styles.sidebar))
          .children(links(h, { key: "sidebar", label: "Components", route: model.route })),
        h.main.class(sx(styles.main)).children(
          AppRoute.match(model.route, {
            Home: () => index(h),
            Ui: () => notFound(h),
            UiComponent: () => notFound(h),
            Component: (route) =>
              Option.match(pageOf(route), {
                onNone: () => notFound(h),
                onSome: ({ component, demo }) => [
                  pageHeader(h, component, demo.summary),
                  demo.page(h),
                ],
              }),
            NotFound: () => notFound(h),
          }),
        ),
      ),
    );

/**
 * The gallery: a header with the scheme switch, the pages' links and the page the route names.
 * The server renders it at the request's URL and the browser hydrates it, then follows links
 * without loading a document.
 */
export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: AppModel,
  message: AppMessage,
}).make({
  init: ($) => ({ route: $.props.route, scheme: "System" as const, componentsOpen: false }),

  update: {
    // A link in the Components dialog leaves it open over the new page otherwise.
    ChangedRoute: ($, { route }) => $.evolve({ route, componentsOpen: false }),
    ChoseScheme: ($, { scheme }) => $.evolve({ scheme }),
    RequestedComponentsOpen: ($) => $.evolve({ componentsOpen: true }),
    RequestedComponentsClose: ($) => $.evolve({ componentsOpen: false }),
  },

  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route })),
  ],

  head: ({ model }) => {
    // The /ui section holds a scheme of its own, as a class on <html>.
    const scheme = Option.isSome(shownOf(model.route)) ? undefined : schemeData[model.scheme];

    return [
      Head.title(`${titleOf(model.route)} · @kutur-kit/effect-ui-stylex gallery`),
      HtmlHead.lang("en"),
      ...(scheme === undefined ? [] : [HtmlHead.htmlData("data-scheme", scheme)]),
    ];
  },

  view: (h, model) =>
    Option.match(shownOf(model.route), {
      onSome: (page) => h.div.key("ui").children(UiGallery(h, { props: { page } })),
      onNone: () => classic(h, model),
    }),
});
