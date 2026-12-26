---
"@kutur-kit/strict-css": patch
---

A build ends when a module has an `import.meta.glob` pattern that starts with `**`, such as `**/*.md`. The plugin's search for style modules read such a pattern from the root of the file system and did not finish. It now reads the pattern from the app's root, as the bundle does, in a module a plugin makes too.
