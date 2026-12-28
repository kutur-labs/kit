---
"@kutur-kit/ui": minor
---

**Breaking change.** `FormRoot` has `method="dialog"`. A form that is sent before its component is live stays on the page with what was typed, and the browser sends nothing. That is a form whose page has no script yet, whose script failed or whose instance waits for its Layer. Before this change it was a GET form, which put the values that the form sends into the address, where the browser's history and the server's log could keep them. The browser loaded that address, or Effect's router followed it without a load if the router was live and had a route for it. Once the component is live, a press or Enter is reported as before. A script that calls `form.submit()` on the element fires no `submit` event, so that form names its method too.

A form that the browser is to send now names its method: `FormRoot(h, form).attrs({ method: "get", action: "/search" })`, or `method: "post"` with a route that answers it. This includes a search form in an instance that waits for its Layer: Effect's router followed it as a GET form and leaves a `dialog` form alone. A method in the chain and a button's `formmethod` work as before.

A `<dialog>` element of your own that is open before the component is live closes when a `FormRoot` in it is sent.
