---
"@kutur-kit/assets": minor
---

First stable version: typed file storage for Effect. Install it with `pnpm add @kutur-kit/assets effect`.

- `Asset` declares the bucket, keys, accepted content types and maximum size of a kind of file. Its operations check the key. Reads, writes and signed uploads also check the content type and the size; `delete` and signed downloads do not.
- A bucket is a service whose Layer chooses the storage: `/memory` for tests, `/filesystem` for development, `/s3` for S3 or a store with its API, and `/alchemy/r2` for an R2 bucket declared with alchemy.
- Buckets read byte ranges and list keys page by page. To list an R2 bucket, use `/alchemy/r2`: `/s3` does not support that.
- `create` of a bucket stores an object only where its key is free. With `/s3`, the storage has to honor `If-None-Match`. With `/alchemy/r2`, `create` needs alchemy's Worker binding, `ReadWriteBucketBinding`, and fails with `ReadWriteBucketHttp`.
- `AssetSigning` signs URLs for uploads and downloads. `AssetDelivery` gives the URLs of objects in public buckets.
- `@kutur-kit/assets/testing` has contracts for other buckets and signers.

It requires Effect 4.2.2 or later 4.x. `/s3` requires `@distilled.cloud/aws` 1.0.0-rc.25. `/alchemy/r2` requires that too, with `alchemy` and `@alchemy.run/cloudflare` 2.0.0-beta.88. These three accept only Effect 4.2.x, so with `/s3` or `/alchemy/r2` use Effect 4.2.2 or a later 4.2.x. With pnpm's `strictPeerDependencies`, `/alchemy/r2` also needs the override that the README gives under its requirements.

This is `0.1.0-alpha.11` made stable. If you installed `@kutur-kit/assets@alpha`, install it again without the tag: `alpha` gets no new versions. A minor version below 1.0, such as 0.2.0, can break an API, and `^0.1.0` does not take it.
