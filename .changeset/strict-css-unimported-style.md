---
"@kutur-kit/strict-css": patch
---

In `vite dev`, a style module's `<style>` leaves the page when the last module that imports it stops importing it, or when the module that imports it is itself no longer imported. It stayed until a reload: the plugin watched a style module's files in a way Vite read as the module importing itself, and as another style module made from it importing it, so Vite never reported it as unused. An edit of a style module that nothing imports, or of a file it was made from, no longer brings its rules back or reloads the page, and a module that imports it again gets the edited rules.
