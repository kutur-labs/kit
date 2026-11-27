// expect: is missing the following properties from type 'Headless<
import { DialogStyle } from "@kutur-kit/effect-ui-stylex";
import { Dialog } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { maxInlineSize: "32rem" } });

// The theme's Dialog is a function, not the component: its layers go through Dialog.restyle.
export const Wide = DialogStyle.styled(Dialog, { popup: styles.wide });
