import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export interface EmailAnalysis {
  type: 'question' | 'document_request' | 'general';
  searchQuery?: string;
  question?: string;
  reason?: string;
}

export interface DocumentRequest {
  isDocumentRequest: boolean;
  searchQuery?: string;
  reason?: string;
}

export interface FolderSuggestion {
  primaryTopic: string;
  alternativeTopics: string[];
  confidence: 'high' | 'medium' | 'low';
  reason: string;
  needsClarification: boolean;
  clarificationQuestion?: string;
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

export async function analyzeEmailIntent(emailData: {
  from: string;
  subject: string;
  body: string;
}): Promise<EmailAnalysis> {
  const prompt = `Analyze the following email to determine what the sender wants:

Email:
From: ${emailData.from}
Subject: ${emailData.subject}
Body: ${emailData.body}

Classify as:
- "question": Asking a specific question that needs an answer (e.g., "What is the rent?" "When does the lease end?")
- "document_request": Requesting documents to be sent (e.g., "Send me the contract" "Can you share the report?")
- "general": General message, greeting, or other

Respond in JSON format:
{
  "type": "question" | "document_request" | "general",
  "searchQuery": "keywords to search for relevant documents (required for question and document_request)",
  "question": "the specific question being asked (only for type: question)",
  "reason": "brief explanation"
}`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are an AI that analyzes emails and classifies user intent. Always respond with valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 250,
      response_format: { type: 'json_object' },
    });

    const result = JSON.parse(completion.choices[0]?.message?.content || '{}');
    return {
      type: result.type || 'general',
      searchQuery: result.searchQuery,
      question: result.question,
      reason: result.reason,
    };
  } catch (error) {
    console.error('Error analyzing email intent:', error);
    return { type: 'general' };
  }
}

export async function answerQuestionFromDocuments(
  question: string,
  documentContents: Array<{ filename: string; text: string }>
): Promise<string> {
  if (documentContents.length === 0) {
    return `I couldn't find any documents to answer your question: "${question}". Please let me know if you'd like me to search with different terms.`;
  }

  const contextText = documentContents
    .map(doc => `--- ${doc.filename} ---\n${doc.text}`)
    .join('\n\n');

  const prompt = `Based on the following document contents, please answer this question:

Question: ${question}

Documents:
${contextText.substring(0, 12000)}

Provide a direct, concise answer. If the information is not in the documents, say so.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that answers questions based on provided documents. Be concise and accurate.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 500,
    });

    const answer = completion.choices[0]?.message?.content || 'I was unable to find an answer to your question in the documents.';
    
    // Add source attribution
    const sources = documentContents.map(doc => doc.filename).join(', ');
    return `${answer}\n\n(Source: ${sources})`;
  } catch (error) {
    console.error('Error answering question:', error);
    return 'I encountered an error while analyzing the documents. Please try again.';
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

export async function suggestEmailFolder(emailData: {
  from: string;
  subject: string;
  body: string;
  existingFolders?: string[];
}): Promise<FolderSuggestion> {
  const folderContext = emailData.existingFolders && emailData.existingFolders.length > 0
    ? `\n\nExisting folders in Google Drive:\n${emailData.existingFolders.join(', ')}`
    : '';

  const prompt = `Analyze this email and suggest how to organize it into folders based on its topic/content.

Email:
From: ${emailData.from}
Subject: ${emailData.subject}
Body: ${emailData.body}${folderContext}

Your task:
1. Identify the main topic/theme of this email (e.g., "Invoices", "Project Alpha", "HR Documents", "Customer Support")
2. Check if it matches any existing folders
3. Suggest alternative folder names if applicable
4. Assess your confidence level
5. Determine if clarification is needed

Respond in JSON format:
{
  "primaryTopic": "Main folder name (short, clear, 1-3 words)",
  "alternativeTopics": ["alternative1", "alternative2"],
  "confidence": "high" | "medium" | "low",
  "reason": "Brief explanation of why this topic was chosen",
  "needsClarification": true/false,
  "clarificationQuestion": "Question to ask sender (only if needsClarification is true)"
}

Guidelines:
- Use existing folder names when the email clearly belongs there
- Create descriptive, professional folder names for new topics
- Set confidence to "low" and needsClarification to true if the email is vague
- Example clarification question: "I received your email about the project. Which project folder should I file this under: Project Alpha or Project Beta?"`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are an AI that helps organize emails into topic-based folders. Always respond with valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.4,
      max_tokens: 300,
      response_format: { type: 'json_object' },
    });

    const result = JSON.parse(completion.choices[0]?.message?.content || '{}');
    return {
      primaryTopic: result.primaryTopic || 'General',
      alternativeTopics: result.alternativeTopics || [],
      confidence: result.confidence || 'medium',
      reason: result.reason || '',
      needsClarification: result.needsClarification || false,
      clarificationQuestion: result.clarificationQuestion,
    };
  } catch (error) {
    console.error('Error suggesting folder:', error);
    return {
      primaryTopic: 'General',
      alternativeTopics: [],
      confidence: 'low',
      reason: 'Error analyzing email',
      needsClarification: false,
    };
  }
}
