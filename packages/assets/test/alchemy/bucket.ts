import * as Cloudflare from "@alchemy.run/cloudflare";

import * as AssetsR2 from "../../src/alchemy/r2.ts";

/** The origin the CORS rule admits, as an app's would be. */
export const appOrigin = "https://app.example.com";

/**
 * The bucket the fixture Worker stores to and signs for. Public on its
 * `r2.dev` domain, which serves objects as a custom domain does; local runs
 * have no public domain.
 *
 * R2 makes a bucket near to where it is asked from. Up to 2026-12-28 every run of CI from
 * the west and the south of the USA was answered with keys out of the order of their bytes, and
 * none from the east and the center was. The hint asks for the west, whatever the runner. The
 * local bucket sorts by the bytes.
 */
export const Assets = Cloudflare.R2.Bucket("Assets", {
  forceDestroy: true,
  locationHint: "wnam",
  cors: [AssetsR2.corsRule([appOrigin])],
  publicAccess: true,
});
