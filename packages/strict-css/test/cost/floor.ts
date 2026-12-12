// The modules the other fixtures import, with nothing made: what the checker instantiates for
// the package's own declarations. test/cost.test.ts takes it off each fixture's count.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Token from "../../src/Token.ts";

export const modules = [Cond, Css, Look, Part, Recipe, Token];
