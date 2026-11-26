// expect: "This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Button changed Helper.button. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."

import type { Supported } from "../../src/internal/supported.ts";

// An installed @effect/ui-kit whose Button draws an <a> by default, against Button's reads: the
// builder it hooks when the app passes none is `h.button`.
import { Button } from "@effect/ui-kit";

type Options = NonNullable<Parameters<typeof Button<never>>[1]>;

type Reads = Readonly<{
  Helper: Readonly<{ button: object }>;
  Options: Readonly<{ element?: object | undefined }>;
}>;

type Has = Readonly<{ Helper: Readonly<{ a: object }>; Options: Options }>;

export const x: Supported<"Button", Has, Reads, typeof Button> = Button;
