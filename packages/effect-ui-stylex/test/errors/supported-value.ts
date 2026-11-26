// expect: "This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Tabs changed Values.orientation. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."

import type { Supported } from "../../src/internal/supported.ts";
// An installed @effect/ui-kit whose Tabs has an orientation this release reads as "horizontal",
// against the values TabsStyle's State holds.
import type { TabsActivationDirection, TabsOrientation } from "@effect/ui-kit";
import type { TabsStyle } from "@kutur-kit/effect-ui-stylex";

import { Tabs } from "@effect/ui-kit";

type Reads = Readonly<{
  Values: Readonly<Pick<TabsStyle.State, "orientation" | "activationDirection">>;
}>;

type Has = Readonly<{
  Values: Readonly<{
    orientation: TabsOrientation | "both";
    activationDirection: TabsActivationDirection;
  }>;
}>;

export const x: Supported<"Tabs", Has, Reads, typeof Tabs> = Tabs;
