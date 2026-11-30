import { expect, test } from "@playwright/test";

import { e2eData } from "./seed";

const { association, product } = e2eData;

test("a visitor goes from the directory to an association and its product", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: /principal/i })
    .getByRole("link", { name: "Asociaciones" })
    .click();

  await expect(page).toHaveURL("/asociaciones");
  await expect(
    page.getByRole("heading", { level: 1, name: "Asociaciones" }),
  ).toBeVisible();

  await page.getByRole("link", { name: association.name }).click();

  await expect(page).toHaveURL(`/asociaciones/${association.slug}`);
  await expect(
    page.getByRole("heading", { level: 1, name: association.name }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Escribir por WhatsApp/ }),
  ).toBeVisible();

  await page.getByRole("link", { name: product.name }).click();

  await expect(page).toHaveURL(
    `/productos/${association.slug}/${product.slug}`,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: product.name }),
  ).toBeVisible();
});

test.describe("the directory map", () => {
  test.skip(
    ({ isMobile }) => isMobile,
    "The preview on hover exists only with a pointer.",
  );

  test("closing a pinned zone closes it, even with the pointer on its cards", async ({
    page,
  }) => {
    await page.goto("/asociaciones");
    const marker = page.getByRole("button", {
      name: "Vereda El Billar: 1 asociación",
    });
    const panel = page.locator("#zona-seleccionada");

    await marker.click();
    await expect(marker).toHaveAttribute("aria-expanded", "true");
    // As in Safari, where a click does not focus a button: no blur from the
    // marker will clear the preview when focus moves to «Cerrar».
    await marker.evaluate((element: HTMLElement) => element.blur());
    await panel.hover();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();

    await marker.click();
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(marker).toBeFocused();
    await expect(marker).toHaveAttribute("aria-expanded", "false");
  });
});
