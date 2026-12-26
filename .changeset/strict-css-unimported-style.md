---
"@kutur-kit/strict-css": patch
---

In `vite dev`, a style module's `<style>` leaves the page once no module imports the style module any more. It stayed until a reload. The plugin watched a style module's files in a way Vite read as the module importing itself, and as another style module made from it importing it.

The rules leave when the last module that imports the style module drops it, and when every module that still imports it is itself no longer imported, in whichever order the imports went. An edit of a style module nothing imports, or of a file it was made from, does not bring its rules back or reload the page, and a module that imports it again gets the edited rules.

A page asks the server after each hot update it applies. The server proves that nothing imports a module from Vite's module graph and from the requests it answers, and the rules stay where it cannot:

- A module that something other than an importing module asked for keeps its rules and those of what it imports, in every page, for as long as the server runs. That is a page's own `<script>`, a test runner or a request that names no `Referer`.
- Modules that import each other and that no other module imports keep their rules.
- While a module the page may run has an `import()` of anything but a literal, no rules leave. A module whose code the server cannot read as it is sent, as where another middleware compresses it, counts as one.
- While Vite transforms a module, or a browser waits for the server's answer to a request, no rules leave. A page that asks then is answered once both are over.
- A module whose file is deleted keeps the rules of what it imported for as long as a module still imports it.
- Where the last import goes after the update, with a module the page fetches later through an `import()`, the rules stay until the page's next hot update.
- A server that answers a page's module requests without `server.middlewares` takes no rules away.

Two cases are not kept:

- A page can import a module it has already run from code the server did not serve as a module of the page, such as the console or a script that is no module. If every other import of that module then goes, its rules leave that page until a reload.
- The server answers every page from one module graph, which can be ahead of a page. The update that drops a style module's last import may not have run in a page yet when the server answers another page, and may fail there, or throw as the page runs it. The rules then leave that page while the module that used them still runs, until the style module is imported again or the page reloads.
