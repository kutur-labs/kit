---
"@kutur-kit/ui": patch
---

`effectUi()` links the compiled styles in development documents. A page rendered on the server, such as by Effect's `HtmlServerVite`, now paints styled before any script runs. Its document linked only plain stylesheets such as `reset.css`. Markup that a browser does not act on, such as a comment, a `<template>` or a preload, does not count as a script or a stylesheet of the document. A link of the document's own that is relative or already has Vite's `base` is recognized, and linked once with the right URL.

The rules of a style module leave the linked stylesheet once the module runs in the browser and adds its own. No rule applies twice, and a hot update also removes the rules you delete. This includes documents that link the `href` of `virtual:strict-css` themselves, also from another origin that Vite shares its files with.
