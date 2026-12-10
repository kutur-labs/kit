---
"@kutur-kit/oxc": minor
---

The new `/effect-ui` preset is for an app that draws with Effect UI and `@kutur-kit/effect-ui`:

- `kit/effect-ui-raw-part` reports a part applied to a bare element where the package has a drawn function, as `dialog.popup(h.div)`, and a `trigger` or a `close` on a bare element in place of a `Button`.
- `kit/effect-ui-hover-gate` reports `Cond.hover` of `@kutur-kit/strict-css` that is not joined with `Cond.hoverable`, which a touch browser keeps after a tap. Inside `Cond.within`, `Cond.beside` or `Cond.has` its sentence puts `Cond.hoverable` around the call, as `Cond.and(Cond.within(mark, Cond.hover), Cond.hoverable)`.
- `kit/effect-ui-internal-import` reports an import of a module under an `internal` directory of effect/ui, or of a file of the effect package: effect exports neither, so both change without a version. It also reports a file of `@kutur-kit/effect-ui` imported by a path into the package's directory, past its `exports`.
- `kit/effect-ui-class` reports a second call that sets one element's class in its chain, as `h.div.class("a").class("b")` or `.class("a").attr("class", "b")`.
