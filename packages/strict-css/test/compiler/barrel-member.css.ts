// A style module a barrel re-exports whole (`export * as`), for test/compiler/compiler.test.ts.
import * as Look from "../../src/Look.ts";

export const space = "1rem";

export const quiet = Look.make({ cursor: "grab" });
