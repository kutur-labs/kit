// The FileDrop page: a zone that takes files dropped on it or chosen with its button, one that
// takes a single image, and a disabled one.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { FileDrop, FileDropRoot } from "@kutur-kit/effect-ui-stylex/file-drop";
import { Upload } from "@kutur-kit/effect-ui-stylex/icons";
import { corner, field as fieldLook, surface } from "@kutur-kit/effect-ui-stylex/looks";
import { color, font, size, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

const Zone = Schema.Literals(["scans", "cover"]);

type Zone = typeof Zone.Type;

const Reason = Schema.Literals(["too-many-files", "invalid-type", "file-too-large"]);

const reasons = {
  "too-many-files": "One file at a time.",
  "invalid-type": "That type is not taken here.",
  "file-too-large": "That file is too large.",
} satisfies Record<typeof Reason.Type, string>;

const s = stylex.create({
  // The icon on a raised square as tall as a control, so the zone reads at a glance.
  badge: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    inlineSize: size.height,
    blockSize: size.height,
    color: color.fg,
  },
  column: { display: "grid", gap: space.x3, inlineSize: "100%", maxInlineSize: "28rem" },
  // What the zone says: a title in the text color over a quieter line.
  title: { color: color.fg, fontWeight: font.medium },
  lines: { display: "grid", gap: space.x1 },
  files: {
    display: "grid",
    margin: 0,
    paddingBlock: space.x1,
    paddingInline: space.x1,
    listStyleType: "none",
  },
  file: {
    display: "flex",
    alignItems: "center",
    gap: space.gap,
    paddingBlock: space.x2,
    paddingInline: space.x3,
    fontSize: font.md,
    lineHeight: font.lineMd,
  },
});

const Taken = Schema.Struct({
  names: Schema.Array(Schema.String),
  rejected: Schema.NullOr(Reason),
});

const Message = UiSchema.TaggedEnum({
  Picked: { zone: Zone, names: Schema.Array(Schema.String) },
  Rejected: { zone: Zone, reason: Reason },
});

// What a zone emits, as this page's messages.
const taking = (zone: Zone) => ({
  Picked: ({ files }: Readonly<{ files: ReadonlyArray<File> }>) =>
    Message.Picked({ zone, names: files.map((file) => file.name) }),
  Rejected: ({ reason }: Readonly<{ reason: typeof Reason.Type }>) =>
    Message.Rejected({ zone, reason }),
});

/** FileDrop's page. */
export const FileDropPage = Html.component({
  name: "FileDropPage",
  model: Schema.Struct({ scans: Taken, cover: Taken }),
  message: Message,
}).make({
  init: () => ({
    scans: { names: [], rejected: null },
    cover: { names: [], rejected: null },
  }),

  update: {
    // The scans add up; a cover replaces the one before.
    Picked: ($, { zone, names }) =>
      $.evolve({
        [zone]: {
          names: zone === "scans" ? [...$.model.scans.names, ...names] : names,
          rejected: null,
        },
      }),
    Rejected: ($, { zone, reason }) =>
      $.evolve({ [zone]: { names: $.model[zone].names, rejected: reason } }),
  },

  view: (h, model) => {
    const status = (zone: Zone) =>
      h.p
        .attrs({ role: "status", ...stylex.attrs(fieldLook.caption, fieldLook.error) })
        .children(model[zone].rejected === null ? "" : reasons[model[zone].rejected]);

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/file-drop",
        title: "FileDrop",
        lead: "The zone of effect/ui/kit's FileDrop, drawn: a well with a dashed edge that takes files dropped on it, or chosen with a Button in it. Its edge turns solid in the accent while files are dragged over it.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Drop or choose",
          caption:
            "Drop images or PDFs on the zone, or choose them with its button. A drop of another type is rejected whole, and the line under the zone says why.",
          code: 'FileDropRoot(h, fileDrop).children(h.span.attrs(stylex.attrs(surface.card, corner.control, s.badge)).children(Upload(h)), text, fileDrop.trigger(Button(h)).children("Choose files"))',
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          FileDrop(h, {
            key: "scans",
            props: { accept: ["image/*", ".pdf"], multiple: true },
            onEmit: taking("scans"),
            view: (fileDrop) =>
              FileDropRoot(h, fileDrop).children(
                h.span
                  .attrs(stylex.attrs(surface.card, corner.control, s.badge))
                  .children(Upload(h)),
                h.div
                  .attrs(stylex.attrs(s.lines))
                  .children(
                    h.span.attrs(stylex.attrs(s.title)).children("Drop scans here"),
                    h.span.children("Images or PDF, as many as you like."),
                  ),
                fileDrop
                  .trigger(Button(h, { size: "sm", props: { disabled: fileDrop.disabled } }))
                  .children("Choose files"),
              ),
          }),
          model.scans.names.length > 0 &&
            h.ul
              .attrs(stylex.attrs(surface.card, s.files))
              .children(
                model.scans.names.map((name, index) =>
                  h.li.key(`${index}-${name}`).attrs(stylex.attrs(s.file)).children(name),
                ),
              ),
          status("scans"),
        ),
      ),

      section(
        h,
        {
          id: "one",
          heading: "One file",
          caption:
            "Without multiple the zone takes one file per drop, and rejects a drop of several whole.",
          code: 'FileDrop(h, { props: { accept: ["image/*"] }, onEmit, view })',
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          FileDrop(h, {
            key: "cover",
            props: { accept: ["image/*"] },
            onEmit: taking("cover"),
            view: (fileDrop) =>
              FileDropRoot(h, fileDrop).children(
                h.span
                  .attrs(stylex.attrs(surface.card, corner.control, s.badge))
                  .children(Upload(h)),
                h.span
                  .attrs(stylex.attrs(s.title))
                  .children(model.cover.names[0] ?? "Drop a cover image"),
                fileDrop
                  .trigger(Button(h, { size: "sm", props: { disabled: fileDrop.disabled } }))
                  .children(model.cover.names[0] === undefined ? "Choose an image" : "Replace"),
              ),
          }),
          status("cover"),
        ),
      ),

      section(
        h,
        {
          id: "disabled",
          heading: "Disabled",
          caption:
            "The button dims and the zone's edge fades. The zone still catches a drop, so the browser does not open the file.",
          code: "FileDrop(h, { props: { disabled: true }, view })",
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          FileDrop(h, {
            key: "disabled",
            props: { disabled: true },
            onEmit: { Picked: () => undefined, Rejected: () => undefined },
            view: (fileDrop) =>
              FileDropRoot(h, fileDrop).children(
                h.span
                  .attrs(stylex.attrs(surface.card, corner.control, s.badge))
                  .children(Upload(h)),
                h.span.children("Uploads are closed for this release."),
                fileDrop
                  .trigger(Button(h, { size: "sm", props: { disabled: fileDrop.disabled } }))
                  .children("Choose files"),
              ),
          }),
        ),
      ),
    );
  },
});
