---
"@kutur-kit/strict-css": minor
---

A token group's id is the build's, from its definition, and a group written as another is refused.

- The name given to `Token.vars`, `Token.local`, `Token.consts`, `Token.registered` and `Surface.ground` is a label. The build gives each group an id of the label and a hash of its definition as written (its constructor, and each token's name, kind and default, in any order of the tokens), the same in a build, `vite dev`, Vitest and an app that installs a library. Two modules may each make a `palette`: each is a group of its own, with custom properties of its own, and a theme, a contract, a condition on a token and a ground reach the one they are given. A sentence names a token by its label (`palette.bg`).
- A group of one label made with other tokens, with another default, or by another constructor is no longer refused (`SC004`).
- A group written as another, whatever its label, is refused at build, in dev and in Vitest: `SC124 DuplicateGroup`, which names both labels and files (`The token groups ink in a.css.ts and paint in b.css.ts are written alike`) and is placed at the one written later. It is refused at two places of one package, or at one place under two labels. Two packages are apart: an app that writes a library's group as it is, or a library installed twice, is one group, taken. A ground written as another ground is refused so.
- An edited default is another token: a look that reads it is another class in dev, and a server build whose names file was written with the old default is refused as a class with no short name (`SC106`).
