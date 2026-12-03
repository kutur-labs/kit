// Progress: how far a task has come. A value of `null` draws a sweep, for a task whose end is
// unknown.

import type { Html } from "effect/ui/html";

import { Progress, ProgressContent } from "@kutur-kit/effect-ui-stylex/progress";

export const Upload = <Msg>(h: Html.H<Msg>, uploaded: number | null) =>
  Progress(h, {
    props: { value: uploaded },
    view: (progress) => ProgressContent(h, progress, { label: "Uploading poems.zip" }),
  });
