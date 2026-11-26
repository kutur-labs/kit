// The values each enumerated State field holds are the ones @effect/ui-kit types the attribute
// with: each line compiles only while they are. The fields take their types from the lists this
// package reads the attributes with, so a value @effect/ui-kit adds would read as the default.
// Add it to the module's list.
import type {
  DialogTransitionStatus,
  TabsActivationDirection,
  TabsOrientation,
} from "@effect/ui-kit";
import type { DialogStyle, TabsStyle } from "@kutur-kit/effect-ui-stylex";

type Same<Ours, Theirs> = [Ours] extends [Theirs]
  ? [Theirs] extends [Ours]
    ? true
    : "@effect/ui-kit has a value this State field lacks."
  : "This State field has a value @effect/ui-kit no longer has.";

export const dialogTransitionStatus: Same<
  DialogStyle.BackdropState["transitionStatus"],
  DialogTransitionStatus
> = true;

export const tabsOrientation: Same<TabsStyle.State["orientation"], TabsOrientation> = true;

export const tabsActivationDirection: Same<
  TabsStyle.State["activationDirection"],
  TabsActivationDirection
> = true;
