import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export interface DocumentRequest {
  isDocumentRequest: boolean;
  searchQuery?: string;
  reason?: string;
}

export async function detectDocumentRequest(emailData: {
  from: string;
  subject: string;
  body: string;
}): Promise<DocumentRequest> {
  const prompt = `Analyze the following email to determine if the sender is requesting documents, files, or information retrieval.

Email:
From: ${emailData.from}
Subject: ${emailData.subject}
Body: ${emailData.body}

Respond in JSON format:
{
  "isDocumentRequest": true/false,
  "searchQuery": "search terms to find the documents (company name, subject, or keywords)",
  "reason": "brief explanation of what they're looking for"
}

Examples of document requests:
- "Can you send me the contract for ABC Company?"
- "I need the proposal we sent to XYZ Corp"
- "Do you have the meeting notes from last week?"
- "Send me all documents related to Project Phoenix"

If it's NOT a document request (just a general message or question), set isDocumentRequest to false.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are an AI that analyzes emails and detects document retrieval requests. Always respond with valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 200,
      response_format: { type: 'json_object' },
    });

    const result = JSON.parse(completion.choices[0]?.message?.content || '{}');
    return {
      isDocumentRequest: result.isDocumentRequest || false,
      searchQuery: result.searchQuery,
      reason: result.reason,
    };
  } catch (error) {
    console.error('Error detecting document request:', error);
    return { isDocumentRequest: false };
  }
}

export async function generateAutoReply(emailData: {
  from: string;
  subject: string;
  body: string;
}): Promise<string> {
  const prompt = `You are a helpful email assistant. Generate a brief, professional auto-reply email acknowledging receipt of the following email. 

The reply should:
- Thank the sender for their email
- Confirm that their request/message has been received
- Be personalized based on the email content
- Be warm and professional
- Keep it concise (2-3 sentences max)

Original email:
From: ${emailData.from}
Subject: ${emailData.subject}
Body: ${emailData.body}

Generate only the reply text, without any greeting or signature.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a professional email assistant that generates concise, friendly auto-reply messages.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 150,
    });

    return completion.choices[0]?.message?.content || 
      'Thank you for your email. Your request has been received and will be processed shortly.';
  } catch (error) {
    console.error('Error generating auto-reply:', error);
    return 'Thank you for your email. Your request has been received and will be processed shortly.';
  }
}

export async function generateDocumentReply(
  foundDocuments: Array<{ name: string; webViewLink?: string }>,
  searchQuery: string
): Promise<string> {
  if (foundDocuments.length === 0) {
    return `Thank you for your request. I searched for "${searchQuery}" but couldn't find any matching documents in Google Drive. Please let me know if you'd like me to search with different terms.`;
  }

  const docList = foundDocuments
    .map((doc, idx) => `${idx + 1}. ${doc.name}${doc.webViewLink ? ` (${doc.webViewLink})` : ''}`)
    .join('\n');

  return `Thank you for your request! I found ${foundDocuments.length} document${foundDocuments.length > 1 ? 's' : ''} matching "${searchQuery}":\n\n${docList}\n\nThe documents are attached to this email. Let me know if you need anything else!`;
}
