"use client";

import React, { useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import clsx from 'clsx';

type Tone = 'professional' | 'casual' | 'persuasive' | 'technical' | 'storytelling';

export default function Page() {
  const [prompt, setPrompt] = useState('Write a comprehensive blog post about the benefits of TypeScript for large-scale React applications.');
  const [tone, setTone] = useState<Tone>('professional');
  const [language, setLanguage] = useState('en');
  const [length, setLength] = useState(1200);
  const [keywords, setKeywords] = useState('TypeScript, React, scaling, maintainability, developer experience');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [title, setTitle] = useState('');
  const [outline, setOutline] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const controllerRef = useRef<AbortController | null>(null);

  const estimatedReadTime = useMemo(() => {
    const words = Math.round(output.split(/\s+/).length);
    const minutes = Math.max(1, Math.round(words / 225));
    return `${minutes} min read`;
  }, [output]);

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setOutput('');
    setTitle('');
    setOutline([]);
    setError(null);

    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, tone, language, length, keywords }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const text = await res.text();
        throw new Error(text || 'Generation failed');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        // Stream is newline-delimited JSON chunks
        const parts = buffer.split('\n');
        buffer = parts.pop() ?? '';
        for (const part of parts) {
          if (!part.trim()) continue;
          try {
            const msg = JSON.parse(part);
            if (msg.type === 'title') setTitle(msg.data);
            if (msg.type === 'outline') setOutline(msg.data);
            if (msg.type === 'content') setOutput(prev => prev + msg.data);
            if (msg.type === 'error') setError(msg.data);
          } catch {}
        }
      }
    } catch (err: any) {
      setError(err.message || 'Unknown error');
    } finally {
      setLoading(false);
      controllerRef.current = null;
    }
  }

  function handleStop() {
    controllerRef.current?.abort();
  }

  return (
    <main className="container py-10 space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">Agentic Writer</h1>
        <p className="text-neutral-400">Generate full blog posts from a short brief.</p>
      </header>

      <section className="card">
        <form className="space-y-4" onSubmit={handleGenerate}>
          <div>
            <label className="block text-sm mb-1">Brief prompt</label>
            <textarea
              className="input min-h-[120px]"
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Describe the topic, audience, angle, and desired outcomes"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm mb-1">Tone</label>
              <select className="input" value={tone} onChange={e => setTone(e.target.value as Tone)}>
                <option value="professional">Professional</option>
                <option value="casual">Casual</option>
                <option value="persuasive">Persuasive</option>
                <option value="technical">Technical</option>
                <option value="storytelling">Storytelling</option>
              </select>
            </div>
            <div>
              <label className="block text-sm mb-1">Language</label>
              <input className="input" value={language} onChange={e => setLanguage(e.target.value)} placeholder="en, es, fr, ..." />
            </div>
            <div>
              <label className="block text-sm mb-1">Target length (words)</label>
              <input type="number" className="input" value={length} onChange={e => setLength(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-sm mb-1">SEO keywords (comma separated)</label>
              <input className="input" value={keywords} onChange={e => setKeywords(e.target.value)} placeholder="keyword1, keyword2" />
            </div>
          </div>

          <div className="flex gap-3">
            <button type="submit" className={clsx('button', loading && 'opacity-70')} disabled={loading}>
              {loading ? 'Generating…' : 'Generate post'}
            </button>
            <button type="button" className="button bg-neutral-800 hover:bg-neutral-700" onClick={handleStop} disabled={!loading}>
              Stop
            </button>
          </div>
        </form>
      </section>

      {error && (
        <div className="card border-red-900 bg-red-950/40 text-red-200">
          <p className="text-sm">{error}</p>
        </div>
      )}

      <section className="space-y-4">
        {title && (
          <div className="card">
            <h2 className="text-2xl font-semibold">{title}</h2>
            <p className="text-sm text-neutral-400">{estimatedReadTime}</p>
          </div>
        )}
        {outline.length > 0 && (
          <div className="card">
            <h3 className="font-medium mb-2">Outline</h3>
            <ol className="list-decimal list-inside space-y-1 text-neutral-300">
              {outline.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ol>
          </div>
        )}
        {output && (
          <article className="prose prose-invert prose-neutral max-w-none card">
            <ReactMarkdown>{output}</ReactMarkdown>
          </article>
        )}
      </section>
    </main>
  );
}
