"use client";
import { useState, useEffect } from "react";

const categories = ["DSA", "React", "Node.js", "Python", "General", "CSS"];

type RoastResult = {
  id?: string;
  roast: string;
  severity?: number;
  issues?: string[];
  fix_code?: string;
  verdict?: string;
};

type RoastRecord = {
  id: string;
  code: string;
  category: string;
  roast: string;
  severity?: number;
  verdict?: string;
  created_at: string;
};

function SeverityBar({ score }: { score: number }) {
  const color =
    score <= 3 ? "#22c55e" : score <= 6 ? "#f97316" : "#ef4444";
  const label =
    score <= 3 ? "Clean" : score <= 5 ? "Needs Work" : score <= 7 ? "Yikes" : "Disaster";
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
        <div
          style={{ width: `${(score / 10) * 100}%`, background: color }}
          className="h-full rounded-full transition-all duration-700"
        />
      </div>
      <span style={{ color }} className="text-xs font-mono font-bold w-16 text-right">
        {score}/10 {label}
      </span>
    </div>
  );
}

export default function Home() {
  const [code, setCode] = useState("");
  const [category, setCategory] = useState("DSA");
  const [result, setResult] = useState<RoastResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<RoastRecord[]>([]);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { data } = await supabase
      .from("roasts")
      .select("id, code, category, roast, severity, verdict, created_at")
      .order("created_at", { ascending: false })
      .limit(5);
    if (data) setHistory(data);
  };

  const handleRoast = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/roast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, category }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ roast: "API is slammed right now. Try 💬 Chat mode instead — it works great." });
      } else {
        setResult(data);
        fetchHistory();
      }
    } catch {
      setResult({ roast: "Something broke. Ironic." });
    }
    setLoading(false);
  };

  const handleCopy = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.roast);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareCopy = () => {
    if (!result?.id) return;
    navigator.clipboard.writeText(`${window.location.origin}/roast/${result.id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="min-h-screen bg-[#0a0a0a] text-white p-8" style={{ maxWidth: "720px", margin: "0 auto" }}>
      <div className="flex items-start justify-between mb-1">
        <h1 className="text-3xl font-medium">
          Git<span className="text-orange-500">Gud</span> 🔥
        </h1>
        <div className="flex gap-2 mt-1">
          <a
            href="/dashboard"
            className="text-xs px-3 py-1.5 border border-zinc-700 rounded-full text-zinc-400 hover:border-zinc-500 hover:text-zinc-300 transition-all"
          >
            📊 Dashboard
          </a>
          <a
            href="/chat"
            className="text-xs px-3 py-1.5 border border-zinc-700 rounded-full text-zinc-400 hover:border-orange-500 hover:text-orange-400 transition-all"
          >
            💬 Chat mode
          </a>
        </div>
      </div>
      <p className="text-zinc-500 text-sm mb-8">Paste your code. Get destroyed. Learn something.</p>

      <div className="flex gap-2 flex-wrap mb-4">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-4 py-1.5 rounded-full text-xs border transition-all ${category === cat
              ? "bg-orange-500 border-orange-500 text-white font-medium"
              : "bg-transparent border-zinc-700 text-zinc-400 hover:border-zinc-500"
              }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <textarea
        className="w-full h-48 bg-[#111] border border-zinc-700 rounded-xl p-4 font-mono text-sm text-zinc-200 resize-none focus:outline-none focus:border-orange-500 transition-colors"
        placeholder="// paste your crime here..."
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />

      <button
        onClick={handleRoast}
        disabled={loading || !code.trim()}
        className="mt-3 w-full py-3.5 bg-orange-500 hover:bg-orange-600 disabled:bg-zinc-800 disabled:text-zinc-600 rounded-xl font-medium text-base transition-all"
      >
        {loading ? "Roasting..." : "Roast My Code 🔥"}
      </button>

      {result && (
        <div className="mt-6 bg-[#111] border border-zinc-700 rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-orange-500 text-xs uppercase tracking-widest">Senior Dev Verdict</span>
            <div className="flex gap-2">
              {result.id && (
                <button
                  onClick={handleShareCopy}
                  className="text-xs text-zinc-500 border border-zinc-700 px-3 py-1 rounded-md hover:border-zinc-500 transition-all"
                >
                  {copied ? "copied!" : "share link"}
                </button>
              )}
              <button
                onClick={handleCopy}
                className="text-xs text-zinc-500 border border-zinc-700 px-3 py-1 rounded-md hover:border-zinc-500 transition-all"
              >
                copy
              </button>
            </div>
          </div>

          {/* Verdict badge + severity bar */}
          {result.verdict && (
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">{result.verdict}</span>
              {result.severity != null && (
                <div className="flex-1 ml-4">
                  <SeverityBar score={result.severity} />
                </div>
              )}
            </div>
          )}

          {/* Main roast */}
          <p className="text-zinc-300 text-sm leading-relaxed">{result.roast}</p>

          {/* Issues list */}
          {result.issues && result.issues.length > 0 && (
            <div>
              <p className="text-zinc-500 text-xs uppercase tracking-widest mb-2">Issues Found</p>
              <ul className="space-y-1">
                {result.issues.map((issue, i) => (
                  <li key={i} className="flex gap-2 text-sm text-zinc-400">
                    <span className="text-red-400 mt-0.5">✕</span>
                    <span>{issue}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Fixed code */}
          {result.fix_code && result.fix_code.trim() && (
            <div>
              <p className="text-zinc-500 text-xs uppercase tracking-widest mb-2">How It Should Look</p>
              <pre className="bg-[#0a0a0a] border border-zinc-800 rounded-lg p-4 text-xs text-green-400 font-mono overflow-x-auto whitespace-pre-wrap">
                {result.fix_code}
              </pre>
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-10">
          <h2 className="text-zinc-500 text-xs uppercase tracking-widest mb-4">Recent Roasts</h2>
          <div className="flex flex-col gap-3">
            {history.map((r) => (
              <a
                key={r.id}
                href={`/roast/${r.id}`}
                className="bg-[#111] border border-zinc-800 rounded-xl p-4 hover:border-zinc-600 transition-all"
              >
                <div className="flex justify-between items-center mb-2">
                  <div className="flex gap-2 items-center">
                    <span className="text-orange-500 text-xs">{r.category}</span>
                    {r.verdict && <span className="text-zinc-600 text-xs">· {r.verdict}</span>}
                  </div>
                  <span className="text-zinc-600 text-xs">{new Date(r.created_at).toLocaleDateString()}</span>
                </div>
                <p className="text-zinc-400 text-xs font-mono truncate">{r.code.slice(0, 80)}...</p>
              </a>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
