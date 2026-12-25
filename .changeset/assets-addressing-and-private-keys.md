---
"@kutur-kit/assets": minor
---

Reaches S3 stores that need the bucket in the host, keeps object keys out of errors, spans and logs, and adds an atomic `create`.

- `S3Assets.layer` and `S3Assets.signing` require `addressing`: `"virtual-hosted"` puts the bucket in the host, as Tigris needs for newer buckets, and `"path"` puts it in the path. Requests and signed URLs are signed for the host they are sent to. A bucket name that cannot be addressed so fails every call with the reason `UnaddressableBucket`, on AWS too. A name with dots needs `path` over https. An endpoint with credentials, a query or another scheme fails with `InvalidEndpoint`.
- `S3Assets.signing` signs for the `Region` service where one is provided, as the S3 layer does. Both read the endpoint, region and credentials once for each operation. `S3Assets.r2Endpoint` throws for an account id that is not letters and digits.
- The S3 layer takes only the services its client reads when it is built. Calls keep their caller's span, logger and other services, and a caller's endpoint or credentials for another store do not reach the bucket.
- Errors, spans and logs no longer hold keys, URLs or file paths. `AssetBucketError` has `reason` and an optional `status` in place of `key` and `cause`. The reason is made of documented error names and codes only. Failures and defects are both replaced. `UnexpectedContentType` has only `asset`. Each operation of every adapter is one `AssetBucket.<operation>` span, and what its clients trace or log is not recorded.
- `AssetBucket.make` and `AssetSigning.make` build an implementation of `Bucket` or `Signing` with these errors and spans.
- Signing, the S3 layer and the `url` of `AssetDelivery` refuse an empty key and one with `.` or `..` segments, which would address something else.
- `signing/local`, `delivery/local` and `AssetDelivery.layer` accept a `baseUrl` that ends with slashes or is `/`, and throw for one with a query, a fragment or credentials.
- The HTTP logger and tracer record requests to the routes of `signing/local` and `delivery/local` with `REDACTED` in place of the key.
- Errors that answer a client with a 4xx status set `[ErrorReporter.ignore]`, so they are not reported as faults.
- `Bucket` has `create`, which stores an object only where there is none and otherwise fails with `AssetBucket.ObjectExists`. Implementations of `Bucket` must add it, and `AssetBucketContract` checks it. On R2 it needs the Worker binding.
- Of two uploads racing to a key through `signing/local`, one is stored and the other is answered with 412. Both were answered with 200. A body of another length than signed is answered with 400. A URL signed for `GET` no longer serves `HEAD`, as with S3.
- Reads enforce `maxSize`: `head`, `get` and the body `get` returns fail with `Asset.UnexpectedSize`. `get` closes the body of an object it refuses. `AssetSigning.confirm` refuses an object over `maxSize` or of a type the asset does not accept, and returns the stored `cacheControl`.
