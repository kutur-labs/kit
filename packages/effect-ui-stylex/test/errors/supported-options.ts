// expect: "This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Tabs changed Parts.list. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."

import type { Positional, Supported, WithOptions } from "../../src/internal/supported.ts";
// An installed @effect/ui-kit whose Tabs takes the list's builder in an options object, as its
// tab does, against Tabs' reads.
import type { Component } from "@effect/ui";

import { Tabs } from "@effect/ui-kit";

type Parts = Component.Headless.Parts<typeof Tabs>;

type Reads = Readonly<{
  Parts: Readonly<Record<"list", Positional> & Record<"tab", WithOptions<"value">>>;
}>;

type Has = Readonly<{ Parts: Omit<Parts, "list"> & Readonly<{ list: Parts["tab"] }> }>;

export const x: Supported<"Tabs", Has, Reads, typeof Tabs> = Tabs;
