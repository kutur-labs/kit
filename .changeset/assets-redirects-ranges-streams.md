---
"@kutur-kit/assets": minor
---

Refuses redirects of the storage and bodies of another size than it reports.

- No request of the S3 layer or of alchemy's `ReadWriteBucketHttp` follows a redirect. In alpha.7, the S3 layer sent a file on to the host a 307 named. Such a call now fails with a reason that ends in `RedirectRefused`. The S3 layer takes `FetchHttpClient.RequestInit` when it is built, and a caller's does not reach the bucket. An `HttpClient` that follows redirects in code of its own must not be provided: see the README.
- A body that `get` of a bucket or an asset returned fails with an `AssetBucketError` whose reason is `UnexpectedBodySize` if it ends before the size in its `info` or goes on after it. A part of a file passed as the whole. The body of an asset no longer fails with `Asset.UnexpectedSize`, which `get` and `head` keep for an object over `maxSize`.
- The S3 layer asks for objects with `accept-encoding: identity`. With `fetch`, a storage that compressed a response reported the compressed size.
