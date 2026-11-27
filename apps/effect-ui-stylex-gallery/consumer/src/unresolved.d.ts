// A declaration whose import does not resolve, as a packed module's would be after a build that
// dropped a file. The app's tsconfig skips library checks, as most do, and with them this file:
// the import's names are then `any`, and the app compiles. test/packed/types.test.ts turns the
// checks on to hold the packed declarations, and finds this file as proof that they ran.
import type { Missing } from "@kutur-kit/effect-ui-stylex/no-such-module";

export declare const unresolved: Missing;
