import React, { useEffect, useState, useCallback } from "react";
import { getReviews, voteReview, flagReview, deleteReview } from "../api";
import { useAuth } from "../context/AuthContext";
import StarRating from "./StarRating";

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso)) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function ReviewList({ candidateId, refreshKey }) {
  const { user } = useAuth();
  const [data, setData] = useState({ data: [], pagination: { total: 0 } });
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("recent");
  const [loading, setLoading] = useState(true);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getReviews(candidateId, { page, limit: 10, sort });
      setData(res.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [candidateId, page, sort, refreshKey]);

  useEffect(() => { fetchReviews(); }, [fetchReviews]);

  async function handleVote(reviewId, vote) {
    if (!user) return;
    try {
      await voteReview(reviewId, vote);
      fetchReviews();
    } catch {}
  }

  async function handleFlag(reviewId) {
    if (!user) return;
    if (!confirm("Report this review as inappropriate?")) return;
    try {
      await flagReview(reviewId);
      fetchReviews();
    } catch {}
  }

  async function handleDelete(reviewId) {
    if (!confirm("Delete this review?")) return;
    try {
      await deleteReview(reviewId);
      fetchReviews();
    } catch {}
  }

  if (loading) return <div className="py-6 text-center text-gray-400 text-sm">Loading reviews…</div>;
  if (!data.data.length) return <div className="py-6 text-center text-gray-400 text-sm">No reviews yet. Be the first!</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{data.pagination.total} review{data.pagination.total !== 1 ? "s" : ""}</p>
        <select
          className="text-sm border border-gray-200 rounded px-2 py-1 focus:outline-none"
          value={sort}
          onChange={(e) => { setSort(e.target.value); setPage(1); }}
        >
          <option value="recent">Most recent</option>
          <option value="helpful">Most helpful</option>
        </select>
      </div>

      {data.data.map((r) => (
        <div key={r.id} className="border border-gray-100 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StarRating value={r.rating} />
              <span className="text-sm font-medium text-gray-700">{r.author_name || "Anonymous"}</span>
            </div>
            <span className="text-xs text-gray-400">{timeAgo(r.created_at)}</span>
          </div>
          {r.review_text && <p className="text-sm text-gray-700 leading-relaxed">{r.review_text}</p>}
          <div className="flex items-center gap-3 pt-1">
            <button
              onClick={() => handleVote(r.id, "up")}
              className={`flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors ${
                r.my_vote === "up" ? "bg-green-100 text-green-700" : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              ▲ {r.upvotes}
            </button>
            <button
              onClick={() => handleVote(r.id, "down")}
              className={`flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors ${
                r.my_vote === "down" ? "bg-red-100 text-red-700" : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              ▼ {r.downvotes}
            </button>
            {user && !r.is_mine && (
              <button onClick={() => handleFlag(r.id)} className="text-xs text-gray-400 hover:text-red-500 ml-2">
                Flag
              </button>
            )}
            {user && (r.is_mine || user.role === "admin") && (
              <button onClick={() => handleDelete(r.id)} className="text-xs text-red-500 hover:text-red-700 ml-auto">
                Delete
              </button>
            )}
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
