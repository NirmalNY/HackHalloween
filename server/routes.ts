import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { createInbox, listMessages, sendEmail, getMessage, getAttachment, replyToEmail } from "./lib/agentmail";
import { getOrCreateFolder, uploadEmailAsTextFile, uploadFile, getEmailsFromDrive, searchDriveFiles, downloadFile, getFileMetadata, extractTextFromFile, listAllTopicFolders, findBestMatchingFolder } from "./lib/google-drive";
import { insertInboxSchema, insertEmailSchema } from "@shared/schema";
import { generateAutoReply, detectDocumentRequest, generateDocumentReply, analyzeEmailIntent, answerQuestionFromDocuments, suggestEmailFolder } from "./lib/ai-reply";

// Helper function to extract email address from "Name <email@domain.com>" format
function extractEmailAddress(emailString: string): string {
  const match = emailString.match(/<([^>]+)>/);
  return match ? match[1] : emailString;
}

// Helper function for intelligent email filing
async function intelligentlyFileEmail(
  email: { from: string; subject: string; body: string },
  messageId: string,
  inbox: { id: string; email: string; agentmailInboxId: string },
  rootFolder: { id: string; name: string },
  inboxFolder: { id: string; name: string }
): Promise<{ folder: { id: string; name: string }; sentClarification: boolean }> {
  try {
    // Get list of existing topic folders
    const existingFolders = await listAllTopicFolders(inboxFolder.id!);
    const folderNames = existingFolders.map(f => f.name!).filter(Boolean);
    
    // Get AI suggestions for folder topic
    const suggestion = await suggestEmailFolder({
      from: email.from,
      subject: email.subject,
      body: email.body || '',
      existingFolders: folderNames,
    });
    
    console.log('Folder suggestion:', suggestion);
    
    // If clarification is needed, send auto-reply and use General folder
    // BUT: Don't send clarification to ourselves to avoid infinite loops
    const senderEmail = extractEmailAddress(email.from);
    if (suggestion.needsClarification && suggestion.clarificationQuestion && senderEmail !== inbox.email) {
      try {
        await replyToEmail(
          inbox.agentmailInboxId, 
          messageId, 
          suggestion.clarificationQuestion
        );
        console.log('Sent clarification email');
      } catch (err) {
        console.error('Failed to send clarification email:', err);
      }
      
      // File in General folder for now
      const generalFolder = await getOrCreateFolder('General', inboxFolder.id!);
      return { folder: generalFolder, sentClarification: true };
    }
    
    // Try to find existing matching folder
    const matchingFolder = await findBestMatchingFolder(
      suggestion.primaryTopic,
      suggestion.alternativeTopics,
      inboxFolder.id!
    );
    
    if (matchingFolder) {
      console.log(`Using existing folder: ${matchingFolder.name}`);
      return { folder: matchingFolder, sentClarification: false };
    }
    
    // Create new topic folder
    const newFolder = await getOrCreateFolder(suggestion.primaryTopic, inboxFolder.id!);
    console.log(`Created new topic folder: ${newFolder.name}`);
    return { folder: newFolder, sentClarification: false };
    
  } catch (error) {
    console.error('Error in intelligent filing:', error);
    // Fallback to sender-based folder on error
    const senderFolder = await getOrCreateFolder(email.from, inboxFolder.id!);
    return { folder: senderFolder, sentClarification: false };
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize or get the single inbox
  // Create a new inbox with optional custom domain
  app.post("/api/inboxes", async (req, res) => {
    try {
      const { domain } = req.body;
      
      console.log('Creating AgentMail inbox with domain:', domain || 'default');
      const agentmailInbox = await createInbox(domain);
      console.log('AgentMail inbox response:', agentmailInbox);
      
      const inbox = await storage.createInbox({
        email: agentmailInbox.inboxId,
        domain: domain || null,
        agentmailInboxId: agentmailInbox.inboxId,
      });
      
      res.json(inbox);
    } catch (error: any) {
      console.error('Error creating inbox:', error);
      res.status(500).json({ error: error.message || 'Failed to create inbox' });
    }
  });

  app.post("/api/inboxes/init", async (req, res) => {
    try {
      // Check if we already have an inbox
      const existingInboxes = await storage.getAllInboxes();
      if (existingInboxes.length > 0) {
        return res.json(existingInboxes[0]);
      }
      
      // Create new inbox
      console.log('Creating AgentMail inbox...');
      const agentmailInbox = await createInbox(undefined);
      console.log('AgentMail inbox response:', agentmailInbox);
      
      const inbox = await storage.createInbox({
        email: agentmailInbox.inboxId,
        domain: null,
        agentmailInboxId: agentmailInbox.inboxId,
      });
      
      res.json(inbox);
    } catch (error: any) {
      console.error('Error initializing inbox:', error);
      res.status(500).json({ error: error.message || 'Failed to initialize inbox' });
    }
  });

  // Get all inboxes
  app.get("/api/inboxes", async (req, res) => {
    try {
      const inboxes = await storage.getAllInboxes();
      res.json(inboxes);
    } catch (error: any) {
      console.error('Error fetching inboxes:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch inboxes' });
    }
  });

  // Get a specific inbox
  app.get("/api/inboxes/:id", async (req, res) => {
    try {
      const inbox = await storage.getInbox(req.params.id);
      if (!inbox) {
        return res.status(404).json({ error: 'Inbox not found' });
      }
      res.json(inbox);
    } catch (error: any) {
      console.error('Error fetching inbox:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch inbox' });
    }
  });

  // Toggle auto-reply for an inbox
  app.patch("/api/inboxes/:id/auto-reply", async (req, res) => {
    try {
      const inbox = await storage.getInbox(req.params.id);
      if (!inbox) {
        return res.status(404).json({ error: 'Inbox not found' });
      }

      const { enabled } = req.body;
      if (typeof enabled !== 'boolean') {
        return res.status(400).json({ error: 'enabled must be a boolean' });
      }

      const updated = await storage.updateInboxAutoReply(req.params.id, enabled);
      res.json(updated);
    } catch (error: any) {
      console.error('Error updating auto-reply:', error);
      res.status(500).json({ error: error.message || 'Failed to update auto-reply setting' });
    }
  });

  // Update verified emails for an inbox
  app.patch("/api/inboxes/:id/verified-emails", async (req, res) => {
    try {
      const inbox = await storage.getInbox(req.params.id);
      if (!inbox) {
        return res.status(404).json({ error: 'Inbox not found' });
      }

      const { verifiedEmails } = req.body;
      if (!Array.isArray(verifiedEmails)) {
        return res.status(400).json({ error: 'verifiedEmails must be an array' });
      }

      // Validate and normalize each email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const normalizedEmails: string[] = [];
      for (const email of verifiedEmails) {
        if (typeof email !== 'string' || !emailRegex.test(email)) {
          return res.status(400).json({ error: `Invalid email format: ${email}` });
        }
        // Normalize: trim and lowercase
        normalizedEmails.push(email.trim().toLowerCase());
      }

      const updated = await storage.updateInboxVerifiedEmails(req.params.id, normalizedEmails);
      res.json(updated);
    } catch (error: any) {
      console.error('Error updating verified emails:', error);
      res.status(500).json({ error: error.message || 'Failed to update verified emails' });
    }
  });

  // Archive/unarchive an email
  app.patch("/api/emails/:id/archive", async (req, res) => {
    try {
      const { archived } = req.body;
      if (typeof archived !== 'boolean') {
        return res.status(400).json({ error: 'archived must be a boolean' });
      }

      const email = await storage.archiveEmail(req.params.id, archived);
      if (!email) {
        return res.status(404).json({ error: 'Email not found' });
      }

      res.json(email);
    } catch (error: any) {
      console.error('Error archiving email:', error);
      res.status(500).json({ error: error.message || 'Failed to archive email' });
    }
  });

  // Archive/unarchive all emails in an inbox
  app.post("/api/inboxes/:id/archive-all", async (req, res) => {
    try {
      const inbox = await storage.getInbox(req.params.id);
      if (!inbox) {
        return res.status(404).json({ error: 'Inbox not found' });
      }

      const { archived } = req.body;
      if (typeof archived !== 'boolean') {
        return res.status(400).json({ error: 'archived must be a boolean' });
      }

      const count = await storage.archiveAllEmails(req.params.id, archived);
      res.json({ count, archived });
    } catch (error: any) {
      console.error('Error archiving all emails:', error);
      res.status(500).json({ error: error.message || 'Failed to archive all emails' });
    }
  });

  // Fetch messages from AgentMail and sync to storage and Google Drive
  app.post("/api/inboxes/:id/sync", async (req, res) => {
    try {
      const inbox = await storage.getInbox(req.params.id);
      if (!inbox) {
        return res.status(404).json({ error: 'Inbox not found' });
      }

      const messagesResponse: any = await listMessages(inbox.agentmailInboxId);
      console.log('Messages response:', messagesResponse);
      
      // Handle both array and object with messages property
      const messages = Array.isArray(messagesResponse) 
        ? messagesResponse 
        : (messagesResponse?.messages || messagesResponse?.items || []);
      
      const newEmails = [];
      const syncResults = [];
      
      for (const message of messages) {
        const messageId = message.messageId || message.id;
        console.log('Processing message:', { messageId, subject: message.subject });
        
        // Skip emails from ourselves to avoid processing self-replies
        const messageSenderEmail = extractEmailAddress(message.from);
        if (messageSenderEmail === inbox.email) {
          console.log('Skipping self-sent email');
          continue;
        }
        
        // Check if sender is verified (if verification is enabled)
        // Normalize both sides for case-insensitive comparison
        const normalizedSenderEmail = messageSenderEmail.toLowerCase();
        const normalizedVerifiedEmails = inbox.verifiedEmails.map(e => e.toLowerCase());
        
        if (inbox.verifiedEmails.length > 0 && !normalizedVerifiedEmails.includes(normalizedSenderEmail)) {
          console.log(`Unverified sender: ${messageSenderEmail}, rejecting email`);
          
          // Check if we already processed this message (sent rejection or stored it)
          const existing = await storage.getEmailByAgentmailMessageId(messageId);
          if (!existing) {
            // Send rejection message
            const rejectionMessage = "Your email is unverified. Please reach out to your IT admin for further permissions.";
            try {
              await replyToEmail(inbox.agentmailInboxId, messageId, rejectionMessage);
              console.log(`Rejection email sent to ${messageSenderEmail}`);
              
              // Store a marker to prevent duplicate rejection messages
              await storage.createEmail({
                inboxId: inbox.id,
                agentmailMessageId: messageId,
                threadId: message.threadId || null,
                from: message.from,
                subject: `[REJECTED] ${message.subject || '(No subject)'}`,
                body: `This email was rejected because the sender is not in the verified whitelist.`,
                htmlBody: null,
                receivedAt: new Date(message.timestamp || message.created_at),
                syncedToDrive: null,
                driveFileId: null,
                metadata: { ...message, rejected: true },
              });
            } catch (replyError: any) {
              console.error('Error sending rejection email:', replyError);
            }
          }
          continue;
        }
        
        const existing = await storage.getEmailByAgentmailMessageId(messageId);
        console.log('Existing email check:', existing ? 'FOUND' : 'NOT FOUND');
        
        if (!existing) {
          console.log('Creating new email:', { 
            messageId, 
            from: message.from, 
            subject: message.subject 
          });
          
          const email = await storage.createEmail({
            inboxId: inbox.id,
            agentmailMessageId: messageId,
            threadId: message.threadId || null,
            from: message.from,
            subject: message.subject || '(No subject)',
            body: message.preview || message.text || null,
            htmlBody: message.html || null,
            receivedAt: new Date(message.timestamp || message.created_at),
            syncedToDrive: null,
            driveFileId: null,
            metadata: message,
          });
          
          console.log('Email created successfully:', email.id);
          newEmails.push(email);
          
          // Send auto-reply if enabled and email is not from ourselves
          const senderEmailAddress = extractEmailAddress(email.from);
          if (inbox.autoReplyEnabled && senderEmailAddress !== inbox.email) {
            try {
              const emailBody = email.body || email.htmlBody || '';
              
              // Analyze email intent (question, document request, or general)
              const analysis = await analyzeEmailIntent({
                from: email.from,
                subject: email.subject,
                body: emailBody,
              });
              
              console.log(`Email intent: ${analysis.type}`, analysis.reason);
              
              if (analysis.type === 'question' && analysis.question) {
                // User is asking a question - search for documents and extract text to answer
                console.log(`Question detected: "${analysis.question}"`);
                
                // Use searchQuery if provided, otherwise use the question itself
                const searchQuery = analysis.searchQuery || analysis.question;
                console.log(`Search query: "${searchQuery}"`);
                
                const searchResults = await searchDriveFiles(searchQuery, 5);
                console.log(`Found ${searchResults.length} documents in Google Drive`);
                
                // Extract text from documents (PDFs and text files)
                const documentContents: Array<{ filename: string; text: string }> = [];
                
                for (const file of searchResults) {
                  try {
                    const text = await extractTextFromFile(file.id!, file.mimeType || '');
                    if (text) {
                      documentContents.push({
                        filename: file.name || 'Unnamed',
                        text: text.substring(0, 10000), // Limit to prevent token overflow
                      });
                      console.log(`Extracted text from: ${file.name} (${text.length} chars)`);
                    }
                  } catch (extractError: any) {
                    console.error(`Error extracting text from ${file.name}:`, extractError);
                  }
                }
                
                // Use AI to answer the question based on document contents
                const answer = await answerQuestionFromDocuments(analysis.question, documentContents);
                
                // Send answer (no attachments, just the intelligent response)
                await replyToEmail(inbox.agentmailInboxId, messageId, answer);
                console.log(`Question answered and sent to ${email.from}`);
                
              } else if (analysis.type === 'document_request' && analysis.searchQuery) {
                // User wants documents sent - search and attach files
                console.log(`Document request detected: "${analysis.searchQuery}"`);
                
                const searchResults = await searchDriveFiles(analysis.searchQuery, 5);
                console.log(`Found ${searchResults.length} documents in Google Drive`);
                
                // Download documents and prepare attachments (deduplicate by filename)
                const attachments: Array<{ filename: string; content: Buffer; contentType: string }> = [];
                const successfulFiles: Array<{ name: string; webViewLink?: string }> = [];
                const seenFilenames = new Set<string>();
                
                for (const file of searchResults) {
                  const filename = file.name || 'document';
                  
                  // Skip duplicate filenames
                  if (seenFilenames.has(filename)) {
                    console.log(`Skipping duplicate file: ${filename}`);
                    continue;
                  }
                  
                  try {
                    const fileContent = await downloadFile(file.id!);
                    attachments.push({
                      filename,
                      content: fileContent,
                      contentType: file.mimeType || 'application/octet-stream',
                    });
                    successfulFiles.push({
                      name: filename,
                      webViewLink: file.webViewLink
                    });
                    seenFilenames.add(filename);
                    console.log(`Downloaded: ${filename}`);
                  } catch (downloadError: any) {
                    console.error(`Error downloading ${filename}:`, downloadError);
                  }
                }
                
                // Generate reply with only successfully downloaded documents
                const replyText = await generateDocumentReply(
                  successfulFiles,
                  analysis.searchQuery
                );
                
                // Send reply with attachments
                await replyToEmail(inbox.agentmailInboxId, messageId, replyText, attachments.length > 0 ? attachments : undefined);
                console.log(`Document reply sent to ${email.from} with ${attachments.length} attachment(s)`);
                
              } else {
                // General message - send standard auto-reply
                const replyText = await generateAutoReply({
                  from: email.from,
                  subject: email.subject,
                  body: emailBody,
                });
                
                await replyToEmail(inbox.agentmailInboxId, messageId, replyText);
                console.log(`Auto-reply sent to ${email.from}`);
              }
            } catch (replyError: any) {
              console.error('Error sending auto-reply:', replyError);
            }
          }
          
          // Automatically sync to Google Drive
          try {
            const rootFolder = await getOrCreateFolder('AgentMail Emails');
            const inboxFolder = await getOrCreateFolder(inbox.email, rootFolder.id!);
            
            // Use intelligent filing to determine the best folder
            const { folder: topicFolder, sentClarification } = await intelligentlyFileEmail(
              { 
                from: email.from, 
                subject: email.subject, 
                body: email.body || ''
              },
              messageId,
              inbox,
              rootFolder,
              inboxFolder
            );
            
            if (sentClarification) {
              console.log('Clarification email sent, filing in General folder');
            }
            
            const senderFolder = topicFolder;

            // Fetch full message details to get attachments
            let fullMessage: any = message;
            try {
              fullMessage = await getMessage(inbox.agentmailInboxId, messageId);
              console.log('Full message with attachments:', { 
                messageId, 
                hasAttachments: !!fullMessage.attachments,
                attachmentCount: fullMessage.attachments?.length 
              });
            } catch (err) {
              console.log('Could not fetch full message, using list data:', err);
            }

            const date = email.receivedAt.toISOString().split('T')[0];
            const safeSubject = email.subject.replace(/[^a-z0-9]/gi, '_').substring(0, 50);
            
            const uploadedFiles: any[] = [];

            // Handle attachments if they exist
            if (fullMessage.attachments && fullMessage.attachments.length > 0) {
              console.log(`Processing ${fullMessage.attachments.length} attachments`);
              
              for (const attachment of fullMessage.attachments) {
                try {
                  const attachmentName = attachment.filename || attachment.name || 'attachment';
                  const mimeType = attachment.contentType || attachment.mimeType || 'application/octet-stream';
                  
                  // Get attachment content using AgentMail API
                  let attachmentContent: Buffer;
                  
                  if (attachment.attachmentId) {
                    // Download from AgentMail using attachment ID
                    console.log(`Downloading attachment ${attachmentName} with ID ${attachment.attachmentId}`);
                    attachmentContent = await getAttachment(
                      inbox.agentmailInboxId, 
                      messageId, 
                      attachment.attachmentId
                    );
                  } else if (attachment.content) {
                    // Base64 encoded content
                    attachmentContent = Buffer.from(attachment.content, 'base64');
                  } else if (attachment.url) {
                    // Download from URL
                    const response = await fetch(attachment.url);
                    attachmentContent = Buffer.from(await response.arrayBuffer());
                  } else {
                    console.error('Attachment has no attachmentId, content, or URL:', attachment);
                    continue;
                  }

                  const attachmentFile = await uploadFile(
                    attachmentName,
                    attachmentContent,
                    mimeType,
                    senderFolder.id!
                  );

                  uploadedFiles.push({
                    name: attachmentName,
                    driveFileId: attachmentFile.id,
                    webViewLink: attachmentFile.webViewLink,
                    mimeType: mimeType,
                  });

                  console.log(`Uploaded attachment: ${attachmentName} (${mimeType})`);
                } catch (attachmentError: any) {
                  console.error(`Error uploading attachment:`, attachmentError);
                }
              }
            }

            // Also save email body as text file
            const emailContent = `From: ${email.from}
To: ${inbox.email}
Subject: ${email.subject}
Date: ${email.receivedAt.toLocaleString()}
${uploadedFiles.length > 0 ? `\nAttachments: ${uploadedFiles.map(f => f.name).join(', ')}` : ''}

${email.body || email.htmlBody || '(No content)'}`;

            const fileName = `${date}_${safeSubject}.txt`;
            const driveFile = await uploadEmailAsTextFile(
              fileName,
              emailContent,
              senderFolder.id!
            );

            await storage.updateEmailDriveSync(email.id, driveFile.id!, driveFile.webViewLink || '');
            
            // Save attachment metadata to the database
            if (uploadedFiles.length > 0) {
              await storage.updateEmail(email.id, {
                attachments: uploadedFiles as any,
              });
            }
            
            syncResults.push({
              emailId: email.id,
              syncedToDrive: true,
              driveFileId: driveFile.id,
              attachments: uploadedFiles,
            });
          } catch (driveError: any) {
            console.error('Error auto-syncing to Drive:', driveError);
            syncResults.push({
              emailId: email.id,
              syncedToDrive: false,
              error: driveError.message,
            });
          }
        }
      }
      
      res.json({ 
        synced: newEmails.length,
        emails: newEmails,
        driveSync: syncResults,
      });
    } catch (error: any) {
      console.error('Error syncing messages:', error);
      res.status(500).json({ error: error.message || 'Failed to sync messages' });
    }
  });

  // Get emails for an inbox
  app.get("/api/inboxes/:id/emails", async (req, res) => {
    try {
      const inbox = await storage.getInbox(req.params.id);
      if (!inbox) {
        return res.status(404).json({ error: 'Inbox not found' });
      }

      const emails = await storage.getEmailsByInboxId(inbox.id);
      res.json(emails);
    } catch (error: any) {
      console.error('Error fetching emails:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch emails' });
    }
  });

  // Get all emails in a thread
  app.get("/api/emails/thread/:threadId", async (req, res) => {
    try {
      const { threadId } = req.params;
      if (!threadId) {
        return res.status(400).json({ error: 'Thread ID is required' });
      }

      const emails = await storage.getEmailsByThreadId(threadId);
      res.json(emails);
    } catch (error: any) {
      console.error('Error fetching thread emails:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch thread emails' });
    }
  });

  // Send an email
  app.post("/api/inboxes/:id/send", async (req, res) => {
    try {
      const inbox = await storage.getInbox(req.params.id);
      if (!inbox) {
        return res.status(404).json({ error: 'Inbox not found' });
      }

      const sendSchema = insertEmailSchema.pick({ 
        from: true, 
        subject: true, 
        body: true 
      }).extend({
        to: insertEmailSchema.shape.from,
        text: insertEmailSchema.shape.body,
      }).omit({ from: true, body: true });
      
      const parseResult = sendSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          error: 'Invalid request body',
          details: parseResult.error.errors,
        });
      }

      const { to, subject, text } = parseResult.data;
      console.log('Sending email with:', { to, subject, text, inboxId: inbox.agentmailInboxId });
      
      // Ensure all fields are strings
      const emailTo = to || '';
      const emailSubject = subject || '';
      const emailText = text || '';
      
      const result = await sendEmail(inbox.agentmailInboxId, emailTo, emailSubject, emailText);
      res.json(result);
    } catch (error: any) {
      console.error('Error sending email:', error);
      res.status(500).json({ error: error.message || 'Failed to send email' });
    }
  });

  // Sync email to Google Drive
  app.post("/api/emails/:id/sync-to-drive", async (req, res) => {
    try {
      const email = await storage.getEmail(req.params.id);
      if (!email) {
        return res.status(404).json({ error: 'Email not found' });
      }

      if (email.syncedToDrive && email.driveFileId) {
        return res.json({ 
          message: 'Email already synced to Google Drive',
          driveFileId: email.driveFileId,
        });
      }

      const inbox = await storage.getInbox(email.inboxId);
      if (!inbox) {
        return res.status(404).json({ error: 'Associated inbox not found' });
      }

      // Create folder structure: AgentMail Emails / {inbox email} / {sender email}
      const rootFolder = await getOrCreateFolder('AgentMail Emails');
      const inboxFolder = await getOrCreateFolder(inbox.email, rootFolder.id!);
      const senderFolder = await getOrCreateFolder(email.from, inboxFolder.id!);

      // Format email content
      const emailContent = `From: ${email.from}
To: ${inbox.email}
Subject: ${email.subject}
Date: ${email.receivedAt.toLocaleString()}

${email.body || email.htmlBody || '(No content)'}`;

      // Create safe filename
      const date = email.receivedAt.toISOString().split('T')[0];
      const safeSubject = email.subject.replace(/[^a-z0-9]/gi, '_').substring(0, 50);
      const fileName = `${date}_${safeSubject}.txt`;

      // Upload to Drive
      const driveFile = await uploadEmailAsTextFile(
        fileName,
        emailContent,
        senderFolder.id!
      );

      // Update email record with Drive metadata
      await storage.updateEmailDriveSync(email.id, driveFile.id!, driveFile.webViewLink || '');

      res.json({
        message: 'Email synced to Google Drive successfully',
        driveFileId: driveFile.id,
        webViewLink: driveFile.webViewLink,
      });
    } catch (error: any) {
      console.error('Error syncing to Google Drive:', error);
      res.status(500).json({ error: error.message || 'Failed to sync to Google Drive' });
    }
  });

  // Bulk sync all emails in an inbox to Google Drive
  app.post("/api/inboxes/:id/sync-all-to-drive", async (req, res) => {
    try {
      const inbox = await storage.getInbox(req.params.id);
      if (!inbox) {
        return res.status(404).json({ error: 'Inbox not found' });
      }

      const emails = await storage.getEmailsByInboxId(inbox.id);
      const unsyncedEmails = emails.filter(e => !e.syncedToDrive);

      const results = [];
      for (const email of unsyncedEmails) {
        try {
          // Create folder structure
          const rootFolder = await getOrCreateFolder('AgentMail Emails');
          const inboxFolder = await getOrCreateFolder(inbox.email, rootFolder.id!);
          const senderFolder = await getOrCreateFolder(email.from, inboxFolder.id!);

          // Format email content
          const emailContent = `From: ${email.from}
To: ${inbox.email}
Subject: ${email.subject}
Date: ${email.receivedAt.toLocaleString()}

${email.body || email.htmlBody || '(No content)'}`;

          // Create filename
          const date = email.receivedAt.toISOString().split('T')[0];
          const safeSubject = email.subject.replace(/[^a-z0-9]/gi, '_').substring(0, 50);
          const fileName = `${date}_${safeSubject}.txt`;

          // Upload
          const driveFile = await uploadEmailAsTextFile(
            fileName,
            emailContent,
            senderFolder.id!
          );

          // Update record
          await storage.updateEmailDriveSync(email.id, driveFile.id!, driveFile.webViewLink || '');

          results.push({
            emailId: email.id,
            success: true,
            driveFileId: driveFile.id,
          });
        } catch (error: any) {
          results.push({
            emailId: email.id,
            success: false,
            error: error.message,
          });
        }
      }

      res.json({
        total: unsyncedEmails.length,
        synced: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        results,
      });
    } catch (error: any) {
      console.error('Error bulk syncing to Google Drive:', error);
      res.status(500).json({ error: error.message || 'Failed to bulk sync to Google Drive' });
    }
  });

  // Get emails from Google Drive for a specific inbox
  app.get("/api/inboxes/:id/emails-from-drive", async (req, res) => {
    try {
      const inbox = await storage.getInbox(req.params.id);
      if (!inbox) {
        return res.status(404).json({ error: 'Inbox not found' });
      }

      const driveEmails = await getEmailsFromDrive(inbox.email);
      
      // Enrich Drive emails with attachment metadata from database
      const enrichedEmails = await Promise.all(driveEmails.map(async (driveEmail) => {
        // Find corresponding database email by driveFileId
        const dbEmails = await storage.getEmailsByInboxId(inbox.id);
        const dbEmail = dbEmails.find(e => e.driveFileId === driveEmail.id);
        
        if (dbEmail && dbEmail.attachments) {
          return {
            ...driveEmail,
            attachments: dbEmail.attachments,
            threadId: dbEmail.threadId,
          };
        }
        return driveEmail;
      }));
      
      res.json(enrichedEmails);
    } catch (error: any) {
      console.error('Error fetching emails from Google Drive:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch emails from Google Drive' });
    }
  });

  // Get all emails from Google Drive (across all inboxes)
  app.get("/api/drive/emails", async (req, res) => {
    try {
      const emails = await getEmailsFromDrive();
      res.json(emails);
    } catch (error: any) {
      console.error('Error fetching emails from Google Drive:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch emails from Google Drive' });
    }
  });

  // Mark an email as read/unread
  app.patch("/api/emails/:id/read", async (req, res) => {
    try {
      const { read } = req.body;
      
      if (typeof read !== 'boolean') {
        return res.status(400).json({ error: 'Invalid request body. "read" must be a boolean' });
      }

      const email = await storage.markEmailAsRead(req.params.id, read);
      
      if (!email) {
        return res.status(404).json({ error: 'Email not found' });
      }

      res.json(email);
    } catch (error: any) {
      console.error('Error marking email as read:', error);
      res.status(500).json({ error: error.message || 'Failed to mark email as read' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
