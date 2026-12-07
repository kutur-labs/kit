// Draws a view on the server, as an app's first paint has it, and reads the HTML.
import type * as View from "effect/ui/View";

import { expect } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html, HtmlServer } from "effect/ui/html";

import { elements, type Rendered } from "./html.ts";

/** The one message the examples send: a test asks what is drawn, not what is sent. */
export const Message = UiSchema.TaggedEnum({ Did: {} });

export type Message = typeof Message.Type;

export const did = Message.Did();

export const done = (): Message => did;

/**
 * The elements a view draws, in document order. A view that threw is a failure of the test:
 * effect/ui leaves such a view out of the page and lists the error.
 */
export const drawn = (
  view: (h: Html.H<Message>) => View.Content<Message, never>,
): Effect.Effect<ReadonlyArray<Rendered>> =>
  Effect.map(
    HtmlServer.renderToHtml(
      Html.component({ name: "Page", model: Schema.Struct({}), message: Message }).make({
        init: () => ({}),
        update: { Did: ($) => $.model },
        view: (h) => h.main.children(view(h)),
      }),
      {},
    ),
    ({ html, failures }) => {
      expect(failures).toEqual([]);

      return elements(html);
    },
  );
