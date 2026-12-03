// The NavigationMenu page: a row of links to this gallery's pages with the current one marked, the
// same links as a sidebar's column, and a site's header where the links stand beside buttons.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { surface } from "@kutur-kit/effect-ui-stylex/looks";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuRoot,
} from "@kutur-kit/effect-ui-stylex/navigation-menu";
import { font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

// Pages of this gallery whose components also move focus with the arrow keys. Each link opens like
// any link, and the one to this page is the current one.
const related = [
  { path: "/accordion", label: "Accordion" },
  { path: "/navigation-menu", label: "NavigationMenu" },
  { path: "/tabs", label: "Tabs" },
  { path: "/toolbar", label: "Toolbar" },
];

const current = "/navigation-menu";

const site = [
  { path: "#product", label: "Product" },
  { path: "#docs", label: "Docs" },
  { path: "#pricing", label: "Pricing" },
  { path: "#blog", label: "Blog" },
];

const s = stylex.create({
  // A column of links needs a width of its own.
  sidebar: { inlineSize: "13rem" },
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.x4,
    inlineSize: "100%",
    maxInlineSize: "40rem",
    paddingBlock: space.x2,
    paddingInline: `${space.x4} ${space.x2}`,
  },
  brand: { margin: 0, fontSize: font.md, fontWeight: font.semibold, lineHeight: font.lineMd },
  grow: { flexGrow: 1 },
  actions: { display: "flex", gap: space.x2 },
});

const links = <Msg>(
  h: Html.H<Msg>,
  { label, orientation }: Readonly<{ label: string; orientation: "horizontal" | "vertical" }>,
) =>
  NavigationMenu(h, {
    key: orientation,
    props: { value: null, orientation },
    view: (navigation) =>
      NavigationMenuRoot(h, navigation, {
        style: orientation === "vertical" ? s.sidebar : undefined,
      })
        .attr("aria-label", label)
        .children(
          NavigationMenuList(h, navigation, { orientation }).children(
            related.map(({ label, path }) =>
              NavigationMenuItem(h, navigation).children(
                NavigationMenuLink(h, navigation, { active: path === current })
                  .attr("href", path)
                  .children(label),
              ),
            ),
          ),
        ),
  });

/** NavigationMenu's page. */
export const NavigationMenuPage = Html.component({
  name: "NavigationMenuPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/navigation-menu",
        title: "NavigationMenu",
        lead: "The elements of effect/ui/kit's NavigationMenu, drawn: links as quiet buttons, the one to the page being shown filled and marked as current. The arrow keys move between them.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A row of links",
          caption:
            "Right and Left move between the links, and stop at the ends. The link to this page is filled.",
          code: 'NavigationMenuLink(h, navigation, { active }).attr("href", path)',
        },
        links(h, { label: "Related pages", orientation: "horizontal" }),
      ),

      section(
        h,
        {
          id: "vertical",
          heading: "A column",
          caption:
            "The links stand under each other, as wide as each other, and Up and Down move between them. The menu writes its orientation on no part, so the list takes it too.",
          code: 'NavigationMenuList(h, navigation, { orientation: "vertical" })',
        },
        links(h, { label: "Related pages, in a column", orientation: "vertical" }),
      ),

      section(
        h,
        {
          id: "header",
          heading: "In a site's header",
          caption:
            "The links are as tall as the buttons beside them, and their labels start where a button's do.",
          code: "h.header.children(brand, NavigationMenuRoot(h, navigation), actions)",
        },
        h.header.attrs(stylex.attrs(surface.card, s.header)).children(
          h.p.attrs(stylex.attrs(s.brand)).children("Northwind"),
          NavigationMenu(h, {
            key: "site",
            props: { value: null },
            view: (navigation) =>
              NavigationMenuRoot(h, navigation, { style: s.grow })
                .attr("aria-label", "Site")
                .children(
                  NavigationMenuList(h, navigation).children(
                    site.map(({ label, path }) =>
                      NavigationMenuItem(h, navigation).children(
                        NavigationMenuLink(h, navigation, { active: path === "#docs" })
                          .attr("href", path)
                          .children(label),
                      ),
                    ),
                  ),
                ),
          }),
          h.div
            .attrs(stylex.attrs(s.actions))
            .children(
              Button(h, { variant: "ghost" }).children("Log in"),
              Button(h, { variant: "solid" }).children("Sign up"),
            ),
        ),
      ),
    ),
});
