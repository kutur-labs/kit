---
"@kutur-kit/assets": minor
---

Lists the keys of a bucket, drops unfinished uploads, runs requests of your app as its own and names why a request failed in one closed word.

- `Bucket` has `list`: a page of at most 1000 keys, with a `prefix`, after a key and in the order of their bytes, on every store. `AssetBucket.keys` is a stream of all pages. An answer of a storage that was cut, lacks a key or its count, does not say whether and where it goes on, is about something else or has no order fails with the new reasons `IncompleteListing`, `UnexpectedListing` and `UnorderedListing`, so a key that is not in a page was not in the bucket. `AssetBucket.keyOrder` is that order. Implementations of `Bucket` and `Store` must add `list`, and `AssetBucketContract` checks it.
- `S3Assets.abortUnfinished({ bucket, addressing, olderThan })` drops the parts of uploads that began longer ago and never ended, and answers with their number. It drops nothing of a page of the list that is cut, has a date that is not in the calendar, begins at another place than it was asked for or goes back, and a list that would never end fails. Tigris has no lifecycle rule for them.
- `S3Assets.request({ bucket, addressing })` runs a request of the S3 client that this package has no operation for, such as one for the CORS rules of a bucket. It follows no redirect, puts the bucket where the store needs it and has no key in its errors and spans. The app gives it the services of the S3 layer and no signer or fetch options. `S3Assets.virtualHostedSigner` stays for libraries that call the S3 client themselves.
- The `reason` of `AssetBucketError` is one name, such as `RedirectRefused` in place of `HttpClientError: StatusCodeError: RedirectRefused`. It is an `AssetBucket.Reason`, a closed list that is exported. The new field `names` has all names, outermost first, and the message still shows them. Code that splits the reason or compares it with several names must change, and so must code that makes such an error itself.
- `AssetBucketError` declares its operation, bucket, reason and status as `ErrorReporter.attributes`, and `Asset.UnexpectedContentType` and `Asset.UnexpectedSize` their fields.
