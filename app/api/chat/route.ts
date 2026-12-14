import { NextRequest } from "next/server";

export const runtime = "edge";

const GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
  "openai/gpt-oss-20b",
];

async function logToSupabase(data: object) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  fetch(`${url}/rest/v1/logs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      Authorization: `Bearer ${key}`,
      Prefer: "return=minimal",
    },
    body: JSON.stringify(data),
  }).catch(() => {});
}

export async function POST(req: NextRequest) {
  const { messages } = await req.json();
  const start = Date.now();

  const body = {
    messages: [
      {
        role: "system",
        content:
          "You are a savage but helpful senior developer. You roast bad code brutally but always explain how to fix it. Be concise, funny, and direct. No fluff.",
      },
      ...messages,
    ],
    stream: true,
    max_tokens: 1024,
  };

  let lastErr = "";
  for (const model of GROQ_MODELS) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({ ...body, model }),
    });

    if (res.ok) {
      logToSupabase({ source: "chat", model, latency_ms: Date.now() - start, success: true });
      return new Response(res.body, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "X-Model": model,
        },
      });
    }

    lastErr = await res.text();
    if (res.status === 401) break;
  }

  logToSupabase({ source: "chat", model: "unknown", latency_ms: Date.now() - start, success: false, error: lastErr });
  return new Response(lastErr, { status: 400 });
}
