import { eq, inArray, sql } from "drizzle-orm";

import { db } from "@/db";
import { sponsorsTable as sponsors } from "@/db/schema/sponsors";
import { displayOrderByPosition, moveInOrder } from "@/lib/admin/display-order";
import { withRowLock } from "@/lib/admin/product-lock";
import {
  parseSponsor,
  type SponsorFieldErrors,
  type SponsorFormValues,
} from "@/lib/admin/sponsor-form";
import { isSuperAdmin } from "@/lib/auth/authorization";
import type { AdminProfile } from "@/lib/auth/get-current-profile";
import { getSponsors } from "@/lib/sponsors";
import {
  detectImageFormat,
  MAX_IMAGE_BYTES,
} from "@/lib/storage/product-images";
import { getMediaStorage, MediaStorageError } from "@/lib/storage/r2";
import { MAX_SPONSORS, sponsorLogoKey } from "@/lib/storage/sponsor-images";

export type SponsorMutationResult =
  | { ok: true }
  | { ok: false; reason: "INVALID"; fieldErrors: SponsorFieldErrors }
  | {
      ok: false;
      reason: "FORBIDDEN" | "NOT_FOUND" | "LIMIT_REACHED" | "STORAGE_ERROR";
    };

/** The sponsors, for a super administrator; otherwise null. */
export async function getAdminSponsors(profile: AdminProfile) {
  return isSuperAdmin(profile) ? getSponsors() : null;
}

async function findSponsor(id: string) {
  return (await getSponsors()).find((sponsor) => sponsor.id === id) ?? null;
}

/**
 * Stores the logo in R2 and records the sponsor last in the order. The
 * object is uploaded first; if recording fails or the strip is already
 * full (checked in the same statement), the object is deleted again.
 */
export async function createSponsor(
  profile: AdminProfile,
  upload: SponsorFormValues & { bytes: Uint8Array<ArrayBuffer> },
): Promise<SponsorMutationResult> {
  if (!isSuperAdmin(profile)) {
    return { ok: false, reason: "FORBIDDEN" };
  }

  const format = detectImageFormat(upload.bytes);
  const parsed = parseSponsor(upload);
  const fieldErrors: SponsorFieldErrors = parsed.success
    ? {}
    : { ...parsed.fieldErrors };

  if (upload.bytes.length === 0) {
    fieldErrors.file = "Elige el logo.";
  } else if (!format) {
    fieldErrors.file = "El logo debe ser JPG, PNG o WebP.";
  } else if (upload.bytes.length > MAX_IMAGE_BYTES) {
    fieldErrors.file = "El logo pesa más de 4 MB incluso después de reducirlo.";
  }

  if (!format || !parsed.success || Object.keys(fieldErrors).length > 0) {
    return { ok: false, reason: "INVALID", fieldErrors };
  }

  if ((await getSponsors()).length >= MAX_SPONSORS) {
    return { ok: false, reason: "LIMIT_REACHED" };
  }

  const storage = getMediaStorage();
  const objectKey = sponsorLogoKey(format.extension);

  try {
    await storage.put(objectKey, upload.bytes, format.type);
  } catch (error) {
    if (error instanceof MediaStorageError) {
      return { ok: false, reason: "STORAGE_ERROR" };
    }
    throw error;
  }

  let inserted: { id: string }[];

  try {
    // Counted and inserted under a table lock that conflicts with itself:
    // two uploads at once cannot both see eleven sponsors and make
    // thirteen. Readers of the public page do not wait for it.
    [inserted] = await withRowLock<[{ id: string }[]]>(
      (executor) =>
        executor.execute(
          sql`lock table ${sponsors} in share row exclusive mode`,
        ),
      (executor) => [
        executor
          .insert(sponsors)
          .select(
            executor
              // Insert from select needs every column, in table order.
              .select({
                id: sql<string>`gen_random_uuid()`.as("id"),
                name: sql<string>`${parsed.data.name}`.as("name"),
                objectKey: sql<string>`${objectKey}`.as("object_key"),
                websiteUrl: sql<string | null>`${parsed.data.websiteUrl}`.as(
                  "website_url",
                ),
                displayOrder:
                  sql<number>`coalesce(max(${sponsors.displayOrder}) + 1, 0)`.as(
                    "display_order",
                  ),
                createdAt: sql<Date>`now()`.as("created_at"),
                updatedAt: sql<Date | null>`null`.as("updated_at"),
              })
              .from(sponsors)
              .having(sql`count(*) < ${MAX_SPONSORS}`),
          )
          .returning({ id: sponsors.id }),
      ],
    );
  } catch (error) {
    await storage.delete(objectKey).catch(() => undefined);
    throw error;
  }

  if (inserted.length === 0) {
    await storage.delete(objectKey).catch(() => undefined);
    return { ok: false, reason: "LIMIT_REACHED" };
  }

  return { ok: true };
}

export async function updateSponsor(
  profile: AdminProfile,
  id: string,
  values: SponsorFormValues,
): Promise<SponsorMutationResult> {
  if (!isSuperAdmin(profile)) {
    return { ok: false, reason: "FORBIDDEN" };
  }

  const sponsor = await findSponsor(id);

  if (!sponsor) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  const parsed = parseSponsor(values);

  if (!parsed.success) {
    return { ok: false, reason: "INVALID", fieldErrors: parsed.fieldErrors };
  }

  await db
    .update(sponsors)
    .set({ ...parsed.data, updatedAt: sql`now()` })
    .where(eq(sponsors.id, sponsor.id));

  return { ok: true };
}

export async function moveSponsor(
  profile: AdminProfile,
  id: string,
  direction: "up" | "down",
): Promise<SponsorMutationResult> {
  if (!isSuperAdmin(profile)) {
    return { ok: false, reason: "FORBIDDEN" };
  }

  const ids = moveInOrder(
    (await getSponsors()).map((sponsor) => sponsor.id),
    id,
    direction,
  );

  if (!ids) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  // Only the sponsors that were read: one added in between keeps its
  // place after the last.
  await db
    .update(sponsors)
    .set({ displayOrder: displayOrderByPosition(sponsors.id, ids) })
    .where(inArray(sponsors.id, ids));

  return { ok: true };
}

/**
 * Deletes the logo from R2 first and then the record, so a storage failure
 * leaves both in place.
 */
export async function deleteSponsor(
  profile: AdminProfile,
  id: string,
): Promise<SponsorMutationResult> {
  if (!isSuperAdmin(profile)) {
    return { ok: false, reason: "FORBIDDEN" };
  }

  const sponsor = await findSponsor(id);

  if (!sponsor) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  try {
    await getMediaStorage().delete(sponsor.objectKey);
  } catch (error) {
    if (error instanceof MediaStorageError) {
      return { ok: false, reason: "STORAGE_ERROR" };
    }
    throw error;
  }

  await db.delete(sponsors).where(eq(sponsors.id, sponsor.id));

  return { ok: true };
}
