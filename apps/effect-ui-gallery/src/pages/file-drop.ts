// The FileDrop page: a zone that takes files dropped on it or chosen with its button, one that
// takes a single image, and a disabled one.

import { Button } from "@kutur-kit/effect-ui/button";
import { FileDrop, FileDropRoot } from "@kutur-kit/effect-ui/file-drop";
import { Upload } from "@kutur-kit/effect-ui/icons";
import { field as fieldLook } from "@kutur-kit/effect-ui/looks";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";
import { drops } from "./forms.css.ts";

const Zone = Schema.Literals(["scans", "cover"]);

type Zone = typeof Zone.Type;

const Reason = Schema.Literals(["too-many-files", "invalid-type", "file-too-large"]);

const reasons = {
  "too-many-files": "One file at a time.",
  "invalid-type": "That type is not taken here.",
  "file-too-large": "That file is too large.",
} satisfies Record<typeof Reason.Type, string>;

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
      Style.on(h, "p", fieldLook.error)
        .attr("role", "status")
        .children(model[zone].rejected === null ? "" : reasons[model[zone].rejected]);

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui/file-drop",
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
          code: 'FileDropRoot(h, fileDrop).children(Style.on(h, "span", badge).children(Upload(h)), text, fileDrop.trigger(Button(h)).children("Choose files"))',
        },
        Style.on(h, "div", drops.column).children(
          FileDrop(h, {
            key: "scans",
            props: { accept: ["image/*", ".pdf"], multiple: true },
            onEmit: taking("scans"),
            view: (fileDrop) =>
              FileDropRoot(h, fileDrop).children(
                Style.on(h, "span", drops.badge).children(Upload(h)),
                Style.on(h, "div", drops.lines).children(
                  Style.on(h, "span", drops.title).children("Drop scans here"),
                  h.span.children("Images or PDF, as many as you like."),
                ),
                fileDrop
                  .trigger(Button(h, { size: "sm", props: { disabled: fileDrop.disabled } }))
                  .children("Choose files"),
              ),
          }),
          model.scans.names.length > 0 &&
            Style.on(h, "ul", drops.files).children(
              model.scans.names.map((name, index) =>
                Style.on(h, "li", drops.file).key(`${index}-${name}`).children(name),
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
        Style.on(h, "div", drops.column).children(
          FileDrop(h, {
            key: "cover",
            props: { accept: ["image/*"] },
            onEmit: taking("cover"),
            view: (fileDrop) =>
              FileDropRoot(h, fileDrop).children(
                Style.on(h, "span", drops.badge).children(Upload(h)),
                Style.on(h, "span", drops.title).children(
                  model.cover.names[0] ?? "Drop a cover image",
                ),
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
        Style.on(h, "div", drops.column).children(
          FileDrop(h, {
            key: "disabled",
            props: { disabled: true },
            onEmit: { Picked: () => undefined, Rejected: () => undefined },
            view: (fileDrop) =>
              FileDropRoot(h, fileDrop).children(
                Style.on(h, "span", drops.badge).children(Upload(h)),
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
