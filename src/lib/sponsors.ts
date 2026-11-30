import { asc } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { sponsorsTable as sponsors } from "@/db/schema/sponsors";

/** Every sponsor, in display order, read once per request. */
export const getSponsors = cache(async () =>
  db
    .select({
      id: sponsors.id,
      name: sponsors.name,
      objectKey: sponsors.objectKey,
      websiteUrl: sponsors.websiteUrl,
    })
    .from(sponsors)
    .orderBy(
      asc(sponsors.displayOrder),
      asc(sponsors.createdAt),
      asc(sponsors.id),
    ),
);

export type Sponsor = Awaited<ReturnType<typeof getSponsors>>[number];
