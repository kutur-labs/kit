---
"@kutur-kit/assets": minor
---

Refuses redirects of the storage and bodies of another size than it reports, and sends large files to S3 as they are read.

- No request of the S3 layer or of alchemy's `ReadWriteBucketHttp` follows a redirect. In alpha.7, the S3 layer sent a file on to the host a 307 named. Such a call now fails with a reason that ends in `RedirectRefused`. The S3 layer takes `FetchHttpClient.RequestInit` when it is built, and a caller's does not reach the bucket. An `HttpClient` that follows redirects in code of its own must not be provided: see the README.
- A body that `get` of a bucket or an asset returned fails with an `AssetBucketError` whose reason is `UnexpectedBodySize` if it ends before the size in its `info` or goes on after it. A part of a file passed as the whole. The body of an asset no longer fails with `Asset.UnexpectedSize`, which `get` and `head` keep for an object over `maxSize`.
- The S3 layer asks for objects with `accept-encoding: identity`. With `fetch`, a storage that compressed a response reported the compressed size.
- `put` and `create` of the S3 layer send a body over 5 MiB as they read it when they are given its `contentLength`: with a multipart upload in parts of 5 MiB, four at a time. Storing 256 MiB takes 290 MiB of memory with `fetch` in place of 1.3 GiB. One that fails leaves the object as it was and drops its parts. On AWS, the credentials need `s3:AbortMultipartUpload`. A lifecycle rule should abort incomplete multipart uploads, for processes that end during one. Shorter bodies and those of unknown length are still collected and sent as one request.
- The S3 layer reads its credentials, region and endpoint once for each request, and not for each operation, which can take several.
- `AssetBucketContract` checks a body of a known length over 5 MiB.
