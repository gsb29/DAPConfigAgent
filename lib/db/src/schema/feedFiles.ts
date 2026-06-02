import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { isdsTable } from "./isds";

export const feedStatusEnum = ["unreviewed", "reviewed_with_feedback", "reviewed_confirmed"] as const;
export type FeedStatus = typeof feedStatusEnum[number];

export const feedFilesTable = pgTable("feed_files", {
  id: serial("id").primaryKey(),
  isdId: integer("isd_id").notNull().references(() => isdsTable.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  fileUrl: text("file_url").notNull(),
  status: text("status").notNull().default("unreviewed"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertFeedFileSchema = createInsertSchema(feedFilesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFeedFile = z.infer<typeof insertFeedFileSchema>;
export type FeedFile = typeof feedFilesTable.$inferSelect;
