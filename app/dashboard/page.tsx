"use client";
import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Log = {
  id: string;
  created_at: string;
  source: string;
  model: string;
  latency_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  category: string;
  success: boolean;
  error?: string;
};

type Stats = {
  total: number;
  success: number;
  avgLatency: number;
  totalTokens: number;
  byModel: Record<string, number>;
  byCategory: Record<string, number>;
  bySource: Record<string, number>;
  recentErrors: string[];
};

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-[#111] border border-zinc-800 rounded-xl p-4">
      <p className="text-zinc-500 text-xs uppercase tracking-widest mb-1">{label}</p>
      <p className="text-2xl font-semibold text-white">{value}</p>
      {sub && <p className="text-zinc-500 text-xs mt-1">{sub}</p>}
    </div>
  );
}

function BarList({ data, label }: { data: Record<string, number>; label: string }) {
  const max = Math.max(...Object.values(data), 1);
  return (
    <div className="bg-[#111] border border-zinc-800 rounded-xl p-4">
      <p className="text-zinc-500 text-xs uppercase tracking-widest mb-3">{label}</p>
      <div className="space-y-2">
        {Object.entries(data)
          .sort(([, a], [, b]) => b - a)
          .map(([key, count]) => (
            <div key={key} className="flex items-center gap-3">
              <span className="text-zinc-400 text-xs w-32 truncate">{key || "unknown"}</span>
              <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-500 rounded-full"
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </div>
              <span className="text-zinc-400 text-xs w-6 text-right">{count}</span>
            </div>
          ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const { data } = await supabase
      .from("logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (!data) { setLoading(false); return; }
    setLogs(data.slice(0, 20));

    const success = data.filter((l) => l.success);
    const avgLatency = success.length
      ? Math.round(success.reduce((s, l) => s + (l.latency_ms || 0), 0) / success.length)
      : 0;
    const totalTokens = data.reduce((s, l) => s + (l.prompt_tokens || 0) + (l.completion_tokens || 0), 0);

    const byModel: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    const bySource: Record<string, number> = {};

    for (const l of data) {
      byModel[l.model] = (byModel[l.model] || 0) + 1;
      if (l.category) byCategory[l.category] = (byCategory[l.category] || 0) + 1;
      bySource[l.source] = (bySource[l.source] || 0) + 1;
    }

    const recentErrors = data
      .filter((l) => !l.success && l.error)
      .slice(0, 3)
      .map((l) => l.error!);

    setStats({ total: data.length, success: success.length, avgLatency, totalTokens, byModel, byCategory, bySource, recentErrors });
    setLoading(false);
  };

  const successRate = stats ? Math.round((stats.success / stats.total) * 100) : 0;

  return (
    <main className="min-h-screen bg-[#0a0a0a] text-white p-8" style={{ maxWidth: "900px", margin: "0 auto" }}>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-medium">📊 Observability Dashboard</h1>
          <p className="text-zinc-500 text-sm mt-1">Live LLM metrics for GitGud</p>
        </div>
        <a href="/" className="text-xs px-3 py-1.5 border border-zinc-700 rounded-full text-zinc-400 hover:border-zinc-500 transition-all">
          ← back
        </a>
      </div>

      {loading ? (
        <p className="text-zinc-500">Loading metrics...</p>
      ) : !stats || stats.total === 0 ? (
        <p className="text-zinc-500">No data yet — roast some code first.</p>
      ) : (
        <>
          {/* KPI row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <StatCard label="Total Requests" value={stats.total} />
            <StatCard label="Success Rate" value={`${successRate}%`} sub={`${stats.success} / ${stats.total}`} />
            <StatCard label="Avg Latency" value={`${(stats.avgLatency / 1000).toFixed(1)}s`} sub="successful calls" />
            <StatCard label="Total Tokens" value={stats.totalTokens.toLocaleString()} sub="prompt + completion" />
          </div>

          {/* Bar charts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
            <BarList data={stats.byModel} label="Calls by Model" />
            <BarList data={stats.byCategory} label="Calls by Category" />
            <BarList data={stats.bySource} label="Source (roast / chat)" />
          </div>

          {/* Recent errors */}
          {stats.recentErrors.length > 0 && (
            <div className="bg-[#111] border border-red-900 rounded-xl p-4 mb-6">
              <p className="text-red-400 text-xs uppercase tracking-widest mb-2">Recent Errors</p>
              {stats.recentErrors.map((e, i) => (
                <p key={i} className="text-zinc-400 text-xs font-mono truncate">{e}</p>
              ))}
            </div>
          )}

          {/* Request log */}
          <div className="bg-[#111] border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800">
              <p className="text-zinc-500 text-xs uppercase tracking-widest">Recent Requests</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-zinc-600 border-b border-zinc-800">
                    <th className="text-left px-4 py-2">Time</th>
                    <th className="text-left px-4 py-2">Source</th>
                    <th className="text-left px-4 py-2">Model</th>
                    <th className="text-left px-4 py-2">Category</th>
                    <th className="text-right px-4 py-2">Latency</th>
                    <th className="text-right px-4 py-2">Tokens</th>
                    <th className="text-center px-4 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id} className="border-b border-zinc-800/50 hover:bg-zinc-900/40">
                      <td className="px-4 py-2 text-zinc-500">
                        {new Date(l.created_at).toLocaleTimeString()}
                      </td>
                      <td className="px-4 py-2 text-zinc-400">{l.source}</td>
                      <td className="px-4 py-2 text-zinc-400 font-mono truncate max-w-[140px]">{l.model || "—"}</td>
                      <td className="px-4 py-2 text-zinc-400">{l.category || "—"}</td>
                      <td className="px-4 py-2 text-right text-zinc-400">
                        {l.latency_ms ? `${(l.latency_ms / 1000).toFixed(1)}s` : "—"}
                      </td>
                      <td className="px-4 py-2 text-right text-zinc-400">
                        {(l.prompt_tokens || 0) + (l.completion_tokens || 0) || "—"}
                      </td>
                      <td className="px-4 py-2 text-center">
                        {l.success
                          ? <span className="text-green-500">✓</span>
                          : <span className="text-red-400">✕</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
