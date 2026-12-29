---
"@kutur-kit/assets": patch
---

`list` of an R2 bucket through `alchemy/r2` and `AssetBucket.keys` over it no longer fail with `UnorderedListing` or `UnexpectedListing` where R2 sorts keys by something else than their bytes, such as `IMG_0000000.jpg` after `IMG_0000000.jpg.orig`. They also no longer leave out keys because a page went on after the last key of the one before, which in such an order could skip those after a key that is not in Unicode NFC.

- The layer now reads all keys under the `prefix` for each page, up to 1000 a request, and sorts them itself. A page of a prefix with more than 1000 keys takes several requests, and going through all pages takes that many for each. List under a narrow `prefix`.
- `UnorderedListing` now means that R2 names a key of the page twice. A key that it names twice before `after` or past the page is not noticed.
- A key that R2 has under the `prefix` in another Unicode spelling, such as `e\u0301x` under `\u00e9`, is left out of the page. Before, a page with one failed with `UnexpectedListing`. A key that begins with the `prefix` in no spelling still does.
- Over the API of R2, which `ReadWriteBucketHttp` uses, an answer that does not say whether it goes on is the last if it has fewer keys than it can have: 1000, or the `per_page` that R2 states if that is less. With as many, as R2 sends for a `prefix` with exactly 1000 keys, `list` makes one more request for the keys after the last one. If there are none, or only others that the answer before has, the listing ends. It fails with `IncompleteListing` if R2 gives a key there that the answer before lacks, the last key itself or any key twice, if R2 says that it goes on, or if it again gives as many keys as it can have and does not say whether it goes on. As for each other answer, more keys there than its own `per_page` fail first, with `IncompleteListing`. Otherwise more than 1000 keys, or one outside the `prefix`, fail with `UnexpectedListing`. Before, an answer without `is_truncated` that had exactly the `limit` of the call made a page with a `next`.
- An answer over the API of R2 fails with `IncompleteListing` if it has more keys than its `per_page`, or a `per_page` that is neither null nor a positive safe integer.
- An answer whose cursor has half of a surrogate pair fails with `IncompleteListing`, as UTF-8 cannot carry it and R2 would be asked with another cursor.
- `list` of the S3 layer does not support R2, as the README now says.
