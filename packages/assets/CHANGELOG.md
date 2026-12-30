# @kutur-kit/assets

## 0.2.0

### Minor Changes

- 63e6ec4: Switch `AssetBucket.list` and `AssetBucket.keys` from lexicographic key-resumed `after` pagination to opaque `cursor` pagination, fixing quadratic full-prefix scanning on `@kutur-kit/assets/alchemy/r2` (now one R2 `list` call per page). Remove `UnconfirmedEnd`/`confirmEnd` from R2 listing and `LayerOptions`/`repeatsStartAfterAsToken` from `@kutur-kit/assets/s3`. `AssetBucket.keyOrder` remains exported.

  Remove `Redaction.unnamed` response wrapping from `S3Assets.request` (callers reading raw streaming bodies handle redaction themselves; `Bucket.get` remains redacted), and verify HMAC signatures in `@kutur-kit/assets/signing/local` with `crypto.subtle.verify`.

## 0.1.0

### Minor Changes

- eb82a90: First stable version: typed file storage for Effect. Install it with `pnpm add @kutur-kit/assets effect`.

  - `Asset` declares the bucket, keys, accepted content types and maximum size of a kind of file. Its operations check the key. Reads, writes and signed uploads also check the content type and the size; `delete` and signed downloads do not.
  - A bucket is a service whose Layer chooses the storage: `/memory` for tests, `/filesystem` for development, `/s3` for S3 or a store with its API, and `/alchemy/r2` for an R2 bucket declared with alchemy.
  - Buckets read byte ranges and list keys page by page. To list an R2 bucket, use `/alchemy/r2`: `/s3` does not support that.
  - `create` of a bucket stores an object only where its key is free. With `/s3`, the storage has to honor `If-None-Match`. With `/alchemy/r2`, `create` needs alchemy's Worker binding, `ReadWriteBucketBinding`, and fails with `ReadWriteBucketHttp`.
  - `AssetSigning` signs URLs for uploads and downloads. `AssetDelivery` gives the URLs of objects in public buckets.
  - `@kutur-kit/assets/testing` has contracts for other buckets and signers.

  It requires Effect 4.2.2 or later 4.x. `/s3` requires `@distilled.cloud/aws` 1.0.0-rc.25. `/alchemy/r2` requires that too, with `alchemy` and `@alchemy.run/cloudflare` 2.0.0-beta.88. These three accept only Effect 4.2.x, so with `/s3` or `/alchemy/r2` use Effect 4.2.2 or a later 4.2.x. With pnpm's `strictPeerDependencies`, `/alchemy/r2` also needs the override that the README gives under its requirements.

  This is `0.1.0-alpha.11` made stable. If you installed `@kutur-kit/assets@alpha`, install it again without the tag: `alpha` gets no new versions. A minor version below 1.0, such as 0.2.0, can break an API, and `^0.1.0` does not take it.

## 0.1.0-alpha.11

### Patch Changes

- ee359d9: `list` of an R2 bucket through `alchemy/r2` and `AssetBucket.keys` over it no longer fail with `UnorderedListing` or `UnexpectedListing` where R2 sorts keys by something else than their bytes, such as `IMG_0000000.jpg` after `IMG_0000000.jpg.orig`. They also no longer leave out keys because a page went on after the last key of the one before, which in such an order could skip those after a key that is not in Unicode NFC.

  - The layer now reads all keys under the `prefix` for each page, up to 1000 a request, and sorts them itself. A page of a prefix with more than 1000 keys takes several requests, and going through all pages takes that many for each. List under a narrow `prefix`.
  - `UnorderedListing` now means that R2 names a key of the page twice. A key that it names twice before `after` or past the page is not noticed.
  - A key that R2 has under the `prefix` in another Unicode spelling, such as `e\u0301x` under `\u00e9`, is left out of the page. Before, a page with one failed with `UnexpectedListing`. A key that begins with the `prefix` in no spelling still does.
  - Over the API of R2, which `ReadWriteBucketHttp` uses, an answer that does not say whether it goes on is the last if it has fewer keys than it can have: 1000, or the `per_page` that R2 states if that is less. With as many, as R2 sends for a `prefix` with exactly 1000 keys, `list` makes one more request for the keys after the last one. If there are none, or only others that the answer before has, the listing ends. It fails with `IncompleteListing` if R2 gives a key there that the answer before lacks, the last key itself or any key twice, if R2 says that it goes on, or if it again gives as many keys as it can have and does not say whether it goes on. As for each other answer, more keys there than its own `per_page` fail first, with `IncompleteListing`. Otherwise more than 1000 keys, or one outside the `prefix`, fail with `UnexpectedListing`. Before, an answer without `is_truncated` that had exactly the `limit` of the call made a page with a `next`.
  - An answer over the API of R2 fails with `IncompleteListing` if it has more keys than its `per_page`, or a `per_page` that is neither null nor a positive safe integer.
  - An answer whose cursor has half of a surrogate pair fails with `IncompleteListing`, as UTF-8 cannot carry it and R2 would be asked with another cursor.
  - `list` of the S3 layer does not support R2, as the README now says.

## 0.1.0-alpha.10

### Patch Changes

- de70b5c: Adds the option `repeatsStartAfterAsToken` to `S3Assets.layer`, for a storage that answers a listing after a key with that key as its `ContinuationToken`, as Tigris does. Without it, `list` with `after` and every page of `AssetBucket.keys` past the first fail there with the reason `UnexpectedListing`. Set it to `true` for Tigris, and leave it out for storage with opaque tokens, such as RustFS: a token there can have the text of a key and stand for another place. It is `false` by default, and any other token that was not sent is refused with it too.

## 0.1.0-alpha.9

### Minor Changes

- 6c0dfb5: Lists the keys of a bucket, drops unfinished uploads, runs requests of your app as its own and names why a request failed in one closed word.

  - `Bucket` has `list`: a page of at most 1000 keys, with a `prefix`, after a key and in the order of their bytes, on every store. `AssetBucket.keys` is a stream of all pages. An answer of a storage that was cut, lacks a key or its count, does not say whether and where it goes on, is about something else or has no order fails with the new reasons `IncompleteListing`, `UnexpectedListing` and `UnorderedListing`. Over the API of R2, which can leave out whether a page goes on, a full page has a `next` then, and the one after it can be empty. A page has the key of every object that was there for all of the call, up to the last key of the page. It says nothing of the keys past that, or of what is stored or deleted since. `AssetBucket.keyOrder` is that order. Implementations of `Bucket` and `Store` must add `list`, and `AssetBucketContract` checks it.
  - `S3Assets.abortUnfinished({ bucket, addressing, olderThan })` drops the parts of uploads that began longer ago and never ended, and answers with their number. It drops nothing of a page of the list that is cut, has a date that is not in the calendar, begins at another place than it was asked for, goes back, has more uploads than it says it may have or has an upload twice or again, and a list that would never end fails. Tigris has no lifecycle rule for them.
  - `S3Assets.request({ bucket, addressing })` runs a request of the S3 client that this package has no operation for, such as one for the CORS rules of a bucket. It follows no redirect, puts the bucket where the store needs it and has no key in its errors and spans, nor in what a body fails with that is read after it. `HttpClientResponse.toWeb` gives none for an answer of it, whose `stream` has the body. The app gives it the services of the S3 layer and no signer or fetch options. `S3Assets.virtualHostedSigner` stays for libraries that call the S3 client themselves.
  - The `reason` of `AssetBucketError` is one name, such as `RedirectRefused` in place of `HttpClientError: StatusCodeError: RedirectRefused`. It is an `AssetBucket.Reason`, a closed list that is exported. The new field `names` has all names, outermost first, and the message still shows them. Code that splits the reason or compares it with several names must change, and so must code that makes such an error itself.
  - `AssetBucketError` declares its operation, bucket, reason and status as `ErrorReporter.attributes`, and `Asset.UnexpectedContentType` and `Asset.UnexpectedSize` their fields.

## 0.1.0-alpha.8

### Minor Changes

- 2bd0007: Refuses redirects of the storage and bodies of another size than it reports, sends large files to S3 as they are read and reads parts of an object.

  - No request of the S3 layer or of alchemy's `ReadWriteBucketHttp` follows a redirect. In alpha.7, the S3 layer sent a file on to the host a 307 named. Such a call now fails with a reason that ends in `RedirectRefused` and with the status, and is not tried again, also with a `Retry` that tries every failure again. So does one for a redirect without a `Location`, as S3 answers for a bucket in another region. The S3 layer takes `FetchHttpClient.RequestInit` when it is built, and a caller's does not reach the bucket. An `HttpClient` that follows redirects in code of its own must not be provided: see the README.
  - A body that `get` of a bucket or an asset returned fails with an `AssetBucketError` whose reason is `UnexpectedBodySize` if it ends before the size in its `info` or goes on after it. A part of a file passed as the whole. A connection that closes in the middle of a body fails it with the same reason, with `fetch` on Node, undici and `node:http`. The body of an asset no longer fails with `Asset.UnexpectedSize`, which `get` and `head` keep for an object over `maxSize`.
  - A bucket's `put` and `create` fail with the same reason when a body differs from its `contentLength`. They stored it before.
  - The S3 layer and `ReadWriteBucketHttp` ask for objects with `accept-encoding: identity`. With `fetch`, a storage that compressed a response reported the compressed size.
  - `get` and `head` of these fail with the reason `SizeNotReported` where the storage answers with a whole object, or for its info, without a `Content-Length`. They reported a size of 0 before.
  - `put` and `create` of the S3 layer send a body over 5 MiB as they read it when they are given its `contentLength`: with a multipart upload in parts of 5 MiB, four at a time. With `fetch` on Node, a process that stores a file of 256 MiB takes about 350 MiB of memory in place of 1.3 GiB, and one of 1 GiB about as much. A body over 48.8 GiB has larger parts, as S3 takes 10,000 at most, and one over 5 TiB fails with the reason `UnsupportedBodySize` before anything is sent. The object is there in one step once every part is. A body that fails as it is read ends the call at once, whatever the storage does with the parts on their way, and leaves the object as it was. While four parts are on their way the layer does not read on, so it learns of a failure after them once one is answered. The layer then asks the storage to drop the parts and waits for that for at most 10 seconds. On AWS, the credentials need `s3:AbortMultipartUpload`. Parts can stay where that fails, or where the process or the call ends too early for it, so a lifecycle rule should abort incomplete multipart uploads. Where the answer to the last request is lost, the object may be stored or not. Shorter bodies and those of unknown length are still collected and sent as one request.
  - `create` can fail with the new `AssetBucket.WriteConflict`, with the status 409: another request changed the key meanwhile, and the storage does not say whether it holds an object. S3 answers so where the key was deleted during the write. Call it again with a new body then. `create` of a `Store` for `AssetBucket.make` can fail with it too.
  - `put` of an asset with a `contentLength` fails with `Asset.ContentLengthMismatch` for a body that is longer. It failed with `Asset.TooLarge` where one chunk went over `maxSize` too.
  - The S3 layer reads its credentials, region and endpoint once for each request, and not for each operation, which can take several.
  - `get` of a bucket and of an asset takes a byte `range` and returns that part, with its `range` and the size of the whole object in `info`. All stores read the part alone, except alchemy's `ReadWriteBucketHttp`, which reads the object up to the end of the part. A range that has no byte of the object fails with `AssetBucket.RangeNotSatisfiable`, with the status 416 and the object's size. A bucket that answers with another part than it was asked for, with one that nobody asked for or without naming the part fails with the reason `UnexpectedRange`, and an asset checks this for every bucket. `AssetBucket.parseRange` reads a `Range` header. The routes of `delivery/local` and `signing/local` answer one with 206 or 416.
  - `get` of a `Store` for `AssetBucket.make` is given the range as its second argument. One that ignores it works as before: `make` cuts the part from the whole.
  - `S3Assets.bucketUrl` gives the address of a bucket, and `S3Assets.virtualHostedSigner` puts the bucket in the host of requests an app makes with the S3 client of `@distilled.cloud/aws` itself, such as those for CORS rules.
  - `head` of a bucket over alchemy's `ReadWriteBucketHttp` closes the answer of the storage. That client asks for the whole object and left it open, which held a connection.
  - `AssetBucketContract` checks a body of a known length over 5 MiB and byte ranges.

## 0.1.0-alpha.7

### Minor Changes

- a170e6e: Reaches S3 stores that need the bucket in the host, keeps object keys out of errors, spans and logs, and adds an atomic `create`.

  - `S3Assets.layer` and `S3Assets.signing` require `addressing`: `"virtual-hosted"` puts the bucket in the host, as Tigris needs for newer buckets, and `"path"` puts it in the path. Requests and signed URLs are signed for the host they are sent to. A bucket name that cannot be addressed so fails every call with the reason `UnaddressableBucket`, on AWS too. A name with dots needs `path` over https. An endpoint is an `http` or `https` URL without credentials, a query or a fragment, whose path is written as it resolves, with two hexadecimal digits after each `%`. Another one, an empty one included, fails with `InvalidEndpoint`. Requests go to AWS only without an `Endpoint` or with one that resolves to `undefined`.
  - `S3Assets.signing` signs for the `Region` service where one is provided, as the S3 layer does. Both read the endpoint, region and credentials once for each operation. A region that is empty or has other characters than letters, digits, `-` and `_` fails with `InvalidRegion`. A `Signer` that answers with a URL of another origin or path than it was given, or one with credentials or a fragment, fails the call with `UnexpectedUrl`. `S3Assets.r2Endpoint` throws for an account id that is empty or has other characters than letters and digits.
  - The S3 layer takes only the services its client reads when it is built. Calls keep their caller's span, logger and other services, and a caller's endpoint or credentials for another store do not reach the bucket.
  - The buckets and signers of this package, and those made with `AssetBucket.make` and `AssetSigning.make`, keep keys, URLs and file paths out of the errors, spans, logs and error reports of their operations. This includes the defects of finalizers and of interrupted operations, the body `get` returned while it is opened, read and closed, and what their clients record through the caller's tracer, loggers and error reporters. The README lists what it cannot cover, such as a `Signer` that calls `console.log`. `AssetBucketError` has `reason` and an optional `status` in place of `key` and `cause`. The reason is made of documented error names and codes only. `UnexpectedContentType` has only `asset`. Each operation of every adapter is one `AssetBucket.<operation>` span.
  - `AssetBucket.make` and `AssetSigning.make` build an implementation of `Bucket` or `Signing` with these errors and spans. What a body given to `put` or `create` and its finalizers fail or die with reaches the caller unchanged. As in Effect, a failure is a defect where a finalizer dies too.
  - Every bucket, signer and `Delivery` takes the same stored keys: segments separated by `/` that are not empty, `.` or `..`, without half of a surrogate pair and of at most 1024 bytes in UTF-8. Another key, such as `/a`, `a//b` or `folder/`, fails with `UnaddressableKey`, and `url` of `Delivery` throws for it. `AssetBucketContract` and `AssetSigningContract` check this.
  - `signing/local`, `delivery/local` and `AssetDelivery.layer` take a `baseUrl` that is an `http` or `https` URL or a path that starts with one slash, and ignore slashes at its end. Its path is written as it resolves. They throw for another one, such as `//cdn.example.com`, one with another scheme, one with doubled slashes, characters that are not encoded or a `%` without two hexadecimal digits, and an empty one.
  - An empty `secret` of `signing/local`, `directory` of `filesystem` or `cacheControl` of an asset throws.
  - The HTTP logger and tracer record requests to the routes of `signing/local` and `delivery/local` with `REDACTED` in place of the key.
  - Errors that answer a client with a 4xx status set `[ErrorReporter.ignore]`, so they are not reported as faults.
  - `Bucket` has `create`, which stores an object only where there is none and otherwise fails with `AssetBucket.ObjectExists`. Implementations of `Bucket` must add it, and `AssetBucketContract` checks it. On R2 it needs the Worker binding.
  - Of two uploads racing to a key through `signing/local`, one is stored and the other is answered with 412. Both were answered with 200. A body of another length than signed is answered with 400. A URL signed for `GET` no longer serves `HEAD`, as with S3.
  - Reads enforce `maxSize`: `head`, `get` and the body `get` returns fail with `Asset.UnexpectedSize`. `get` closes the body of an object it refuses. `AssetSigning.confirm` refuses an object over `maxSize` or of a type the asset does not accept, and returns the stored `cacheControl`.

## 0.1.0-alpha.6

### Minor Changes

- e3a0a2f: Requires Effect 4.2.2 or later, alchemy and `@alchemy.run/cloudflare` 2.0.0-beta.88 and `@distilled.cloud/aws` 1.0.0-rc.25. That alchemy release still installs its own rc.23 of the `@distilled.cloud` clients, whose `effect` peer stops at 4.1, so a package manager with strict peers needs an exception for them.

## 0.1.0-alpha.5

### Patch Changes

- afef502: Requires Effect 4.2.0 or later: the `effect` peer range is now `^4.2.0`.

## 0.1.0-alpha.4

### Minor Changes

- e0a1733: Requires alchemy and `@alchemy.run/cloudflare` 2.0.0-beta.87 and `@distilled.cloud/aws` 1.0.0-rc.20. That alchemy release requires Effect 4.1.4 or later, so `@kutur-kit/assets/alchemy/r2` does too.

## 0.1.0-alpha.3

### Patch Changes

- e6b2d2b: Imports Effect modules by subpath, so unbundled runs and esbuild bundles load only the modules the package uses.

## 0.1.0-alpha.2

### Patch Changes

- cc08b1e: The filesystem bucket names body files with the app's `SecureRandom` service when it provides one, else Web Crypto.

## 0.1.0-alpha.1

### Minor Changes

- 829c058: Requires Effect 4.1, alchemy 2.0.0-beta.85 and `@alchemy.run/cloudflare`, where alchemy's Cloudflare resources moved. `@kutur-kit/assets/alchemy/r2` takes buckets declared with `@alchemy.run/cloudflare`.

## 0.1.0-alpha.0

### Minor Changes

- 6df47e3: First alpha release.
