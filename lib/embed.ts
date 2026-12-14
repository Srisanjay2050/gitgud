const COHERE_API_KEY = process.env.COHERE_API_KEY;

export async function getEmbedding(text: string): Promise<number[] | null> {
  if (!COHERE_API_KEY) return null;

  try {
    const res = await fetch("https://api.cohere.com/v2/embed", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${COHERE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "embed-english-v3.0",
        texts: [text.slice(0, 2048)],
        input_type: "search_document",
        embedding_types: ["float"],
      }),
    });

    if (!res.ok) return null;
    const json = await res.json();
    return json.embeddings?.float?.[0] ?? null;
  } catch {
    return null;
  }
}

export async function getQueryEmbedding(text: string): Promise<number[] | null> {
  if (!COHERE_API_KEY) return null;

  try {
    const res = await fetch("https://api.cohere.com/v2/embed", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${COHERE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "embed-english-v3.0",
        texts: [text.slice(0, 2048)],
        input_type: "search_query",
        embedding_types: ["float"],
      }),
    });

    if (!res.ok) return null;
    const json = await res.json();
    return json.embeddings?.float?.[0] ?? null;
  } catch {
    return null;
  }
}
