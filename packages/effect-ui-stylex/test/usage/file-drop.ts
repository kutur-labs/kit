// FileDrop: a zone that takes dropped files. Its trigger is behaviour alone, so it takes a
// `Button`, which opens the file picker.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { FileDrop, FileDropRoot } from "@kutur-kit/effect-ui-stylex/file-drop";
import { Upload } from "@kutur-kit/effect-ui-stylex/icons";

export const Scans = <Msg>(h: Html.H<Msg>, picked: (names: ReadonlyArray<string>) => Msg) =>
  FileDrop(h, {
    props: { accept: ["image/*", ".pdf"], multiple: true },
    onEmit: {
      Picked: (event) => picked(event.files.map((file) => file.name)),
      Rejected: () => undefined,
    },
    view: (fileDrop) =>
      FileDropRoot(h, fileDrop).children(
        Upload(h),
        h.span.children("Drop scans here, or"),
        fileDrop.trigger(Button(h, { size: "sm" })).children("Choose files"),
      ),
  });
