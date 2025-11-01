import { type Inbox, type InsertInbox, type Email, type InsertEmail, inboxes, emails } from "@shared/schema";
import { randomUUID } from "crypto";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq, and, ne } from "drizzle-orm";

export interface IStorage {
  getInbox(id: string): Promise<Inbox | undefined>;
  getInboxByAgentmailId(agentmailInboxId: string): Promise<Inbox | undefined>;
  getAllInboxes(): Promise<Inbox[]>;
  createInbox(inbox: InsertInbox): Promise<Inbox>;
  updateInboxAutoReply(id: string, enabled: boolean): Promise<Inbox | undefined>;
  updateInboxVerifiedEmails(id: string, verifiedEmails: string[]): Promise<Inbox | undefined>;
  
  getEmail(id: string): Promise<Email | undefined>;
  getEmailsByInboxId(inboxId: string): Promise<Email[]>;
  getEmailsByThreadId(threadId: string): Promise<Email[]>;
  getEmailByAgentmailMessageId(agentmailMessageId: string): Promise<Email | undefined>;
  createEmail(email: InsertEmail): Promise<Email>;
  updateEmail(id: string, updates: Partial<Email>): Promise<Email | undefined>;
  updateEmailDriveSync(id: string, driveFileId: string, webViewLink: string): Promise<Email | undefined>;
  archiveEmail(id: string, archived: boolean): Promise<Email | undefined>;
  archiveAllEmails(inboxId: string, archived: boolean): Promise<number>;
  markEmailAsRead(id: string, read: boolean): Promise<Email | undefined>;
}

export class MemStorage implements IStorage {
  private inboxes: Map<string, Inbox>;
  private emails: Map<string, Email>;

  constructor() {
    this.inboxes = new Map();
    this.emails = new Map();
  }

  async getInbox(id: string): Promise<Inbox | undefined> {
    return this.inboxes.get(id);
  }

  async getInboxByAgentmailId(agentmailInboxId: string): Promise<Inbox | undefined> {
    return Array.from(this.inboxes.values()).find(
      (inbox) => inbox.agentmailInboxId === agentmailInboxId,
    );
  }

  async getAllInboxes(): Promise<Inbox[]> {
    return Array.from(this.inboxes.values());
  }

  async createInbox(insertInbox: InsertInbox): Promise<Inbox> {
    const id = randomUUID();
    const inbox: Inbox = { 
      ...insertInbox,
      domain: insertInbox.domain || null,
      autoReplyEnabled: false,
      verifiedEmails: [],
      id,
      createdAt: new Date(),
    };
    this.inboxes.set(id, inbox);
    return inbox;
  }

  async updateInboxAutoReply(id: string, enabled: boolean): Promise<Inbox | undefined> {
    const inbox = this.inboxes.get(id);
    if (!inbox) return undefined;

    const updated: Inbox = {
      ...inbox,
      autoReplyEnabled: enabled,
    };
    this.inboxes.set(id, updated);
    return updated;
  }

  async updateInboxVerifiedEmails(id: string, verifiedEmails: string[]): Promise<Inbox | undefined> {
    const inbox = this.inboxes.get(id);
    if (!inbox) return undefined;

    const updated: Inbox = {
      ...inbox,
      verifiedEmails,
    };
    this.inboxes.set(id, updated);
    return updated;
  }

  async getEmail(id: string): Promise<Email | undefined> {
    return this.emails.get(id);
  }

  async getEmailsByInboxId(inboxId: string): Promise<Email[]> {
    return Array.from(this.emails.values())
      .filter((email) => email.inboxId === inboxId)
      .sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime());
  }

  async getEmailsByThreadId(threadId: string): Promise<Email[]> {
    return Array.from(this.emails.values())
      .filter((email) => email.threadId === threadId)
      .sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime());
  }

  async getEmailByAgentmailMessageId(agentmailMessageId: string): Promise<Email | undefined> {
    return Array.from(this.emails.values()).find(
      (email) => email.agentmailMessageId === agentmailMessageId,
    );
  }

  async createEmail(insertEmail: InsertEmail): Promise<Email> {
    const id = randomUUID();
    const email: Email = { 
      ...insertEmail,
      body: insertEmail.body || null,
      htmlBody: insertEmail.htmlBody || null,
      threadId: insertEmail.threadId || null,
      id,
      receivedAt: insertEmail.receivedAt || new Date(),
      syncedToDrive: insertEmail.syncedToDrive || null,
      driveFileId: insertEmail.driveFileId || null,
      attachments: insertEmail.attachments || null,
      metadata: insertEmail.metadata || null,
      archived: false,
      read: false,
    };
    this.emails.set(id, email);
    return email;
  }

  async updateEmail(id: string, updates: Partial<Email>): Promise<Email | undefined> {
    const email = this.emails.get(id);
    if (!email) return undefined;

    const updated: Email = {
      ...email,
      ...updates,
    };
    this.emails.set(id, updated);
    return updated;
  }

  async updateEmailDriveSync(id: string, driveFileId: string, webViewLink: string): Promise<Email | undefined> {
    const email = this.emails.get(id);
    if (!email) return undefined;

    const currentMetadata = (email.metadata as any) || {};
    const updated: Email = {
      ...email,
      syncedToDrive: new Date(),
      driveFileId,
      metadata: {
        ...currentMetadata,
        driveFileId,
        webViewLink,
      },
    };
    this.emails.set(id, updated);
    return updated;
  }

  async archiveEmail(id: string, archived: boolean): Promise<Email | undefined> {
    const email = this.emails.get(id);
    if (!email) return undefined;

    const updated: Email = {
      ...email,
      archived,
    };
    this.emails.set(id, updated);
    return updated;
  }

  async archiveAllEmails(inboxId: string, archived: boolean): Promise<number> {
    let count = 0;
    for (const email of this.emails.values()) {
      if (email.inboxId === inboxId && email.archived !== archived) {
        const updated: Email = {
          ...email,
          archived,
        };
        this.emails.set(email.id, updated);
        count++;
      }
    }
    return count;
  }

  async markEmailAsRead(id: string, read: boolean): Promise<Email | undefined> {
    const email = this.emails.get(id);
    if (!email) return undefined;

    const updated: Email = {
      ...email,
      read,
    };
    this.emails.set(id, updated);
    return updated;
  }
}

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql);

export class DbStorage implements IStorage {
  async getInbox(id: string): Promise<Inbox | undefined> {
    const result = await db.select().from(inboxes).where(eq(inboxes.id, id));
    return result[0];
  }

  async getInboxByAgentmailId(agentmailInboxId: string): Promise<Inbox | undefined> {
    const result = await db.select().from(inboxes).where(eq(inboxes.agentmailInboxId, agentmailInboxId));
    return result[0];
  }

  async getAllInboxes(): Promise<Inbox[]> {
    return await db.select().from(inboxes);
  }

  async createInbox(insertInbox: InsertInbox): Promise<Inbox> {
    const id = randomUUID();
    const inbox: typeof inboxes.$inferInsert = {
      ...insertInbox,
      id,
    };
    await db.insert(inboxes).values(inbox);
    return { ...inbox, createdAt: new Date() } as Inbox;
  }

  async updateInboxAutoReply(id: string, enabled: boolean): Promise<Inbox | undefined> {
    const inbox = await this.getInbox(id);
    if (!inbox) return undefined;

    await db.update(inboxes)
      .set({ autoReplyEnabled: enabled })
      .where(eq(inboxes.id, id));
    
    return await this.getInbox(id);
  }

  async updateInboxVerifiedEmails(id: string, verifiedEmails: string[]): Promise<Inbox | undefined> {
    const inbox = await this.getInbox(id);
    if (!inbox) return undefined;

    await db.update(inboxes)
      .set({ verifiedEmails })
      .where(eq(inboxes.id, id));
    
    return await this.getInbox(id);
  }

  async getEmail(id: string): Promise<Email | undefined> {
    const result = await db.select().from(emails).where(eq(emails.id, id));
    return result[0];
  }

  async getEmailsByInboxId(inboxId: string): Promise<Email[]> {
    const result = await db.select().from(emails).where(eq(emails.inboxId, inboxId));
    return result.sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime());
  }

  async getEmailsByThreadId(threadId: string): Promise<Email[]> {
    const result = await db.select().from(emails).where(eq(emails.threadId, threadId));
    return result.sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime());
  }

  async getEmailByAgentmailMessageId(agentmailMessageId: string): Promise<Email | undefined> {
    const result = await db.select().from(emails).where(eq(emails.agentmailMessageId, agentmailMessageId));
    return result[0];
  }

  async createEmail(insertEmail: InsertEmail): Promise<Email> {
    const id = randomUUID();
    const email: typeof emails.$inferInsert = {
      ...insertEmail,
      id,
    };
    await db.insert(emails).values(email);
    return { ...email, receivedAt: insertEmail.receivedAt || new Date(), archived: false, read: false } as Email;
  }

  async updateEmail(id: string, updates: Partial<Email>): Promise<Email | undefined> {
    const email = await this.getEmail(id);
    if (!email) return undefined;

    await db.update(emails)
      .set(updates as any)
      .where(eq(emails.id, id));
    
    return await this.getEmail(id);
  }

  async updateEmailDriveSync(id: string, driveFileId: string, webViewLink: string): Promise<Email | undefined> {
    const email = await this.getEmail(id);
    if (!email) return undefined;

    const currentMetadata = (email.metadata as any) || {};
    await db.update(emails)
      .set({
        syncedToDrive: new Date(),
        driveFileId,
        metadata: {
          ...currentMetadata,
          driveFileId,
          webViewLink,
        },
      })
      .where(eq(emails.id, id));
    
    return await this.getEmail(id);
  }

  async archiveEmail(id: string, archived: boolean): Promise<Email | undefined> {
    const email = await this.getEmail(id);
    if (!email) return undefined;

    await db.update(emails)
      .set({ archived })
      .where(eq(emails.id, id));
    
    return await this.getEmail(id);
  }

  async archiveAllEmails(inboxId: string, archived: boolean): Promise<number> {
    const result = await db.update(emails)
      .set({ archived })
      .where(
        and(
          eq(emails.inboxId, inboxId),
          ne(emails.archived, archived)
        )
      );
    
    return result.rowCount || 0;
  }

  async markEmailAsRead(id: string, read: boolean): Promise<Email | undefined> {
    const email = await this.getEmail(id);
    if (!email) return undefined;

    await db.update(emails)
      .set({ read })
      .where(eq(emails.id, id));
    
    return await this.getEmail(id);
  }
}

export const storage = new DbStorage();
