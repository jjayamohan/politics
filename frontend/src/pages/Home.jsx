import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getCandidates } from "../api";
import CandidateCard from "../components/CandidateCard";

export default function Home() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [top, setTop] = useState([]);
  const [loadingTop, setLoadingTop] = useState(true);

  useEffect(() => {
    getCandidates({ sort: "ranking", limit: 6 })
      .then((res) => setTop(res.data.data))
      .catch(() => {})
      .finally(() => setLoadingTop(false));
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
    else navigate("/search");
  }

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-saffron-50 via-white to-orange-50 py-20 px-4">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 bg-saffron/10 text-saffron-700 text-sm font-semibold px-4 py-1.5 rounded-full">
            🇮🇳 India's Candidate Discovery Platform
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 leading-tight">
            Know your candidate.<br />
            <span className="text-saffron">Vote with confidence.</span>
          </h1>
          <p className="text-lg text-gray-600 max-w-xl mx-auto">
            Search candidates by constituency, evaluate their track record,
            read community reviews, and see AI-powered sentiment ratings.
          </p>
          <form onSubmit={handleSearch} className="flex gap-2 max-w-xl mx-auto">
            <input
              type="text"
              className="input flex-1 text-base py-3 shadow-sm"
              placeholder="Search by name, constituency, or party…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="btn-primary px-6 py-3 text-base">
              Search
            </button>
          </form>
        </div>
      </section>

      {/* Feature highlights */}
      <section className="max-w-5xl mx-auto px-4 py-14 grid sm:grid-cols-3 gap-6">
        {[
          { icon: "🔍", title: "Discover candidates", desc: "Search by state, constituency, party, and election history." },
          { icon: "⭐", title: "Community ratings", desc: "User reviews and ratings aggregated into a trustworthy score." },
          { icon: "🤖", title: "AI sentiment", desc: "Live web analysis shows the public mood around each politician." },
        ].map((f) => (
          <div key={f.title} className="card text-center space-y-3">
            <div className="text-4xl">{f.icon}</div>
            <h3 className="font-semibold text-gray-900">{f.title}</h3>
            <p className="text-sm text-gray-600">{f.desc}</p>
          </div>
        ))}
      </section>

      {/* Top-ranked candidates */}
      <section className="max-w-5xl mx-auto px-4 pb-16">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-gray-900">Top-ranked candidates</h2>
          <a href="/search" className="text-sm text-saffron font-medium hover:underline">View all →</a>
        </div>
        {loadingTop ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="card h-24 animate-pulse bg-gray-100" />
            ))}
          </div>
        ) : top.length ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {top.map((c) => <CandidateCard key={c.id} candidate={c} />)}
          </div>
        ) : (
          <div className="card text-center py-10 text-gray-400">
            No candidates yet.{" "}
            <a href="/admin" className="text-saffron hover:underline">Add some →</a>
          </div>
        )}
      </section>
    </div>
  );
}
