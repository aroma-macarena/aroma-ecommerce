/** Client-safe parsing for a sponsor's name and website. */

export const MAX_SPONSOR_NAME_LENGTH = 120;
export const MAX_SPONSOR_URL_LENGTH = 500;

export const SPONSOR_NAME_HINT =
  "Se lee en voz alta en lugar del logo. Por ejemplo, «Embajada de Irlanda».";
export const SPONSOR_URL_HINT =
  "Opcional. Si la pones, el logo abre su sitio web.";

export type SponsorFieldErrors = Partial<
  Record<"file" | "name" | "websiteUrl", string>
>;
export type SponsorFormValues = { name: string; websiteUrl: string };
export type SponsorInput = { name: string; websiteUrl: string | null };

export type SponsorFormState = {
  status: "idle" | "error";
  /** Increases on every failed submission so the form can restore values. */
  attempt: number;
  message?: string;
  fieldErrors?: SponsorFieldErrors;
  values?: SponsorFormValues;
};

/**
 * A website as typed by an administrator: «embajada.ie» becomes
 * «https://embajada.ie». Only http and https addresses are accepted.
 */
export function normalizeWebsiteUrl(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return { url: null };
  }

  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const url = new URL(withScheme);

    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      !url.hostname.includes(".")
    ) {
      return { error: "Escribe una dirección web, como «www.ejemplo.org»." };
    }

    return { url: url.href };
  } catch {
    return { error: "Escribe una dirección web, como «www.ejemplo.org»." };
  }
}

export function parseSponsor(
  values: SponsorFormValues,
):
  | { success: true; data: SponsorInput }
  | { success: false; fieldErrors: SponsorFieldErrors } {
  const fieldErrors: SponsorFieldErrors = {};
  const name = values.name.replace(/\s+/g, " ").trim();
  const website = normalizeWebsiteUrl(values.websiteUrl);

  if (!name) {
    fieldErrors.name = "Escribe el nombre del patrocinador.";
  } else if (name.length > MAX_SPONSOR_NAME_LENGTH) {
    fieldErrors.name = `El nombre puede tener hasta ${MAX_SPONSOR_NAME_LENGTH} caracteres.`;
  }

  if ("error" in website) {
    fieldErrors.websiteUrl = website.error;
  } else if ((website.url?.length ?? 0) > MAX_SPONSOR_URL_LENGTH) {
    fieldErrors.websiteUrl = `La dirección puede tener hasta ${MAX_SPONSOR_URL_LENGTH} caracteres.`;
  }

  if (Object.keys(fieldErrors).length > 0 || "error" in website) {
    return { success: false, fieldErrors };
  }

  return { success: true, data: { name, websiteUrl: website.url } };
}
