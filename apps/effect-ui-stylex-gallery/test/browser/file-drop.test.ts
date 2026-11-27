import type { Locator, Page } from "playwright";

import { describe, expect, it } from "vitest";

import { schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

type Dropped = Readonly<{ name: string; type: string }>;

// Drags files over a zone and drops them, as the browser tells a page that a user did.
const drop = async (page: Page, zone: Locator, files: ReadonlyArray<Dropped>) => {
  const dataTransfer = await page.evaluateHandle((files) => {
    const transfer = new DataTransfer();

    for (const { name, type } of files) transfer.items.add(new File(["scan"], name, { type }));

    return transfer;
  }, files);

  await zone.dispatchEvent("dragenter", { dataTransfer });
  await zone.dispatchEvent("dragover", { dataTransfer });
  await zone.dispatchEvent("drop", { dataTransfer });
};

// The zone is the trigger's parent: @effect/ui-kit gives it no role.
const zoneOf = (canvas: Locator) => canvas.getByRole("button").locator("xpath=..");

const png = { name: "page-1.png", type: "image/png" };

const pdf = { name: "letter.pdf", type: "application/pdf" };

const text = { name: "notes.txt", type: "text/plain" };

describe.each(schemes)("FileDrop in the $colorScheme scheme", (scheme) => {
  it("lists the files dropped on the zone, and adds the next drop to them", async () => {
    const { page } = await open("/file-drop", scheme);
    const demo = page.locator("#demo");
    const names = () => demo.getByRole("listitem").allTextContents();

    expect(await names()).toEqual([]);
    await drop(page, zoneOf(demo), [png, pdf]);
    await expect.poll(names).toEqual(["page-1.png", "letter.pdf"]);
    await drop(page, zoneOf(demo), [{ name: "page-2.png", type: "image/png" }]);
    await expect.poll(names).toEqual(["page-1.png", "letter.pdf", "page-2.png"]);
    expect(await demo.getByRole("status").textContent()).toBe("");
  });

  it("opens the file picker from the button, for several images or PDFs", async () => {
    const { page } = await open("/file-drop", scheme);
    const demo = page.locator("#demo");

    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      demo.getByRole("button", { name: "Choose scans" }).click(),
    ]);

    expect(chooser.isMultiple()).toBe(true);
    expect(await chooser.element().getAttribute("accept")).toBe("image/*,.pdf");

    await chooser.setFiles([
      { name: "page-3.png", mimeType: "image/png", buffer: Buffer.from("scan") },
    ]);
    await expect.poll(() => demo.getByRole("listitem").allTextContents()).toEqual(["page-3.png"]);
  });

  it("rejects a type it does not take, and says so until the next files come", async () => {
    const { page } = await open("/file-drop", scheme);
    const demo = page.locator("#demo");
    const status = () => demo.getByRole("status").textContent();

    await drop(page, zoneOf(demo), [text]);
    await expect.poll(status).toBe("That type is not taken here.");
    expect(await demo.getByRole("listitem").count()).toBe(0);

    await drop(page, zoneOf(demo), [png]);
    await expect.poll(status).toBe("");
  });

  it("takes one cover at a time, and rejects a drop of two whole", async () => {
    const { page } = await open("/file-drop", scheme);
    const one = page.locator("#one");
    const zone = zoneOf(one);

    await drop(page, zone, [png]);
    await expect.poll(() => zone.textContent()).toBe("Choose a coverpage-1.png");

    await drop(page, zone, [png, { name: "back.png", type: "image/png" }]);
    await expect.poll(() => one.getByRole("status").textContent()).toBe("One file at a time.");
    expect(await zone.textContent()).toBe("Choose a coverpage-1.png");
  });

  it("marks the zone while files are dragged over it, and no more once they leave", async () => {
    const { page } = await open("/file-drop", scheme);
    const zone = zoneOf(page.locator("#demo"));

    // A drag that carries a file: the zone takes no notice of any other.
    const dataTransfer = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(["scan"], "page-1.png", { type: "image/png" }));

      return transfer;
    });

    const edge = () => zone.evaluate((element) => getComputedStyle(element).borderTopStyle);

    expect(await edge()).toBe("dashed");
    await zone.dispatchEvent("dragenter", { dataTransfer });
    await expect.poll(edge).toBe("solid");
    await zone.dispatchEvent("dragleave", { dataTransfer });
    await expect.poll(edge).toBe("dashed");
  });

  it("takes neither a press nor a drag while disabled, and still keeps a dropped file from opening", async () => {
    const { page } = await open("/file-drop", scheme);
    const disabled = page.locator("#disabled");
    const zone = zoneOf(disabled);
    const taking = zoneOf(page.locator("#demo"));

    const dataTransfer = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(["scan"], "page-1.png", { type: "image/png" }));

      return transfer;
    });

    expect(await disabled.getByRole("button").isDisabled()).toBe(true);

    // The same drag over both zones, the disabled one first: once the other shows it, the
    // disabled one has had its turn.
    await zone.dispatchEvent("dragenter", { dataTransfer });
    await taking.dispatchEvent("dragenter", { dataTransfer });
    await expect.poll(() => taking.getAttribute("data-drag-over")).toBe("");
    expect(await zone.getAttribute("data-drag-over")).toBeNull();

    // A drop the page does not cancel makes the browser open the file in the tab.
    expect(
      await zone.evaluate((element) => {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(new File(["scan"], "page-1.png", { type: "image/png" }));
        const event = new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer });

        element.dispatchEvent(event);

        return event.defaultPrevented;
      }),
    ).toBe(true);
  });
});
