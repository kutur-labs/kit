---
"@kutur-kit/oxc": minor
---

The new `/strict-css` preset lints style modules written with `@kutur-kit/strict-css`. `kit/strict-css-no-spread` reports a spread in what a constructor of the package is given: of a key that is also in the spread the later one is drawn, and TypeScript reports only the key written before a spread. `kit/strict-css-condition-key` reports a branch keyed by a condition's text, such as `":hover"`, in place of the value `Cond` makes, and a pseudo-element with a name typed as text, such as `"::highlight(hit)"`, in place of the key its constructor makes.
