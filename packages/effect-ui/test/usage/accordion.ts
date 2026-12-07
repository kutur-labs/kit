// Accordion: rows that open a panel each. The accordion holds the open values, and each item is
// a component of its own with a key.

import type { Html } from "effect/ui/html";

import {
  Accordion,
  AccordionItem,
  AccordionItemHeader,
  AccordionItemIcon,
  AccordionItemPanel,
  AccordionItemRoot,
  AccordionItemTrigger,
  AccordionRoot,
} from "@kutur-kit/effect-ui/accordion";

const questions = [
  { value: "shipping", title: "When does it ship?", answer: "Within two working days." },
  { value: "returns", title: "Can I return it?", answer: "Within thirty days, unworn." },
] as const;

export const Questions = <Msg>(
  h: Html.H<Msg>,
  open: ReadonlyArray<string>,
  toggled: (open: ReadonlyArray<string>) => Msg,
) =>
  Accordion(h, {
    props: { value: open },
    onEmit: { Toggled: (event) => toggled(event.value) },
    view: (accordion) =>
      AccordionRoot(h, accordion).children(
        questions.map((question, index) =>
          AccordionItem(h, {
            key: question.value,
            props: { value: question.value, index },
            view: (item) =>
              AccordionItemRoot(h, item).children(
                AccordionItemHeader(h, item).children(
                  AccordionItemTrigger(h, item).children(
                    question.title,
                    AccordionItemIcon(h, item),
                  ),
                ),
                AccordionItemPanel(h, item)?.children(h.p.children(question.answer)),
              ),
          }),
        ),
      ),
  });
