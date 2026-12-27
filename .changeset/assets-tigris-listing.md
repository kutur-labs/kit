---
"@kutur-kit/assets": patch
---

Lists the keys of a Tigris bucket after a key. `list` with `after`, and every page of `AssetBucket.keys` past the first, failed there with the reason `UnexpectedListing`, as Tigris repeats that key as a `ContinuationToken`. Any other token that was not sent is still refused.
