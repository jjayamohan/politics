import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getCandidate } from "../api";
import { useAuth } from "../context/AuthContext";
import SentimentBadge from "../components/SentimentBadge";
import StarRating from "../components/StarRating";
import ReviewForm from "../components/ReviewForm";
import ReviewList from "../components/ReviewList";
import ArticleForm from "../components/ArticleForm";
import ArticleList from "../components/ArticleList";

function InfoRow({ label, value }) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex gap-2 text-sm">
      <span className="text-gray-500 w-36 flex-shrink-0">{label}</span>
      <span className="text-gray-900 font-medium">{value}</span>
    </div>
  );
}

export default function CandidateProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const [candidate, setCandidate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("reviews");
  const [reviewKey, setReviewKey] = useState(0);
  const [articleKey, setArticleKey] = useState(0);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [showArticleForm, setShowArticleForm] = useState(false);

  useEffect(() => {
    setLoading(true);
    getCandidate(id)
      .then((res) => setCandidate(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="card h-48 animate-pulse bg-gray-100" />
      </div>
    );
  }

  if (!candidate) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <p className="text-gray-500">Candidate not found.</p>
        <Link to="/search" className="text-saffron hover:underline mt-2 inline-block">← Back to search</Link>
      </div>
    );
  }

  const rankingScore = parseFloat(candidate.ranking_score || 0).toFixed(1);
  const sentimentScore = parseFloat(candidate.sentiment_score || 0).toFixed(1);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <Link to="/search" className="text-sm text-saffron hover:underline">← Back to search</Link>

      {/* Header card */}
      <div className="card">
        <div className="flex flex-col sm:flex-row gap-5">
          <div className="flex-shrink-0">
            {candidate.profile_picture ? (
              <img
                src={candidate.profile_picture}
                alt={candidate.name}
                className="w-24 h-24 sm:w-32 sm:h-32 rounded-full object-cover border-4 border-gray-100"
              />
            ) : (
              <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-gradient-to-br from-saffron to-orange-400 flex items-center justify-center text-white font-bold text-4xl">
                {candidate.name[0]}
              </div>
            )}
          </div>
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-start gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{candidate.name}</h1>
              <SentimentBadge label={candidate.sentiment_label} size="lg" />
            </div>
            <p className="text-saffron font-semibold text-lg">{candidate.party}</p>
            <p className="text-gray-600 text-sm">
              {candidate.constituency}{candidate.state ? `, ${candidate.state}` : ""}
              {candidate.district ? ` · ${candidate.district}` : ""}
            </p>

            {/* Score grid */}
            <div className="flex flex-wrap gap-4 pt-2">
              <div className="bg-orange-50 rounded-lg px-4 py-3 text-center">
                <div className="text-2xl font-bold text-saffron">{rankingScore}</div>
                <div className="text-xs text-gray-500">Ranking /10</div>
              </div>
              <div className="bg-yellow-50 rounded-lg px-4 py-3 text-center">
                <StarRating value={Math.round(parseFloat(candidate.avg_rating) || 0)} />
                <div className="text-xs text-gray-500 mt-1">
                  {parseFloat(candidate.avg_rating || 0).toFixed(1)} · {candidate.review_count} reviews
                </div>
              </div>
              <div className="bg-blue-50 rounded-lg px-4 py-3 text-center">
                <div className="text-2xl font-bold text-blue-600">{sentimentScore}</div>
                <div className="text-xs text-gray-500">AI Sentiment /10</div>
              </div>
              {candidate.total_wins > 0 && (
                <div className="bg-green-50 rounded-lg px-4 py-3 text-center">
                  <div className="text-2xl font-bold text-india-green">{candidate.total_wins}</div>
                  <div className="text-xs text-gray-500">Election wins</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Background info */}
      <div className="card space-y-3">
        <h2 className="font-semibold text-gray-900 text-lg">Background</h2>
        <div className="space-y-2">
          <InfoRow label="Education" value={candidate.education} />
          <InfoRow label="Career" value={candidate.career} />
          <InfoRow label="Family" value={candidate.family} />
          <InfoRow label="Criminal cases" value={candidate.criminal_cases > 0 ? `${candidate.criminal_cases} pending` : "None declared"} />
          <InfoRow label="Declared assets" value={candidate.assets_cr != null ? `₹${parseFloat(candidate.assets_cr).toLocaleString("en-IN")} Cr` : null} />
          <InfoRow label="Win margin" value={candidate.win_margin != null ? `${candidate.win_margin.toLocaleString()} votes` : null} />
        </div>
      </div>

      {/* Political views */}
      {candidate.political_views && (
        <div className="card space-y-2">
          <h2 className="font-semibold text-gray-900 text-lg">Political Views</h2>
          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{candidate.political_views}</p>
        </div>
      )}

      {/* Achievements */}
      {candidate.achievements && (
        <div className="card space-y-2">
          <h2 className="font-semibold text-gray-900 text-lg">Achievements</h2>
          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{candidate.achievements}</p>
        </div>
      )}

      {/* Community content tabs */}
      <div className="card space-y-4">
        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
          {["reviews", "articles"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium capitalize transition-colors ${
                activeTab === tab ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === "reviews" && (
          <div className="space-y-4">
            {user ? (
              <div>
                <button
                  onClick={() => setShowReviewForm(!showReviewForm)}
                  className="btn-primary text-sm"
                >
                  {showReviewForm ? "Cancel" : "+ Write a review"}
                </button>
                {showReviewForm && (
                  <div className="mt-4 p-4 bg-orange-50 rounded-xl">
                    <ReviewForm
                      candidateId={id}
                      onSuccess={() => {
                        setShowReviewForm(false);
                        setReviewKey((k) => k + 1);
                      }}
                    />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                <Link to="/login" className="text-saffron hover:underline">Sign in</Link> to write a review.
              </p>
            )}
            <ReviewList candidateId={id} refreshKey={reviewKey} />
          </div>
        )}

        {activeTab === "articles" && (
          <div className="space-y-4">
            {user ? (
              <div>
                <button
                  onClick={() => setShowArticleForm(!showArticleForm)}
                  className="btn-primary text-sm"
                >
                  {showArticleForm ? "Cancel" : "+ Submit an article"}
                </button>
                {showArticleForm && (
                  <div className="mt-4 p-4 bg-orange-50 rounded-xl">
                    <ArticleForm
                      candidateId={id}
                      onSuccess={() => {
                        setShowArticleForm(false);
                        setArticleKey((k) => k + 1);
                      }}
                    />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                <Link to="/login" className="text-saffron hover:underline">Sign in</Link> to submit articles.
              </p>
            )}
            <ArticleList candidateId={id} refreshKey={articleKey} />
          </div>
        )}
      </div>
    </div>
  );
}
