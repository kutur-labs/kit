---
"@kutur-kit/assets": minor
---

First stable version: typed file storage for Effect. Install it with `pnpm add @kutur-kit/assets effect`.

- `Asset` declares the bucket, keys, accepted content types and maximum size of a kind of file, and each operation checks them.
- A bucket is a service whose Layer chooses the storage: `/memory` and `/filesystem` for tests and development, `/s3` for S3 and stores with its API, and `/alchemy/r2` for an R2 bucket declared with alchemy.
- Buckets read byte ranges, list keys page by page and create an object only where its key is free.
- `AssetSigning` makes signed URLs for uploads and downloads, and `AssetDelivery` addresses for the objects of public buckets.
- `@kutur-kit/assets/testing` has contracts for other buckets and signers.

It requires Effect 4.2.2 or later 4.x. `/s3` requires `@distilled.cloud/aws` 1.0.0-rc.25. `/alchemy/r2` requires that too, with `alchemy` and `@alchemy.run/cloudflare` 2.0.0-beta.88.

This is `0.1.0-alpha.11` made stable. If you installed `@kutur-kit/assets@alpha`, install it again without the tag: `alpha` gets no new versions. A minor version below 1.0, such as 0.2.0, can break an API, and `^0.1.0` does not take it.
