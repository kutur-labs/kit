---
"@kutur-kit/assets": minor
---

Switch `AssetBucket.list` and `AssetBucket.keys` from lexicographic key-resumed `after` pagination to opaque `cursor` pagination, fixing quadratic full-prefix scanning on `@kutur-kit/assets/alchemy/r2` (now one R2 `list` call per page). Remove `UnconfirmedEnd`/`confirmEnd` from R2 listing and `LayerOptions`/`repeatsStartAfterAsToken` from `@kutur-kit/assets/s3`. `AssetBucket.keyOrder` remains exported.

Remove `Redaction.unnamed` response wrapping from `S3Assets.request` (callers reading raw streaming bodies handle redaction themselves; `Bucket.get` remains redacted), and verify HMAC signatures in `@kutur-kit/assets/signing/local` with `crypto.subtle.verify`.
