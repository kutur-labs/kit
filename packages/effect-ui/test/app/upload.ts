// A page with a FileDrop: a zone with an icon, its trigger and a line that says what it takes,
// and the names of the files it took. The render and browser tests mount it.

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Button } from "@kutur-kit/ui/button";
import { FileDrop, FileDropRoot } from "@kutur-kit/ui/file-drop";
import { Upload as UploadIcon } from "@kutur-kit/ui/icons";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { s } from "./upload.css.ts";

const Message = UiSchema.TaggedEnum({
  Picked: { names: Schema.Array(Schema.String) },
  Rejected: { reason: Schema.Literals(["invalid-type", "too-many-files", "file-too-large"]) },
});

export const Upload = Html.component({
  name: "Upload",
  props: Schema.Struct({
    disabled: Schema.optional(Schema.Boolean),
    /**
     * After this many accepted files, further choices are turned off. It never splits a choice:
     * files chosen or dropped together are each accepted or rejected on their own. When left out,
     * choices stay on.
     */
    room: Schema.optional(Schema.Int),
  }),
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
    Style.on(h, "main", s.page).children(
      FileDrop(h, {
        props: {
          accept: ["image/*", ".pdf"],
          multiple: true,
          disabled:
            h.props.disabled === true ||
            (h.props.room !== undefined && model.names.length >= h.props.room),
        },
        onEmit: {
          Picked: ({ files }) => Message.Picked({ names: files.map((file) => file.name) }),
          Rejected: ({ reason }) => Message.Rejected({ reason }),
        },
        view: (fileDrop) =>
          FileDropRoot(h, fileDrop).children(
            UploadIcon(h),
            h.span.children("Drop scans here, or"),
            fileDrop
              .trigger(
                Button(h, {
                  size: "sm",
                  props: { disabled: fileDrop.disabled, focusableWhenDisabled: true },
                }),
              )
              .children("Choose files"),
          ),
      }),
      h.ul.children(model.names.map((name) => h.li.children(name))),
      h.p
        .attr("role", "status")
        .children(model.rejected === null ? "" : "That type is not taken here."),
    ),
});
