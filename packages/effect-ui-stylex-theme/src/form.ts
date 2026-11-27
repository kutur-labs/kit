// @effect/ui-kit's Form, with `restyle`. The theme sets nothing on it.
import { Form as UiForm } from "@effect/ui-kit/Form";
import { FormStyle } from "@kutur-kit/effect-ui-stylex";

import { themed } from "./internal/themed.ts";

// A form's children are the app's own fields, fieldsets and buttons, and how they are laid out
// is the app's design: a column of fieldsets, two columns of fields, a row of actions. So the look
// is empty, and `restyle` is where an app gives its forms one layout.
const look = {} satisfies FormStyle.Styles;

// `Form`'s call signature, as @effect/ui-kit types a function that wraps a component. Named, so
// that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiForm<Msg, RV, RF>>[0],
  options: Parameters<typeof UiForm<Msg, RV, RF>>[1],
) => ReturnType<typeof UiForm<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<FormStyle.Styles>>(
  ...layers: FormStyle.Layers<List, [typeof look]>
): Call => FormStyle.styled(UiForm, look, ...layers);

/**
 * @effect/ui-kit's `Form`, to call in a view as you would `Form`. The theme sets nothing on the
 * `<form>`: lay your forms out once with `Form.restyle({ root: styles.form })`.
 */
export const Form = themed(restyle, {});
