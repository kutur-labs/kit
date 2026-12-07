// The names every pressable control of the package takes, as types for the test pages.
import type { button } from "@kutur-kit/effect-ui/button.css";
import type * as Recipe from "@kutur-kit/strict-css/Recipe";

type Props = Recipe.Props<typeof button>;

export type Size = NonNullable<Props["size"]>;

export type Tone = NonNullable<Props["tone"]>;

export type Variant = NonNullable<Props["variant"]>;
