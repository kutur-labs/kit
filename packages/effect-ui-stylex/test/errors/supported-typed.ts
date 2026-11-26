// expect: "This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Switch changed Parts.thumb. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."

import type { PartReads, Supported, Typed } from "../../src/internal/supported.ts";
// An installed @effect/ui-kit whose Switch takes the thumb's builder in an options object,
// against Switch's reads. The parts of a view function name their builders' own types.
import type { SwitchButton, SwitchParts, SwitchSpan } from "@effect/ui-kit";
import type { SwitchStyle } from "@kutur-kit/effect-ui-stylex";

import { Switch } from "@effect/ui-kit";

type Reads = Readonly<{
  Parts: PartReads<
    SwitchStyle.Styles,
    Readonly<{ root: Typed<SwitchButton<never>>; thumb: Typed<SwitchSpan<never>> }>
  >;
}>;

type Has = Readonly<{
  Parts: Omit<SwitchParts<never>, "thumb"> &
    Readonly<{
      thumb: (options: Readonly<{ element: SwitchSpan<never> }>) => SwitchSpan<never>;
    }>;
}>;

export const x: Supported<"Switch", Has, Reads, typeof Switch> = Switch;
