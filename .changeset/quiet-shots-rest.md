---
"@kutur-kit/strict-css": minor
---

Compare the screenshot files of a diff's two sides with `Audit.diffScreenshots(diff, { before, after })`. It compares the bytes of the PNG files, not decoded pixels, and gives each paired page as `Identical`, `Differs` or `NotCompared`, with their counts. `Audit.formatText` and `Audit.formatMarkdown` print the result. `strict-css audit diff --format text` and `--format markdown` print it after the diff when given both `--before-artifacts` and `--after-artifacts`. A screenshot file that differs refuses no diff.

The HTML of a report's diff leaves out the two page images of a compared page when both are held in the document, hold the same bytes and were captured at the same viewport size, and the page is comparable with no finding on either side. The page's section says `Screenshot files identical on both sides, not shown`. A diff with no finding change reads `No finding changes`. A report's diff has the screenshot counts beside that verdict, and a page of it whose screenshot files differ while no finding changed is marked in its section and in the table by page, and listed with a link. The diff of one page shows both images, with no counts and no mark. A page of a diff read from a file whose two snapshots a report does not pair keeps both images and has no mark.

The options of `Audit.formatHtml` and `Audit.writeHtml` follow the artifact, as `Audit.HtmlOptions<T>` and `Audit.WriteHtmlOptions<T>`. A snapshot or a report takes one bundle or directory. A diff takes `{ before, after }` with one side at least, and a link for a side that has a bundle. `links` and `embed: false` are taken where the screenshots they link are given. A value typed `Audit.Reportable`, `any` or by a type parameter takes a `title` alone. `writeHtml` reads a directory once when both sides of a diff are given the same path.

A finding's `Show before`, `Show after` and `Show on the page` links appear only where the screenshot that holds its box is drawn.
