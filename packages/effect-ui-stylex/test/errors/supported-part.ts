// expect: "This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Dialog changed Parts.backdrop. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."

import type { Positional, Supported } from "../../src/internal/supported.ts";
// An installed @effect/ui-kit whose Dialog lost its backdrop part, against Dialog's reads.
import type { Component } from "@effect/ui";

import { Dialog } from "@effect/ui-kit";

type Reads = Readonly<{ Parts: Readonly<Record<"backdrop" | "popup", Positional>> }>;

type Has = Readonly<{ Parts: Omit<Component.Headless.Parts<typeof Dialog>, "backdrop"> }>;

export const x: Supported<"Dialog", Has, Reads, typeof Dialog> = Dialog;
