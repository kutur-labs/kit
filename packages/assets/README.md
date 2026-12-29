# @kutur-kit/assets

Typed file storage for Effect. An asset declares its bucket, its keys, the content types it accepts and its maximum size. Storage is a Layer per bucket: memory, a directory, S3-compatible storage or an R2 bucket through [alchemy](https://alchemy.run). Clients can upload and download through signed URLs, and objects of public buckets get URLs under a CDN or public domain.

Tested with Effect 4.2.2.

```sh
pnpm add @kutur-kit/assets effect
```

## Assets

A bucket is a service. Its id names it in errors; the physical bucket is chosen by the Layer that provides it:

```ts
import { Asset, AssetBucket } from "@kutur-kit/assets";

export class Avatars extends AssetBucket.Service<Avatars>()("avatars") {}

export const Avatar = Asset.make("avatar", {
  bucket: Avatars,
  key: AvatarId,
  contentTypes: ["image/png", "image/jpeg", "image/webp"],
  maxSize: "2 MiB",
  cacheControl: "public, max-age=31536000, immutable",
});
```

| Option         | Meaning                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `bucket`       | The bucket service.                                                                                                      |
| `key`          | A schema from the keys callers pass, such as a branded id, to a string. `Asset.Key` by default.                          |
| `contentTypes` | Accepted media types, lowercase and without parameters. Required: there is no default.                                   |
| `maxSize`      | A number of bytes or a string such as `"50 MiB"`.                                                                        |
| `cacheControl` | The `Cache-Control` objects are stored and served with. `no-cache` by default, and not empty. CDN rules can override it. |

Objects are stored under `<id>/<key>`, so several assets can share a bucket. Keys are checked before any request. Each segment uses S3's safe characters (letters, digits and `! - _ . ' ( )`), is not `.` or `..` and has at most 255 characters. A key has at most 1024 characters.

```ts
const program = Effect.gen(function* () {
  const info = yield* Avatar.put(avatarId, body, { contentType: "image/png", contentLength });
  const object = yield* Avatar.get(avatarId); // Option of { info, body }

  yield* Avatar.delete(avatarId);
});
```

`put` streams the body and fails with `Asset.ContentLengthMismatch` when it differs from the declared length. Without one, it fails with `Asset.TooLarge` as soon as the body exceeds `maxSize`. A declared length over `maxSize` fails with `Asset.TooLarge`, and a content type the asset does not accept with `Asset.UnsupportedContentType`, both before the body is read. A failed body leaves the previous object in place. `Asset.ContentType` and `Asset.Key` decode untrusted request values, such as headers and path parameters, to the types the asset accepts.

`get` and `head` fail for an object the asset does not accept, such as one written by other code: with `Asset.UnexpectedContentType` for its type and with `Asset.UnexpectedSize` for one over `maxSize`. `get` closes the body of such an object, and you should read the body of every other one, as it can hold a connection.

The body of an object has the size in its `info`, or reading it fails: one that ends early, or goes on, fails with an `AssetBucketError` whose reason is `UnexpectedBodySize`. This holds for any bucket read through an asset, and for the buckets of this package and those made with `AssetBucket.make` read by themselves. The bytes before the failure have been passed on by then, so act on a file only once its body has ended.

A connection that closes in the middle of a body is the same failure with `fetch` on Node, undici and `node:http`. Another runtime can report it in its own way, which fails the body too, with the names of that failure as the reason. So does everything else that ends a body, such as a timeout.

`put` and `create` of these buckets fail with the same reason when the body differs from its `contentLength`, and leave the object as it was. `put` of an asset fails with `Asset.ContentLengthMismatch` first.

### Parts of an object

`get` of an asset and of a bucket takes a byte range. Every store reads that part alone, except `ReadWriteBucketHttp` of alchemy, which has no ranges and reads the object up to the end of the part:

```ts
const program = Effect.gen(function* () {
  const range = AssetBucket.parseRange(request.headers["range"]);
  // Option of { info, body, range }. `range` is the part as { offset, length } in
  // bytes, and undefined for the whole film. `info.size` is that of the whole.
  const film = yield* Film.get(filmId, { range });
});
```

- A range is `{ offset }`, `{ offset, length }` or `{ suffix }` for the last bytes. A part that goes past the end of the object ends there.
- A range that has no byte of the object fails with `AssetBucket.RangeNotSatisfiable`, whose `size` is that of the object. Only a call that is given a range can fail with it.
- The body fails with the reason `UnexpectedBodySize` unless it has the length of the part.
- The call fails with the reason `UnexpectedRange` where the storage answers with another part than it was asked for, or with one it does not name, such as a 206 without a `Content-Range`. So does a read without a range that is answered with a part, and one of an object that was replaced while the storage refused its range. A storage may ignore the range and answer with the whole and its [size](#sizes): the part is cut from it then. An asset checks this for a bucket your app provides too, and gives no more bytes than its `maxSize`.
- A part is not checked against a version of the object. Two parts of a key that was replaced in between are of two objects, so give an object a new key when its content changes.

`AssetBucket.parseRange` reads a `Range` header. It returns undefined without one and for one that a server ignores: malformed, in another unit or for several ranges. It reads a number over `Number.MAX_SAFE_INTEGER` as that one, as no object is so large: an offset fails with `RangeNotSatisfiable`, and a part ends with the object. A server answers a part with 206 and `Content-Range: bytes <offset>-<offset + length - 1>/<info.size>`.

## Listing keys

`AssetBucket.keys` is a stream of the keys of a bucket, such as to compare them with a table of files:

```ts
const program = AssetBucket.keys(Uploads, { prefix: "invoice/" }).pipe(
  Stream.runForEach((key) => check(key)),
);
```

It asks for a page at a time. `list` of a bucket gives one page, for a job that goes on later or in another process:

```ts
const program = Effect.gen(function* () {
  const uploads = yield* Uploads;
  // `next` is an Option of the key to go on after, and None at the end.
  const { keys, next } = yield* uploads.list({ prefix: "invoice/", after, limit: 100 });
});
```

- `prefix` is any start of a key. `after` is any text, and need not be a key that is there. Both have at most 1024 bytes in UTF-8.
- `limit` is 1000 by default, which is the most it can be. A page can have fewer keys and still be followed by others, so only `next` tells.
- Keys come in the order of their bytes in UTF-8, `AssetBucket.keyOrder`. `<` and PostgreSQL's default collations have another. `COLLATE "C"` has the same.
- The keys are the stored ones, with the name of the asset first. Keys of other code are there too, also those that this package [does not take](#keys-and-addresses) and that `delete` refuses.

A page tells of the keys after `after` up to its last one, or of all after `after` where `next` is None. An object under one of those keys that was there before the call, and is not deleted during it, is in the page. This needs a storage that lists what it has stored, as S3 and R2 do. So a key that a page lacks proves little by itself:

- A page with a `next` says nothing of the keys past its last one. They can be in the pages that follow.
- An object that is stored or deleted during a call can be in the page or not.
- Pages are of different moments. An object that is stored behind the place the listing has reached is in none of them, and a key of an earlier page can be of an object that is deleted by now.

Before you act on a missing key, such as by deleting its row, ask `head` for it, and make sure that nothing stores the object in the meantime.

Where the answer of the storage does not show as much as this, the call fails, with one of these reasons:

| Reason              | The answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `IncompleteListing` | Was cut, has an object without a key, does not say whether or where it goes on, or has something this package does not know. From S3, also one with no count or another than of its keys. From R2, also one with half a surrogate pair in a key or a cursor. From the API of R2, also one that is not UTF-8, has more keys than it says an answer can have, or says that it can have none. The clients of S3 and R2 accept such an answer, often as a shorter list. One over the API of R2 that says neither whether nor where it goes on can be the last, see below. |
| `UnexpectedListing` | Is about another bucket, prefix or place, or has keys that were not asked for. A storage that repeats the key a listing begins after as a token needs `repeatsStartAfterAsToken`.                                                                                                                                                                                                                                                                                                                                                                                     |
| `UnorderedListing`  | Has its keys in no order or in another, so the next page could leave some out. Directory buckets of AWS do that. `alchemy/r2` sorts them, and fails so only where R2 names a key of the page twice. It does not tell of one that is named twice before `after` or past the page.                                                                                                                                                                                                                                                                                      |

Cloudflare does not document that R2 sorts by the bytes of a key, and [one bucket was measured](https://github.com/varveio/swath/pull/703) that has `IMG_0000000.jpg` after `IMG_0000000.jpg.orig`. So for each page, `alchemy/r2` reads all keys under the `prefix`, up to 1000 a request, sorts them and keeps those of the page. A page of a prefix with 50,000 keys takes at least 50 requests, and `AssetBucket.keys` over all of them at least 2,500 with the default `limit`. It takes more where R2 answers with fewer than 1000 keys and goes on. Workers limit the requests of one invocation, and a call over the limit fails. List under a narrow `prefix`, with a `limit` of 1000.

Over the API of R2, which `ReadWriteBucketHttp` of alchemy uses, the `result_info` of an answer says with `is_truncated` whether a listing goes on, and with a cursor where. Cloudflare documents each of these as optional. An answer with `is_truncated: false`, and with no cursor or an empty one, is the last. One without `is_truncated`, and with no cursor or an empty one, is the last if it has fewer keys than it can have, which is 1000, or its `per_page` if that is less. An answer that R2 cut below that number without saying so would still end the listing early, without an error. One that has a cursor that is not empty and no `is_truncated: true` is refused with `IncompleteListing`.

With as many keys as it can have, an answer that does not say whether it goes on could be cut or be the last. So `list` makes one more request, with `start_after` set to the last key of that answer. The listing ends if R2 has no key there, or only others that the answer before has, each of them once. If R2 has a key there that the answer before lacks, `list` fails with `IncompleteListing`, also where that key was stored between the two requests. It also does so if R2 gives back the key in `start_after` or any key twice, says that it goes on, or gives as many keys as it can and does not say that it ends. As in every answer, more keys than its own `per_page` fail first, with `IncompleteListing`. Otherwise more than 1000 keys, or one outside the `prefix`, fail with `UnexpectedListing`. An answer that R2 cuts at its full size without saying so is noticed only if `start_after` reaches the keys it lacks, and else ends the listing early without an error. R2 was not seen to cut an answer silently.

The second request is made where the keys under a `prefix` fill the last answer, such as 1000 or 2000 of them, and is one request more for each page. An answer that says it is the last needs none, and neither does a listing over the binding of a Worker, whose answers always say whether they go on.

This was measured on one bucket on 2026-12-29. For exactly 1000 keys, R2 answered with all of them and no `result_info`, and with no key for `start_after`. For 1001, it answered with 1000 keys, `is_truncated: true` and a cursor, and `start_after` gave the one that was missing. The keys were of one length and in ASCII. How this API orders keys that are not in NFC, or a key and longer ones that begin with it, was not measured.

[Another project measured such keys](https://github.com/varveio/swath/pull/703) on one bucket over the S3 API of R2. There, `start-after` gives back keys that were listed before its key, such as `IMG_0000000.jpg.orig` after `IMG_0000000.jpg`. `list` takes these for listed if the last answer has them. It does not compare with earlier answers, as it does not keep their keys. So `list` can fail with `IncompleteListing` although no key is missing, wherever `start_after` on a full last answer gives back keys of an earlier answer, or as many as fill an answer. That can be so where the last key is the start of 1000 others or more, or is not in NFC and has keys of an earlier answer between its bytes and its NFC form. Fewer than 1000 such keys are enough where R2 puts fewer in an answer. List under a narrower `prefix` there.

The memory layer sorts its keys for each page. The filesystem layer also reads the record of every object, which is enough for development.

## Errors

| Error                             | Status | Reported |
| --------------------------------- | ------ | -------- |
| `Asset.InvalidKey`                | 400    | No       |
| `Asset.ContentLengthMismatch`     | 400    | No       |
| `Asset.TooLarge`                  | 413    | No       |
| `Asset.UnsupportedContentType`    | 415    | No       |
| `AssetSigning.UploadNotConfirmed` | 409    | No       |
| `AssetBucket.WriteConflict`       | 409    | No       |
| `AssetBucket.ObjectExists`        | 412    | No       |
| `AssetBucket.RangeNotSatisfiable` | 416    | No       |
| `Asset.UnexpectedContentType`     | None   | Yes      |
| `Asset.UnexpectedSize`            | None   | Yes      |
| `AssetBucket.AssetBucketError`    | None   | Yes      |

The status is the error's `httpApiStatus`. Errors with one answer a client, so they carry `ErrorReporter.ignore`, as Effect's own errors below 500 do.

Keys can identify private objects, so an operation of a bucket or signer keeps its key, URLs and file paths out of its errors, spans, logs and error reports. [Private keys](#private-keys) says what that covers and what it cannot. `AssetBucketError` has:

- `operation` and `bucket`: the bucket's id, or its name in the storage for `S3Assets.request` and `S3Assets.abortUnfinished`.
- `reason`, the one name that tells most of what failed, such as `NoSuchBucket`, `RedirectRefused` or `ECONNREFUSED`. It is an `AssetBucket.Reason`, a closed list, and `Unknown` for an error with no known name.
- `names`, every name of what failed, outermost first, such as `["HttpClientError", "TransportError", "TypeError", "ECONNREFUSED"]`. The reason is the last of them, except that `TypeError` and the other errors of JavaScript itself are passed over where there is another. Look here for what was around the cause, such as `TransportError` for any lost connection.
- `status`, the HTTP status, when the client reports it.

The names are error tags, error names and codes that Effect, the platform, the clients, S3 or R2 document, and nothing a storage or signer wrote itself. A code that is not listed is left out.

```ts
Effect.catchTag("AssetBucketError", (error) =>
  error.reason === "NoSuchBucket" ? createBucket : Effect.fail(error),
);
```

`AssetBucketError` gives an `ErrorReporter` its `operation`, `bucket`, `reason` and `status` as attributes, and `Asset.UnexpectedContentType` and `Asset.UnexpectedSize` their fields.

The original error is dropped, since its message and fields can hold the key. A defect is replaced the same way and stays a defect. The S3 client turns exceptions in its `HttpClient` and `Signer` into failures itself, with the reason `SdkError`. Log the id your app knows the object by where you handle a failure.

Each operation of a bucket is one span, `AssetBucket.<operation>`, and each signature is an `AssetBucket.sign` span, with the bucket's id and without the key. So are `S3Assets.request` and `S3Assets.abortUnfinished`, however many requests they send. The body you pass to `put` or `create` runs with your tracer and loggers, and what it and its finalizers fail or die with reaches you unchanged. As in Effect, a failure is a defect where a finalizer dies too.

### Private keys

Covered are the buckets and signers of this package and those made with `AssetBucket.make` and `AssetSigning.make`:

- Every failure and defect of an operation, those of finalizers and of interrupted operations included. This holds for `S3Assets.request` and `S3Assets.abortUnfinished` too.
- The same while a body `get` returned is opened, read and closed, however its reader ends, and while a body or an answer that `S3Assets.request` returned is read.
- Everything the storage client, `HttpClient`, `Signer`, credential provider, file system or your own store traces, logs or reports through Effect meanwhile. None of it is recorded, the SDK's `TelemetryDebug` included.
- What Effect's HTTP logger and tracer record of requests that reach the routes of `delivery/local` and `signing/local`.

Not covered, as this package cannot see it or it is yours:

- What code records without Effect, in a runtime of its own or with loggers or a tracer that it provides itself: a `Signer`, `HttpClient` or store that calls `console.log`, or instrumentation of `fetch`.
- A `Bucket`, `Signing` or `Delivery` provided without `make` or the layers of this package.
- Effect metrics that a client updates. They are passed on, with their attributes.
- The names of the spans a client had open when an operation is interrupted. Effect keeps them in the annotations of the interruption, which `Cause.pretty` and its loggers leave out. The S3 and R2 clients name no key in a span.
- What you give and get back: a span of yours around `presignGet` or `AssetDelivery.url` ends with a result that holds the URL, and a body you pass to `put` fails with your own error.
- The message of an asset's key schema, which `Asset.InvalidKey` passes on. Leave the value out of messages you write there.
- The access logs of the storage and of proxies in front of it.

## Storage

| Module                         | Backs a bucket with                                             |
| ------------------------------ | --------------------------------------------------------------- |
| `@kutur-kit/assets/memory`     | Memory, for tests.                                              |
| `@kutur-kit/assets/filesystem` | Files in a `directory`, for development. An empty one throws.   |
| `@kutur-kit/assets/s3`         | S3 or a store with its API, such as R2 or RustFS.               |
| `@kutur-kit/assets/alchemy/r2` | An R2 bucket declared with alchemy, through its Worker binding. |

```ts
import * as S3Assets from "@kutur-kit/assets/s3";

export const AvatarsLive = S3Assets.layer(Avatars, {
  bucket: "avatars",
  addressing: "virtual-hosted",
});
```

`addressing` says where requests name the bucket. It is required, since a store that expects the other style reports something else, such as a missing bucket:

| `addressing`       | Address                           | Use for                                                                              |
| ------------------ | --------------------------------- | ------------------------------------------------------------------------------------ |
| `"virtual-hosted"` | `https://avatars.example.com/key` | AWS, which recommends it, and stores that need it for newer buckets, such as Tigris. |
| `"path"`           | `https://example.com/avatars/key` | R2, and servers reached by one host name or an IP address, such as a local one.      |

A bucket that cannot be addressed so fails every call with the reason `UnaddressableBucket`, on AWS, under an `Endpoint` and when signing alike:

- `virtual-hosted` needs a name of lowercase letters, digits and hyphens, and an endpoint with a host name. A name with dots works over `http` only: over `https`, a wildcard certificate such as AWS's does not cover it. Use `path` for these.
- `path` takes the names S3 allows, those of older buckets with capitals and underscores included.

`repeatsStartAfterAsToken` of `S3Assets.layer` is for a storage that answers a [listing](#listing-keys) after a key with that key as its `ContinuationToken`, though none was sent. Tigris does, as recorded on 2026-12-27:

```ts
export const AvatarsLive = S3Assets.layer(Avatars, {
  bucket: "avatars",
  addressing: "virtual-hosted",
  repeatsStartAfterAsToken: true,
});
```

It is `false` by default: an answer that names a token is about another request, and fails with the reason `UnexpectedListing`. So `list` with `after`, and every page of `AssetBucket.keys` past the first, fail on such a storage without the option. With it, the token can be left out, be empty or be the key the listing was asked to begin after, in an answer that also names that key as `StartAfter`. Any other is refused. Only `true` turns it on, and no text such as `"false"`.

Leave it out for a storage with opaque tokens, where a token can have the text of a key and stand for another place. RustFS names the place after the key `x` with the token `eA==`, which can be a key too. In a bucket of `eA==`, `x` and `y`, asked with that token and with `start-after=eA==` at once, it goes by the token, answers `y` alone and names both. With the option, that answer given for the keys after `eA==`, such as by a cache, is accepted, and `x` is missing without an error. Its answer to the token alone names no `StartAfter` and is refused.

For what this package has no operation for, such as the CORS and lifecycle rules of a bucket, `S3Assets.request` runs a request of the S3 client of `@distilled.cloud/aws` as the layer runs its own:

```ts
import * as S3 from "@distilled.cloud/aws/s3";

const ask = S3Assets.request({ bucket: "avatars", addressing: "virtual-hosted" });

const rules = S3.getBucketCors({ Bucket: "avatars" }).pipe(
  Effect.map(({ CORSRules = [] }) => CORSRules),
  // Before `ask`, which leaves an `AssetBucketError` alone.
  Effect.catchTag("NoSuchCORSConfiguration", () => Effect.succeed([])),
  ask,
);
```

It needs the services of the layer, and no others: the bucket is where `addressing` says, no [redirect](#redirects) is followed, and no [key](#private-keys) is in its errors and spans. What you pass it can be several requests. All have to be for this bucket: one for another fails with the reason `UnexpectedUrl`, as does one for none. Handle the errors of the S3 client in it, and log outside of it: what it logs is not recorded.

A `getObject` there has none of the checks of `get`. You can read its body after the request, and what the body fails with then names no key either: it is an `HttpClientError` without the address and the headers, whose cause is an `AssetBucketError` that says why. An `HttpClientResponse` from there has no web `Response` behind it, which would have both: `HttpClientResponse.toWeb` gives `Option.none()`, as for a client without `fetch`. Make a `Response` over its `stream` where you need one.

Two helpers are for code that sends requests itself:

- `S3Assets.bucketUrl({ endpoint, bucket, addressing })` is the address of a bucket, without a slash at its end. It throws where a call would fail with `InvalidEndpoint` or `UnaddressableBucket`.
- `S3Assets.virtualHostedSigner({ endpoint })` is a `Signer` for `@distilled.cloud/aws`, whose S3 client names the bucket in the path under an `Endpoint` and has no option for the host. Provide it to a library that calls that client, such as alchemy. It puts the bucket of each request to the endpoint in the host and signs the request with the client's own `Credentials`. Requests to other addresses, and those that name no bucket, are signed as they are. A signer sees no answer, so what this page says of redirects and private keys does not hold for these requests. Use `S3Assets.request` for your own.

The S3 layer needs `Credentials` from `@distilled.cloud/aws` and an `HttpClient`, and an `Endpoint` for stores other than AWS: its `http` or `https` [address](#keys-and-addresses) without the bucket. Another one fails every call with the reason `InvalidEndpoint`. So does an empty one: only without an `Endpoint`, or with one that resolves to `undefined`, do requests go to AWS. For R2, `S3Assets.r2Endpoint(accountId)` gives the endpoint; sign requests for the region `auto`. It throws for an account id that is empty or has other characters than letters and digits.

The layer also takes `Region`, `Retry` and `Signer` from `@distilled.cloud/aws` where they are provided, and `S3Assets.signing` takes `Region` and `Signer`. Requests and signed URLs are signed for the `Region`, or for the credentials' region without one. A region that is empty or has other characters than letters, digits, `-` and `_` fails every call with the reason `InvalidRegion`. The endpoint, region and credentials are read once for each request, so one that changes never gives a request two of them.

These services are taken when the layer is built and nothing else is, so calls run with their caller's other services, and a caller's credentials or endpoint for another store do not reach the bucket.

### Sizes

The size in the `info` of an object is the one the storage reports. The S3 layer needs a `Content-Length` with every whole object and every answer to `HEAD`, with `0` for an empty object, and a part with a `Content-Range` that names the size of the object. S3 and RustFS send them, but a proxy in front of a storage can leave them out, such as where it sends objects chunked or compressed. A whole object without a length fails the call with the reason `SizeNotReported`. The same holds for alchemy's `ReadWriteBucketHttp`. Both ask for objects as they are stored, and not compressed on the way.

### Large bodies

The S3 layer sends a body over 5 MiB as it reads it when `contentLength` is given to `put` or `create`. It stores it with a multipart upload, in parts of 5 MiB, and sends four at a time. On Node, storing 256 MiB and 1 GiB from a file or a response both added between 110 and 250 MiB to the memory of the process, more with `fetch` than with undici. A body that makes its chunks faster than the runtime frees them adds more. Any `HttpClient` can send the parts, and the S3 client sends one again that failed on its way.

S3 takes 10,000 parts at most, so those of a body over 48.8 GiB are larger: a ten-thousandth of its length. The layer holds four parts while they are sent and the one it reads next, besides what the `HttpClient` copies. The largest body it takes is 5 TiB, in parts of 525 MiB. A longer `contentLength`, or one the runtime has no memory for the first part of, fails with the reason `UnsupportedBodySize` before the body is read or a request is sent. The memory for each further part is taken when the body reaches it. Where there is none, the upload ends with the same reason, as any that fails: the object is left as it was, and the storage is asked to drop the parts. A storage can have a lower limit, such as 4.995 TiB for R2.

- The object is there in one step, once every part is. A body that fails, and a call that fails or is interrupted before its last request, leave the object as it was.
- A body that fails as it is read ends the call at once, and the call fails with that. The parts on their way are interrupted, whatever the storage would have answered. While four parts are on their way the layer does not read on, so it learns of a failure after them once one is answered.
- The last request joins the parts. Where the call is interrupted during it or its answer is lost, the storage may have stored the object or not. The same is true of the reason `CompletionNotConfirmed`, for an answer that does not say so. Read the object to find out.
- After a failure or an interruption, the layer asks the storage to drop the parts and waits for that for at most 10 seconds. A failure of that is not reported. Parts stay, and cost money, where the storage refuses or does not answer in time, where it still stores one that was on its way, where the process ends, and where the upload was started but its id did not arrive, such as for a call interrupted during its first request. See [Unfinished uploads](#unfinished-uploads).
- The credentials need `s3:AbortMultipartUpload` on AWS besides `s3:PutObject`.
- `create` needs a storage that honors `If-None-Match` when a multipart upload completes, as AWS, R2 and RustFS do. One that ignores it replaces the object.

Other bodies are collected first and sent as one request: those of at most 5 MiB, so a failing one sends nothing, and those of unknown length, which are limited by memory.

### Unfinished uploads

The parts of an upload that never ended have no key and cost money until they are dropped. AWS and R2 drop them with a lifecycle rule, `AbortIncompleteMultipartUpload`, which R2 has by default. Tigris has no such rule, and asks its users to [list and abort](https://www.tigrisdata.com/docs/objects/multipart-uploads/) them. Run this from time to time there, such as once a day:

```ts
// How many uploads it dropped.
const dropped = S3Assets.abortUnfinished({
  bucket: "avatars",
  addressing: "virtual-hosted",
  olderThan: "1 day",
});
```

It needs the services of the S3 layer. It goes through the uploads of the bucket a page at a time, or through those under a `prefix`, and drops each that began longer ago than `olderThan`. Choose a time that is longer than any upload takes: one that is still on its way fails with `NoSuchUpload` then. The age is compared with the clock of the process, and `olderThan` has no default. It throws for a time that is not longer than zero or has no end.

- It drops up to four uploads at a time, and ends with an `AssetBucketError` at the first that the storage does not drop. The others on their way then are interrupted, and each can be dropped or not. No more are asked for.
- Nothing of a page is dropped unless the whole page is in order. It ends with one of the reasons of a [listing](#listing-keys) otherwise, and the uploads of the pages before are dropped, except for those still on their way then:
  - `IncompleteListing` for a page that does not show that it is whole, has an upload without a date that is in the calendar, has an upload twice or one of a page before, has a `MaxUploads` below the number of its uploads or one that is no positive number (an empty one counts as left out), or goes on without an upload or to a place where the list was before. An upload that is listed twice can have two dates, and only one of them is old.
  - `UnexpectedListing` for a page of another bucket or prefix, or one that begins after another place than it was asked for.
  - `UnorderedListing` for keys that go back, as in directory buckets of AWS.
- Uploads to keys this package [does not take](#keys-and-addresses) stay, as other code made them.
- The credentials need `s3:ListBucketMultipartUploads` and `s3:AbortMultipartUpload` on AWS.

### Redirects

No layer of this package follows a redirect, since one can take a file to another host. A call the storage answers with one fails with the reason `RedirectRefused` and the status, and nothing is sent to the new address. The request is not tried again, whatever a `Retry` of your app says. It still decides on other failures. A redirect is any status from 300 to 399 except 304, also one without a `Location`: S3 answers 301 without one where the bucket is in another region than the request is for. This covers the S3 layer, `S3Assets.request`, `S3Assets.abortUnfinished` and the requests of alchemy's `ReadWriteBucketHttp`.

The S3 layer tells `fetch` not to follow redirects, whatever `RequestInit` your app sets, and hands none on to the S3 client. For other fetch options, provide a `FetchHttpClient.RequestInit` to the layer, beside the `HttpClient`. One that is given only to `FetchHttpClient.layer`, or by a caller, is not used.

An `HttpClient` that follows redirects itself cannot be stopped by the layer. Do not provide one with `HttpClient.followRedirects`, an undici dispatcher with the `redirect` interceptor or a `Fetch` that ignores `redirect: "manual"`. Nor can one that sends a redirected request again itself, such as with `HttpClient.retry` after `HttpClient.filterStatusOk`. The clients of `effect` and `@effect/platform-node` follow none by default.

Provide one that hands on answers of every status. With `HttpClient.filterStatusOk`, a redirect is refused the same, but the layer cannot tell why the storage refused a request: `get` of a missing object fails with the status 404 in place of `Option.none()`.

### Creating objects

A bucket's `create` stores an object only where there is none, in one step: of several writers racing to a key one succeeds, and the others store nothing. They fail with one of two errors:

- `AssetBucket.ObjectExists`: the key holds an object.
- `AssetBucket.WriteConflict`: another request changed the key meanwhile, and the storage does not say whether it holds an object. AWS answers so with 409 where the key was deleted during the write. Call `create` again to find out, with a body that can be read again, as the first one has been read. The S3 client has sent a small body again itself by then, twice by default.

## Signed uploads and downloads

Large files go from the client to storage directly. `AssetSigning.Upload(asset)` decodes what a client declares, and `presignPut` signs a URL for exactly that:

```ts
import * as AssetSigning from "@kutur-kit/assets/AssetSigning";

const NewFile = Schema.Struct({ ...AssetSigning.Upload(ProjectFile).fields, name: Schema.String });

const start = (upload: typeof NewFile.Type) =>
  Effect.gen(function* () {
    // A `SignedRequest`: the client sends its method, URL and headers as given.
    return yield* AssetSigning.presignPut(ProjectFile, fileId, upload, { expiresIn: "15 minutes" });
  });

const complete = (upload: typeof NewFile.Type) =>
  Effect.gen(function* () {
    // Fails with `AssetSigning.UploadNotConfirmed` unless the object arrived as declared.
    yield* AssetSigning.confirm(ProjectFile, fileId, upload);
  });
```

A signed upload is bound to its key, content type, length and the asset's cache control, and creates an object only: storage refuses a different request, and refuses the URL with 412 once the object exists. A client can send an upload again that S3 refused with 409, as [another request](#creating-objects) changed the key meanwhile. Confirm before recording an upload as complete, since the client may never send it.

`presignGet` signs a download URL. Signing is a service per bucket:

| Module                            | Signs                                                                |
| --------------------------------- | -------------------------------------------------------------------- |
| `S3Assets.signing`                | With SigV4, for S3-compatible storage, in either `addressing`.       |
| `@kutur-kit/assets/alchemy/r2`    | With the S3 credentials alchemy binds to a Worker for an R2 bucket.  |
| `@kutur-kit/assets/signing/local` | With an HMAC, verified by its own routes, for development and tests. |

`S3Assets.signing` takes the endpoint clients reach the storage at, without the bucket:

```ts
export const AvatarsSigning = S3Assets.signing(Avatars, {
  bucket: "avatars",
  addressing: "virtual-hosted",
  endpoint: "https://t3.storage.dev",
});
```

A `Signer` that answers with a URL of another origin or path than it was given, or one with credentials or a fragment, fails the call with the reason `UnexpectedUrl`. It can encode the path in another way, but `%2F` is not a slash. The `secret` of `signing/local` must not be empty: its layer and routes throw for one.

The routes of `signing/local` store the first of several uploads racing to a key and answer the others with 412, or with 409 for a `WriteConflict` of the bucket. As with S3, a URL signed for `GET` does not serve `HEAD`, and it serves the part a `Range` header asks for.

Browsers send a CORS preflight before a signed upload. Allow `AssetSigning.uploadHeaders` for `PUT` from your app's origin in the bucket's CORS rules; `AssetsR2.corsRule(origins)` builds that rule for alchemy.

## Public delivery

`AssetDelivery.layer(bucket, { baseUrl })` maps keys to URLs under a CDN or public domain, `<baseUrl>/<key>`, and `AssetDelivery.url(asset, key)` returns one. The service's own `url` takes a stored key. `@kutur-kit/assets/delivery/local` serves a bucket from your app's server, as a public bucket would be served, with the stored cache control, `nosniff` and a sandboxing content security policy. It answers a `Range` header with the part it asks for. Objects have no `ETag` there, so a request with `If-Range` gets the whole object.

The HTTP logger and tracer record requests to the routes of `delivery/local` and `signing/local` with `REDACTED` in place of the key.

Give an object a new key when its content changes, such as a new id per upload, so it can be cached with `immutable`.

## Keys and addresses

The buckets, signers and `Delivery` of this package make a request or URL for a key with the origin of the endpoint or `baseUrl` it is under, with the bucket in front of the host for `virtual-hosted`, and with a path that ends with the whole key, percent-encoded. Keys and addresses that could not keep this are refused. Your `HttpClient` sends the request: one that changes it, or [follows a redirect itself](#redirects), can reach another address.

They take the same stored keys, and so do those made with `AssetBucket.make` and `AssetSigning.make`:

- Segments separated by `/`, none of them empty, `.` or `..`. So a key does not start or end with a slash.
- At most 1024 bytes in UTF-8, without half of a surrogate pair.

The keys of assets are all of this kind. Another key fails with the reason `UnaddressableKey` before the body is read or a request is sent, and `url` of `Delivery` throws for it. The local routes answer it with 404, or with 403 where a signature is needed.

A `baseUrl` is an `http` or `https` URL or a path that starts with one slash, such as `/files`, and `/` is the root. An `endpoint` is such a URL. Neither has credentials, a query or a fragment. Its path is written as it resolves, percent-encoded and without empty, `.` or `..` segments, with two hexadecimal digits after each `%`, and slashes at its end are ignored. Its host is used as URLs write it: in lowercase, and without the port of the scheme. `//cdn.example.com`, other schemes and an empty `baseUrl` are refused. A `baseUrl` throws when its layer or routes are made, and one for local routes also when its path has other characters than letters, digits and `- . _ ~`.

## R2 with alchemy

```ts
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as AssetsR2 from "@kutur-kit/assets/alchemy/r2";

const Uploads = Cloudflare.R2.Bucket("Uploads", {
  cors: [AssetsR2.corsRule(["https://app.example.com"])],
});

export default class Api extends Cloudflare.Worker<Api>()(
  "Api",
  { main: import.meta.url },
  Effect.gen(function* () {
    // ...
  }).pipe(
    Effect.provide(
      Layer.mergeAll(AssetsR2.layer(Avatars, Uploads), AssetsR2.signing(Avatars, Uploads)).pipe(
        Layer.provideMerge(Cloudflare.R2.ReadWriteBucketBinding),
      ),
    ),
  ),
) {}
```

`layer` stores through alchemy's `ReadWriteBucket`: provide `ReadWriteBucketBinding` in a Worker or `ReadWriteBucketHttp` elsewhere. `create` works with the binding only and fails with `ReadWriteBucketHttp`, which cannot make a write conditional. Content type and cache control are stored as the object's HTTP metadata.

## Testing

`@kutur-kit/assets/testing` has contracts for other implementations: `AssetBucketContract.cases` for a bucket and `AssetSigningContract.cases` for signing and the storage it signs for. Each case is an Effect; run it with any test runner:

```ts
import * as Memory from "@kutur-kit/assets/memory";
import { AssetBucketContract } from "@kutur-kit/assets/testing";

for (const { name, run } of AssetBucketContract.cases)
  it.effect(name, () => run.pipe(Effect.provide(Memory.layer(AssetBucketContract.ContractBucket))));
```

Make an implementation with `AssetBucket.make(bucket, store)` or `AssetSigning.make(bucket, signer)`. The store's effects can fail with anything: `make` gives them the errors and spans described in [Errors](#errors) and calls them only with [stored keys](#keys-and-addresses). A store's `create` returns `Option.none()` for a key that is taken, and `make` fails with `AssetBucket.ObjectExists`. It fails with `AssetBucket.WriteConflict` itself where the storage left that open. Its `get` is given a byte range as its second argument. It returns the part with `range`, or ignores the argument and returns the whole object, from which `make` cuts the part. Its `list` returns `{ keys, goesOn }`: at most `limit` keys in the order of `AssetBucket.keyOrder`, and whether more follow. `make` refuses another answer with the reasons in [Listing keys](#listing-keys):

```ts
import { AssetBucket } from "@kutur-kit/assets";

const layer = Layer.effect(
  Avatars,
  Effect.map(StorageClient, (client) =>
    AssetBucket.make(Avatars, {
      put: (input) => client.write(input),
      create: (input) => client.writeNew(input),
      get: (key) => client.read(key),
      head: (key) => client.stat(key),
      delete: (key) => client.remove(key),
      list: ({ prefix, after, limit }) => client.names({ prefix, after, limit }),
    }),
  ),
);
```

## Requirements

- `effect` 4.2.2 or later 4.x. The S3 module reads listings with `effect/encoding/Xml`, which Effect marks as experimental. The releases of `@distilled.cloud/aws`, `alchemy` and `@alchemy.run/cloudflare` named below accept only Effect 4.2.x, so with either module use 4.2.2 or a later 4.2.x.
- `@kutur-kit/assets/s3` needs `@distilled.cloud/aws` 1.0.0-rc.25.
- `@kutur-kit/assets/alchemy/r2` needs `alchemy` and `@alchemy.run/cloudflare` 2.0.0-beta.88 and `@distilled.cloud/aws` 1.0.0-rc.25. That alchemy release installs rc.23 of the `@distilled.cloud` clients for itself, whose `effect` peer stops at 4.1. With pnpm's `strictPeerDependencies`, add `"@distilled.cloud/*@1.0.0-rc.23>effect:peer": ~4.2.0` to `overrides`. Effect's language service reports the two versions: allow `@distilled.cloud/aws4signer`, `@distilled.cloud/core` and `@distilled.cloud/s3` in its `allowedDuplicatedPackages`.

## Limitations

- Objects that other code stored under keys this package [does not take](#keys-and-addresses), such as `folder/`, are listed and cannot be read or deleted.
- `AssetSigning.make` returns the URL a signer of your own made. Only the signers of this package keep it at the address of the key.
- The R2 layer collects a body before sending it, and the S3 layer one [of unknown length](#large-bodies), so these uploads are limited by memory. Larger files belong in signed uploads.
- `alchemy/r2` works only in code bundled by alchemy: its modules import packages that other bundlers, such as Wrangler's, cannot resolve. Its bucket operations fail if called while a Worker is constructed rather than while it handles a request.
- `AssetsR2.signing` deploys a bucket-scoped API token for the Worker, which needs a Cloudflare API token with the account permission API Tokens Write. OAuth sessions cannot create one.
- Signed URLs work until they expire, whoever holds them. Removing a user's access does not revoke URLs already handed out.
- An object that other code stored with a `Content-Encoding` cannot be read through an `HttpClient` that decodes it, as `fetch` does: its body has another size than the storage reports.
- `create` of the S3 layer reports `AssetBucket.ObjectExists` for its own object when the storage stored it but its answer was lost, as the client then sends the request again. For the same reason, storing a [large body](#large-bodies) can fail with `NoSuchUpload` once the object is stored. Compare the object, or turn retries off with a `Retry`, where that matters.
- `put` of the filesystem layer is atomic for one process only. Its `create` is atomic between processes and needs a file system with hard links.
- The HTTP logger and tracer record a request that reaches no local route with its path as sent, key included. Such requests are CORS preflights that a middleware answers, paths with malformed percent-encoding and methods Effect's router does not know, such as `PROPFIND`.
- `list` of the S3 layer needs a storage that answers with a `KeyCount` and names keys XML can hold. A page with a key that has a control character fails.
- `list` of the S3 layer does not support R2, which can sort by something else than the bytes of a key. It can fail there with `UnorderedListing` or `UnexpectedListing`, or leave out keys without an error, such as those after a key that is not in Unicode NFC. Use `alchemy/r2`.
- R2 [normalizes keys to NFC](https://developers.cloudflare.com/r2/reference/unicode-interoperability/) by default, so two keys that differ only in that are one object there. A listing has such a key as it was last uploaded. `list` goes by the bytes of the `prefix`, so a key in the other spelling is not in the page, although R2 has it under that prefix: `prefix: "\u00e9"` leaves out `e\u0301x`. A `prefix` that ends between a letter and its combining mark can miss the key. Neither happens where keys and prefixes are in NFC before you use them.
- The S3 layer is tested against RustFS, and `alchemy/r2` against R2. No test runs the S3 layer against AWS or R2. For Tigris, the listings of keys, with [`repeatsStartAfterAsToken`](#storage), and of unfinished uploads are verified with answers recorded on 2026-12-27, and nothing else is.
- On AWS, `s3` addresses general purpose buckets by name. It has no support for directory buckets and access point ARNs.
- A changed `cacheControl` applies to new objects; stored objects keep theirs.
