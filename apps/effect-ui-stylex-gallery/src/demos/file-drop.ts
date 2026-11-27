import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { FileDrop } from "@kutur-kit/effect-ui-stylex-theme/file-drop";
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
  // The zone over what it took.
  root: { display: "grid", gap: space.sm, inlineSize: "100%", maxInlineSize: "24rem" },
  files: {
    margin: 0,
    paddingInlineStart: space.lg,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
  },
  // Why the zone took nothing of the last drop.
  status: { margin: 0, color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
});

const Zone = Schema.Literals(["scans", "cover"]);

type Zone = typeof Zone.Type;

const FileDropDemoMessage = UiSchema.TaggedEnum({
  PickedFiles: { zone: Zone, names: Schema.Array(Schema.String) },
  RejectedFiles: {
    zone: Zone,
    reason: Schema.Literals(["too-many-files", "invalid-type"]),
  },
});

type FileDropDemoMessage = typeof FileDropDemoMessage.Type;

// A zone's files, and why it rejected the last ones dropped on it, if it did.
const Taken = Schema.Struct({
  names: Schema.Array(Schema.String),
  rejected: Schema.NullOr(Schema.Literals(["too-many-files", "invalid-type"])),
});

const reasons = {
  "too-many-files": "One file at a time.",
  "invalid-type": "That type is not taken here.",
} satisfies Record<NonNullable<typeof Taken.Type.rejected>, string>;

// What a zone emits, as this page's messages.
const taking = (zone: Zone) => ({
  Picked: ({ files }: Readonly<{ files: ReadonlyArray<File> }>) =>
    FileDropDemoMessage.PickedFiles({ zone, names: files.map((file) => file.name) }),
  Rejected: ({ reason }: Readonly<{ reason: "too-many-files" | "invalid-type" }>) =>
    FileDropDemoMessage.RejectedFiles({ zone, reason }),
});

const FileDropDemo = Html.component({
  name: "FileDropDemo",
  model: Schema.Struct({ scans: Taken, cover: Taken }),
  message: FileDropDemoMessage,
}).make({
  init: () => ({
    scans: { names: [], rejected: null },
    cover: { names: [], rejected: null },
  }),
  update: {
    // The scans add up; a cover replaces the one before.
    PickedFiles: ($, { zone, names }) =>
      $.evolve({
        [zone]: {
          names: zone === "scans" ? [...$.model.scans.names, ...names] : names,
          rejected: null,
        },
      }),
    RejectedFiles: ($, { zone, reason }) =>
      $.evolve({ [zone]: { names: $.model[zone].names, rejected: reason } }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.root)).children(
          FileDrop(h, {
            key: "scans",
            props: { accept: ["image/*", ".pdf"], multiple: true },
            onEmit: taking("scans"),
            view: (fileDrop) =>
              fileDrop
                .root(h.div)
                .children(
                  fileDrop.trigger(h.button).children("Choose scans"),
                  "or drop them here. Images or PDF.",
                ),
          }),
          h.ul.class(sx(styles.files)).children(model.scans.names.map((name) => h.li(name))),
          h.p
            .attr("role", "status")
            .class(sx(styles.status))
            .children(model.scans.rejected === null ? "" : reasons[model.scans.rejected]),
        ),
      ),
      example(
        h,
        {
          heading: "One file",
          caption:
            "Without multiple the zone takes one file per drop, and rejects a drop of several whole.",
          code: 'FileDrop(h, { props: { accept: ["image/*"] }, onEmit, view })',
        },
        canvas(h, "one").children(
          h.div.class(sx(styles.root)).children(
            FileDrop(h, {
              key: "cover",
              props: { accept: ["image/*"] },
              onEmit: taking("cover"),
              view: (fileDrop) =>
                fileDrop
                  .root(h.div)
                  .children(
                    fileDrop.trigger(h.button).children("Choose a cover"),
                    model.cover.names[0] ?? "or drop an image here.",
                  ),
            }),
            h.p
              .attr("role", "status")
              .class(sx(styles.status))
              .children(model.cover.rejected === null ? "" : reasons[model.cover.rejected]),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption:
            "The button is dimmed and the zone's edge fades. The zone still catches a drop, so the browser does not open the file.",
          code: "FileDrop(h, { props: { disabled: true }, view })",
        },
        canvas(h, "disabled").children(
          h.div.class(sx(styles.root)).children(
            FileDrop(h, {
              key: "disabled",
              props: { disabled: true },
              onEmit: { Picked: () => undefined, Rejected: () => undefined },
              view: (fileDrop) =>
                fileDrop
                  .root(h.div)
                  .children(
                    fileDrop.trigger(h.button).children("Choose scans"),
                    "Uploads are closed for this draft.",
                  ),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Takes files dropped on it or chosen in the file picker.",
  page: (h) => FileDropDemo(h, {}),
};
