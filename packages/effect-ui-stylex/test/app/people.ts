// A page of Avatars: a list with the names beside them, avatars that stand alone and are named, a
// stack and the three sizes. The render and browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Avatar, AvatarContent, AvatarGroup } from "@kutur-kit/effect-ui-stylex/avatar";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

// A picture twice as wide as it is tall, so a test sees it cropped to the circle and not
// squeezed. Inline, so it loads without a server.
const wide =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="#6b4f3a"/><circle cx="40" cy="16" r="9" fill="#e8c9a8"/></svg>',
  );

/** The people the page draws: one with a picture, one with none and one whose picture fails. */
export const people = [
  { name: "Ada Lovelace", initials: "AL", src: wide },
  { name: "Grace Hopper", initials: "GH", src: undefined },
  { name: "Alan Turing", initials: "AT", src: "data:image/png;base64,AAAA" },
] as const;

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  page: { display: "grid", gap: space.x6, paddingBlock: space.x6, paddingInline: space.x6 },
  list: {
    display: "grid",
    gap: space.x3,
    margin: 0,
    paddingInline: 0,
    listStyleType: "none",
  },
  person: { display: "flex", alignItems: "center", gap: space.x3 },
});

export const People = Html.component({
  name: "People",
  props: Schema.Struct({ size: Schema.optional(Schema.Literals(sizes)) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,

  view: (h) => {
    const avatar = (
      person: (typeof people)[number],
      options: Readonly<{
        key: string;
        label?: string;
        size?: Size | undefined;
        stacked?: boolean;
      }>,
    ) =>
      Avatar(h, {
        key: options.key,
        props: { src: person.src },
        view: (parts) =>
          AvatarContent(h, parts, {
            label: options.label,
            size: options.size,
            stacked: options.stacked,
            fallback: person.initials,
          }),
      });

    return h.main.attrs(stylex.attrs(s.page)).children(
      // The names stand beside the avatars, which then say nothing.
      h.ul
        .attrs({ id: "list", ...stylex.attrs(s.list) })
        .children(
          people.map((person) =>
            h.li
              .attrs(stylex.attrs(s.person))
              .children(
                avatar(person, { key: `list-${person.initials}`, size: h.props.size }),
                person.name,
              ),
          ),
        ),
      AvatarGroup(h)
        .attr("id", "named")
        .children(
          people.map((person) =>
            avatar(person, { key: `named-${person.initials}`, label: person.name }),
          ),
        ),
      AvatarGroup(h, { stacked: true })
        .attrs({ id: "stack", role: "group", "aria-label": "Editors" })
        .children(
          people.map((person) =>
            avatar(person, {
              key: `stack-${person.initials}`,
              label: person.name,
              stacked: true,
            }),
          ),
        ),
      AvatarGroup(h)
        .attr("id", "sizes")
        .children(
          sizes.map((size) =>
            avatar(people[1], { key: `size-${size}`, label: `Grace Hopper, ${size}`, size }),
          ),
        ),
    );
  },
});
