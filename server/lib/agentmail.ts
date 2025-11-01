import * as AgentMail from 'agentmail';

let agentmailClient: any = null;

async function getAccessToken() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('Authentication not available');
  }

  const connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=agentmail',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  const apiKey = connectionSettings?.settings?.api_key;

  if (!connectionSettings || !apiKey) {
    throw new Error('AgentMail not connected');
  }
  
  return apiKey;
}

export async function getAgentMailClient() {
  if (!agentmailClient) {
    const apiKey = await getAccessToken();
    agentmailClient = AgentMail({ apiKey });
  }
  return agentmailClient;
}

export async function createInbox(domain?: string) {
  const client = await getAgentMailClient();
  return await client.inboxes.create({ domain });
}

export async function listMessages(inboxId: string) {
  const client = await getAgentMailClient();
  return await client.inboxes.messages.list({ inboxId });
}

export async function sendEmail(inboxId: string, to: string, subject: string, text: string) {
  const client = await getAgentMailClient();
  return await client.inboxes.messages.send({
    inboxId,
    to,
    subject,
    text,
  });
}
