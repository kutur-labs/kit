---
"@kutur-kit/assets": minor
---

Refuses redirects of the storage.

- No request of the S3 layer or of alchemy's `ReadWriteBucketHttp` follows a redirect. In alpha.7, the S3 layer sent a file on to the host a 307 named. Such a call now fails with a reason that ends in `RedirectRefused`. The S3 layer takes `FetchHttpClient.RequestInit` when it is built, and a caller's does not reach the bucket. An `HttpClient` that follows redirects in code of its own must not be provided: see the README.
