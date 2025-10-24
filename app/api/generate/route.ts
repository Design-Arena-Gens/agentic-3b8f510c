import { NextRequest } from 'next/server';
import OpenAI from 'openai';

export const runtime = 'edge';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

function sysPrompt({ tone, language, length, keywords }: { tone: string; language: string; length: number; keywords: string; }) {
  return `You are an elite long-form content writer AI. Write a complete, well-structured blog post in ${language}.
- Tone: ${tone}
- Target length: ~${length} words
- Include and naturally weave in these SEO keywords: ${keywords}

Output only valid Markdown. Use:
- A compelling H1 title on the first line
- A short summary paragraph
- Descriptive H2/H3 section headings
- Bulleted lists or tables where helpful
- Code blocks if relevant
- A conclusion with clear takeaways and optional CTA`;
}

export async function POST(req: NextRequest) {
  try {
    const { prompt, tone = 'professional', language = 'en', length = 1200, keywords = '' } = await req.json();
    if (!prompt || typeof prompt !== 'string') {
      return new Response('Invalid prompt', { status: 400 });
    }
    if (!process.env.OPENAI_API_KEY) {
      return new Response('Missing OPENAI_API_KEY', { status: 500 });
    }

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: sysPrompt({ tone, language, length, keywords }) },
      { role: 'user', content: prompt }
    ];

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          // First create a title and outline for UX
          const titleResp = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
              { role: 'system', content: 'Generate an engaging blog post title only.' },
              { role: 'user', content: prompt }
            ],
            temperature: 0.7,
          });
          const title = titleResp.choices[0]?.message?.content?.trim() || 'Untitled Post';
          controller.enqueue(encoder.encode(JSON.stringify({ type: 'title', data: title }) + '\n'));

          const outlineResp = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
              { role: 'system', content: 'Create a concise outline as a JSON array of section headings.' },
              { role: 'user', content: `Topic: ${prompt}. Return only JSON array.` }
            ],
            temperature: 0.4,
          });
          let outline: string[] = [];
          try {
            const raw = outlineResp.choices[0]?.message?.content || '[]';
            outline = JSON.parse(raw.replace(/```json|```/g, '').trim());
          } catch {}
          controller.enqueue(encoder.encode(JSON.stringify({ type: 'outline', data: outline }) + '\n'));

          // Stream the full article as markdown
          const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages,
            temperature: 0.7,
            stream: true,
          });

          for await (const chunk of completion) {
            const delta = chunk.choices[0]?.delta?.content || '';
            if (delta) {
              controller.enqueue(encoder.encode(JSON.stringify({ type: 'content', data: delta }) + '\n'));
            }
          }
          controller.close();
        } catch (err: any) {
          controller.enqueue(encoder.encode(JSON.stringify({ type: 'error', data: err.message || 'Generation error' }) + '\n'));
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache'
      }
    });
  } catch (e: any) {
    return new Response(e.message || 'Server error', { status: 500 });
  }
}
