// The exact types the README says the guide's recipe has.
import type * as Recipe from "../../src/Recipe.ts";
import type * as Token from "../../src/Token.ts";
import type { button } from "../guide/button.css.ts";
import type { tone } from "../guide/tokens.css.ts";

type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

declare const same: <A, B>(equal: Same<A, B>) => void;

interface Props {
  readonly variant?: "solid" | "ghost" | undefined;
  readonly tone?: "accent" | undefined;
  readonly wide?: boolean | undefined;
}

same<Recipe.Props<typeof button>, { readonly [K in keyof Props]: Props[K] }>(true);

same<
  Recipe.Drawn<typeof button, { variant: "ghost" }>["color"],
  // The token's group and name, and what reading it reads: its own group and its default's, and
  // each token by name.
  Token.Var<
    "color",
    "tone",
    "base",
    "~token:tone" | "~token:tone.base" | "~token:palette" | "~token:palette.text",
    never,
    Token.Group.Identity<typeof tone>
  >
>(true);

// The compound names two variants, so its key is drawn only where both hold.
type Shadowed = "boxShadow" extends keyof Recipe.Drawn<typeof button, { variant: "ghost" }>
  ? true
  : false;

type Edged = "boxShadow" extends keyof Recipe.Drawn<typeof button, { variant: "ghost"; wide: true }>
  ? true
  : false;

same<Shadowed, false>(true);

same<Edged, true>(true);
