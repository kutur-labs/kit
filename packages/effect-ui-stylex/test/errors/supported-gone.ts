// expect: "This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Dialog changed Parts. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."

import type { PartReads, Supported } from "../../src/internal/supported.ts";
// An installed @effect/ui-kit whose Dialog is a view function: a component that is not headless
// has no parts type, and `never` has every key.
import type { Component } from "@effect/ui";
import type { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { Dialog } from "@effect/ui-kit";

type Reads = Readonly<{ Parts: PartReads<DialogStyle.Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<() => void> }>;

export const x: Supported<"Dialog", Has, Reads, typeof Dialog> = Dialog;
