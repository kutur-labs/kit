// The package is imported by the modules it exports. A file under its `src` or its `dist` is no
// module of it: the import does not resolve, which is the error the lint rule
// `effect-ui-stylex-subpath` reported.

// @ts-expect-error -- nor a directory of its design
import type {} from "@kutur-kit/effect-ui/design/looks.css.ts";
// @ts-expect-error -- nor is one of its build
import type {} from "@kutur-kit/effect-ui/dist/components/button.js";
// @ts-expect-error -- a file of the package's source is not exported
import type {} from "@kutur-kit/effect-ui/src/components/button.ts";

export type { ButtonOptions } from "@kutur-kit/effect-ui/button";
