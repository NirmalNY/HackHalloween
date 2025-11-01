import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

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
