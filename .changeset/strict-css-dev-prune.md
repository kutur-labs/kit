---
"@kutur-kit/strict-css": patch
---

In `vite dev`, a style module's `<style>` leaves the page once the last module that imports the style module drops it. It stayed until a reload: the plugin watched a style module's files in a way Vite read as the module importing itself, so Vite never pruned it. An edit of a pruned style module does not bring its rules back.

An edit of a style module imported only under a query, as `./box.css.ts?v=1`, no longer reloads the page.

Vite prunes only what a dropped module imports itself. A style module imported by a wrapper module that nothing imports any more keeps its rules until a reload.
