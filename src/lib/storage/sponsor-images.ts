/** Sponsors the strip can show. */
export const MAX_SPONSORS = 12;

/** Longest side of a sponsor's logo after the browser reduces it. */
export const SPONSOR_LOGO_MAX_DIMENSION = 800;

/**
 * Object key for a sponsor's logo: `sponsors/logo-{uuid}.{extension}`, new
 * on every upload.
 */
export function sponsorLogoKey(extension: string) {
  return `sponsors/logo-${crypto.randomUUID()}.${extension}`;
}
