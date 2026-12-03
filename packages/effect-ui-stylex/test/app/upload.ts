// A page with a FileDrop: a zone with an icon, its trigger and a line that says what it takes,
// and the names of the files it took. The render and browser tests mount it.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { FileDrop, FileDropRoot } from "@kutur-kit/effect-ui-stylex/file-drop";
import { Upload as UploadIcon } from "@kutur-kit/effect-ui-stylex/icons";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const s = stylex.create({
  page: {
    display: "grid",
    gap: space.x3,
    maxInlineSize: "24rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({
  Picked: { names: Schema.Array(Schema.String) },
  Rejected: { reason: Schema.Literals(["invalid-type", "too-many-files", "file-too-large"]) },
});

export const Upload = Html.component({
  name: "Upload",
  props: Schema.Struct({ disabled: Schema.optional(Schema.Boolean) }),
  model: Schema.Struct({
    names: Schema.Array(Schema.String),
    rejected: Schema.NullOr(Schema.Literals(["invalid-type", "too-many-files", "file-too-large"])),
  }),
  message: Message,
}).make({
  init: () => ({ names: [], rejected: null }),

  update: {
    Picked: ($, { names }) => $.evolve({ names: [...$.model.names, ...names], rejected: null }),
    Rejected: ($, { reason }) => $.evolve({ rejected: reason }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      FileDrop(h, {
        props: { accept: ["image/*", ".pdf"], multiple: true, disabled: h.props.disabled },
        onEmit: {
          Picked: ({ files }) => Message.Picked({ names: files.map((file) => file.name) }),
          Rejected: ({ reason }) => Message.Rejected({ reason }),
        },
        view: (fileDrop) =>
          FileDropRoot(h, fileDrop).children(
            UploadIcon(h),
            h.span.children("Drop scans here, or"),
            fileDrop
              .trigger(Button(h, { size: "sm", props: { disabled: fileDrop.disabled } }))
              .children("Choose files"),
          ),
      }),
      h.ul.children(model.names.map((name) => h.li.children(name))),
      h.p
        .attr("role", "status")
        .children(model.rejected === null ? "" : "That type is not taken here."),
    ),
});
