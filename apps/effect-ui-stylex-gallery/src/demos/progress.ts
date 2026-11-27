import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Progress } from "@kutur-kit/effect-ui-stylex-theme/progress";
import { space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  root: { display: "grid", gap: space.lg, inlineSize: "100%", maxInlineSize: "20rem" },
  buttons: { display: "flex", flexWrap: "wrap", gap: space.sm },
});

const ProgressDemoMessage = UiSchema.TaggedEnum({ PressedAdvance: {}, PressedReset: {} });

const ProgressDemo = Html.component({
  name: "ProgressDemo",
  model: Schema.Struct({ uploaded: Schema.Int }),
  message: ProgressDemoMessage,
}).make({
  init: () => ({ uploaded: 25 }),
  update: {
    PressedAdvance: ($) => $.evolve({ uploaded: (uploaded) => Math.min(100, uploaded + 25) }),
    PressedReset: ($) => $.evolve({ uploaded: 0 }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.root)).children(
          Progress(h, {
            key: "upload",
            props: { value: model.uploaded },
            view: (progress) =>
              progress.root(h.div).children(
                progress.label(h.span).children("Uploading poems.zip"),
                // The percentage, until the task is done.
                progress
                  .value(h.span)
                  .children(progress.status === "complete" ? "Done" : progress.valueText),
                progress.track(h.div).children(progress.indicator(h.div)),
              ),
          }),
          h.div
            .class(sx(styles.buttons))
            .children(
              Button(h, { onPress: ProgressDemoMessage.PressedAdvance() }).children("Advance"),
              Button(h, { onPress: ProgressDemoMessage.PressedReset() }).children("Reset"),
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Indeterminate",
          caption:
            "With no value yet, a segment sweeps across the track, or fades in place under reduced motion.",
          code: "Progress(h, { props: { value: null, valueText }, view })",
        },
        canvas(h, "indeterminate").children(
          h.div.class(sx(styles.root)).children(
            Progress(h, {
              key: "sync",
              props: { value: null, valueText: "Checking for changes" },
              view: (progress) =>
                progress
                  .root(h.div)
                  .children(
                    progress.label(h.span).children("Syncing library"),
                    progress.value(h.span).children(progress.valueText),
                    progress.track(h.div).children(progress.indicator(h.div)),
                  ),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Feedback",
  summary: "Shows how far a task has come, or that it is still running.",
  page: (h) => ProgressDemo(h, {}),
};
