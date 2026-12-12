// The PreviewCard page: links in running text whose cards show who or what they lead to.

import { popup } from "@kutur-kit/effect-ui/looks";
import {
  PreviewCard,
  PreviewCardArrow,
  PreviewCardContent,
  PreviewCardLink,
} from "@kutur-kit/effect-ui/preview-card";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";
import { previews } from "./overlays.css.ts";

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
              Style.on(h, "div", previews.card).children(
                Style.on(h, "div", previews.who).children(
                  Style.on(h, "span", previews.face)
                    .attr("aria-hidden", "true")
                    .children(people[person].initials),
                  Style.on(h, "div", previews.names).children(
                    Style.on(h, "strong", popup.title).children(people[person].name),
                    Style.on(h, "span", popup.description).children(people[person].handle),
                  ),
                ),
                Style.on(h, "p", popup.description).children(people[person].bio),
                Style.on(h, "span", previews.meta).children(people[person].meta),
              ),
            ),
          ),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui/preview-card",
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
        Style.on(h, "p", previews.text).children(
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
