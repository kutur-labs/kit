// A FileDrop as an app writes it: compiles only while `FileDropStyle.styled` keeps `FileDrop`'s
// call shape and each part's own.
import { UiSchema } from "@effect/ui";
import { FileDrop } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { FileDropStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  zone: { padding: 24, borderStyle: "dashed", borderWidth: 2, borderColor: "gray" },
  over: { borderColor: "royalblue", backgroundColor: "aliceblue" },
  dimmed: { opacity: 0.5 },
  button: { paddingInline: 16 },
});

const Photos = FileDropStyle.styled(FileDrop, {
  root: (state) => [styles.zone, state.dragOver && styles.over, state.disabled && styles.dimmed],
  trigger: (state) => [styles.button, state.disabled && styles.dimmed],
});

// Two cases, so a wrapper that inferred Msg from one handler alone would reject the other's.
const UploadMessage = UiSchema.TaggedEnum({
  PickedPhotos: { names: Schema.Array(Schema.String) },
  RejectedPhotos: { reason: Schema.String },
});

export const Upload = Html.component({
  name: "Upload",
  model: Schema.Struct({ names: Schema.Array(Schema.String), error: Schema.NullOr(Schema.String) }),
  message: UploadMessage,
}).make({
  init: () => ({ names: [], error: null }),
  update: {
    PickedPhotos: ($, { names }) => $.evolve({ names, error: null }),
    RejectedPhotos: ($, { reason }) => $.evolve({ error: reason }),
  },
  view: (h, model) =>
    Photos(h, {
      props: { accept: ["image/*"], multiple: true },
      onEmit: {
        Picked: ({ files }) =>
          UploadMessage.PickedPhotos({ names: files.map((file) => file.name) }),
        Rejected: ({ reason }) => UploadMessage.RejectedPhotos({ reason }),
      },
      view: (fileDrop) =>
        h.div(
          fileDrop.root(h.section).children(
            // The result still chains, and the parts' plain values stay.
            fileDrop.trigger(h.button).class("primary").children("Choose photos"),
            fileDrop.dragOver ? "Drop them here" : model.names.join(", "),
          ),
          // Both parts on one button.
          fileDrop.root(fileDrop.trigger(h.button)).children(model.error ?? "Add more"),
        ),
    }),
});
