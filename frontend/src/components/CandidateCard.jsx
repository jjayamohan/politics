import React from "react";
import { Link } from "react-router-dom";
import SentimentBadge from "./SentimentBadge";
import StarRating from "./StarRating";

export default function CandidateCard({ candidate }) {
  const {
    id, name, party, constituency, state, total_wins,
    profile_picture, avg_rating, review_count, sentiment_label, ranking_score,
  } = candidate;

  return (
    <Link to={`/candidate/${id}`} className="card hover:shadow-md transition-shadow flex gap-4 no-underline">
      <div className="flex-shrink-0">
        {profile_picture ? (
          <img
            src={profile_picture}
            alt={name}
            className="w-16 h-16 rounded-full object-cover border-2 border-gray-100"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-saffron to-orange-400 flex items-center justify-center text-white font-bold text-xl">
            {name[0]}
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-gray-900 text-base leading-tight truncate">{name}</h3>
          <SentimentBadge label={sentiment_label} />
        </div>
        <p className="text-sm text-saffron font-medium mt-0.5">{party}</p>
        <p className="text-xs text-gray-500 mt-0.5">
          {constituency}{state ? `, ${state}` : ""}
          {total_wins > 0 && <span className="ml-2 text-india-green font-medium">{total_wins}× wins</span>}
        </p>
        <div className="flex items-center gap-3 mt-2">
          <StarRating value={Math.round(parseFloat(avg_rating) || 0)} />
          <span className="text-xs text-gray-500">
            {parseFloat(avg_rating || 0).toFixed(1)} ({review_count} reviews)
          </span>
          <span className="text-xs font-semibold text-gray-700 ml-auto">
            Score: {parseFloat(ranking_score || 0).toFixed(1)}/10
          </span>
        </div>
      </div>
    </Link>
  );
}
