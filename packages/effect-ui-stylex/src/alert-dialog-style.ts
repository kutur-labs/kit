import type { Styles } from "./dialog-style.ts";
import type { CheckedLayers } from "./internal/part.ts";
import type { TransitionStatus } from "./internal/state.ts";
import type { Styled } from "./internal/styled.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { AlertDialog, AlertDialogParts } from "@effect/ui-kit/AlertDialog";
import type { DialogTransitionStatus } from "@effect/ui-kit/Dialog";

import { styledParts } from "./internal/dialog.ts";

// An AlertDialog is a Dialog with a role and two props fixed, drawn from the Dialog's own parts
// with the Dialog's attributes. So its states and its `Styles` are DialogStyle's, not copies of
// them: one styles object styles a Dialog, an AlertDialog and, through
// `DialogStyle.styledTrigger`, the `DialogTrigger` that opens either.
export type { BackdropState, PopupState, Styles, TriggerState } from "./dialog-style.ts";

// Everything this module reads from @effect/ui-kit's AlertDialog, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder, and the values of the
// transition status its states hold. `portal`, `initialFocus` and `finalFocus` pass through
// unstyled.
type Reads = Readonly<{
  Parts: PartReads<Styles>;
  Values: Readonly<{ transitionStatus: TransitionStatus }>;
}>;

type Has = Readonly<{
  Parts: AlertDialogParts;
  Values: Readonly<{ transitionStatus: DialogTransitionStatus }>;
}>;

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "AlertDialog", Before>;

/**
 * `AlertDialog` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `AlertDialog` in a view. Pass
 * several styles objects to layer them: later ones win property by property. It takes
 * @effect/ui-kit's `AlertDialog`, not a styled one. The styles are a Dialog's: pass the object you
 * pass `DialogStyle.styled` for the two to look alike.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  alertDialog: Supported<"AlertDialog", Has, Reads, typeof AlertDialog>,
  ...layers: Layers<List>
) => {
  const withClasses = styledParts(layers);

  const call = <Msg, RV = never, RF = never>(
    h: Parameters<typeof AlertDialog<Msg, RV, RF>>[0],
    options: Parameters<typeof AlertDialog<Msg, RV, RF>>[1],
  ): ReturnType<typeof AlertDialog<Msg, RV, RF>> =>
    alertDialog(h, { ...options, view: (parts) => options.view(withClasses(parts)) });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};
