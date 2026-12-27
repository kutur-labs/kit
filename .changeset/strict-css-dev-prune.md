---
"@kutur-kit/strict-css": patch
---

In `vite dev`, a style module's `<style>` leaves the page once the last module that imports the style module drops it, with the exceptions below. It stayed until a reload: the plugin watched a style module's files in a way Vite read as the module importing itself, so Vite never pruned it.

An edit of a style module imported only under a query, as `./box.css.ts?v=1`, no longer reloads the page. A style module can import a virtual module whose plugin resolves only the name it is imported by, where the plugin gives it an id that starts with `\0` or makes a style module of it. An id of another form that is no file, as `/made.js`, still fails unless the plugin resolves the id too.

An edit of a file a style module is made from reaches the style module under each address the page imports it by, also where the edited file takes its own update.

An edit that changes the exports of a style module imported under a fragment alone, as `./box.css.ts#icon`, now reloads the page, also where a plain import of it was dropped before. The page then draws the edit. It did not reload before, and lost the style in most cases. An import under another query, as `./box.css.ts?v=2`, does not count as the plain one.

Vite decides what is imported no more, so the limits are those of a stylesheet it serves:

- It prunes only what a dropped module imports itself. A style module imported by a wrapper module that nothing imports any more keeps its rules until a reload.
- A style module imported under a fragment, as `./box.css.ts#icon`, keeps its rules until a reload.
- So does one imported under two addresses, as `./box.css.ts` and `./box.css.ts?v=2`, where an edit that does not reload the page comes after one import is dropped and before the other is.
- So does one that is edited as its last import is dropped, where the edit changes none of its exports and the server makes the module again after the drop.
- An import it cannot read does not count: an `import()` of a computed address, or a page's own `<script src>`. The rules leave a page that has one, until the page loads again or the style module is edited.
- Nor does the import of a module Vite is still making when the last other import goes, or of a deleted module the page still runs.
- The stylesheet that `href` from `virtual:strict-css` names keeps the rules in dev, as before. It holds every module compiled since the server started, so a page that links it still draws them when the `<style>` is gone, also after a reload.
- The rules leave with the update that drops the import, also where the page then fails to run that update and keeps its old code.

An edit of a style module that nothing imports, or of a file it is made from, still reaches every page that ran it: its rules are drawn there again until a reload, and an edit that changes what the module exports reloads the page, as before. It does not reload the page where another style module is still made from the edited one. The rules are also drawn again where a file the module is made from calls `import.meta.hot.invalidate()` for an earlier edit, in a page that opened after the server made the module anew since: for another edit, or for such a call of another file it is made from.
