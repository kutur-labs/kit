---
"@kutur-kit/assets": patch
---

`list` of an R2 bucket through `alchemy/r2` and `AssetBucket.keys` over it no longer fail with `UnorderedListing` or `UnexpectedListing` where R2 sorts keys by something else than their bytes, such as `a/1` after `a/10`. They also no longer leave out keys without an error, which could happen to those after a key that is not in Unicode NFC.

- The layer now reads all keys under the `prefix` for each page, up to 1000 a request, and sorts them itself. A page of a prefix with more than 1000 keys takes several requests, and going through all pages takes that many for each. List under a narrow `prefix`.
- Over the API of R2, which `ReadWriteBucketHttp` uses, an answer of 1000 keys that does not say whether it goes on fails with `IncompleteListing`.
- `list` of the S3 layer does not support R2, as the README now says.
