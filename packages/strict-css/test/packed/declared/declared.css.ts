// A style module of a library: every export's type is written to a declaration file. A type
// that names an alias of a module the package does not export fails there (TS2883), and only
// there: the workspace's own typecheck reads the source. test/packed emits these declarations
// against the packed package.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Override from "@kutur-kit/strict-css/Override";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

/** Text on a scrim over what the build knows nothing of: its type names `Surface.Unknown`. */
export const caption = Look.merge(
  Surface.own({ label: "declared1", fill: Css.rgb(0, 0, 0, 0.7), ink: "#ffffff" }),
  Look.make({ on: Surface.unknown }),
);

export const tone = Token.vars("declaredTone", { base: "#000000", on: "#ffffff" });

export const own = Token.local("declaredOwn", { edge: "#000000" });

export const space = Token.consts("declaredSpace", {
  sm: { rest: "0.5rem", [Cond.minWidth("48rem")]: "0.75rem" },
});

export const share = Token.dynamic("declaredShare", { unit: "%", initial: 0 });

export const facts = Part.facts({
  states: { open: true, side: ["top", "bottom"] },
  writes: ["insetInlineStart", "insetBlockStart"],
  vars: { anchorWidth: "length" },
});

export const row = Cond.mark("declaredRow", facts);

// Two allowed keys: the contract a library could not emit.
export const allowTwo = Part.make("allowTwo", Part.noFacts, {
  allow: ["alignItems", "justifyContent"],
});

export const allowGroup = Part.make("allowGroup", facts, {
  allow: ["paddingInline", "color"],
  tokens: [tone],
  pseudos: ["::before"],
});

export const denyTwo = Part.make("denyTwo", facts, {
  deny: ["boxShadow", "color"],
  tokens: [tone, own],
});

export const open = Part.make("open", Part.noFacts, {});

export const spin = {
  from: { opacity: 0, paddingInline: "1rem" },
  to: { opacity: 1, paddingInline: "2rem" },
} as const;

export const plain = Look.make({
  paddingInline: space.sm,
  borderRadius: "2px",
  color: {
    rest: Css.lightDark("#000000", "#ffffff"),
    [Cond.hover]: Css.lightDark("#111111", "#eeeeee"),
    [Cond.focus]: { [Cond.hover]: Css.lightDark("#222222", "#dddddd") },
  },
  "::before": { content: Css.str(""), opacity: 1 },
});

/** An input's look: it colors the placeholder, as the types ask. */
export const field = Look.merge(
  Surface.own({
    label: "declared2",
    fill: "transparent",
    ink: Css.lightDark("#171717", "#ededed"),
  }),
  Look.make({
    paddingInline: space.sm,
    "::placeholder": { color: Css.lightDark("#555555", "#aaaaaa") },
  }),
);

export const marked = Look.merge(
  Look.make({
    gap: "1rem",
    mark: row,
  }),
  Motion.animations(
    Motion.animate(Motion.keyframes(spin, { reduced: "none" }), { duration: "1s" }),
  ),
);

export const merged = Look.merge(plain, marked);

export const all = Look.merge(plain, marked, Token.theme(tone, { base: "#111111" }));

export const replaced = Look.replace(
  plain,
  Look.make({ paddingInlineStart: "2rem", borderStartStartRadius: 0 }),
);

export const overGroups = Part.override(open, Look.make({ paddingInline: "1rem", gap: "2px" }));

export const over = Part.override(
  allowTwo,
  Look.make({ alignItems: "center", justifyContent: "center" }),
);

export const narrowed = Part.narrow(
  allowTwo,
  Part.override(allowTwo, Look.make({ alignItems: "center" })),
);

export const narrowedDeny = Part.narrow(
  denyTwo,
  Part.override(denyTwo, Look.make({ paddingInline: "1rem", gap: "1px" })),
);

export const composed = Override.compose(over, undefined);

export const recipe = Recipe.make(denyTwo, {
  base: Look.merge(
    plain,
    Look.make({
      inlineSize: share,
      opacity: { rest: 1, [facts.states.open]: 0.5 },
      contrast: { rest: Contrast.text, [facts.states.open]: Contrast.inactive },
      blockSize: facts.vars.anchorWidth,
    }),
  ),
  variants: {
    size: Recipe.withDefault(
      { sm: Look.make({ rowGap: "1px" }), lg: Look.make({ rowGap: "2px" }) },
      "sm",
    ),
    kind: Recipe.optional({ x: Look.empty, y: Look.make({ zIndex: 1 }) }),
    on: Recipe.flag(Token.theme(own, { edge: "#111111" })),
    lits: Recipe.like(Recipe.withDefault(Recipe.literals(["p", "q"]), "p"), {
      p: Look.empty,
      q: Look.make({ columnGap: "3px" }),
    }),
  },
  compound: {
    c: {
      when: { on: true },
      by: "size",
      looks: { sm: Look.make({ order: 1 }), lg: Look.make({ order: 2 }) },
    },
  },
  dynamic: { share },
});

export const two = Recipe.make(allowTwo, { base: Look.empty });

export const grouped = Recipe.make(allowGroup, { base: Look.empty });

export const wrapped = Recipe.make(narrowedDeny, { base: Look.empty });

export const part = Recipe.part(recipe);

export type Props = Recipe.Props<typeof recipe>;

export type Options = Recipe.Options<typeof recipe, "on">;

export type Drawn = Recipe.Drawn<typeof recipe, { size: "lg"; share: 1 }>;

export const conds = {
  both: Cond.and(Cond.hover, Cond.hoverable),
  not: Cond.not(Cond.hover),
  wide: Cond.minWidth("48rem"),
  inside: Cond.within(row, facts.states.open),
  selected: Cond.aria("selected", "true"),
  grid: Cond.supports("display", "grid"),
};

export const values = {
  mixed: Css.mix("#000", 50, "#fff"),
  shadow: Css.shadow({ spread: "1px", color: "#000" }),
  props: Css.props("opacity", "scale"),
  pair: Css.xy("1px", "2px"),
  sum: Css.plus("1px", "2rem"),
  tracks: Css.tracks(["1fr", Css.minmax(0, "1fr")]),
};
