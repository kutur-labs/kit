# Recorded answers of Tigris

What `fly.storage.tigris.dev` answered on 2026-12-27, for a throwaway bucket with the objects `installation/id`, `media/a.txt` and `media/b.txt` and three unfinished multipart uploads: one of `up/one.bin` and two of `up/two.bin`. The name of the bucket is replaced with `probe-bucket`, and nothing else is changed. Do not format or edit the files. `s3-listing.test.ts` reads them.

The requests, as the names of the files and the answers tell them:

| File                          | Request                                                                                         |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| `objects-limit-2.xml`         | `ListObjectsV2` with `max-keys=2`                                                               |
| `objects-continuation.xml`    | `ListObjectsV2` with `continuation-token=media/a.txt` and `max-keys=1`                          |
| `uploads-all.xml`             | `ListMultipartUploads`                                                                          |
| `uploads-max-1.xml`           | `ListMultipartUploads` with `max-uploads=1`                                                     |
| `uploads-after-markers.xml`   | `ListMultipartUploads` with `max-uploads=1` and both markers that `uploads-max-1.xml` ends with |
| `uploads-key-marker-only.xml` | `ListMultipartUploads` with `key-marker=up/one.bin`                                             |
| `uploads-prefix.xml`          | `ListMultipartUploads` with `prefix=up/two`                                                     |

- `NextContinuationToken` is the last key of the page.
- The uploads of one key come in the order of their ids, and not of their start.
