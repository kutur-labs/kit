---
"@kutur-kit/strict-css": minor
---

A contract is made for one element of one component, and the build reads each override over the recipes of that element.

- `Part.make(key, facts, options)` takes a key first: a string literal that names the element (`"app/Button"`, `"app/Select.trigger"`), in the contract's type (`Part.Part<K, S, W, R>`, `Part.Key<P>`). A key widened to `string`, or empty, is a type error (`Part.Keyed`), and the run refuses one that is no string of 1 to 256 characters. Two contracts of one key are one component.
- An override is made for a key (`Part.Override<K, A, S, N>`), and `Recipe.Override<R>`, `Part.OverrideOf<P>` and `Part.Fitting<K, R, S>` take an override of the recipe's key alone: one made for another component's element is a type error whatever keys it sets. `Part.narrow` keeps the key.
- `Override.compose(own, given)` takes a caller's override made for the contract `Part.narrow` made of an override of `own`'s keys, and no other: one made for the wrapped contract is a type error. `Part.Grant`'s fourth parameter holds the keys a narrowed contract leaves to the wrapper.
- The build reads each exported override over every row of every recipe of its key, in the check of contrast and the checks of focus, motion and flashes: its fill under the recipe's text color, its color on the recipe's fill. An override made for a narrowed contract is read with each exported override of the key that sets only keys the contract narrowed, as `Override.compose` joins them. A refusal names the override and the row (`app.css.ts pale over field.css.ts field { hint: "plain" }`). An override of a key no recipe of the build has is read as an element of its own, as before.
