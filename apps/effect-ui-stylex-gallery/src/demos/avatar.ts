import type { Demo } from "../demo.ts";

import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Avatar } from "@kutur-kit/effect-ui-stylex-theme/avatar";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  people: { display: "grid", gap: space.md, margin: 0, padding: 0, listStyleType: "none" },
  person: { display: "flex", alignItems: "center", gap: space.md },
  // A grid, so the name and the role stack.
  text: { display: "grid", gap: "0.125rem", fontSize: fontSize.md },
  role: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
  row: { display: "flex", alignItems: "center", gap: space.sm },
  // Twice a button's height, with initials to match.
  large: { inlineSize: "4rem", blockSize: "4rem" },
  largeInitials: { fontSize: fontSize.lg, lineHeight: lineHeight.lg },
});

const Large = Avatar.restyle({ root: styles.large, fallback: styles.largeInitials });

// Pictures that need no network, each wider than it is tall, as a photo may be: the browser loads
// them as any other, and the avatar crops them to its circle.
const picture = (fill: string) =>
  `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='48'%3E%3Crect width='96' height='48' fill='%23${fill}'/%3E%3Ccircle cx='48' cy='24' r='14' fill='%23fff' fill-opacity='.6'/%3E%3C/svg%3E`;

const people = [
  { id: "ada", name: "Ada Lovelace", initials: "AL", role: "Owner", src: picture("246") },
  // No picture, so the initials show from the first paint on.
  { id: "grace", name: "Grace Hopper", initials: "GH", role: "Editor", src: undefined },
  // A picture that does not load leaves the initials in its place.
  { id: "alan", name: "Alan Turing", initials: "AT", role: "Reader", src: "data:image/png," },
];

const AvatarDemo = Html.component({
  name: "AvatarDemo",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.ul.class(sx(styles.people)).children(
          people.map(({ id, name, initials, role, src }) =>
            h.li
              .key(id)
              .class(sx(styles.person))
              .children(
                // The name stands beside the avatar, so the picture and the initials say nothing
                // more to a screen reader.
                // A key is unique among the Avatars of the whole demo, not of its row alone: the
                // examples below draw the same people, under keys of their own.
                Avatar(h, {
                  key: id,
                  props: { src },
                  view: (avatar) =>
                    avatar
                      .root(h.span)
                      .children(
                        avatar.image(h.img.attr("alt", "")),
                        avatar.fallback(h.span.attr("aria-hidden", "true"))?.children(initials),
                      ),
                }),
                h.div
                  .class(sx(styles.text))
                  .children(h.span.children(name), h.span.class(sx(styles.role)).children(role)),
              ),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Named by itself",
          caption:
            "With no name beside it, the picture's alt names the person, and a label on the root names one who has initials alone.",
          code: 'avatar.image(h.img.attr("alt", "Ada Lovelace"))',
        },
        canvas(h, "named").children(
          h.div.class(sx(styles.row)).children(
            Avatar(h, {
              key: "named-ada",
              props: { src: picture("246") },
              view: (avatar) =>
                avatar
                  .root(h.span)
                  .children(
                    avatar.image(h.img.attr("alt", "Ada Lovelace")),
                    avatar.fallback(h.span)?.children("AL"),
                  ),
            }),
            Avatar(h, {
              key: "named-grace",
              props: {},
              view: (avatar) =>
                avatar
                  .root(h.span.attrs({ role: "img", "aria-label": "Grace Hopper" }))
                  .children(avatar.fallback(h.span.attr("aria-hidden", "true"))?.children("GH")),
            }),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Larger",
          caption: "A layer sizes the circle on the root and the initials on the fallback.",
          code: "Avatar.restyle({ root: styles.large, fallback: styles.largeInitials })",
        },
        canvas(h, "large").children(
          h.div.class(sx(styles.row)).children(
            Large(h, {
              key: "large-ada",
              props: { src: picture("624") },
              view: (avatar) =>
                avatar
                  .root(h.span)
                  .children(
                    avatar.image(h.img.attr("alt", "Ada Lovelace")),
                    avatar.fallback(h.span)?.children("AL"),
                  ),
            }),
            Large(h, {
              key: "large-grace",
              props: {},
              view: (avatar) =>
                avatar
                  .root(h.span.attrs({ role: "img", "aria-label": "Grace Hopper" }))
                  .children(avatar.fallback(h.span.attr("aria-hidden", "true"))?.children("GH")),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Layout",
  summary: "A person's picture in a circle, with their initials until it has loaded.",
  page: (h) => AvatarDemo(h, {}),
};
