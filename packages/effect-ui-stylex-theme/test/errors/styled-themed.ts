// expect: "styled takes @effect/ui-kit's own component, and this one is already styled. Pass every styles object to one styled call: later ones win, and each is checked against the ones before."
import { ButtonStyle } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ wide: { minInlineSize: "8rem" } });

// The theme's Button is already styled: its layers go through Button.restyle.
export const Wide = ButtonStyle.styled(Button, { root: styles.wide });
