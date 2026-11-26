// expect: "This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Tabs changed Parts.indicator. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."

import type { PartReads, Supported, WithOptions } from "../../src/internal/supported.ts";
// An installed @effect/ui-kit whose Tabs takes the indicator's builder in an options object,
// against Tabs' reads: a part of `Styles` that the reads do not list is read as positional.
import type { Component, View } from "@effect/ui";
import type { TabsStyle } from "@kutur-kit/effect-ui-stylex";

import { Tabs } from "@effect/ui-kit";

type Parts = Component.Headless.Parts<typeof Tabs>;

type Reads = Readonly<{
  Parts: PartReads<
    TabsStyle.Styles,
    Readonly<{ tab: WithOptions<"value">; panel: WithOptions<"value"> }>
  >;
}>;

type Has = Readonly<{
  Parts: Omit<Parts, "indicator"> &
    Readonly<{
      indicator: <B extends View.PartTarget<string>>(
        options: Readonly<{ element: B; keepMounted?: boolean }>,
      ) => ReturnType<B["attr"]> | undefined;
    }>;
}>;

export const x: Supported<"Tabs", Has, Reads, typeof Tabs> = Tabs;
