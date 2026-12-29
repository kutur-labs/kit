import * as Cloudflare from "@alchemy.run/cloudflare";

import * as AssetsR2 from "../../src/alchemy/r2.ts";

/** The origin the CORS rule admits, as an app's would be. */
export const appOrigin = "https://app.example.com";

/**
 * The bucket the fixture Worker stores to and signs for. Public on its
 * `r2.dev` domain, which serves objects as a custom domain does; local runs
 * have no public domain.
 *
 * Before the layer sorted the keys of R2 itself, the listing case of the contract ran 13 times in
 * CI, up to 2026-12-28. It failed with `UnorderedListing` in all 7 runs from runners in the west and
 * the south of the USA (`westus`, `westus2`, `us-west-2`, `southcentralus`), and passed in all 6 from
 * `eastus`, `eastus2` and `centralus`. The logs show neither the keys nor where the bucket was.
 * Cloudflare documents that it makes a bucket close to where it is asked from, so the place of the
 * bucket is suspected to decide its order. The hint, a best effort of R2, asks for the west from any
 * runner, and the test prints the place R2 names. The local bucket has none, and sorts by the bytes.
 */
export const Assets = Cloudflare.R2.Bucket("Assets", {
  forceDestroy: true,
  locationHint: "wnam",
  cors: [AssetsR2.corsRule([appOrigin])],
  publicAccess: true,
});
