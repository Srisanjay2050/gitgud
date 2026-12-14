import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getEmbedding, getQueryEmbedding } from "@/lib/embed";

const GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
  "openai/gpt-oss-20b",
];

async function callGroq(prompt: string): Promise<{ roast: string; model: string; usage: { prompt_tokens: number; completion_tokens: number } }> {
  let lastErr = "";
  for (const model of GROQ_MODELS) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 700,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      return {
        roast: json.choices[0].message.content,
        model,
        usage: json.usage ?? { prompt_tokens: 0, completion_tokens: 0 },
      };
    }
    lastErr = await res.text();
    if (res.status === 401) break;
  }
  throw new Error(lastErr);
}

async function logRequest(data: {
  source: string; model: string; latency_ms: number;
  prompt_tokens: number; completion_tokens: number;
  category: string; success: boolean; error?: string;
}) {
  await supabase.from("logs").insert(data).then(() => {});
}

export async function POST(req: NextRequest) {
  const { code, category } = await req.json();
  const start = Date.now();

  // RAG: try vector search first, fall back to trgm
  let fewShotBlock = "";
  try {
    const queryEmbed = await getQueryEmbedding(code);
    if (queryEmbed) {
      const { data: examples } = await supabase.rpc("match_roasts_vector", {
        query_embedding: `[${queryEmbed.join(",")}]`,
        match_category: category,
        match_count: 3,
      });
      if (examples && examples.length > 0) {
        fewShotBlock = buildFewShot(examples);
      }
    }

    // Fall back to trgm if no vector results
    if (!fewShotBlock) {
      const { data: examples } = await supabase.rpc("match_roasts_trgm", {
        query_code: code,
        match_category: category,
        match_count: 3,
      });
      if (examples && examples.length > 0) {
        fewShotBlock = buildFewShot(examples);
      }
    }
  } catch (e) {
    console.warn("RAG lookup skipped:", (e as Error).message);
  }

  const prompt = `You are a savage senior developer who roasts bad code. Respond ONLY with valid JSON matching this exact schema:
{
  "roast": "2-3 line savage roast specific to the code problems",
  "severity": <integer 1-10, where 1=perfect, 10=disaster>,
  "issues": ["issue 1", "issue 2", "issue 3"],
  "fix_code": "the corrected code snippet",
  "verdict": "one of: Junior Disaster | Needs Work | Mid Tier | Decent | Actually Good"
}
${fewShotBlock}
Category: ${category}
Code:
\`\`\`
${code.slice(0, 2000)}
\`\`\`
Return only the JSON object, no markdown, no extra text.`;

  let result: Awaited<ReturnType<typeof callGroq>>;
  try {
    result = await callGroq(prompt);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown";
    await logRequest({ source: "roast", model: "unknown", latency_ms: Date.now() - start, prompt_tokens: 0, completion_tokens: 0, category, success: false, error: msg });
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  const latency = Date.now() - start;

  // Parse structured output — extract first {...} block from raw text
  let parsed: { roast: string; severity: number; issues: string[]; fix_code: string; verdict: string };
  try {
    const match = result.roast.match(/\{[\s\S]*\}/);
    parsed = JSON.parse(match ? match[0] : result.roast);
  } catch {
    parsed = { roast: result.roast, severity: 5, issues: [], fix_code: "", verdict: "Unknown" };
  }

  // Generate embedding for storage (async, don't block response)
  const embedPromise = getEmbedding(code);

  // Store roast
  const { data: row } = await supabase.from("roasts").insert({
    code,
    category,
    roast: parsed.roast,
    severity: parsed.severity,
    issues: parsed.issues,
    fix_code: parsed.fix_code,
    verdict: parsed.verdict,
  }).select().single();

  // Store embedding after insert
  embedPromise.then(async (embedding) => {
    if (embedding && row?.id) {
      await supabase.from("roasts").update({ embedding: `[${embedding.join(",")}]` }).eq("id", row.id);
    }
  });

  // Log the request
  await logRequest({
    source: "roast",
    model: result.model,
    latency_ms: latency,
    prompt_tokens: result.usage.prompt_tokens,
    completion_tokens: result.usage.completion_tokens,
    category,
    success: true,
  });

  return NextResponse.json({ ...parsed, id: row?.id });
}

function buildFewShot(examples: { code: string; roast: string }[]) {
  return `\nHere are previous roasts for style reference:\n` +
    examples.map((ex, i) =>
      `--- Example ${i + 1} ---\nCode: \`\`\`${ex.code.slice(0, 200)}\`\`\`\nRoast: ${ex.roast}\n`
    ).join("\n");
}
