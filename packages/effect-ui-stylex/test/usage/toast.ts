// Toast: the notices of a `ToastProvider`, drawn in a corner of the page. A component below the
// provider sends one from its update, as `$.send(ToastProvider, ...)` with a `ToastData`.

import type { Html } from "effect/ui/html";
import type * as View from "effect/ui/View";

import {
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastProvider,
  ToastRoot,
  ToastTitle,
  ToastViewport,
} from "@kutur-kit/effect-ui-stylex/toast";

export const Notices = <Msg, R>(h: Html.H<Msg>, page: View.Content<Msg, R>) =>
  ToastProvider(h, {
    props: { timeout: 5000 },
    onEmit: { Dismissed: () => undefined },
    view: (stack) =>
      h.div.children(
        page,
        ToastViewport(h, stack).children(
          stack.toasts.map((toast) =>
            ToastRoot(h, stack, toast).children(
              ToastContent(h, stack, toast).children(
                ToastTitle(h, stack, toast).children(toast.title),
                toast.description !== undefined &&
                  ToastDescription(h, stack, toast).children(toast.description),
                ToastClose(h, stack, toast),
              ),
            ),
          ),
        ),
      ),
  });
