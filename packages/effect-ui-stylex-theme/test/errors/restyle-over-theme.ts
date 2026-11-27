// expect: "An earlier styles object sets paddingBlock and paddingInline on this part, which StyleX applies over padding whatever the order. Set paddingBlock and paddingInline in this styles object too."
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({ flat: { padding: 0 } });

// The theme is the earlier styles object: it sets the button's paddingBlock and paddingInline.
export const Flat = Button.restyle({ root: styles.flat });
