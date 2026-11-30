import { sql } from "drizzle-orm";
import {
  check,
  integer,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * The alliance's sponsors, thanked above the public footer with their
 * logos, in `display_order`. The thank-you text is the `home_sponsors`
 * site content block.
 */
export const sponsorsTable = pgTable(
  "sponsors",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    objectKey: varchar("object_key", { length: 500 }).notNull(),
    websiteUrl: varchar("website_url", { length: 500 }),
    displayOrder: integer("display_order").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    check(
      "ck_sponsors_display_order_non_negative",
      sql`${table.displayOrder} >= 0`,
    ),
  ],
);
