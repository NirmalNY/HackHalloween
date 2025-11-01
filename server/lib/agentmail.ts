import { AgentMailClient } from 'agentmail';

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=agentmail',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || !connectionSettings.settings.api_key) {
    throw new Error('AgentMail not connected');
  }
  return { apiKey: connectionSettings.settings.api_key };
}

export async function getAgentMailClient() {
  const { apiKey } = await getCredentials();
  return new AgentMailClient({
    baseUrl: "https://api.agentmail.to",
    apiKey: apiKey
  });
}

export async function createInbox(domain?: string) {
  const client = await getAgentMailClient();
  return await client.inboxes.create({ domain });
}

export async function listMessages(inboxId: string) {
  const client = await getAgentMailClient();
  return await client.inboxes.messages.list(inboxId);
}

export async function sendEmail(inboxId: string, to: string, subject: string, text: string) {
  const client = await getAgentMailClient();
  return await client.inboxes.messages.send(inboxId, {
    to,
    subject,
    text,
  });
}

export async function getMessage(inboxId: string, messageId: string) {
  const client = await getAgentMailClient();
  return await client.inboxes.messages.get(inboxId, messageId);
}

export async function getAttachment(inboxId: string, messageId: string, attachmentId: string) {
  const client = await getAgentMailClient();
  const apiKey = (client as any)._options?.apiKey;
  
  if (!apiKey) {
    throw new Error('AgentMail API key not available');
  }
  
  const url = `https://api.agentmail.to/v0/inboxes/${inboxId}/messages/${messageId}/attachments/${attachmentId}`;
  const response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${apiKey}`,
    },
  });
  
  if (!response.ok) {
    throw new Error(`Failed to download attachment: ${response.status} ${response.statusText}`);
  }
  
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function replyToEmail(inboxId: string, messageId: string, text: string, attachments?: Array<{ filename: string; content: Buffer; contentType: string }>) {
  const client = await getAgentMailClient();
  
  const replyData: any = { text };
  
  if (attachments && attachments.length > 0) {
    replyData.attachments = attachments.map(att => ({
      filename: att.filename,
      content: att.content.toString('base64'),
      contentType: att.contentType,
    }));
  }
  
  return await client.inboxes.messages.reply(inboxId, messageId, replyData);
}
