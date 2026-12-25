---
"@kutur-kit/ui": patch
---

`effectUi()` links the compiled styles in development documents. A page rendered on the server, such as by Effect's `HtmlServerVite`, now paints styled before any script runs. Its document linked only plain stylesheets such as `reset.css`. Markup that a browser does not act on, such as a comment, a `<template>` or a preload, does not count as a script or a stylesheet of the document. The preset adds one link to the compiled styles at the end of the head of every document that passes through `transformIndexHtml`, as a build does, and takes out the document's own `<link>` elements to that stylesheet, whatever their `media` or `type`. Client entries with a relative `src` are read too, so the plain stylesheets they import are linked.

In development the linked stylesheet holds the rules of the style modules that have not run in the browser. A module's rules leave it when the module runs, before the browser paints, so the stylesheet repeats no module that adds its own rules, and a rule you delete is gone even if you edit a lazy module before it runs. An edit or a deletion of a module that has not run updates the stylesheet in the open page. Two modules that declare the same rule each still have it. A script that the preset adds to the document keeps the link up to date, also where the client imports no style module. HTML that the server already rendered keeps the rules of its classes until the module runs or the page reloads.

In a document that a server writes without `transformIndexHtml` and that links the `href` of `virtual:strict-css`, updates start once a style module runs in the page. The README's "Development styles" lists what is covered.
