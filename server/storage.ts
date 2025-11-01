import { type Inbox, type InsertInbox, type Email, type InsertEmail } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getInbox(id: string): Promise<Inbox | undefined>;
  getInboxByAgentmailId(agentmailInboxId: string): Promise<Inbox | undefined>;
  getAllInboxes(): Promise<Inbox[]>;
  createInbox(inbox: InsertInbox): Promise<Inbox>;
  
  getEmail(id: string): Promise<Email | undefined>;
  getEmailsByInboxId(inboxId: string): Promise<Email[]>;
  getEmailByAgentmailMessageId(agentmailMessageId: string): Promise<Email | undefined>;
  createEmail(email: InsertEmail): Promise<Email>;
  updateEmailDriveSync(id: string, driveFileId: string, webViewLink: string): Promise<Email | undefined>;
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
      id,
      createdAt: new Date(),
    };
    this.inboxes.set(id, inbox);
    return inbox;
  }

  async getEmail(id: string): Promise<Email | undefined> {
    return this.emails.get(id);
  }

  async getEmailsByInboxId(inboxId: string): Promise<Email[]> {
    return Array.from(this.emails.values())
      .filter((email) => email.inboxId === inboxId)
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
      id,
      receivedAt: insertEmail.receivedAt || new Date(),
      syncedToDrive: insertEmail.syncedToDrive || null,
      driveFileId: insertEmail.driveFileId || null,
      metadata: insertEmail.metadata || null,
    };
    this.emails.set(id, email);
    return email;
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
}

export const storage = new MemStorage();
