import React, { useEffect, useState, useCallback } from "react";
import { getArticles, voteArticle, flagArticle } from "../api";
import { useAuth } from "../context/AuthContext";

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso)) / 1000;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function ArticleList({ candidateId, refreshKey }) {
  const { user } = useAuth();
  const [data, setData] = useState({ data: [], pagination: { total: 0 } });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getArticles(candidateId, { page, limit: 10, status: "approved" });
      setData(res.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [candidateId, page, refreshKey]);

  useEffect(() => { fetchArticles(); }, [fetchArticles]);

  async function handleVote(articleId, vote) {
    if (!user) return;
    try {
      await voteArticle(articleId, vote);
      fetchArticles();
    } catch {}
  }

  async function handleFlag(articleId) {
    if (!user) return;
    if (!confirm("Report this article link as inappropriate?")) return;
    try {
      await flagArticle(articleId);
    } catch {}
  }

  if (loading) return <div className="py-6 text-center text-gray-400 text-sm">Loading articles…</div>;
  if (!data.data.length) return <div className="py-6 text-center text-gray-400 text-sm">No articles submitted yet.</div>;

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">{data.pagination.total} article{data.pagination.total !== 1 ? "s" : ""}</p>
      {data.data.map((a) => (
        <div key={a.id} className="border border-gray-100 rounded-xl p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <a
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-blue-700 hover:underline line-clamp-2"
              >
                {a.title || a.url}
              </a>
              <div className="flex items-center gap-2 mt-1 text-xs text-gray-400">
                <span className="bg-gray-100 px-1.5 py-0.5 rounded">{a.domain}</span>
                <span>by {a.submitted_by || "Anonymous"}</span>
                <span>{timeAgo(a.created_at)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                onClick={() => handleVote(a.id, "up")}
                className="text-xs px-2 py-1 rounded text-gray-500 hover:bg-gray-100 transition-colors"
              >
                ▲ {a.upvotes}
              </button>
              <button
                onClick={() => handleVote(a.id, "down")}
                className="text-xs px-2 py-1 rounded text-gray-500 hover:bg-gray-100 transition-colors"
              >
                ▼ {a.downvotes}
              </button>
              {user && (
                <button onClick={() => handleFlag(a.id)} className="text-xs text-gray-400 hover:text-red-500 px-1">
                  ⚑
                </button>
              )}
            </div>
          </div>
        </div>
      ))}

      {data.pagination.pages > 1 && (
        <div className="flex justify-center gap-2 pt-2">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary text-sm py-1 px-3">←</button>
          <span className="text-sm text-gray-500 self-center">Page {page} / {data.pagination.pages}</span>
          <button onClick={() => setPage((p) => Math.min(data.pagination.pages, p + 1))} disabled={page === data.pagination.pages} className="btn-secondary text-sm py-1 px-3">→</button>
        </div>
      )}
    </div>
  );
}
