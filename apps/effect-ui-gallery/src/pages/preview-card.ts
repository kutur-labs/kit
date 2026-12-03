// The PreviewCard page: links in running text whose cards show who or what they lead to.

import { popup } from "@kutur-kit/effect-ui-stylex/looks";
import {
  PreviewCard,
  PreviewCardArrow,
  PreviewCardContent,
  PreviewCardLink,
} from "@kutur-kit/effect-ui-stylex/preview-card";
import { color, font, radius, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

const people = {
  ada: {
    name: "Ada Lovelace",
    handle: "@ada",
    initials: "AL",
    bio: "Wrote the first program for the Analytical Engine, and saw it could compose music.",
    meta: "Notes, 1843",
  },
  charles: {
    name: "Charles Babbage",
    handle: "@babbage",
    initials: "CB",
    bio: "Designed the Difference Engine and the Analytical Engine, and built neither.",
    meta: "Passages, 1864",
  },
} as const;

type Person = keyof typeof people;

const s = stylex.create({
  text: {
    margin: 0,
    maxInlineSize: "34rem",
    color: color.fg,
    fontSize: font.lg,
    lineHeight: font.lineLg,
    textWrap: "pretty",
  },
  // A face, its name and handle beside it, the bio and a line of what it is known by under them.
  card: { display: "grid", gap: space.x3, inlineSize: "17rem" },
  who: { display: "flex", alignItems: "center", gap: space.x3 },
  face: {
    display: "grid",
    placeItems: "center",
    inlineSize: space.x10,
    blockSize: space.x10,
    flexShrink: 0,
    borderRadius: radius.full,
    backgroundColor: color.bgHover,
    color: color.fgMuted,
    fontSize: font.sm,
    fontWeight: font.semibold,
  },
  names: { display: "grid" },
  meta: { color: color.fgMuted, fontSize: font.sm, fontWeight: font.quiet },
});

const PreviewCardPageMessage = UiSchema.TaggedEnum({
  Opened: { person: Schema.Literals(["ada", "charles"]) },
  Closed: { person: Schema.Literals(["ada", "charles"]) },
});

type Message = typeof PreviewCardPageMessage.Type;

/** PreviewCard's page. */
export const PreviewCardPage = Html.component({
  name: "PreviewCardPage",
  model: Schema.Struct({ open: Schema.NullOr(Schema.Literals(["ada", "charles"])) }),
  message: PreviewCardPageMessage,
}).make({
  init: () => ({ open: null }),

  update: {
    Opened: ($, { person }) => $.evolve({ open: person }),
    Closed: ($, { person }) => $.evolve({ open: $.model.open === person ? null : $.model.open }),
  },

  view: (h, model) => {
    const mention = (person: Person) =>
      PreviewCard(h, {
        key: person,
        props: { open: model.open === person, sideOffset: 6 },
        onEmit: {
          RequestedOpen: (): Message => PreviewCardPageMessage.Opened({ person }),
          RequestedClose: (): Message => PreviewCardPageMessage.Closed({ person }),
          Settled: () => undefined,
        },
        view: (previewCard) =>
          h.span.children(
            PreviewCardLink(h, previewCard, { href: `#${person}` }).children(people[person].name),
            PreviewCardContent(h, previewCard)?.children(
              PreviewCardArrow(h, previewCard),
              h.div
                .attrs(stylex.attrs(s.card))
                .children(
                  h.div
                    .attrs(stylex.attrs(s.who))
                    .children(
                      h.span
                        .attrs({ "aria-hidden": "true", ...stylex.attrs(s.face) })
                        .children(people[person].initials),
                      h.div
                        .attrs(stylex.attrs(s.names))
                        .children(
                          h.strong.attrs(stylex.attrs(popup.title)).children(people[person].name),
                          h.span
                            .attrs(stylex.attrs(popup.description))
                            .children(people[person].handle),
                        ),
                    ),
                  h.p.attrs(stylex.attrs(popup.description)).children(people[person].bio),
                  h.span.attrs(stylex.attrs(s.meta)).children(people[person].meta),
                ),
            ),
          ),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/preview-card",
        title: "PreviewCard",
        lead: "A link in running text, and a raised card that shows what it leads to while the pointer rests on it or the keyboard focuses it. A press follows the link as any other.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "People in a paragraph",
          caption:
            "The link keeps the text's color and draws its underline in a hairline's, which takes the text's color while its card shows. Rest the pointer on a name.",
          code: "PreviewCardLink(h, previewCard, { href }), PreviewCardContent(h, previewCard)?.children(…)",
        },
        h.p
          .attrs(stylex.attrs(s.text))
          .children(
            "The engine was designed by ",
            mention("charles"),
            ", and first programmed, on paper, by ",
            mention("ada"),
            " in her notes on a lecture he gave in Turin.",
          ),
      ),
    );
  },
});
