// What the types cost to check. The checker counts the types it instantiates, and for one file
// with one checker the count is the same on every run and every machine, where a time is the
// machine's as much as the code's. Each fixture of test/cost is counted, less what the
// package's own declarations cost (test/cost/floor.ts), and held to a budget a little above what
// was last measured, under 1%: a check that became quadratic, or a signature whose argument is
// checked once for each time it is inferred, passes every other test and fails here. A budget
// moves with a check that costs more, and the comment beside it says what was measured and which
// checks the rise is.
//
// Measured, with what the same fixture cost before the types were made cheaper at all:
// - looks.ts: 50,737 (10,179,529), two piped calls among them
// - recipe.ts: 98,781 (2,858,958)
// - test/app: 568,994 (9,535,163)
//
// The table has 423 longhands, and a check that reads a look's keys reads `keyof F`, not every
// key of the table.
//
// Of test/app, 162,000 are effect/ui's own: the first call of one component by another infers
// `Msg` through `Html.H<Msg>`, once a program.
//
// The package itself is held too: its sources and tests as `typecheck` compiles them
// (3,541,033), and the bytes of the declarations a build emits (807,290), which a consumer's
// checker reads whole. The comments beside each budget say what each stage measured.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

interface Counted {
  readonly instantiations: number;
  readonly errors: ReadonlyArray<string>;
}

const root = path.join(import.meta.dirname, "..");

const tsrs = (...args: ReadonlyArray<string>): string => {
  const run = spawnSync("pnpm", ["exec", "tsrs", ...args], { cwd: root, encoding: "utf8" });

  return `${run.stdout}${run.stderr}`;
};

const count = (project: string): Counted => {
  const output = tsrs(
    "--noEmit",
    "--extendedDiagnostics",
    // Each checker of several instantiates the declarations it meets again, and which file
    // goes to which is not fixed.
    "--singleThreaded",
    "-p",
    project,
  );

  return {
    instantiations: Number(/^Instantiations:\s+(\d+)$/m.exec(output)?.[1]),
    errors: output.split("\n").filter((line) => line.includes("error TS")),
  };
};

const fixture = (name: string): Counted =>
  count(path.join(import.meta.dirname, "cost", `tsconfig.${name}.json`));

const floor = fixture("floor");

describe("what the types cost to check", { timeout: 60_000 }, () => {
  it("is counted from the package's own declarations up", () => {
    expect(floor.errors).toEqual([]);
    expect(floor.instantiations).toBeGreaterThan(0);
  });

  // Stage 22 moved two of these: the table has 18 keys and 192 keywords more, which every
  // look's keys are checked against (looks 58,620 to 60,955, app 581,839 to 594,383).
  it.each([
    // Raised for the lists a browser reads side by side, held to one length across
    // `Look.merge`, `Look.replace` and a recipe's base and cases: 62,962, 89,302 and 621,577
    // measured, of which the check is about 1,400, 1,200 and 23,700.
    // Raised at Stage 26 for the pseudo-elements and conditions of selectors: 36 pseudo-elements
    // and 6 with an argument, which each key of a pseudo-element is held to, and the languages,
    // the places among marked children and the transition types each two branches are compared
    // by. Measured 64,782 and 91,336.
    // Stage 27, the queries of the page, a container and the browser and a scope: 64,647,
    // 91,334 and 616,505. A literal is told apart by its first character before the checks of
    // its kind, so the new kinds cost a state nothing.
    // Stage 29: the lists of each compound held over the base and each case it names, in the
    // types: 94,208 measured for the recipe, of which the check is about 3,000 (it asks only a
    // compound whose look has a list).
    // Stage 31: a token is read by its name too (`Css.ThemeRead`) and keyframes carry what their
    // declarations read, so that a refused key that reads a token its own look themes, and
    // keyframes, are held to the contract's groups in the types. Every value composed from a
    // token holds one literal more: looks 64,985 to 66,570, recipe 94,748 to 94,632, app 622,066
    // to 632,467.
    // Stage 35: three kinds more (`size`, `autoSize`, `rangeLimit`), which the sizes, the least
    // and most sizes, the flex basis and `dynamicRangeLimit` take and every key's kinds are
    // compared by: looks 67,483 and app 635,938 measured.
    // Stage 36: seven pseudo-classes more in the closed set every literal is held to, the levels
    // of a heading in the relations of two literals, two pseudo-elements and the kind
    // `alternates`: looks 68,003 measured.
    // Stage 37: the text a calculation's operand is given is held as a key holds it (`Printed`:
    // a hex color's digits, a number as JavaScript prints it), and a key holds the values
    // `Css.when` and `Css.randomItem` choose among and a calculation that may be a percentage.
    // looks 67,963, recipe 94,609, app 647,644 measured; the operands' check is about 7,100 of
    // the app's, which writes many calculations.
    // Round 2 of the functions' verification: the text a constructor is given inside a list or a
    // record is held as a key holds it (`Css.shadow`'s fields, `Css.lightDark`, `Css.mix`, the
    // operands of `Css.times`), and a look's branch holds a value of `Css.when` to its test:
    // looks 67,237, recipe 92,794, app 658,745 measured, of which the checks of the text are about
    // 9,000 of the app's. A hex color's digits are now read with no count, which took 2,100 off.
    // Round 3: every slot of a constructor holds its text and its range (`Taken`), a token, a
    // calculation and a call carry a percentage, and each key's branches are asked for a state of
    // a cue outside `::cue` (`Cued`, about 1,850 of the app's): looks 68,189, recipe 93,936, app
    // 663,978 measured.
    // What a reader is owed: the checks of a field's keys that fail a reader (`Unowed`, asked of
    // the keys it reads alone), `Css.System` and what a token answers (`Token.Answers`). A theme's
    // value is held to its kind by its leaves, where it was related to `Branches` of the kind, a
    // record of every condition: that took a third off the looks and a fifth off the app. The
    // app's surface answers forced colors in a branch of its theme, which costs 27,000 of it.
    // looks 47,771, recipe 96,084 (the checks are 1,400 of it), app 538,737 measured.
    // Round 1 of the verification of what is owed: what each calculation's terms are to page
    // zoom (`Css.ZoomRead`, read off the text of every operand: about 2,300 of the app's, and
    // 12,000 of the looks' while it was read against the units by name), what a token is to zoom
    // (`TokenZoom`, 1,600), every key of a color and of a hidden element asked (`Heeded`), a
    // theme's value by condition held under forced colors once its branches are checked (a value
    // that is no record skips it: asked of every theme, that was 47,000 of the app's), and the
    // declarations they add, which the floor counts: looks 50,245, recipe 98,050, app 559,697
    // measured.
    // Round 2 of that verification: what a calculation of `min()`, `clamp()` and `random()` and a
    // term multiplied by 0 are to zoom (`LeastReads`, `Cancels`), keyframes held under a scheme
    // and forced colors (`ColoredFrames`) and as the fill of text (`UnkeptFill`), every key of a
    // color asked for a reveal (`Unshown`) and a token's values that hide (`Token.Answers`):
    // looks 50,788, recipe 98,723, app 563,181 measured.
    // Round 3: the sign of each calculation's terms (`Negated` and `Signed` of every `Css.minus`,
    // `Css.times` and `Css.over`, of which the app has 53), the alpha of a color in its type
    // (`Css.Alpha`), and `Css.when` and a faint color read for a reveal. The fill of text under
    // forced colors left the types, which took 2,451 off the floor and less off the fixtures:
    // looks 50,899, recipe 98,701, app 564,761 measured.
    // The check of contrast: the statements `contrast` and `on` asked by `Checked` of a look that
    // has them alone, the slots `Look.merge` holds them by, and `Drawing.Placeholder` read where
    // `Style.on` draws an input: looks 50,732, recipe 98,781, app 565,233 measured.
    // The focus ring (`Drawing.Ringed`): each `Style.on` asks whether its tag or its part takes
    // focus, and of one that does whether its drawing removes the ring and draws no focus,
    // which is the app's 3,761: looks 50,737, recipe 98,781, app 568,994 measured.
    // Round b1 of its verification: each `Style.on` reads the tag of the element `h` makes
    // (`TagOf`) and asks a drawing of an element the engine fills for its `backgroundColor`
    // (`Drawing.Filled`), and a focus branch is read by its literals (`Look.FocusIn`): the app's
    // 3,304. Looks 50,737, recipe 98,781, app 572,298 measured.
    // Round b2: each `Style.on` of a tag the engine colors asks its drawing for a color at rest
    // as well as a fill (`Drawing.Filled`, one sentence for all it owes), and a focus is read by
    // each branch's way and value (`Look.FocusIn` over `Ways`), where it was read by its
    // conditions alone: the app's 3,344. Looks 50,737, recipe 98,781, app 575,642 measured.
    // Round b3: a branch of focus of an outline or a border counts where its line is drawn in its
    // cell (`Look.FocusIn` reads the style, width and color of the outline in the branch's way),
    // and a recipe's focus is read in the cases its props may choose: the app's 1,126. Looks
    // 50,737, recipe 98,781, app 576,768 measured.
    // Surfaces by construction (scratchpad/design/a11y-sound/SPEC.md S1 to S15): `Checked` asks
    // each key once whether a constructor writes it or a look takes it narrowly (`Narrow`), and
    // the fields of a pseudo-element that holds a Surface's look are unwrapped in `Look.make`'s
    // return. The app's fixture draws every fill through `Surface.own`, `Surface.decor` and
    // `Surface.make`, which hold each field to its key as `Look.make` does, and `Style.on` reads
    // a drawing's surface brand (`Drawing.Filled`) and `<html>`'s ground (`Drawing.Grounded`).
    // The cover walks of focus, forced colors and motion that SPEC.md has these pay for are not
    // removed yet: looks 51,384, recipe 100,404, app 599,330 measured.
    // Focus, forced colors and motion by construction (SPEC.md F1 to F6, X1 to X3, M1 to M5): the
    // walks of a focus branch (`Look.FocusIn`, `RingGone`, `Lined` and their kin), of a forced
    // answer (`Unforced`) and of reduced motion (`Calmed`, `Unstill`) and the analysis of a reveal
    // (`Unrevealed`) are gone; `Style.on` reads a drawing's focus facet, a key of text its
    // `Forced.as` name, and a branch of `Cond.forcedColors` refuses a key that carries a color by
    // its literal: looks 51,192, recipe 100,143, app 586,959 measured (586,560 was written, a
    // count from before its last edit).
    // Round c1 of their verification: every key that can hide what an element draws is asked
    // whether a branch of it is the pointer's (`Unshown` and `ByPointer` over `Heeded`, which was
    // twelve keys and is every key but `PointerSafe`: about 5,000 of the app's, read off a
    // condition's text and asked only of a field with branches), `Style.on` asks whether a
    // drawing delegates its ring before it reads the cases (`Drawing.Unfocused`), and a ring of
    // the browser's on a clipped element (`BrowserClipped`): looks 51,236, recipe 100,312, app
    // 595,362 measured. Budgets raised for the app and the recipe. The same round moved 42
    // branches of `Cond.hover` in recipe.ts and one in looks.ts to `Cond.active`, as the pointer
    // check refuses them there: the counts above are of those fixtures, not of the earlier ones.
    // Round c2: looks 51,772, recipe 100,505, app 599,474 measured. Large text merged with a
    // factor (`LargeScaled`, read at every `Look.merge`: 336 of the looks', 415 of the app's), a
    // number `Css.number` checked held to a key's range (`Proven` in `Ranged`: 1,215 of the
    // app's), a `zoom` and a `scale` held as a text size is (185), the frames held to the narrow
    // forms (60), and the pointer's bounded keys, a decoration's thickness and a stroke in
    // `Narrowed` the rest. Budgets raised for each, by what the checks cost.
    // Round c3: looks 51,795, recipe 100,247, app 599,362 measured, over a floor of 412,364
    // (408,901 before: the new checks' declarations). Round c3 of verification measured the app
    // at 599,434 at 287a749, not the 599,474 written above. A frame that is a look is told by its
    // brand's key (`CheckedFrame`): asked as `Look<infer F>` it cost the app 160,000, and a
    // transition's delay is read where one is given (`Delayed`): both kept the budgets.
    // Round clash1: looks 51,934 measured, as Motion's fields carry the conditions an author gave
    // them (`Look.Branched`) and a frame infers a key the table lacks; raised for it.
    { name: "looks", budget: 52_000 },
    // Round neon: recipe 101,584 measured. A recipe's base is asked whether it states
    // Contrast.inactive at rest (`Look.InactiveAtRest`). Round a11y queue: 102,144 measured, as
    // each look of a part with states is asked whether it reads a condition a state shadows
    // (`Look.Unshadowed`); raised for it (size is no constraint now).
    // Round clash1: 102,754 measured, as the conditions Motion's fields carry are read there too.
    // Not-done round: 103,896 measured, as the variants are asked whether a decor meets text in a
    // combination (`DecorAcross`) and a mark on a part whether it promises the part's states.
    // Round tokens2: 108,523 measured, as a refused key's tokens are asked whether they are of
    // the group the contract lists (`Strangers`) and followed leaf by leaf to the look's themes
    // (size is no constraint now).
    { name: "recipe", budget: 109_000 },
    // Every key classed (keys/SPEC.md): app 636,501 measured. `Style.on` of an element that
    // takes focus asks each look of its drawing whether a key that hides or moves it is
    // `Focus.shown`'s (`Drawing.Unshown`), `fontSize` is a size of a type scale with its branches
    // by the window held within 2.5 times (`Unscaled`, `ScaleBranched`), and the fixture draws its
    // sizes from `TypeScale.make`. Budget raised by what the checks cost (owner, 2026-12-11).
    // Effect 4.2.2 types a view's content by a protected brand, which the seal narrows in a class
    // of its own: app 669,696 measured (size is no constraint now).
    { name: "app", budget: 680_000 },
  ])("of $name is within $budget instantiations", ({ name, budget }) => {
    const counted = fixture(name);

    // A fixture that does not compile is cut short, and would be cheap.
    expect(counted.errors).toEqual([]);
    expect(counted.instantiations - floor.instantiations).toBeGreaterThan(0);
    expect(counted.instantiations - floor.instantiations).toBeLessThanOrEqual(budget);
  });

  // Every test of the package is in the count, so a test that is dear to check is found here:
  // one line that gave a piped combinator to another function cost more than all the rest.
  // Stage 26: the tests of the pseudo-elements and conditions of selectors are most of what was
  // added (2,568,764 measured); the sources' own share fell, as a look's keys are read as
  // pseudo-elements by their `::` and not against the table's names.
  // Stage 27: 2,631,198 measured. The tests of the queries and the scope are 45,000 of the rise
  // (test/types/queries.ts 16,000, test/browser/queries.test.ts 29,000), the sources 17,000.
  // Stage 29: 2,662,637 measured. The tests of the media values, the baseline of conditions and
  // the compounds' lists, the size of a path's numbers and the OpenType tag in the types.
  // Stage 30: 2,669,520 measured, the same in three runs (round 2 counted 2,662,662 for Stage 29,
  // 25 above what Stage 29 wrote; round 3 counted 2,669,641 on another checkout: the count can
  // differ by about a hundred between checkouts). The fixtures: looks 64,985, recipe 94,748, app 622,066. A
  // path is read in chunks and its numbers by their digits' count, with no list built, which
  // took 3,300 off what a path cost; the sizes of names and of values written as text, the
  // media states and the tests of round 2 are the rise.
  // Stage 31: 2,708,785 measured. A token read by its name in every value composed from one, and
  // the reads keyframes carry, are most of the rise; the tests of round 3 the rest.
  // Stage 35: 2,792,186 measured. The 24 constructors of the functions an engine reads and their
  // tests: test/functions.ts, test/types/functions.ts and test/browser/functions.test.ts.
  // Stage 36: 2,851,785 measured. FontFeatures and CustomFunction, the heading's levels, and their
  // tests: test/types/rules.ts, test/types/conditions.ts and test/seam/cases.ts.
  // Stage 37: 2,957,619 measured. The checks of the constructors' text, the values a value
  // chooses among, a custom function's defaults, and their tests: test/types/functions.ts,
  // test/types/rules.ts and test/messages/errs.ts.
  // Round 2 of the functions' verification: 3,052,557 measured. The checks of the constructors'
  // text in lists and records, the kinds of a calculation of percentages, the tests of `Css.when`,
  // and their tests: test/types/functions.ts, test/functions.test.ts and test/seam/cases.ts.
  // Round 3: 3,173,818 measured. The tests of each slot, test/types/slots.ts and
  // test/slots.test.ts, are 56,654 of the rise; the checks of the slots, of a token's percentage
  // and of a cue's states the rest.
  // One single-threaded check of every source and test: 1.2 s alone, and past vitest's 5 s
  // under the parallel `pnpm check`, where every package's checks and tests run at once.
  it(
    // The fixes of the examples' findings: 3,196,766 measured, of which the tests they add (a
    // bare 0 in each calculation, the physical keywords, the color schemes) are most.
    // What a reader is owed: 3,009,915 measured. A theme's value held to its kind by its leaves
    // took more off than the checks and their tests (test/types/access.ts) add.
    // Round 1 of its verification: 3,204,027 measured. The programs of test/types/access.ts
    // tripled, each a look, a token or a theme checked whole, and the checks above.
    // Round 2: 3,304,527 measured. The programs of test/types/access.ts doubled again (keyframes,
    // the palette, every value that hides, the terms of a text size) and test/seam/cases.ts and
    // test/access.test.ts hold each of them at run: most of the 100,000.
    // Round 3: 3,365,815 measured. The programs test/types/access.ts adds (faint colors, the
    // values of Css.when, the signs of a text size's terms, max() and clamp()) are 35,180 of the
    // 61,288, test/access.test.ts 7,181, and the checks above most of the rest.
    // The check of contrast: 3,452,280 measured. Its tests, test/types/contrast.ts and
    // test/compiler/contrast.test.ts, are 67,322 of the 86,465; the statements' and the
    // placeholder's checks and the tests' fixtures that state them the rest.
    // The other checks of what is owed: 3,541,033 measured. Their tests, test/compiler/owed.test.ts,
    // test/types/focus.ts and test/built/owed.test.ts, are 50,443 of the 88,753; every view
    // transition of the tests answering reduced motion in its group, each part checked by the way
    // it is drawn (`Look.CheckedPart`), and the focus ring at `Style.on` the rest.
    // Round b1 of their verification: 3,606,810 measured. The programs test/types/focus.ts and
    // test/types/contrast.ts add (focus by another condition, a placeholder by a condition, a
    // record of elements, the elements the engine fills), test/compiler's new cases, and
    // `Drawing.Filled`, `TagOf` and `Look.FocusIn` read at every `Style.on` of the tests.
    // Round b2: 3,677,890 measured. The programs test/types/focus.ts and test/types/contrast.ts
    // add (17 focuses that show nothing, the colors of 7 tags the engine draws), the compiler's
    // new cases in test/compiler/contrast.test.ts and owed.test.ts, a color at rest asked of every
    // fixture that draws a button or an input, and `Look.FocusIn` read by each branch's way.
    // Round b3: 3,741,073 measured. The programs test/types/focus.ts adds (branches of focus that
    // draw nothing, a clear token and `Css.when`, a case of a variant the props choose: 25,000),
    // the sizes of `<html>` in test/types/composition.ts and test/messages/errs.ts, and
    // `Look.FocusIn` reading the line of each branch of an outline in every `Style.on`.
    // The app's schemes: 3,750,848 measured (3,750,626 was written, a count from before its last
    // edit). The programs of test/compiler/contrast.test.ts that draw one app in each statement
    // of its schemes (a switcher's recipe of `<html>`, surfaces of one scheme, branches on
    // Cond.dark: 9,500), and the option's tuples in test/types/contrast.ts.
    // Round s1 of its verification: 3,759,275 measured. The programs of
    // test/compiler/contrast.test.ts that draw a region of the other scheme, keyframes that
    // branch on Cond.dark and a ring on a region (5,800), test/compiler/owed.test.ts's flash in a
    // region (2,000), and `Part.facts` holding its lists to no scheme (650).
    // Round s2: 3,769,675 measured. The surfaces test/types/composition.ts gives `<html>` (3,830),
    // `Drawing.Grounded` read by every `Style.htmlClass` (460), and the programs of
    // test/compiler/contrast.test.ts that read registered tokens on a region and a surface as a
    // case of `<html>` (5,600).
    // Surfaces by construction: 3,989,104 measured. Every fill of the tests is written through a
    // Surface constructor, test/types/surfaces.ts and the S2, S3, S9 and S13 programs of
    // test/types/contrast.ts and composition.ts, and the per-key costs of the app's fixture.
    // Focus, forced colors and motion by construction: 3,779,039 measured (3,778,323 was
    // written, a count from before its last edit). The walks those checks were are gone, and
    // test/types/focus.ts and access.ts hold the constructors.
    // Round c1 of their verification: 3,833,062 measured (round c2 counted 3,834,644 at that
    // commit). The pointer check of every key with branches over the tests' looks, the programs
    // of test/types/access.ts, contrast.ts and focus.ts that hold the narrowed forms
    // (`Css.fluid`, `Contrast.large`, a theme of a calm token, a ring's width, a move's keys, a
    // pair at rest), and test/compiler's new apps.
    // Round c2: 3,940,182 measured. The bounds of `Css.fluid` read digit by digit in the types
    // (`FluidRatio`) at each call of the tests, the programs test/types/access.ts, contrast.ts,
    // focus.ts, surfaces.ts and review.ts add (the pointer's bounded keys, the fluid bounds, large
    // text at its boundary, a hidden element with the browser's ring, a checked number in a
    // key), test/compiler's new apps, and the checks of the fixtures above.
    // Round c3: 4,046,764 measured (3,940,176 at 287a749, which round c3 of verification
    // measured; 3,940,182 was written). The programs test/types/focus.ts adds for an element
    // that keeps the browser's ring (`Drawing.Displaces` and `Hides` at each `Style.on`, 17,000),
    // test/types/access.ts's pointer bounds and decor fills (16,000), test/types/contrast.ts's
    // pseudo-elements, statements and large text (6,000), the apps of test/compiler and the run
    // tests (24,000), and the checks every look of the tests meets: an opaque paint, a frame's
    // fill, a text shadow's reach, `Contrast.nothing`'s reason. Budget raised by what they cost.
    // The audit: 4,114,062 measured. The module `Audit` and its page program, whose findings,
    // reasons and errors are Schema classes and tagged unions, and the tests that build them
    // with their constructors: test/browser/audit, test/built/audit-*, test/types/audit.ts and
    // the README's examples in test/guide/audit (67,300).
    // The audit's statements: 4,157,585 measured. The `Statement`, `Nesting` and `Flashes`
    // classes and their reasons, the manifest's schemas, `Audit.Statements` and its layers, the
    // build's writer of the manifest, and their tests (test/browser/audit/statements.test.ts and
    // flashes.test.ts, test/built/audit-statements.test.ts, test/audit.test.ts) (43,500).
    // Round 1 of the audit's verification: 4,171,219 measured. `InvalidOption` and the checks of
    // the options, `AuditedPage` in `AuditFailed`, `checkedByEye`, the reasons `ClippedAway` and
    // `ImageMark`, `Inline`'s list of properties, and the tests of each (13,600).
    // Round 2: 4,175,213 measured. The reasons `Red`, `Filtered` and `Scripted`, `MatchesNothing`
    // and the call's own selectors in the request, the host's `defaults`, and their tests (4,000).
    // Pixels: 4,180,893 measured. The page's screenshots and the questions of Edge, Focus and
    // Nesting that read them, the reasons `Sampled`, `SmallChange` and `Unseen`, `PixelsFailed`,
    // the hosts' pages, and their tests (5,700).
    // Round 3 of the audit's verification: 4,184,402 measured (4,184,353 was written). Non-empty
    // lists in the options, the reasons `NoMark` and `SecondHost`, and the seeded pages of pixels
    // that hold each read (3,500).
    // Round 4: 4,187,458 measured. `Target`'s reason `Covered`, `StatementKind`, `where` in the
    // audited page, and the seeded pages of shapes.test.ts (3,000).
    // Every key classed: 4,410,501 measured. `Motion.animate` and `Motion.animations` with their
    // options held as the keys they write, `Focus.shown`, `TypeScale`, the class table and the
    // tests rewritten to them (test/classes.test.ts, the animation and size cases) (223,000).
    // Round keys1: 4,596,579 measured. Keyframes on an element that takes focus, `Focus.shown` of
    // animations, the options' sentences, em, %, keywords and both fluid bounds in a branch by
    // the window, and the tests of each (186,000).
    // Round keys2: 4,826,561 measured. Sizes of px, rem, pt and keywords read together in
    // thirds of a pixel, an em, % or inherit refused by the window, zoom, scale and rotate
    // narrowed by the window on every look, Focus.shown's one signature, the zero forms of
    // `Unmoved`, and the tests of each (230,000; size is no constraint now).
    // Round neon: 4,914,973 measured. A decor merged with text (`DecorInked`), a visited color
    // over a translucent one, Contrast.inactive at rest, Surface.mask, a call's arguments by
    // kind, and the tests of each (88,000; size is no constraint now).
    // Round gemini1: 4,961,370 measured. Text a decor's pseudo-elements draw, a region's fade
    // by condition and statement, a reveal's hidden value, Contrast.large's weights, the
    // sentences of a mask, an edge and a call, and the tests of each (size is no constraint now).
    // Round a11y queue: 5,011,445 measured. A part's state that shadows a condition, the order
    // of the plugin's schemes, hues of angles, and the tests of each (size is no constraint now).
    // Round clash1: 5,049,368 measured. Motion's fields carry their conditions, hues are held to
    // their spelling, the shadow table, and the tests of each (size is no constraint now).
    // Surface ids: 5,064,002 measured. Surfaces of an optional label, and the tests of ids, of
    // copies refused and of labels shared (size is no constraint now). Round ids2: 5,071,215
    // measured, with the tests of regions written alike in two packages, of copies two at a time
    // and of the places of a stack (size is no constraint now).
    "of the package's sources and tests is within 5,800,000 instantiations",
    { timeout: 60_000 },
    () => {
      const counted = count("tsconfig.json");

      expect(counted.errors).toEqual([]);
      expect(counted.instantiations).toBeGreaterThan(floor.instantiations);
      // Not-done round: 5,145,780 measured, with a recipe's decor across its variants, a mark's
      // shadowed states, a part's timing and Surface.scrollFade, and their type tests. Round
      // leftovers1: 5,255,343 measured, with a ring a mask cuts asked of every merge
      // (`RingMasked`), a part's times held to 1s, a fade's size, a mark's facts, and their type
      // tests (size is no constraint now). Token ids: 5,266,683 measured, with the tests of
      // groups of one label and of copied groups (size is no constraint now). Round tokens1:
      // 5,290,438 measured, with `Token.Identity` on every token and theme, which tells two groups
      // of one label apart, and its tests (size is no constraint now). Round tokens2: 5,411,539
      // measured, with identities that hold what made a group and the identity of a token a
      // default reads, `Css.LightDark`, a contract's groups and their tests (size is no
      // constraint now). Contracts per component: 5,450,767 measured, with a contract's key, an
      // override's key and narrowed keys, `Override.compose` held to a narrowed contract and
      // their tests (size is no constraint now). Round contracts1: 5,503,287 measured, with
      // `Part.Keyed` asked of a union and a template's holes, `Part.also`, `Override.compose`'s
      // narrowed keys and the tests of each (size is no constraint now). Round contracts2:
      // 5,535,555 measured, with `Part.Keyed` the key itself or a sentence, the check of `any`,
      // a helper's key and their tests (size is no constraint now).
      // Group interactions, scenario checks and their tests bring the package to 5,553,213.
      // The audit's snapshots and diffs, with `Snapshot`, `Report`, `PageDiff` and `ReportDiff`
      // as Schema classes, the formatters, `Snapshots`, the command's `audit` subcommands and
      // their tests: test/audit-diff.test.ts, test/audit-report.test.ts,
      // test/browser/audit/diff.test.ts and test/types/audit.ts (size is no constraint now).
      // The audit's screenshots and HTML, with the artifacts' layers, `formatHtml`, `writeHtml`
      // and their tests: test/audit-artifacts.test.ts, test/audit-html.test.ts and
      // test/types/audit.ts: 5,641,353 measured, and 5,679,158 under Effect 4.2.2.
      expect(counted.instantiations).toBeLessThanOrEqual(5_800_000);
    },
  );
});

// The declarations grew by 36,000 bytes: the table's documentation (the engines that read a key
// and a keyword where not every one does, and the constructors of a key's composed values, once
// as a comment an editor shows and once as the end of a type error, `Hints`), the 148 names of
// `Css.named` and the constructors of the functions of an angle.
describe("what the package declares", { timeout: 60_000 }, () => {
  // A type an alias no module exports, or a check written out in a signature, is printed in
  // full in every declaration that uses it.
  // The five modules of the rules a value names are 33,000 of them.
  // Stage 22: 20,336 more for the 18 keys, the 192 keywords, their engines in each key's
  // documentation and the keys each pseudo-element takes, which the engines gave.
  // Raised for the options of the at-rule modules checked in the types, and the sentences of
  // the names: 537,343 measured.
  // Stage 24: 562,421 measured. The checks the run made alone are in the types now: the places
  // among the children compared exactly (6,525), the grammar of a path (3,759), sums of
  // decimals and the ends of `Css.number` (4,762), the areas, shares, tags and slants of `Css`
  // and the lists of a recipe's combinations.
  // Stage 25: 568,797 measured. The module FontPalette and its kind, the keys locale and
  // rtlOrdering, a font's formats and technologies held to the engines, and the keys each
  // pseudo-element takes as the engines now give them.
  // Stage 26: 591,589 measured. The modules Highlight and ShadowPart, the keys of 26 more
  // pseudo-elements with the keys each takes, the names of the engines' own that are refused
  // with the key to write, and the conditions of selectors.
  // Stage 27: 606,780 measured. The 23 constructors of the queries of the page, of a container
  // and of the browser, of a scope and of a token's value, with their documentation, and the
  // checks of their literals.
  // Stage 29: 621,859 measured. Nine constructors of media values with their documentation,
  // `Cond.optional`, the 24 keywords the engines read that discovery now asks, the size of a
  // path's numbers, the OpenType tag of `Css.str`, the lists of a recipe's compounds and the
  // engines of each form of a condition.
  // Stage 30: 632,728 measured. The keys WebKit computes and no engine draws on ::first-line
  // and ::first-letter are out of the keys those two take, and each list of the keys a
  // pseudo-element takes is written out as a type: about 11,000 bytes. The media states, the
  // path's reading by chunks and the seal's hooks in the sealed element's type are the rest.
  // Stage 31: 643,870 measured. The keys each pseudo-element takes as the engine step now draws
  // them on a line's pseudo-elements and a control's parts, `Css.ThemeRead`, the reads of
  // `Css.Frames`, `Drawing.compiled` and the overloads of `Cond.scope`.
  // Stage 35: 659,868 measured. The 24 constructors of the functions an engine reads, with their
  // documentation and the checks of their arguments (`Css.shape`'s commands, `Css.when`'s
  // tests), `Cond.ownToken` and three kinds.
  // Stage 36: 677,736 measured. FontFeatures and CustomFunction with their documentation, the
  // conditions of a heading and their relations, and the keys of two pseudo-elements.
  // Stage 37: 691,401 measured. `Css.Choices`, `Css.PercentRead`, the kind `rect` in the keys of
  // a shape, `Cond.OwnToken`, the checks of a request, an attribute's name and a file's type, and
  // `CustomFunction.Defaulted` with their documentation.
  // Round 2 of the functions' verification: 704,761 measured. `keyedEngines` by the kind a
  // calculation, `random()`, `calc-mix()` and `sibling-index()` make, `Css.Asks`,
  // `Css.Undecided` and `CustomFunction`'s checks of a call, with their documentation.
  // Round 3: 714,000 measured. The checks of each slot (`Taken` and the types it reads), the
  // kinds, sequences and lists a key holds to fewer engines (`kindsBy`, `seqsBy`), the functions
  // held in a calculation of each kind, and `Token.LocalDefault`, with their documentation.
  // The fixes of the examples' findings: 728,603 measured. The table's `Physical` (the physical
  // keywords each key refuses and the flow-relative one its sentence names, about 5,000) and
  // `UnreadWords` (the keywords no engine reads, about 7,000, so that a type error says why and
  // not "does not take" alone), `attr()` held by the kind it makes, and the checks of a
  // gradient's options and of a color under `Cond.dark`.
  // What a reader is owed: 742,788 measured. The checks of a field that fails a reader with their
  // sentences, `Css.System`, `Token.Answers` and `Token.Forced`, the still set, and the build's
  // evaluator of colors (internal/color.ts) and the run's checks (internal/access.ts).
  // Round 1 of its verification: 757,497 measured. `Css.ZoomRead`, `Css.TintRead`, `Css.Attr`,
  // `Css.Unspoken`, the eight system colors more, the keys of a color generated from the table,
  // and the checks of a hidden element, a theme and `Css.when`, with their sentences.
  // Round 2 of its verification: 765,936 measured in three emits of its sources (765,931 was
  // written, a count from before its last edit). `Css.ForcedSystemColor`, `Css.QuoteMark`,
  // `Css.Factors`, `Css.ZoomsOf`, `Look.Hides` and `Look.Showing` with their documentation, and
  // the types of a calculation's zoom printed in the signatures of `Css.plus`, `Css.min`,
  // `Css.clamp`, `Css.times` and `Css.random`.
  // Round 3: 767,912 measured. `Css.Alpha` in the type of each color constructor, the third
  // `Css.ZoomRead`, and the signs printed in the signatures of `Css.minus`, `Css.times` and
  // `Css.over`; the fill of text's checks under forced colors left.
  // The check of contrast: 790,379 measured. `Contrast` and `Surface` with their documentation
  // (8,638), the compiler's check and its statements (internal/contrast.ts, internal/statement.ts,
  // 3,763), its four refusals (3,052), and the types of a statement, a surface's opaque fill and
  // `Drawing.Placeholder`.
  // The other checks of what is owed: 807,290 measured. Their five refusals (3,143), the helpers
  // of internal/contrast.ts they read (4,456), the focus ring of `Style.on` (`Drawing.Ringed`,
  // `Look.Unringed`, `Part.Focusable`, 3,688), a view transition's parts by reduced motion
  // (`Look.CheckedPart`, `Look.StillGroup`), and internal/owed.ts and internal/calc.ts.
  // Round b1 of their verification: 810,067 measured. `Drawing.Filled` and the placeholder's
  // value at rest, `Look.AtRest` exported, `Surface.make`'s scheme, and the contrast check's
  // new helpers in internal/contrast.ts.
  // Round b2: 812,672 measured. `Drawing.Filled`'s colors of text and its one sentence, the
  // focus a branch shows by its way and value (`Look.FocusIn`, `IsClear`, `Undrawn`), the
  // statement's fix of `LowContrast`, and the contrast check's reads of a clip, a box of
  // contents, zoom, a visited fill and keyframes that fill forwards.
  // Round b3: 819,340 measured. The line of a branch of focus (`Lined`, `BlankIn`, `Boxed`), the
  // cases a recipe's props choose (`Chosen`, `ChosenFocus`, `Met`) and the reason in `Ringed`'s
  // sentence (`Look.FocusWritten`), the size of `<html>` (`Drawing.RootSized`,
  // `Look.BranchValues`), `Unstated`'s keyword, and the contrast check's palettes of forced
  // colors, a surface's own cells and the frames keyframes hold.
  // The app's schemes: 822,119 measured. The option's type `Schemes` and its sentence on
  // `Options`, the refusal `SchemeUndrawn` (SC121), internal/schemes.ts, and the schemes a pass
  // reads in the compiler's, the stylesheet writer's and the contrast check's signatures.
  // Round s1 of its verification: 822,963 measured. `Part.facts`'s check that its lists write no
  // scheme, with its sentence and documentation, and the contrast check's `drawnUnder`, which
  // the count of flashes reads; `Schemes` lost its fourth tuple.
  // Round s2: 823,737 measured. `Drawing.Grounded`, which `Style.htmlClass` reads, with its
  // sentence and documentation, and `Part.facts` refusing `all`.
  // Surfaces by construction: 839,320 measured. `Surface.own`, `decor`, `clear`, `textFill` and
  // `page` with their types (`Brand`, `Kind`, `DecorFields`), `Css.Steps` of a filter and
  // `Css.MixSpace`, `Look.Checked`'s keys a constructor writes, and the contrast check's own
  // fills, positioned text, opacity of a cell and `Contrast.inactive` at rest.
  // Focus, forced colors and motion by construction: 867,458 measured (867,091 was written, a
  // count from before its last edit). Four modules, Focus, Forced, Motion and Reveal, with their
  // types and documentation (27,700), less the focus, forced and motion walks of Look.ts and
  // Drawing.ts they replace.
  // Round c1 of their verification: 877,464 measured. `Contrast.large` and `Css.fluid` with their
  // types and documentation, the pointer's keys (`PointerSafe`, `Look.ByPointer`), a theme of a
  // calm token, `Drawing.Unfocused` and the sealed element's focusing attributes, the pair at
  // rest of `Surface.own`, and the contrast check's positioned boxes, pseudo-elements' text,
  // negative delays and overrides; less `Look.Hides`, `Look.Showing` and `Css.Factors` (round
  // c2 counted 877,469 at that commit).
  // Round c2: 885,484 measured. `Css.Axes` and `Css.Least`, the fluid bounds' types, the
  // pointer's bounded values (`Nudge`, `ClearHex`), a decor drawn in every branch, the
  // narrowed thickness and stroke, `LargeScaled`, `Hides` of `Drawing.Ringed`, and the
  // contrast check's hidden rings and stops; less the helpers `Forced` and `Focus` exported.
  // Round c3: 895,470 measured (885,483 at 287a749; 885,484 was written). `Drawing.Displaces`
  // and its bounds, the pointer's `Opaque`, `Grow` and the bounded keys, `Css.Clears` and a text
  // shadow's `Near`, `Motion.Options`, `Contrast.nothing`'s reason, the engine's colored
  // pseudo-elements, and the build's `FocusUnseen` (SC122), shadow reach, zoom by a condition,
  // the end of a run that fills forwards and the fade over a named surface.
  // The audit: 945,520 measured. The module `Audit` (8,440) and src/internal/audit: the finding
  // classes, their reasons and the error's, whose Schema types are printed in full, the options'
  // schema, the protocol, the variations and the page program's modules (41,610). Only a test
  // that imports `Audit` reads them.
  // The audit's statements: 964,976 measured. The `Statement`, `Nesting` and `Flashes` classes
  // and their reasons, the manifest's schemas (each annotated, so a declaration names the
  // schemas it is made of and does not print them again), `Audit.Statements` and its three
  // layers, and the build's writer of the manifest (19,450).
  // Round 1 of the audit's verification: 972,684 measured, of which `Audit` is 12,730 and
  // src/internal/audit 61,882. Four reasons of `AuditError` (`InvalidOption`,
  // `ExcludeMatchesNothing`, now `MatchesNothing`, `NothingRendered`, `ForcedColorsUnemulated`),
  // `AuditedPage` in `AuditFailed` and the protocol, `checkedByEye`, `ClippedAway`, `ImageMark`
  // and the page's selector reader (7,708).
  // Round 2: 975,818 measured, of which `Audit` is 11,115 (`layerDefaults` and `is` gone, the
  // host's `defaults` added) and src/internal/audit 65,566: the reasons `Red`, `Filtered` and
  // `Scripted`, `MatchesNothing`, the request's own selectors, and the page's checks of disabled
  // elements and of what a box shows; and the build's checks of an element by itself, which dev
  // runs (3,134).
  // Pixels: 985,039 measured (984,938 was written), of which `Audit` is 12,552 (`VitestPage`,
  // the pages' screenshots) and src/internal/audit 74,444: the page's pixels, its questions and
  // their judges in Edge, Focus and Nesting, the reasons `Sampled`, `SmallChange` and `Unseen`,
  // and `PixelsFailed`.
  // Round 3 of the audit's verification: 989,275 measured, of which `Audit` is 12,706 and
  // src/internal/audit 77,432: non-empty option lists, `NoMark`, `SecondHost`, a box's corners
  // and the area a focus change must cover (4,236).
  // Round 4: 993,846 measured, of which `Audit` is 12,822 and src/internal/audit 81,887: a box
  // laid under the content, outlines and edges that follow each corner's radii, device pixels,
  // the engine's auto ring, `Covered` of `Target`, `StatementKind` (4,571).
  // Every key classed: 1,020,766 measured. The class table and its types, `Motion.animate`'s
  // options, `Focus.shown` and `TypeScale` (25,800).
  // Round keys1: 1,029,333 measured. `Focus.ShownOf` and `ShownAnimations`, `Css.Most`, the
  // options' sentences and `Focus`'s reason `Unseen` (4,333).
  // Round keys2: 1,033,883 measured. `Focus.ShownOf` as one signature, the sentences of the
  // window's em, turn and factors, and `Unmoved`'s zero forms (4,550).
  // Round gemini1: 1,047,353 measured. `Css.Glyphs`, `Contrast.LargeFields`, `Reveal.Written`'s
  // hidden value and the sentences of a mask, an edge, a call and a surface's ink (size is no
  // constraint now).
  it("is within 1,190,000 bytes of declarations", () => {
    const out = mkdtempSync(path.join(tmpdir(), "strict-css-declared-"));

    try {
      const output = tsrs(
        "-p",
        "tsconfig.build.json",
        "--emitDeclarationOnly",
        "--declarationMap",
        "false",
        "--outDir",
        out,
      );

      const bytes = readdirSync(out, { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".d.ts"))
        .reduce((sum, file) => sum + statSync(path.join(out, file)).size, 0);

      expect(output.split("\n").filter((line) => line.includes("error TS"))).toEqual([]);
      expect(bytes).toBeGreaterThan(0);
      // Round neon: 1,041,728 bytes measured, with Surface.mask, Forced.EdgeColor and the
      // sentences of the checks above. Round a11y queue: 1,054,534 bytes measured, with
      // `Look.Unshadowed`, `Cond.ShadowedBy` and the plugin's ordered schemes.
      // Round clash1: 1,059,107 bytes measured, with `Look.Branched`, Motion's conditions and the
      // shadow table's states. Surface ids: 1,063,716 bytes measured, with `DuplicateSurface`, a
      // surface's id, label and module, and the manifest's surfaces by id. Round ids2: 1,068,222
      // bytes measured, with the places of a stack as files (`frames`), fields compared as
      // written and every definition of a surface in the manifest. Not-done round: 1,075,491
      // bytes measured, with Surface.scrollFade, `Look.DecorText` and a part's timing sentences.
      // Round leftovers1: 1,080,887 bytes measured, with `RingMasked`, `Look.MarkFacts`, a part's
      // times and a fade's size, and their sentences (size is no constraint now). Token ids:
      // 1,084,699 bytes measured, with `DuplicateGroup` and a refusal's message read for group ids
      // (size is no constraint now). Round tokens1: 1,088,654 bytes measured, with
      // `Token.Identity`, the merge's sentence of two groups of one label and the places of two
      // groups in a sentence (size is no constraint now). Round tokens2: 1,097,471 bytes
      // measured, with internal/identity.ts, `Css.LightDark` and a grant's groups (size is no
      // constraint now). Contracts per component: 1,102,768 bytes measured, with a contract's
      // key in `Part`, `Override` and `Fitting`, `Part.Key` and `Part.Keyed` (size is no
      // constraint now). Round contracts1: 1,112,121 bytes measured, with `Part.also`,
      // `DuplicateKey`, `OverridesAlike`, the manifest's joined drawings and the evaluator's
      // imported modules (size is no constraint now). The audit's snapshots and diffs: 1,134,619
      // bytes measured, of which `Audit` is 21,288 (what it exports of them, with their
      // documentation) and src/internal/audit 95,129: `Snapshot`, `Report` and their summaries,
      // `PageDiff`, `ReportDiff` and the reasons a policy refuses one for, the subjects and the
      // coverage of the protocol, the formatters and `Snapshots` (size is no constraint now).
      // The audit's screenshots and HTML: 1,145,368 bytes measured, of which `Audit` is 22,467
      // and src/internal/audit 103,458: the artifacts' schemas and layers (5,200), `formatHtml`
      // and `writeHtml` with their options (2,455), and what the HTML reads of the formatters,
      // which their module now exports (size is no constraint now).
      // The audit's 0.3.0 surface, documented: 1,151,649 bytes measured, of which `Audit` is
      // 24,047 and src/internal/audit 109,473: the documentation of every export of the
      // artifacts and of the HTML's options, `layerSnapshotsVitest` with `VitestCommands`,
      // `Snapshot.key`, `compare`'s two signatures and the reason `ArtifactsUnsaved` (size is
      // no constraint now). Beside the group and scenario checks: 1,162,141 bytes measured.
      // The screenshot comparison: 1,173,075 bytes measured, of which `Audit` is 36,551 and
      // src/internal/audit 135,863: `diffScreenshots` and `ScreenshotDiff` with its pages,
      // statuses and counts (2,973), what `Audit` says of them, the value the text and
      // Markdown formatters take, and the options of `formatHtml` and `writeHtml` by the
      // artifact's kind, `HtmlOptions<T>` and `WriteHtmlOptions<T>` (their module 5,158, from
      // 2,710) (size is no constraint now).
      // The driver as a service: 1,180,905 bytes measured, 991 more than without it, of which
      // `Audit` is 39,700: `Driver` with its documentation and the signatures of a
      // group's check, less `InteractionPage` (size is no constraint now).
      // The check of the focus after an action: 1,186,772 bytes measured, 5,867 more than without
      // it, of which `Audit` is 40,651: among them `focusKept` and `checkFocusKept` (951), the
      // reason `FocusCheckFailed` (464), the request (270) and the page's modules of the focus and
      // of what shows (4,252), less `childrenOf` no longer exported from `dom` (size is no
      // constraint now).
      expect(bytes).toBeLessThanOrEqual(1_190_000);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
