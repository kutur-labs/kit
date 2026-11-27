// @effect/ui-kit's Input, styled by the theme, with `restyle`.
import { Input as UiInput } from "@effect/ui-kit/Input";
import { InputStyle, type Styled } from "@kutur-kit/effect-ui-stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { themed } from "./internal/themed.ts";

// A full-width field on the subtle fill, its edge at 3:1 under the pointer. field.control draws
// the well of a `readonly` input and field.ring the invalid edge a Field gives it.
const look = {
  root: (state) => [
    field.control,
    base.hoverEase,
    base.focusRing,
    field.ring,
    state.disabled && base.disabled,
  ],
} satisfies InputStyle.Styles;

const restyle = <const List extends ReadonlyArray<InputStyle.Styles>>(
  ...layers: InputStyle.Layers<List, [typeof look]>
): Styled<typeof UiInput> => InputStyle.styled(UiInput, look, ...layers);

/**
 * @effect/ui-kit's `Input`, styled by the theme: call it as you would `Input`. It fills its
 * container. A `readonly` attribute of yours draws it as a well, and inside the theme's `Field`,
 * as `Input(h, { element: field.control(h.input), props })`, it takes the field's invalid edge.
 */
export const Input = themed(restyle, {});
