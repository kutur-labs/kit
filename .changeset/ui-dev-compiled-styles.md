---
"@kutur-kit/ui": patch
---

`effectUi()` links the compiled styles in development documents. A page rendered on the server, such as by Effect's `HtmlServerVite`, now paints styled before any script runs. Its document linked only plain stylesheets such as `reset.css`. Markup that a browser does not act on, such as a comment, a `<template>` or a preload, does not count as a script or a stylesheet of the document.
