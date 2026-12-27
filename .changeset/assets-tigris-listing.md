---
"@kutur-kit/assets": patch
---

Adds the option `repeatsStartAfterAsToken` to `S3Assets.layer`, for a storage that answers a listing after a key with that key as its `ContinuationToken`, as Tigris does. Without it, `list` with `after` and every page of `AssetBucket.keys` past the first fail there with the reason `UnexpectedListing`. Set it to `true` for Tigris, and leave it out for storage with opaque tokens, such as RustFS: a token there can have the text of a key and stand for another place. It is `false` by default, and any other token that was not sent is refused with it too.
