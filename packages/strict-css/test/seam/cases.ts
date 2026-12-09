// Programs the types and the run must judge alike: test/seam.test.ts compiles this file with a
// project of its own and runs each case. `true` is a case both refuse, `false` one both take.
// Each family the types once let through and the run refused, or the other way round, is here.
//
// A value computed where the module runs is the one place the two differ, and on purpose. The
// types refuse a number unchecked and a value one of several (`"types"`: the run, which reads
// the value, takes it), and take a number checked by `Css.number`, which refuses a value outside
// its ends when it runs (`"run"`).
import * as Cond from "../../src/Cond.ts";
import * as CounterStyle from "../../src/CounterStyle.ts";
import * as Css from "../../src/Css.ts";
import * as FontFace from "../../src/FontFace.ts";
import * as FontPalette from "../../src/FontPalette.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as PositionTry from "../../src/PositionTry.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Token from "../../src/Token.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";

// A number the types know as `number`, and a value they know as one of several: computed where
// the module runs.
const computed = (given: number): number => given;

const oneOf = <T>(given: T): T => given;

const A = "#000001";

const B = "#000002";

const fade = Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const rise = Look.keyframes({ from: { scale: 0.5 }, to: { scale: 1 } });

const spin = Look.keyframes({ from: { rotate: "0deg" }, to: { rotate: "360deg" } });

const plain = Part.make(Part.noFacts, {});

const source = FontFace.source(Css.url("/face.woff2"), { format: "woff2" });

const seamRow = Cond.mark("seamRow");

const seamSlot = Cond.mark("seamSlot");

const seamTone = Token.vars("seamTone", {
  ink: "#000000",
  gap: "1rem",
  mode: Css.ident("plain"),
});

// One branch under a condition, beside the value where none holds.
const under = <const C extends string>(cond: C): object =>
  // SAFETY: the condition is held by the call of each case; this helper only places it.
  Look.make({ color: { rest: A, [cond as "@grid"]: B } });

const used = [Cond, CounterStyle, FontFace, Look, Part, PositionTry, Recipe, Token, ViewTransition];

/** Who refuses a case: both, neither, or for a computed number one of the two. */
export type Refused = boolean | "types" | "run";

/** What a case makes: a value, a look, a recipe, a rule or a number `Css.number` checked. */
export type Made = object | number;

/** A case: who refuses it, and the program. */
export type Case = readonly [refused: Refused, run: () => Made];

export const cases = {
  // --- The data of a path ---------------------------------------------------------------------
  'Css.path "M0 0L1 1z"': [false, () => Css.path("M0 0L1 1z")],
  'Css.path "M0 0 a1 1 0 011 1"': [false, () => Css.path("M0 0 a1 1 0 011 1")],
  'Css.path "M.5.5-1-1"': [false, () => Css.path("M.5.5-1-1")],
  'Css.path "M0 0 1 1 2 2Z M1,1"': [false, () => Css.path("M0 0 1 1 2 2Z M1,1")],
  'Css.path " M 0 0 C1 1 2 2 3 3 4 4 5 5 6 6 z "': [
    false,
    () => Css.path(" M 0 0 C1 1 2 2 3 3 4 4 5 5 6 6 z "),
  ],
  'Css.path "m1e2-1E-1h3v-4q1 1 2 2t3,3s1 1 2 2"': [
    false,
    () => Css.path("m1e2-1E-1h3v-4q1 1 2 2t3,3s1 1 2 2"),
  ],
  'Css.path "M0 0  \\tL1 1"': [false, () => Css.path("M0 0  \tL1 1")],
  'Css.path "M0 0L1 1 z "': [false, () => Css.path("M0 0L1 1 z ")],
  'Css.path "M0 0 V-1"': [false, () => Css.path("M0 0 V-1")],
  'Css.path "M+1+1"': [false, () => Css.path("M+1+1")],
  'Css.path "M0 0 H1 2 3"': [false, () => Css.path("M0 0 H1 2 3")],
  'Css.path "M1.5.5 2.25e+2 3"': [false, () => Css.path("M1.5.5 2.25e+2 3")],
  'Css.path "M0 0 L1e38 0"': [false, () => Css.path("M0 0 L1e38 0")],
  'Css.path "M0 0 L1e39 0"': [true, () => Css.path("M0 0 L1e39 0")],
  'Css.path "M0 0 L1e999 0"': [true, () => Css.path("M0 0 L1e999 0")],
  'Css.path "M0 0 L1e9999 0"': [true, () => Css.path("M0 0 L1e9999 0")],
  'Css.path "M0 0 L-4e38 0"': [true, () => Css.path("M0 0 L-4e38 0")],
  'Css.path "M0 0 L1e-999 0"': [false, () => Css.path("M0 0 L1e-999 0")],
  'Css.path "M0 0 L0.001e40 0"': [false, () => Css.path("M0 0 L0.001e40 0")],
  'Css.path "M0 0 L0.001e42 0"': [true, () => Css.path("M0 0 L0.001e42 0")],
  'Css.path "M0 0 L3.4028234663852885981170418348451692544e38 0"': [
    false,
    () => Css.path("M0 0 L3.4028234663852885981170418348451692544e38 0"),
  ],
  'Css.path "M0 0 L3.40282346638528859811704183484516925441e38 0"': [
    true,
    () => Css.path("M0 0 L3.40282346638528859811704183484516925441e38 0"),
  ],
  "Css.path of 40 digits": [
    true,
    () => Css.path("M0 0 L1000000000000000000000000000000000000000 0"),
  ],
  "Css.path of 39 digits": [
    false,
    () => Css.path("M0 0 L100000000000000000000000000000000000000 0"),
  ],
  'Css.path "M"': [true, () => Css.path("M")],
  'Css.path "M 0"': [true, () => Css.path("M 0")],
  'Css.path "M 0 0 L"': [true, () => Css.path("M 0 0 L")],
  'Css.path "M0,0 a1 1 0 2 0 1 1"': [true, () => Css.path("M0,0 a1 1 0 2 0 1 1")],
  'Css.path "M1-1.5.5e1"': [true, () => Css.path("M1-1.5.5e1")],
  'Css.path "M0 0 C1 1 2 2 3 3 4 4"': [true, () => Css.path("M0 0 C1 1 2 2 3 3 4 4")],
  'Css.path "M0 0 banana"': [true, () => Css.path("M0 0 banana")],
  'Css.path "M0 0,L1 1"': [true, () => Css.path("M0 0,L1 1")],
  'Css.path "M0 0 L1 1,"': [true, () => Css.path("M0 0 L1 1,")],
  'Css.path "L 1 1"': [true, () => Css.path("L 1 1")],
  'Css.path ""': [true, () => Css.path("")],
  'Css.path "M0 0Z1 1"': [true, () => Css.path("M0 0Z1 1")],
  'Css.path "M1 1e"': [true, () => Css.path("M1 1e")],
  'Css.path "M 1 ."': [true, () => Css.path("M 1 .")],
  'Css.path "M0 0A1 1 0 0 0 1"': [true, () => Css.path("M0 0A1 1 0 0 0 1")],
  'Css.path "M0 0 T1 1 2"': [true, () => Css.path("M0 0 T1 1 2")],
  'Css.path "M0"': [true, () => Css.path("M0")],
  'Css.path "M0,,0"': [true, () => Css.path("M0,,0")],
  'Css.path "M0 0,"': [true, () => Css.path("M0 0,")],
  'Css.path "M1.0"': [true, () => Css.path("M1.0")],
  'Css.path "M1e 2"': [true, () => Css.path("M1e 2")],
  'Css.path "M1e+ 2"': [true, () => Css.path("M1e+ 2")],
  'Css.path "M0 0 L10"': [true, () => Css.path("M0 0 L10")],
  'Css.path "M0 0 A1 1 0 2 1 2 2"': [true, () => Css.path("M0 0 A1 1 0 2 1 2 2")],
  'Css.path "M0 0 L1 1 2"': [true, () => Css.path("M0 0 L1 1 2")],
  'Css.path "M0 0 B1 1"': [true, () => Css.path("M0 0 B1 1")],
  'Css.path "M0 0 L1 1;"': [true, () => Css.path("M0 0 L1 1;")],
  'Css.path "M0 0 L\\u0661 1"': [true, () => Css.path("M0 0 L\u0661 1")],
  'Css.path " "': [true, () => Css.path(" ")],
  'Css.path "M0 0 L 1 1 \\"x"': [true, () => Css.path('M0 0 L 1 1 "x')],
  'Css.path "M0 0 h"': [true, () => Css.path("M0 0 h")],
  'Css.path "M0 0 L0x10 0"': [true, () => Css.path("M0 0 L0x10 0")],
  'Css.path "M1. 2."': [true, () => Css.path("M1. 2.")],
  'Css.path "M banana"': [true, () => Css.path("M banana")],
  'Css.path "M0 0\\");color:red;x:(\\""': [true, () => Css.path('M0 0");color:red;x:("')],

  // --- Names, and the words a key keeps for itself --------------------------------------------------
  "containerName card": [false, () => Look.make({ containerName: Css.ident("card") })],
  "containerName and": [true, () => Look.make({ containerName: Css.ident("and") })],
  "containerName AND": [true, () => Look.make({ containerName: Css.ident("AND") })],
  "containerName or": [true, () => Look.make({ containerName: Css.ident("or") })],
  "containerName not": [true, () => Look.make({ containerName: Css.ident("not") })],
  "containerName list with not": [
    true,
    () => Look.make({ containerName: Css.list(Css.ident("card"), Css.ident("not")) }),
  ],
  "containerName list": [
    false,
    () => Look.make({ containerName: Css.list(Css.ident("card"), Css.ident("row")) }),
  ],
  "counterReset span": [false, () => Look.make({ counterReset: Css.ident("span") })],
  "gridRowStart spanner": [false, () => Look.make({ gridRowStart: Css.ident("spanner") })],
  "gridRowStart span": [true, () => Look.make({ gridRowStart: Css.ident("span") })],
  "gridColumnEnd Span": [true, () => Look.make({ gridColumnEnd: Css.ident("Span") })],
  "gridRowStart span by condition": [
    true,
    () => Look.make({ gridRowStart: { rest: "auto", [Cond.hover]: Css.ident("span") } }),
  ],
  "Css.ident none": [true, () => Css.ident("none")],
  "Css.ident inherit": [true, () => Css.ident("inherit")],
  "Css.ident revert-layer": [true, () => Css.ident("revert-layer")],
  "Css.ident Default": [true, () => Css.ident("Default")],
  "FontPalette base 1": [
    false,
    () =>
      FontPalette.make(FontFace.family(FontFace.make({ sources: [FontFace.local("A")] })), {
        base: 1,
      }),
  ],
  "FontPalette base -1": [
    true,
    () =>
      FontPalette.make(FontFace.family(FontFace.make({ sources: [FontFace.local("A")] })), {
        base: -1,
      }),
  ],
  "FontPalette color red": [
    true,
    () =>
      FontPalette.make(FontFace.family(FontFace.make({ sources: [FontFace.local("A")] })), {
        colors: [[0, "red"]],
      }),
  ],
  "FontPalette color #12": [
    true,
    () =>
      FontPalette.make(FontFace.family(FontFace.make({ sources: [FontFace.local("A")] })), {
        colors: [[0, "#12"]],
      }),
  ],
  "FontPalette of a stack": [
    true,
    () =>
      FontPalette.make(
        Css.fontStack(FontFace.family(FontFace.make({ sources: [FontFace.local("A")] })), "serif"),
        {},
      ),
  ],
  "Css.ident empty": [true, () => Css.ident("")],
  "Css.ident 1a": [false, () => Css.ident("1a")],
  "Css.ident été": [false, () => Css.ident("été")],
  "Css.ident --a": [false, () => Css.ident("--a")],
  "Css.ident a.b": [false, () => Css.ident("a.b")],
  "Css.dashed --a": [true, () => Css.dashed("--a")],
  "ViewTransition.make --x": [false, () => ViewTransition.make("seamDashes--x")],
  "Cond.lang x": [
    false,
    () => Look.make({ color: { rest: "#000000", [Cond.lang("x")]: "#ffffff" } }),
  ],
  "Cond.lang en_US": [
    false,
    () => Look.make({ color: { rest: "#000000", [Cond.lang("en_US")]: "#ffffff" } }),
  ],
  "Cond.lang empty": [
    true,
    () => Look.make({ color: { rest: "#000000", [Cond.lang("")]: "#ffffff" } }),
  ],
  "Css.ident _a": [false, () => Css.ident("_a")],
  "makeClass match-element": [
    true,
    () => ViewTransition.makeClass("match-element", { group: { animationDuration: "1s" } }),
  ],
  "makeClass slow": [
    false,
    () => ViewTransition.makeClass("slow", { group: { animationDuration: "1s" } }),
  ],
  "ViewTransition.make match-element": [true, () => ViewTransition.make("match-element")],
  "ViewTransition types empty": [true, () => ViewTransition.make("hero", { types: [] })],
  "ViewTransition types slide": [false, () => ViewTransition.make("hero", { types: ["slide"] })],
  "ViewTransition types none": [false, () => ViewTransition.make("hero", { types: "none" })],

  // --- Numbers JavaScript prints with an exponent ---------------------------------------------------
  "fontWeight 1e21": [true, () => Look.make({ fontWeight: 1e21 })],
  "fontWeight 1e-7": [true, () => Look.make({ fontWeight: 1e-7 })],
  "fontWeight 1000": [false, () => Look.make({ fontWeight: 1000 })],
  "opacity 1e21": [true, () => Look.make({ opacity: 1e21 })],
  "opacity 1e-7": [false, () => Look.make({ opacity: 1e-7 })],
  "zIndex 1e21": [true, () => Look.make({ zIndex: 1e21 })],
  "fontWeight a list's 1e21": [
    true,
    () => Look.make({ fontWeight: { rest: 400, [Cond.hover]: 1e21 } }),
  ],

  // --- Numbers computed, and checked by Css.number --------------------------------------------------
  "FontFace weight computed": [
    true,
    () => FontFace.make({ sources: [source], weight: computed(5000) }),
  ],
  "FontFace weight NaN": [true, () => FontFace.make({ sources: [source], weight: Number.NaN })],
  "FontFace weight checked": [
    false,
    () =>
      FontFace.make({
        sources: [source],
        weight: Css.number(computed(500), { min: 1, max: 1000 }),
      }),
  ],
  "FontFace weight checked out of range": [
    "run",
    () =>
      FontFace.make({
        sources: [source],
        weight: Css.number(computed(5000), { min: 1, max: 1000 }),
      }),
  ],
  "FontFace weight checked to wider ends": [
    "types",
    () =>
      FontFace.make({
        sources: [source],
        weight: Css.number(computed(500), { min: 0, max: 1000 }),
      }),
  ],
  "FontFace style range": [
    false,
    () => FontFace.make({ sources: [source], style: ["0.5deg", "10deg"] }),
  ],
  "FontFace style range 1e1deg": [
    true,
    () => FontFace.make({ sources: [source], style: ["0.5deg", "1e1deg"] }),
  ],
  "FontFace style range 0.50deg": [
    true,
    () => FontFace.make({ sources: [source], style: ["0deg", "0.50deg"] }),
  ],
  "FontFace style range 91deg": [
    true,
    () => FontFace.make({ sources: [source], style: ["0deg", "91deg"] }),
  ],
  "FontFace style range -0deg": [
    false,
    () => FontFace.make({ sources: [source], style: ["-0deg", "90deg"] }),
  ],
  "Css.oblique 12deg": [false, () => Css.oblique("12deg")],
  "Css.oblique 1turn": [true, () => Css.oblique("1turn")],
  "Css.oblique 0.25turn": [true, () => Css.oblique("0.25turn")],
  "Css.oblique 0.50deg": [true, () => Css.oblique("0.50deg")],
  "Css.oblique 91deg": [true, () => Css.oblique("91deg")],
  "Css.oblique 1e1deg": [true, () => Css.oblique("1e1deg")],
  "CounterStyle first computed": [
    true,
    () => CounterStyle.make({ system: "fixed", first: computed(1.5), symbols: ["a"] }),
  ],
  "CounterStyle first checked": [
    false,
    () =>
      CounterStyle.make({
        system: "fixed",
        first: Css.number(computed(2), { whole: true }),
        symbols: ["a"],
      }),
  ],
  "CounterStyle additive computed": [
    true,
    () =>
      CounterStyle.make({
        system: "additive",
        additiveSymbols: [
          [computed(5), "a"],
          [computed(5), "b"],
        ],
      }),
  ],
  "CounterStyle additive": [
    false,
    () =>
      CounterStyle.make({
        system: "additive",
        additiveSymbols: [
          [5, "a"],
          [1, "b"],
        ],
      }),
  ],
  "Css.feature léga": [true, () => Css.feature("léga")],
  "Css.feature lig": [true, () => Css.feature("lig")],
  "Css.feature on space": [false, () => Css.feature("on  ")],
  "Css.feature computed setting": [true, () => Css.feature("liga", computed(1.5))],
  "Css.feature checked setting": [
    false,
    () => Css.feature("liga", Css.number(computed(2), { min: 0, whole: true })),
  ],
  "Css.feature 1.5": [true, () => Css.feature("liga", 1.5)],
  "Css.axis NaN": [true, () => Css.axis("wght", Number.NaN)],
  "Css.axis computed": ["types", () => Css.axis("wght", computed(625))],
  "Css.axis checked": [false, () => Css.axis("wght", Css.number(computed(625), {}))],
  "Css.axis 625": [false, () => Css.axis("wght", 625)],
  "Css.mix computed": ["types", () => Css.mix("#000", computed(50), "#fff")],
  "Css.mix checked": [
    false,
    () => Css.mix("#000", Css.number(computed(50), { min: 0, max: 100 }), "#fff"),
  ],
  "Css.number past its end": ["run", () => Css.number(computed(101), { min: 0, max: 100 })],
  "Css.number not whole": ["run", () => Css.number(computed(1.5), { whole: true })],

  // --- Places among the children, and conditions written as text ------------------------------------
  "Cond.nth(3, 1) & Cond.nth(6, 2)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(3, 1), Cond.nth(6, 2))]: B } }),
  ],
  "Cond.nth(3, 1) & Cond.nth(6, 4)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(3, 1), Cond.nth(6, 4))]: B } }),
  ],
  "Cond.nth(2, 1) & Cond.nth(-3, 2)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(2, 1), Cond.nth(-3, 2))]: B } }),
  ],
  "Cond.nth(3, 1) & Cond.nth(6, 3)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(3, 1), Cond.nth(6, 3))]: B } }),
  ],
  "Cond.nth(3, 1) & Cond.nth(0, 3)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(3, 1), Cond.nth(0, 3))]: B } }),
  ],
  "Cond.nth(0, 1) & Cond.nth(5, 0)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(0, 1), Cond.nth(5, 0))]: B } }),
  ],
  "Cond.nth(0, 1) & Cond.nth(10, 7)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(0, 1), Cond.nth(10, 7))]: B } }),
  ],
  "Cond.nth(0, 1) & Cond.nth(-3, 2)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(0, 1), Cond.nth(-3, 2))]: B } }),
  ],
  "Cond.nth(0, 2) & Cond.nth(5, 0)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(0, 2), Cond.nth(5, 0))]: B } }),
  ],
  "Cond.nth(0, 3) & Cond.nth(5, 5)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(0, 3), Cond.nth(5, 5))]: B } }),
  ],
  "Cond.nth(0, 4) & Cond.nth(-1, 3)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(0, 4), Cond.nth(-1, 3))]: B } }),
  ],
  "Cond.nth(5, 0) & Cond.nth(-1, 3)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(5, 0), Cond.nth(-1, 3))]: B } }),
  ],
  "Cond.nth(5, 0) & Cond.nth(10, 7)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(5, 0), Cond.nth(10, 7))]: B } }),
  ],
  "Cond.nth(1, 3) & Cond.nth(-3, 2)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(1, 3), Cond.nth(-3, 2))]: B } }),
  ],
  "Cond.nth(-1, 3) & Cond.nth(10, 7)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(-1, 3), Cond.nth(10, 7))]: B } }),
  ],
  "Cond.nth(3, 0) & Cond.nth(-3, 2)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(3, 0), Cond.nth(-3, 2))]: B } }),
  ],
  "Cond.nth(4, 1) & Cond.nth(-3, 2)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(4, 1), Cond.nth(-3, 2))]: B } }),
  ],
  "Cond.nth(10, 7) & Cond.nth(-3, 2)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(10, 7), Cond.nth(-3, 2))]: B } }),
  ],
  "Cond.nth(4, 1) & Cond.nth(6, 3)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(4, 1), Cond.nth(6, 3))]: B } }),
  ],
  "Cond.nth(4, 1) & Cond.nth(6, 5)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(4, 1), Cond.nth(6, 5))]: B } }),
  ],
  "Cond.nth(-2, 9) & Cond.nth(-3, 9)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(-2, 9), Cond.nth(-3, 9))]: B } }),
  ],
  "Cond.nth(-2, 9) & Cond.nth(-4, 8)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(-2, 9), Cond.nth(-4, 8))]: B } }),
  ],
  "Cond.nth(7, 3) & Cond.nth(5, 2)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(7, 3), Cond.nth(5, 2))]: B } }),
  ],
  "Cond.nth(12, 5) & Cond.nth(18, 11)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(12, 5), Cond.nth(18, 11))]: B } }),
  ],
  "Cond.nth(12, 5) & Cond.nth(18, 4)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(12, 5), Cond.nth(18, 4))]: B } }),
  ],
  "Cond.nth(999, 1) & Cond.nth(998, 0)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(999, 1), Cond.nth(998, 0))]: B } }),
  ],
  "Cond.nth(0, 999) & Cond.nth(3, 0)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(0, 999), Cond.nth(3, 0))]: B } }),
  ],
  "Cond.nth(-5, 999) & Cond.nth(7, 3)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(-5, 999), Cond.nth(7, 3))]: B } }),
  ],
  "Cond.nth(2, 0) & Cond.nth(2, 1)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(2, 0), Cond.nth(2, 1))]: B } }),
  ],
  "Cond.nth(1, 0) & Cond.nth(-1, 5)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(1, 0), Cond.nth(-1, 5))]: B } }),
  ],
  "Cond.nthLast(3, 1) & Cond.nthLast(6, 2)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nthLast(3, 1), Cond.nthLast(6, 2))]: B } }),
  ],
  "Cond.nth(3, 1) & Cond.nthLast(6, 2)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(3, 1), Cond.nthLast(6, 2))]: B } }),
  ],
  "Cond.nthOfType given a mark": [true, () => Cond.nthOfType(2, 1, seamRow)],
  "Cond.nthLastOfType given a mark": [true, () => Cond.nthLastOfType(2, 1, seamRow)],
  "Cond.nthOfType(3, 1) & Cond.nthOfType(6, 2)": [
    true,
    () =>
      Look.make({ color: { rest: A, [Cond.and(Cond.nthOfType(3, 1), Cond.nthOfType(6, 2))]: B } }),
  ],
  "Cond.first & Cond.nth(3, 0)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.first, Cond.nth(3, 0))]: B } }),
  ],
  "Cond.even & Cond.nth(-1, 1)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.even, Cond.nth(-1, 1))]: B } }),
  ],
  "Cond.odd & Cond.nth(-1, 1)": [
    false,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.odd, Cond.nth(-1, 1))]: B } }),
  ],
  "Cond.nth(0, 0) alone": [true, () => Look.make({ color: { rest: A, [Cond.nth(0, 0)]: B } })],
  "Cond.nth(-1, -1) alone": [true, () => Look.make({ color: { rest: A, [Cond.nth(-1, -1)]: B } })],
  "Cond.nth(-1, 3) alone": [false, () => Look.make({ color: { rest: A, [Cond.nth(-1, 3)]: B } })],
  "Cond.nth(1000, 1) & Cond.nth(3, 0)": [
    true,
    () => Look.make({ color: { rest: A, [Cond.and(Cond.nth(1000, 1), Cond.nth(3, 0))]: B } }),
  ],
  "Cond.nth(1000, 1) alone": [
    false,
    () => Look.make({ color: { rest: A, [Cond.nth(1000, 1)]: B } }),
  ],
  "raw :nth-child(1.5n+1)": [
    true,
    () => Look.make({ color: { rest: A, ":nth-child(1.5n+1)": B } }),
  ],
  "raw :nth-child(1e3n+0)": [
    true,
    () => Look.make({ color: { rest: A, ":nth-child(1e3n+0)": B } }),
  ],
  "raw :nth-child(03n+1)": [true, () => Look.make({ color: { rest: A, ":nth-child(03n+1)": B } })],
  "raw @supports:color:red;{}body{x": [
    true,
    () => Look.make({ color: { rest: A, "@supports:color:red;}body{x": B } }),
  ],
  "raw @min-resolution:0dppx": [
    true,
    () => Look.make({ color: { rest: A, "@min-resolution:0dppx": B } }),
  ],
  "raw @min-resolution:2dppx": [
    false,
    () => Look.make({ color: { rest: A, "@min-resolution:2dppx": B } }),
  ],
  "Cond.supports value with a semicolon": [true, () => Cond.supports("display", "grid;x")],

  // --- Lists a browser reads side by side -----------------------------------------------------------
  "merge ::before uneven": [
    true,
    () =>
      Look.merge(
        Look.make({ "::before": { animationName: Css.list(fade, rise) } }),
        Look.make({ "::before": { animationDuration: Css.list("1s", "2s", "3s") } }),
      ),
  ],
  "merge ::before even": [
    false,
    () =>
      Look.merge(
        Look.make({ "::before": { animationName: Css.list(fade, rise) } }),
        Look.make({ "::before": { animationDuration: Css.list("1s", "2s") } }),
      ),
  ],
  "merge ::before and ::after apart": [
    false,
    () =>
      Look.merge(
        Look.make({ "::before": { animationName: Css.list(fade, rise) } }),
        Look.make({ "::after": { animationDuration: Css.list("1s", "2s", "3s") } }),
      ),
  ],
  "merge three ::before uneven": [
    true,
    () =>
      Look.merge(
        Look.make({ color: A }),
        Look.make({ "::before": { animationName: Css.list(fade, rise) } }),
        Look.make({ "::before": { animationDuration: Css.list("1s", "2s", "3s") } }),
      ),
  ],
  "replace ::before uneven": [
    true,
    () =>
      Look.replace(
        Look.make({ "::before": { animationName: Css.list(fade, rise), animationDuration: "1s" } }),
        Look.make({ "::before": { animationDuration: Css.list("1s", "2s", "3s") } }),
      ),
  ],
  "make uneven": [
    true,
    () =>
      Look.make({
        animationName: Css.list(fade, rise),
        animationDuration: Css.list("1s", "2s", "3s"),
      }),
  ],
  "make ::before uneven": [
    true,
    () =>
      Look.make({
        "::before": {
          animationName: Css.list(fade, rise),
          animationDuration: Css.list("1s", "2s", "3s"),
        },
      }),
  ],

  // --- Lists side by side across the cases of a recipe ----------------------------------------------
  "recipe base 2, a case 3": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise) }),
        variants: {
          speed: {
            slow: Look.make({ animationDuration: Css.list("1s", "2s", "3s") }),
            fast: Look.make({ animationDuration: Css.list("1s", "2s") }),
          },
        },
      }),
  ],
  "recipe base 2, a compound 3": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise) }),
        variants: { a: Recipe.flag(), b: Recipe.flag() },
        compound: {
          both: {
            when: { a: true, b: true },
            look: Look.make({ animationDuration: Css.list("1s", "2s", "3s") }),
          },
        },
      }),
  ],
  "recipe base 2, a compound 2": [
    false,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise) }),
        variants: { a: Recipe.flag(), b: Recipe.flag() },
        compound: {
          both: {
            when: { a: true, b: true },
            look: Look.make({ animationDuration: Css.list("1s", "2s") }),
          },
        },
      }),
  ],
  "recipe a case 3 names, a compound of it 2 durations": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: fade }),
        variants: {
          speed: {
            slow: Look.make({ animationName: Css.list(fade, rise, spin) }),
            fast: Look.empty,
          },
          b: Recipe.flag(),
        },
        compound: {
          slowB: {
            when: { speed: "slow", b: true },
            look: Look.make({ animationDuration: Css.list("1s", "2s") }),
          },
        },
      }),
  ],
  "recipe base 2, cases 2": [
    false,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise) }),
        variants: {
          speed: {
            slow: Look.make({ animationDuration: Css.list("1s", "2s") }),
            fast: Look.make({ animationDuration: "1s" }),
          },
        },
      }),
  ],
  "recipe base 2, flag 3": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise) }),
        variants: {
          slow: Recipe.flag(Look.make({ animationDuration: Css.list("1s", "2s", "3s") })),
        },
      }),
  ],
  "recipe base 2, optional 3": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise) }),
        variants: {
          speed: Recipe.optional({
            slow: Look.make({ animationDuration: Css.list("1s", "2s", "3s") }),
          }),
        },
      }),
  ],
  "recipe base 2, default 3": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise) }),
        variants: {
          speed: Recipe.withDefault(
            {
              slow: Look.make({ animationDuration: Css.list("1s", "2s", "3s") }),
              fast: Look.make({ animationDuration: Css.list("1s", "2s") }),
            },
            "fast",
          ),
        },
      }),
  ],
  "recipe case replaces names to 3 over durations 2": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({
          animationName: Css.list(fade, rise),
          animationDuration: Css.list("1s", "2s"),
        }),
        variants: { more: Recipe.flag(Look.make({ animationName: Css.list(fade, rise, spin) })) },
      }),
  ],
  "recipe two variants 3 and 2": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.empty,
        variants: {
          names: { three: Look.make({ animationName: Css.list(fade, rise, spin) }) },
          durations: { two: Look.make({ animationDuration: Css.list("1s", "2s") }) },
        },
      }),
  ],
  "recipe two variants 2 and 2": [
    false,
    () =>
      Recipe.make(plain, {
        base: Look.empty,
        variants: {
          names: { two: Look.make({ animationName: Css.list(fade, rise) }) },
          durations: { two: Look.make({ animationDuration: Css.list("1s", "2s") }) },
        },
      }),
  ],
  "recipe two flags 3 and 2": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.empty,
        variants: {
          names: Recipe.flag(Look.make({ animationName: Css.list(fade, rise, spin) })),
          durations: Recipe.flag(Look.make({ animationDuration: Css.list("1s", "2s") })),
        },
      }),
  ],
  "recipe a base key every case of a third replaces": [
    false,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise, spin) }),
        variants: {
          names: {
            a: Look.make({ animationName: Css.list(fade, rise) }),
            b: Look.make({ animationName: Css.list(rise, fade) }),
          },
          durations: Recipe.flag(Look.make({ animationDuration: Css.list("1s", "2s") })),
          delays: Recipe.flag(Look.make({ animationDelay: Css.list("0s", "1s") })),
        },
      }),
  ],
  "recipe a base key a flag of a third keeps": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise, spin) }),
        variants: {
          names: Recipe.flag(Look.make({ animationName: Css.list(fade, rise) })),
          durations: Recipe.flag(Look.make({ animationDuration: Css.list("1s", "2s") })),
          delays: Recipe.flag(Look.make({ animationDelay: Css.list("0s", "1s") })),
        },
      }),
  ],
  "recipe under ::before": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({ "::before": { animationName: Css.list(fade, rise) } }),
        variants: {
          slow: Recipe.flag(
            Look.make({ "::before": { animationDuration: Css.list("1s", "2s", "3s") } }),
          ),
        },
      }),
  ],
  "recipe ::before beside the element": [
    false,
    () =>
      Recipe.make(plain, {
        base: Look.make({ "::before": { animationName: Css.list(fade, rise) } }),
        variants: {
          slow: Recipe.flag(Look.make({ animationDuration: Css.list("1s", "2s", "3s") })),
        },
      }),
  ],
  "recipe one value beside lists": [
    false,
    () =>
      Recipe.make(plain, {
        base: Look.make({ animationName: Css.list(fade, rise) }),
        variants: { slow: Recipe.flag(Look.make({ animationDuration: "1s" })) },
      }),
  ],
  "recipe backgrounds": [
    true,
    () =>
      Recipe.make(plain, {
        base: Look.make({ backgroundImage: Css.list(Css.url("/a.png"), Css.url("/b.png")) }),
        variants: {
          at: { two: Look.make({ backgroundRepeat: Css.list("no-repeat", "repeat", "repeat") }) },
        },
      }),
  ],

  // --- The side of an anchor an inset reads ---------------------------------------------------------
  "PositionTry insetInlineStart anchor bottom": [
    true,
    () => PositionTry.make({ insetInlineStart: Css.anchor("bottom") }),
  ],
  "PositionTry insetInlineStart anchor left": [
    false,
    () => PositionTry.make({ insetInlineStart: Css.anchor("left") }),
  ],
  "PositionTry insetBlockStart anchor bottom": [
    false,
    () => PositionTry.make({ insetBlockStart: Css.anchor("bottom") }),
  ],
  "PositionTry insetInlineStart anchor start": [
    false,
    () => PositionTry.make({ insetInlineStart: Css.anchor("start") }),
  ],
  "PositionTry marginBlockStart anchor": [
    true,
    () => PositionTry.make({ marginBlockStart: Css.anchor("top") }),
  ],
  "Look insetInlineStart anchor bottom": [
    true,
    () => Look.make({ insetInlineStart: Css.anchor("bottom") }),
  ],

  // --- Areas and cross-fades, and values one of several ---------------------------------------------
  "Css.areas a rectangle": [false, () => Css.areas(["head", "head"], ["side", "main"])],
  "Css.areas with an empty cell": [false, () => Css.areas(["a", "a"], ["b", "."])],
  "Css.areas a block": [false, () => Css.areas(["a", "a", "b"], ["a", "a", "b"], ["c", "c", "c"])],
  "Css.areas a row apart": [true, () => Css.areas(["a", "b", "a"])],
  "Css.areas a cross": [true, () => Css.areas(["a", "b"], ["b", "a"])],
  "Css.areas an L": [true, () => Css.areas(["a", "a", "b"], ["a", ".", "b"])],
  "Css.areas rows apart": [true, () => Css.areas(["a"], ["b"], ["a"])],
  "Css.areas rows of two lengths": [true, () => Css.areas(["a"], ["a", "b"])],
  "Css.areas an empty row": [true, () => Css.areas([])],
  "Css.areas none": [true, () => Css.areas(["none"])],
  "Css.areas a quote": [true, () => Css.areas(['a" "b'])],
  "Css.crossFade 30% and 70%": [
    false,
    () => Css.crossFade([Css.url("/a.png"), "30%"], [Css.url("/b.png"), "70%"]),
  ],
  "Css.crossFade 30.5% and 69.5%": [
    false,
    () => Css.crossFade([Css.url("/a.png"), "30.5%"], [Css.url("/b.png"), "69.5%"]),
  ],
  "Css.crossFade 30.5% and 69.75%": [
    true,
    () => Css.crossFade([Css.url("/a.png"), "30.5%"], [Css.url("/b.png"), "69.75%"]),
  ],
  "Css.crossFade 80% and 80%": [
    true,
    () => Css.crossFade([Css.url("/a.png"), "80%"], [Css.url("/b.png"), "80%"]),
  ],
  "Css.crossFade -10%": [true, () => Css.crossFade([Css.url("/a.png"), "-10%"], Css.url("/b.png"))],
  "Css.crossFade 100.5%": [
    true,
    () => Css.crossFade([Css.url("/a.png"), "100.5%"], Css.url("/b.png")),
  ],
  "Css.crossFade 50.0%": [
    true,
    () => Css.crossFade([Css.url("/a.png"), "50.0%"], Css.url("/b.png")),
  ],
  "Css.crossFade 1e2%": [true, () => Css.crossFade([Css.url("/a.png"), "1e2%"], Css.url("/b.png"))],
  "Css.crossFade 100% alone": [
    false,
    () => Css.crossFade([Css.url("/a.png"), "100%"], Css.url("/b.png")),
  ],
  "Css.list of a union": [
    "types",
    () => Look.make({ animationDuration: Css.list(oneOf<"1s" | "2s">("1s"), "3s") }),
  ],
  "Look a union": ["types", () => Look.make({ animationDuration: oneOf<"1s" | "2s">("1s") })],

  // --- Queries of the page, a container and the browser, and a scope -------------------------
  "Cond.minAspectRatio 16 9": [false, () => under(Cond.minAspectRatio(16, 9))],
  "Cond.minAspectRatio 16 0": [true, () => Cond.minAspectRatio(16, 0)],
  "Cond.minAspectRatio 1.5 1": [true, () => Cond.minAspectRatio(1.5, 1)],
  "Cond.minAspectRatio -1 1": [true, () => Cond.minAspectRatio(-1, 1)],
  "Cond.minAspectRatio computed": ["types", () => Cond.minAspectRatio(computed(2), 1)],
  "Cond.minWidth 0rem": [true, () => under(Cond.minWidth("0rem"))],
  "Cond.anyFine": [false, () => under(Cond.anyFine)],
  "Cond.anyFine and Cond.anyCoarse": [false, () => under(Cond.and(Cond.anyFine, Cond.anyCoarse))],
  "Cond.rec2020Gamut and not Cond.wideGamut": [
    true,
    () => under(Cond.and(Cond.rec2020Gamut, Cond.not(Cond.wideGamut))),
  ],
  "Cond.wideGamut and not Cond.srgbGamut": [
    true,
    () => under(Cond.and(Cond.wideGamut, Cond.not(Cond.srgbGamut))),
  ],
  "Cond.wideGamut and not Cond.rec2020Gamut": [
    false,
    () => under(Cond.and(Cond.wideGamut, Cond.not(Cond.rec2020Gamut))),
  ],
  "Cond.displayMode fullscreen": [false, () => under(Cond.displayMode("fullscreen"))],
  "Cond.displayMode two at once": [
    true,
    () => under(Cond.and(Cond.displayMode("fullscreen"), Cond.displayMode("browser"))),
  ],
  "Cond.displayMode window": [true, () => under(Cond.displayMode("window"))],
  "Cond.devicePosture folded": [false, () => under(Cond.devicePosture("folded"))],
  "Cond.devicePosture open": [true, () => under(Cond.devicePosture("open"))],
  "Cond.customContrast and Cond.moreContrast": [
    true,
    () => under(Cond.and(Cond.customContrast, Cond.moreContrast)),
  ],
  "Cond.no contrast preference": [
    false,
    () =>
      under(
        Cond.and(
          Cond.not(Cond.moreContrast),
          Cond.not(Cond.lessContrast),
          Cond.not(Cond.customContrast),
        ),
      ),
  ],
  "Cond.scripted and Cond.scriptedOnLoad": [
    true,
    () => under(Cond.and(Cond.scripted, Cond.scriptedOnLoad)),
  ],
  "Cond.minColor 8": [false, () => under(Cond.minColor(8))],
  "Cond.minColor 8 and under 4": [
    true,
    () => under(Cond.and(Cond.minColor(8), Cond.not(Cond.minColor(4)))),
  ],
  "Cond.minColor 4 and under 8": [
    false,
    () => under(Cond.and(Cond.minColor(4), Cond.not(Cond.minColor(8)))),
  ],
  "Cond.minColor 4 beside 8": [
    false,
    () => Look.make({ color: { rest: A, [Cond.minColor(4)]: B, [Cond.minColor(8)]: "#000003" } }),
  ],
  "Cond.minColorIndex 256 and under 16": [
    true,
    () => under(Cond.and(Cond.minColorIndex(256), Cond.not(Cond.minColorIndex(16)))),
  ],
  "Cond.minMonochrome 2 and under 1": [
    true,
    () => under(Cond.and(Cond.minMonochrome(2), Cond.not(Cond.minMonochrome(1)))),
  ],
  "Cond.minColor 8 and under a color index of 4": [
    false,
    () => under(Cond.and(Cond.minColor(8), Cond.not(Cond.minColorIndex(4)))),
  ],
  "Cond.minResolution 2dppx and under 1dppx": [
    true,
    () => under(Cond.and(Cond.minResolution("2dppx"), Cond.not(Cond.minResolution("1dppx")))),
  ],
  "Cond.minResolution 1.5dppx and under 2dppx": [
    false,
    () => under(Cond.and(Cond.minResolution("1.5dppx"), Cond.not(Cond.minResolution("2dppx")))),
  ],
  "Cond.minColor 0": [true, () => Cond.minColor(0)],
  "Cond.minColorIndex 1.5": [true, () => Cond.minColorIndex(1.5)],
  "Cond.minMonochrome computed": ["types", () => Cond.minMonochrome(computed(1))],
  "Cond.viewportSegments -1": [true, () => Cond.viewportSegments("vertical", -1)],
  "Cond.viewportSegments 2": [false, () => under(Cond.viewportSegments("vertical", 2))],
  "Cond.overflowBlock paged & scroll": [
    true,
    () =>
      Look.make({
        color: {
          rest: A,
          [Cond.and(Cond.overflowBlock("paged"), Cond.overflowBlock("scroll"))]: B,
        },
      }),
  ],
  "Cond.overflowBlock paged beside scroll": [
    false,
    () =>
      Look.make({
        color: {
          rest: A,
          [Cond.overflowBlock("paged")]: B,
          [Cond.overflowBlock("scroll")]: "#000003",
        },
      }),
  ],
  "Cond.supportsSelector :target-current": [
    false,
    () => under(Cond.not(Cond.supportsSelector(Cond.targetCurrent))),
  ],
  "Cond.supportsSelector of a view transition's type": [
    false,
    () => under(Cond.supportsSelector(Cond.activeViewTransitionType("slide"))),
  ],
  "Cond.supportsSelector of a place among marked children": [
    true,
    () => under(Cond.supportsSelector(Cond.nth(2, 1, seamRow))),
  ],
  "Cond.supportsSelector of a state named by a keyword": [
    true,
    () => under(Cond.supportsSelector(Cond.state("inherit"))),
  ],
  "Cond.supportsSelector of a mark": [
    true,
    () => under(Cond.supportsSelector(Cond.within(seamRow))),
  ],
  "Cond.supportsSelector of a query": [true, () => under(Cond.supportsSelector(Cond.hoverable))],
  "Cond.supportsSelector of a negation": [
    true,
    () => under(Cond.supportsSelector(Cond.not(Cond.hover))),
  ],
  "Cond.minBlockSize 0rem": [true, () => under(Cond.minBlockSize(seamRow, "0rem"))],
  "Cond.minBlockSize 20rem & not 10rem": [
    true,
    () =>
      under(
        Cond.and(
          Cond.minBlockSize(seamRow, "20rem"),
          Cond.not(Cond.minBlockSize(seamRow, "10rem")),
        ),
      ),
  ],
  "Cond.minBlockSize 20rem beside 10rem": [
    false,
    () =>
      Look.make({
        color: {
          rest: A,
          [Cond.minBlockSize(seamRow, "10rem")]: B,
          [Cond.minBlockSize(seamRow, "20rem")]: "#000003",
        },
      }),
  ],
  "Cond.minContainerAspectRatio 2 0": [true, () => Cond.minContainerAspectRatio(seamRow, 2, 0)],
  "Cond.stuck at an edge & not stuck": [
    true,
    () => under(Cond.and(Cond.stuck(seamRow, "block-start"), Cond.not(Cond.stuck(seamRow)))),
  ],
  "Cond.scrollable at an edge beside along its axis": [
    false,
    () =>
      Look.make({
        color: {
          rest: A,
          [Cond.scrollable(seamRow, "block")]: B,
          [Cond.scrollable(seamRow, "block-end")]: "#000003",
        },
      }),
  ],
  "Cond.stuck at two edges": [
    true,
    () =>
      Look.make({
        color: {
          rest: A,
          [Cond.stuck(seamRow, "block-start")]: B,
          [Cond.stuck(seamRow, "block-end")]: "#000003",
        },
      }),
  ],
  "Cond.scope": [false, () => under(Cond.scope(seamRow, seamSlot))],
  "Cond.scope of one mark": [true, () => under(Cond.scope(seamRow, seamRow))],
  "Cond.not of a scope": [true, () => under(Cond.not(Cond.scope(seamRow, seamSlot)))],
  "Cond.scope & not within its root": [
    true,
    () => under(Cond.and(Cond.scope(seamRow, seamSlot), Cond.not(Cond.within(seamRow)))),
  ],
  "Cond.scope in two scopes": [
    true,
    () => under(Cond.and(Cond.scope(seamRow, seamSlot), Cond.scope(seamSlot, seamRow))),
  ],
  "Cond.scope beside within its root": [
    false,
    () =>
      Look.make({
        color: { rest: A, [Cond.within(seamRow)]: B, [Cond.scope(seamRow, seamSlot)]: "#000003" },
      }),
  ],
  "FontFace languageOverride TRK": [
    false,
    () => FontFace.make({ sources: [source], languageOverride: Css.str("TRK") }),
  ],
  "FontFace languageOverride T1": [
    false,
    () => FontFace.make({ sources: [source], languageOverride: Css.str("T1") }),
  ],
  "FontFace languageOverride empty": [
    true,
    () => FontFace.make({ sources: [source], languageOverride: Css.str("") }),
  ],
  "FontFace languageOverride TOOLONG": [
    true,
    () => FontFace.make({ sources: [source], languageOverride: Css.str("TOOLONG") }),
  ],
  "FontFace languageOverride é": [
    true,
    () => FontFace.make({ sources: [source], languageOverride: Css.str("é") }),
  ],
  "fontLanguageOverride TRK": [false, () => Look.make({ fontLanguageOverride: Css.str("TRK") })],
  "fontLanguageOverride TOOLONG": [
    true,
    () => Look.make({ fontLanguageOverride: Css.str("TOOLONG") }),
  ],
  "fontLanguageOverride with a quote": [
    true,
    () => Look.make({ fontLanguageOverride: Css.str('a"b') }),
  ],
  "Cond.token": [false, () => under(Cond.token(seamRow, seamTone.ink, "#0068d6"))],
  "Cond.token of a length": [false, () => under(Cond.token(seamRow, seamTone.gap, "2rem"))],
  "Cond.token of another kind": [true, () => Cond.token(seamRow, seamTone.ink, "2rem")],
  "Cond.token of a hex color of five digits": [
    true,
    () => Cond.token(seamRow, seamTone.ink, "#00000"),
  ],
  "Cond.token of a hex color of seven digits": [
    true,
    () => Cond.token(seamRow, seamTone.ink, "#0000000"),
  ],
  "Cond.token of no hex digits": [true, () => Cond.token(seamRow, seamTone.ink, "#GGGGGG")],
  "Cond.token of a length with an exponent": [
    true,
    () => Cond.token(seamRow, seamTone.gap, "1e3px"),
  ],
  "Cond.token of a length with a zero first": [
    true,
    () => Cond.token(seamRow, seamTone.gap, "01px"),
  ],
  "Cond.token of a name": [
    false,
    () => under(Cond.token(seamRow, seamTone.mode, Css.ident("loud"))),
  ],
  "Cond.token of a name as text": [true, () => Cond.token(seamRow, seamTone.mode, "loud")],
  "Cond.token of a name to a color token": [
    true,
    () => Cond.token(seamRow, seamTone.ink, Css.ident("loud")),
  ],
  "Cond.token of a name that needs an escape": [
    true,
    () => Cond.token(seamRow, seamTone.mode, Css.ident("a.b")),
  ],
  "Cond.token of a negative length": [
    false,
    () => under(Cond.token(seamRow, seamTone.gap, "-2rem")),
  ],
  "Cond.token two values at once": [
    true,
    () =>
      under(
        Cond.and(
          Cond.token(seamRow, seamTone.ink, "#000001"),
          Cond.token(seamRow, seamTone.ink, "#000002"),
        ),
      ),
  ],
  "Cond.token two values beside": [
    false,
    () =>
      Look.make({
        color: {
          rest: A,
          [Cond.token(seamRow, seamTone.ink, "#000001")]: B,
          [Cond.token(seamRow, seamTone.ink, "#000002")]: "#000003",
        },
      }),
  ],
  "Cond.token beside another token": [
    true,
    () =>
      Look.make({
        color: {
          rest: A,
          [Cond.token(seamRow, seamTone.ink, "#000001")]: B,
          [Cond.token(seamRow, seamTone.gap, "2rem")]: "#000003",
        },
      }),
  ],
  "Token.registered": [
    false,
    () => Token.registered("seamRegistered", { a: "1rem", b: "#000001" }),
  ],
  "Token.registered of a font's family": [
    true,
    () => Token.registered("seamRegisteredFace", { a: Css.fontStack("serif") }),
  ],
  "Token.registered of an easing": [
    true,
    () => Token.registered("seamRegisteredEasing", { a: Css.cubicBezier(0, 0, 1, 1) }),
  ],
  "Cond.scope beside a hover": [
    true,
    () =>
      Look.make({
        color: { rest: A, [Cond.hover]: B, [Cond.scope(seamRow, seamSlot)]: "#000003" },
      }),
  ],
} satisfies Readonly<Record<string, Case>>;

export const modules = used.length;
