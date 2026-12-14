-- Enable pgvector
create extension if not exists vector;

-- Add structured output + embedding columns to roasts
alter table roasts add column if not exists embedding vector(1024);
alter table roasts add column if not exists severity int;
alter table roasts add column if not exists issues text[];
alter table roasts add column if not exists fix_code text;
alter table roasts add column if not exists verdict text;

-- Vector similarity index (Cohere embed-english-v3.0 = 1024 dims)
create index if not exists roasts_embedding_idx
  on roasts using ivfflat (embedding vector_cosine_ops) with (lists = 50);

-- Vector RAG function
create or replace function match_roasts_vector(
  query_embedding vector(1024),
  match_category text,
  match_count int default 3
)
returns table(code text, roast text, severity int, verdict text)
language sql stable as $$
  select code, roast, severity, verdict
  from roasts
  where category = match_category
    and embedding is not null
  order by embedding <=> query_embedding
  limit match_count;
$$;

-- Logs table for LLM observability
create table if not exists logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  source text,
  model text,
  latency_ms int,
  prompt_tokens int,
  completion_tokens int,
  category text,
  success boolean,
  error text
);
