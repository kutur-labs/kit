// The Progress page: a task's progress as a label and its share over a thin track, which a
// segment sweeps across while the share is unknown.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Progress,
  ProgressContent,
  ProgressIndicator,
  ProgressLabel,
  ProgressRoot,
  ProgressTrack,
  ProgressValue,
} from "@kutur-kit/effect-ui-stylex/progress";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, row, section, stack } from "../kit.ts";

const s = stylex.create({
  column: { display: "grid", gap: space.x5, inlineSize: "100%", maxInlineSize: "22rem" },
});

const ProgressPageMessage = UiSchema.TaggedEnum({ Advanced: {}, Reset: {} });

/** Progress's page. */
export const ProgressPage = Html.component({
  name: "ProgressPage",
  model: Schema.Struct({ uploaded: Schema.Finite }),
  message: ProgressPageMessage,
}).make({
  init: () => ({ uploaded: 25 }),

  update: {
    Advanced: ($) => $.evolve({ uploaded: (uploaded) => Math.min(uploaded + 25, 100) }),
    Reset: ($) => $.evolve({ uploaded: 0 }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/progress",
        title: "Progress",
        lead: "effect/ui/kit's Progress, drawn as Meter is: a task's progress as a label and its share over a thin track, which a segment sweeps while the share is unknown.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "An upload",
          caption:
            "Draw the parts yourself to show other text in place of the share: here Done, while a screen reader still hears 100%.",
          code: 'ProgressRoot(h, progress).children(ProgressLabel(h, progress).children("Uploading"), ProgressValue(h, progress).children(done ? "Done" : undefined), ProgressTrack(h, progress).children(ProgressIndicator(h, progress)))',
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          Progress(h, {
            key: "upload",
            props: { value: model.uploaded },
            view: (progress) =>
              ProgressRoot(h, progress).children(
                ProgressLabel(h, progress).children("Uploading poems.zip"),
                progress.status === "complete"
                  ? ProgressValue(h, progress).children("Done")
                  : ProgressValue(h, progress),
                ProgressTrack(h, progress).children(ProgressIndicator(h, progress)),
              ),
          }),
          row(h).children(
            Button(h, { size: "sm", onPress: ProgressPageMessage.Advanced() }).children("Advance"),
            Button(h, { size: "sm", onPress: ProgressPageMessage.Reset() }).children("Reset"),
          ),
        ),
      ),

      section(
        h,
        {
          id: "indeterminate",
          heading: "Unknown",
          caption:
            "While the value is null a segment sweeps across the track. Under reduced motion it fills the track and breathes instead: a segment standing still would read as a value.",
          code: 'Progress(h, { props: { value: null, valueText: "Checking for changes" }, view: (progress) => ProgressContent(h, progress, { label }) })',
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          Progress(h, {
            key: "sync",
            props: { value: null, valueText: "Checking for changes" },
            view: (progress) => ProgressContent(h, progress, { label: "Syncing library" }),
          }),
          Progress(h, {
            key: "deploy",
            props: { value: null },
            view: (progress) =>
              ProgressContent(h, progress, { label: "Deploying", tone: "neutral" }),
          }),
        ),
      ),
    ),
});
