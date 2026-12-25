---
"@kutur-kit/assets": minor
---

Reaches S3 stores that need the bucket in the host, keeps object keys out of errors, spans and logs, and adds an atomic `create`.

- `S3Assets.layer` and `S3Assets.signing` require `addressing`: `"virtual-hosted"` puts the bucket in the host, as Tigris needs for newer buckets, and `"path"` puts it in the path. Requests and signed URLs are signed for the host they are sent to.
- The S3 layer takes only the services its client reads when it is built. Calls keep their caller's span, logger and other services, and a caller's endpoint or credentials for another store do not reach the bucket.
- Errors and spans no longer hold keys, URLs or file paths. `AssetBucketError` has `reason` and an optional `status` in place of `key` and `cause`, and `UnexpectedContentType` has no `key`. `AssetBucket.failure` makes the error for other implementations of `Bucket` and `Signing`. S3 and R2 calls are recorded as `AssetBucket.<operation>` spans.
- The HTTP logger and tracer record requests to the routes of `signing/local` and `delivery/local` with `REDACTED` in place of the key.
- Errors that answer a client with a 4xx status set `[ErrorReporter.ignore]`, so they are not reported as faults.
- `Bucket` has `create`, which stores an object only where there is none and otherwise fails with `AssetBucket.ObjectExists`. Implementations of `Bucket` must add it, and `AssetBucketContract` checks it. On R2 it needs the Worker binding.
- Of two uploads racing to a key through `signing/local`, one is stored and the other is answered with 412. Both were answered with 200. A body of another length than signed is answered with 400.
- Reads enforce `maxSize`: `head`, `get` and the body `get` returns fail with `Asset.UnexpectedSize`. `AssetSigning.confirm` refuses an object over `maxSize` or of a type the asset does not accept.
