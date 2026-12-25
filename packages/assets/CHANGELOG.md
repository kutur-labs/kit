# @kutur-kit/assets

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
