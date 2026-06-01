import React from "react";
import { Link } from "react-router-dom";

export default function About() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-10">
      <div className="text-center space-y-4">
        <div className="text-6xl">🗳️</div>
        <h1 className="text-3xl font-bold text-gray-900">About Politicians</h1>
        <p className="text-xl text-gray-600 leading-relaxed">
          "In India, most voters don't know who is contesting from their local constituency, nor do they remember
          past performance. Politicians helps you discover every candidate, see verified achievements and
          controversies, and contribute real information – so you can vote with confidence."
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-6">
        {[
          {
            icon: "🔍",
            title: "Discover candidates",
            body: "Search by state, district, constituency, party, or candidate name. Filter by historical wins to find proven representatives.",
          },
          {
            icon: "📰",
            title: "Verified articles",
            body: "Community members submit news articles from a curated whitelist of trusted Indian and international sources. All links are vetted before publication.",
          },
          {
            icon: "⭐",
            title: "Community reviews",
            body: "Write and read reviews from real voters. Rate candidates on a 5-star scale. Upvote helpful reviews and flag misinformation.",
          },
          {
            icon: "🤖",
            title: "AI sentiment analysis",
            body: "Our AI periodically analyses recent news and web content to produce a public-mood indicator: Positive, Neutral, or Negative — refreshed every 48 hours.",
          },
          {
            icon: "🏆",
            title: "Ranking score",
            body: "Each candidate gets a score out of 10, combining community ratings (60%) and AI sentiment (40%) for a balanced, data-driven view.",
          },
          {
            icon: "🛡️",
            title: "Source integrity",
            body: "Only links from our trusted-domain list are accepted. Domains include The Hindu, Indian Express, NDTV, BBC, ECI, fact-checkers, and more.",
          },
        ].map((item) => (
          <div key={item.title} className="card space-y-2">
            <div className="text-3xl">{item.icon}</div>
            <h3 className="font-semibold text-gray-900">{item.title}</h3>
            <p className="text-sm text-gray-600 leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>

      <div className="card bg-orange-50 border-saffron/30 text-center space-y-4">
        <h2 className="font-bold text-gray-900 text-xl">Trusted news sources</h2>
        <div className="flex flex-wrap justify-center gap-2 text-sm">
          {[
            "The Hindu","Indian Express","NDTV","Hindustan Times","Times of India",
            "Live Mint","The Wire","Scroll.in","The Print","BBC","Reuters","AP News",
            "ECI","Lok Sabha","Rajya Sabha","MyNeta","FactChecker.in","AltNews","BoomLive",
          ].map((s) => (
            <span key={s} className="bg-white border border-orange-200 text-gray-700 px-3 py-1 rounded-full">{s}</span>
          ))}
        </div>
        <p className="text-xs text-gray-500">More sources added regularly. Admins manage the whitelist.</p>
      </div>

      <div className="text-center space-y-3">
        <h2 className="font-bold text-gray-900 text-xl">Start exploring</h2>
        <div className="flex justify-center gap-3">
          <Link to="/search" className="btn-primary">Browse candidates</Link>
          <Link to="/register" className="btn-secondary">Create account</Link>
        </div>
      </div>
    </div>
  );
}
