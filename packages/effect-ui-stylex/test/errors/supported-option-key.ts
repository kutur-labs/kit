// expect: "This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Tabs changed Parts.tab. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."

import type { Supported, WithOptions } from "../../src/internal/supported.ts";
// An installed @effect/ui-kit whose Tabs names a tab's builder `target`, against Tabs' reads.
import type { Component, View } from "@effect/ui";

import { Tabs } from "@effect/ui-kit";

type Parts = Component.Headless.Parts<typeof Tabs>;

type Reads = Readonly<{ Parts: Readonly<Record<"tab", WithOptions<"value">>> }>;

type Has = Readonly<{
  Parts: Omit<Parts, "tab"> &
    Readonly<{
      tab: <B extends View.PartTarget<"button">>(
        options: Readonly<{ target: B; value: string }>,
      ) => ReturnType<B["attr"]>;
    }>;
}>;

export const x: Supported<"Tabs", Has, Reads, typeof Tabs> = Tabs;
