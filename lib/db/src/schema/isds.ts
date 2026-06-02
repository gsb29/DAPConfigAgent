import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const isdsTable = pgTable("isds", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertIsdSchema = createInsertSchema(isdsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertIsd = z.infer<typeof insertIsdSchema>;
export type Isd = typeof isdsTable.$inferSelect;
