---
"@kutur-kit/assets": patch
---

`list` of an R2 bucket through `alchemy/r2` and `AssetBucket.keys` over it no longer fail with `UnorderedListing` or `UnexpectedListing` where R2 sorts keys by something else than their bytes, such as `IMG_0000000.jpg` after `IMG_0000000.jpg.orig`. They also no longer leave out keys because a page went on after the last key of the one before, which in such an order could skip those after a key that is not in Unicode NFC.

- The layer now reads all keys under the `prefix` for each page, up to 1000 a request, and sorts them itself. A page of a prefix with more than 1000 keys takes several requests, and going through all pages takes that many for each. List under a narrow `prefix`.
- `UnorderedListing` now means that R2 names a key of the page twice. A key that it names twice before `after` or past the page is not noticed.
- A key that R2 has under the `prefix` in another Unicode spelling, such as `e\u0301x` under `\u00e9`, is left out of the page. Before, a page with one failed with `UnexpectedListing`. A key that begins with the `prefix` in no spelling still does.
- Over the API of R2, which `ReadWriteBucketHttp` uses, an answer with as many keys as it can have, which is 1000 or its `per_page` if that is less, ends the listing only if it says `is_truncated: false` or has no `result_info`, which is how R2 was seen to end one. A full answer that has `result_info`, even as null, and does not say there whether it is truncated fails with `IncompleteListing`. Before, a full answer that did not say went on after its last key. One that R2 cut at 1000 keys and sent without `result_info` now ends the listing early, without an error.
- Over that API, an answer with more keys than its `per_page`, or with a `per_page` that is neither null nor a positive safe integer, fails with `IncompleteListing` too.
- An answer whose cursor has half of a surrogate pair fails with `IncompleteListing`, as UTF-8 cannot carry it and R2 would be asked with another cursor.
- `list` of the S3 layer does not support R2, as the README now says.
