---
"@kutur-kit/ui": patch
---

`effectUi()` links the compiled styles in development documents. A page rendered on the server, such as by Effect's `HtmlServerVite`, now paints styled before any script runs. Its document linked only plain stylesheets such as `reset.css`. Markup that a browser does not act on, such as a comment, a `<template>` or a preload, does not count as a script or a stylesheet of the document. A link of the document's own that is relative or already has Vite's `base` is recognized, and linked once with the right URL.

In development the linked stylesheet holds the rules of the style modules that have not run in the browser. A module's rules leave it when the module runs, before the browser paints, so the stylesheet repeats no module that adds its own rules, and a rule you delete is gone even if you edit a lazy module before it runs. An edit or a deletion of a module that has not run updates the stylesheet in the open page. Two modules that declare the same rule each still have it. This includes documents that link the `href` of `virtual:strict-css` themselves, also from another origin that Vite shares its files with.
