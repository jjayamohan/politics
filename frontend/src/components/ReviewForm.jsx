import React, { useState } from "react";
import { createReview } from "../api";
import StarRating from "./StarRating";

export default function ReviewForm({ candidateId, onSuccess }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    if (rating === 0) { setError("Please select a rating"); return; }
    setLoading(true);
    setError("");
    try {
      await createReview(candidateId, { rating, review_text: text });
      setRating(0);
      setText("");
      onSuccess?.();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to submit review");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Your rating</label>
        <StarRating value={rating} onChange={setRating} size="lg" />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Review (optional)</label>
        <textarea
          className="input resize-none"
          rows={3}
          maxLength={5000}
          placeholder="Share your thoughts on this candidate…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading ? "Submitting…" : "Submit review"}
      </button>
    </form>
  );
}
