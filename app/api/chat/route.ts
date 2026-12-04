import { NextRequest } from "next/server";

export const runtime = "edge";

const GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-70b-versatile",
  "llama3-70b-8192",
  "mixtral-8x7b-32768",
  "llama-3.1-8b-instant",
  "llama3-8b-8192",
];

export async function POST(req: NextRequest) {
  const { messages } = await req.json();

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
      return new Response(res.body, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
        },
      });
    }

    lastErr = await res.text();
    // 401 = bad key, stop immediately
    if (res.status === 401) break;
    // 400 = model not found, try next
  }

  return new Response(lastErr, { status: 400 });
}
