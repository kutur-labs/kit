// The app's one page: the package's Button and Dialog examples, the dialog open.
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { Actions } from "../usage/button.ts";
import { Rename } from "../usage/dialog.ts";

const Message = UiSchema.TaggedEnum({ Did: {} });

const did = Message.Did();

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({}),
  message: Message,
}).make({
  init: () => ({}),
  update: { Did: ($) => $.model },
  view: (h) =>
    h.main.children(
      Actions(h, { saved: did, added: did, dismissed: did }),
      Rename(h, true, { opened: did, closed: did, saved: did }),
    ),
});
