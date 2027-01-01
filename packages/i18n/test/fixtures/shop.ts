// A catalog with one message of every shape MessageFormat 2 has to carry, for the tests of the
// interchange and of the command line. Nothing here is unused, so `kit-i18n check` takes it.
import { Catalog, Param, Slot } from "../../src/index.ts";

export class Shop extends Catalog.Service<Shop>()("fixtures/Shop", {
  locales: ["en", "pl"],
  default: "en",
}) {}

const gender = Param.enum(["feminine", "masculine", "other"]);

export const shop = Shop.catalog("shop", {
  title: { en: "Shop", pl: "Sklep" },
  hidden: { en: ".env is a hidden file", pl: "  .env to ukryty plik" },
  braces: { en: "Write {name} or a\\b, |quoted|", pl: "Napisz {nazwa} lub a\\b, |cytat|" },
  items: Shop.message(
    { description: "The number of things in the cart.", params: { count: Param.integer() } },
    {
      en: ({ m, p }) =>
        m.plural(p.count, {
          "=0": "Your cart is empty",
          one: m`${p.count} item`,
          other: m`${p.count} items`,
        }),
      pl: ({ m, p }) =>
        m.plural(p.count, {
          "=0": "Koszyk jest pusty",
          one: m`${p.count} produkt`,
          few: m`${p.count} produkty`,
          many: m`${p.count} produktów`,
          other: m`${p.count} produktu`,
        }),
    },
  ),
  place: Shop.message(
    { params: { rank: Param.integer() } },
    {
      en: ({ m, p }) =>
        m.ordinal(p.rank, {
          one: m`${p.rank}st`,
          two: m`${p.rank}nd`,
          few: m`${p.rank}rd`,
          other: m`${p.rank}th`,
        }),
      pl: ({ m, p }) => m.ordinal(p.rank, { other: m`${p.rank}.` }),
    },
  ),
  delivery: Shop.message(
    { params: { method: Param.enum(["by post", "pick-up", "=1", "*"]) } },
    {
      en: ({ m, p }) =>
        m.select(p.method, {
          "by post": "Sent by post",
          "pick-up": "Collect it",
          "=1": "One parcel",
          "*": "Any way",
        }),
      pl: ({ m, p }) =>
        m.select(p.method, {
          "by post": "Wysyłka pocztą",
          "pick-up": "Odbiór osobisty",
          "=1": "Jedna paczka",
          "*": "Dowolnie",
        }),
    },
  ),
  liked: Shop.message(
    { params: { gender, count: Param.integer(), name: Param.string() } },
    {
      en: ({ m, p }) =>
        m.match(
          [p.gender, p.count],
          [
            [["*", "=0"], m`${p.name} liked nothing`],
            [["*", "one"], m`${p.name} liked ${p.count} thing`],
            [["*", "*"], m`${p.name} liked ${p.count} things`],
          ],
        ),
      pl: ({ m, p }) =>
        m.match(
          [p.gender, p.count],
          [
            [["feminine", "one"], m`${p.name} polubiła ${p.count} rzecz`],
            [["feminine", "few"], m`${p.name} polubiła ${p.count} rzeczy`],
            [["feminine", "*"], m`${p.name} polubiła ${p.count} rzeczy`],
            [["masculine", "one"], m`${p.name} polubił ${p.count} rzecz`],
            [["masculine", "*"], m`${p.name} polubił ${p.count} rzeczy`],
            [["*", "*"], m`${p.name}: ${p.count}`],
          ],
        ),
    },
  ),
  seller: Shop.message(
    { params: { gender } },
    {
      en: ({ m, p }) =>
        m.match(
          [p.gender],
          [
            [["feminine"], "Sold by her"],
            [["*"], "Sold by them"],
          ],
        ),
      pl: ({ m, p }) =>
        m.match(
          [p.gender],
          [
            [["feminine"], "Sprzedająca"],
            [["masculine"], "Sprzedający"],
            [["*"], "Sprzedawca"],
          ],
        ),
    },
  ),
  summary: Shop.message(
    {
      params: { count: Param.integer(), gender },
      slots: { owner: Slot.node, link: Slot.text, outer: Slot.wrap, inner: Slot.wrap },
    },
    {
      en: ({ m, p, s }) =>
        m`${s.owner} has ${s.outer(
          m.plural(p.count, {
            one: m`${p.count} item`,
            other: m.select(p.gender, {
              feminine: m`her ${p.count} items`,
              masculine: m`his ${p.count} items`,
              other: s.inner(m`${p.count} items`),
            }),
          }),
        )} in the ${s.link("cart")}. ${s.outer(s.inner(m`Pay ${s.owner}`))}`,
      pl: ({ m, p, s }) =>
        m`${s.owner}: ${s.outer(
          m.plural(p.count, {
            one: m`${p.count} produkt`,
            few: m`${p.count} produkty`,
            many: m`${p.count} produktów`,
            other: m.select(p.gender, {
              feminine: m`jej ${p.count} produktu`,
              masculine: m`jego ${p.count} produktu`,
              other: s.inner(m`${p.count} produktu`),
            }),
          }),
        )} w ${s.link("koszyku")}. ${s.outer(s.inner(m`Zapłać ${s.owner}`))}`,
    },
  ),
  receipt: Shop.message(
    {
      description: "  The body of the receipt email,\n  as plain text.  ",
      params: {
        count: Param.integer(),
        total: Param.currency("PLN"),
        paid: Param.date({ timeZone: "Europe/Warsaw", dateStyle: "long" }),
        share: Param.percent({ maximumFractionDigits: 1 }),
      },
    },
    {
      en: ({ m, p }) =>
        m`Thank you.\n\n# description: this line is text\n@end of the order\n@message is text too\n\\@end\n\n${m.plural(
          p.count,
          { one: m`${p.count} item`, other: m`${p.count} items` },
        )}: ${p.total}, paid ${p.paid}, ${p.share} off\n`,
      pl: ({ m, p }) =>
        m`# description: ten wiersz to tekst\n\nDziękujemy.\n@end zamówienia\n\n${p.count} / ${p.total} / ${p.paid} / ${p.share}`,
    },
  ),
});
