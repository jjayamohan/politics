import React, { useState } from "react";
import { submitArticle } from "../api";

export default function ArticleForm({ candidateId, onSuccess }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    if (!url) return;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      await submitArticle(candidateId, url);
      setUrl("");
      setSuccess("Article submitted! It will appear once approved by a moderator.");
      onSuccess?.();
    } catch (err) {
      const msg = err.response?.data?.error || "Failed to submit";
      const domain = err.response?.data?.domain;
      setError(domain ? `${msg} (${domain})` : msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Article URL</label>
        <input
          type="url"
          className="input"
          placeholder="https://thehindu.com/…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
        />
        <p className="text-xs text-gray-500 mt-1">
          Only URLs from trusted news sources, government sites, and fact-checkers are accepted.
        </p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {success && <p className="text-sm text-green-600">{success}</p>}
      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading ? "Checking URL…" : "Submit article"}
      </button>
    </form>
  );
}
