import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const inboxes = pgTable("inboxes", {
  id: varchar("id").primaryKey(),
  email: text("email").notNull(),
  domain: text("domain"),
  agentmailInboxId: text("agentmail_inbox_id").notNull(),
  autoReplyEnabled: boolean("auto_reply_enabled").notNull().default(false),
  verifiedEmails: text("verified_emails").array().notNull().default(sql`ARRAY[]::text[]`),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
});

export const emails = pgTable("emails", {
  id: varchar("id").primaryKey(),
  inboxId: varchar("inbox_id").notNull().references(() => inboxes.id),
  agentmailMessageId: text("agentmail_message_id").notNull(),
  threadId: text("thread_id"),
  from: text("from").notNull(),
  subject: text("subject").notNull(),
  body: text("body"),
  htmlBody: text("html_body"),
  receivedAt: timestamp("received_at").notNull(),
  syncedToDrive: timestamp("synced_to_drive"),
  driveFileId: text("drive_file_id"),
  attachments: jsonb("attachments"),
  metadata: jsonb("metadata"),
  archived: boolean("archived").notNull().default(false),
  read: boolean("read").notNull().default(false),
});

export const insertInboxSchema = createInsertSchema(inboxes).omit({
  id: true,
  createdAt: true,
});

export const insertEmailSchema = createInsertSchema(emails).omit({
  id: true,
  archived: true,
  read: true,
});

export type InsertInbox = z.infer<typeof insertInboxSchema>;
export type Inbox = typeof inboxes.$inferSelect;

export type InsertEmail = z.infer<typeof insertEmailSchema>;
export type Email = typeof emails.$inferSelect;

export type DriveEmail = {
  id: string;
  fileName: string;
  content: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  webViewLink?: string;
  createdTime: string;
};
