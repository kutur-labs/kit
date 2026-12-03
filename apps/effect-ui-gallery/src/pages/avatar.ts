// The Avatar page: a picture or initials in a circle as tall as a control, a team beside their
// names, a stack and the three sizes beside buttons of the same size.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Avatar, AvatarContent, AvatarGroup } from "@kutur-kit/effect-ui-stylex/avatar";
import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { color, font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { Plus, User, pageHeader, row, section, stack } from "../kit.ts";

// A drawn portrait, inline, so the page needs no server for its pictures: a head and shoulders
// on a tint.
const portrait = (backdrop: string, skin: string, hair: string) =>
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${backdrop}"/><path d="M12 64c2-14 10-20 20-20s18 6 20 20z" fill="${hair}"/><circle cx="32" cy="28" r="12" fill="${skin}"/><path d="M20 27c0-9 6-14 12-14s12 5 12 14c-3-5-8-7-12-7s-9 2-12 7z" fill="${hair}"/></svg>`,
  );

const team = [
  {
    name: "Ada Lovelace",
    initials: "AL",
    role: "Analyst",
    src: portrait("#dbe4ff", "#f1c9a5", "#3b2a20"),
  },
  {
    name: "Grace Hopper",
    initials: "GH",
    role: "Compiler",
    src: portrait("#d3f9d8", "#e8b996", "#9a9a9a"),
  },
  { name: "Alan Turing", initials: "AT", role: "Logician", src: undefined },
  {
    name: "Katherine Johnson",
    initials: "KJ",
    role: "Navigator",
    src: portrait("#ffe8cc", "#8d5a3b", "#1f1a17"),
  },
] as const;

type Person = (typeof team)[number];

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  list: {
    display: "grid",
    gap: space.x4,
    inlineSize: "100%",
    maxInlineSize: "20rem",
    margin: 0,
    paddingInline: 0,
    listStyleType: "none",
  },
  person: { display: "flex", alignItems: "center", gap: space.x3 },
  who: { display: "grid", minInlineSize: 0 },
  name: { fontSize: font.md, fontWeight: font.medium, lineHeight: font.lineMd },
  role: {
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
  },
  sizes: { display: "grid", gap: space.x3, justifyItems: "start" },
});

/** Avatar's page. */
export const AvatarPage = Html.component({
  name: "AvatarPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,

  view: (h) => {
    const avatar = (
      person: Person,
      key: string,
      options: Readonly<{ label?: string; size?: Size; stacked?: boolean }> = {},
    ) =>
      Avatar(h, {
        key,
        props: { src: person.src },
        view: (parts) =>
          AvatarContent(h, parts, {
            label: options.label,
            size: options.size,
            stacked: options.stacked,
            fallback: person.initials,
          }),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/avatar",
        title: "Avatar",
        lead: "effect/ui/kit's Avatar, drawn: a picture in a circle as tall as a control, with initials until it loads or where there is none.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Beside a name",
          caption:
            "The name beside the avatar says who it is, so the avatar says nothing to a screen reader. Alan has no picture: his initials stay.",
          code: 'Avatar(h, { props: { src }, view: (avatar) => AvatarContent(h, avatar, { fallback: "AL" }) })',
        },
        h.ul
          .attrs(stylex.attrs(s.list))
          .children(
            team.map((person) =>
              h.li
                .attrs(stylex.attrs(s.person))
                .children(
                  avatar(person, `list-${person.initials}`),
                  h.span
                    .attrs(stylex.attrs(s.who))
                    .children(
                      h.span.attrs(stylex.attrs(s.name)).children(person.name),
                      h.span.attrs(stylex.attrs(s.role)).children(person.role),
                    ),
                ),
            ),
          ),
      ),

      section(
        h,
        {
          id: "stack",
          heading: "A stack",
          caption:
            "Each avatar overlaps the one before it by a quarter, and a mask cuts the gap, so the card shows through it in both schemes, with no ring of a color to match.",
          code: "AvatarGroup(h, { stacked: true }).children(AvatarContent(h, avatar, { label, stacked: true, fallback }))",
        },
        row(h).children(
          AvatarGroup(h, { stacked: true })
            .attrs({ role: "group", "aria-label": "Editors" })
            .children(
              team.map((person) =>
                avatar(person, `stack-${person.initials}`, { label: person.name, stacked: true }),
              ),
            ),
          Button(h, { icon: "only" }).attr("aria-label", "Invite an editor").children(Plus(h)),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "The heights of the controls, so an avatar lines up with the buttons in its row. Its initials take the controls' text size. Under a finger it keeps its size: it takes no press.",
          code: 'AvatarContent(h, avatar, { size: "lg", label, fallback })',
        },
        h.div
          .attrs(stylex.attrs(s.sizes))
          .children(
            sizes.map((size) =>
              row(h).children(
                avatar(team[0], `size-${size}`, { label: `Ada Lovelace, ${size}`, size }),
                avatar(team[2], `initials-${size}`, { label: `Alan Turing, ${size}`, size }),
                Button(h, { size, icon: "start" }).children(User(h), "Follow"),
              ),
            ),
          ),
      ),
    );
  },
});
