import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { getCandidates, getCandidateFilters } from "../api";
import CandidateCard from "../components/CandidateCard";

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState({ states: [], parties: [] });
  const [results, setResults] = useState({ data: [], pagination: { total: 0, pages: 1 } });
  const [loading, setLoading] = useState(false);

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [state, setState] = useState(searchParams.get("state") || "");
  const [party, setParty] = useState(searchParams.get("party") || "");
  const [winsMin, setWinsMin] = useState(searchParams.get("wins_min") || "");
  const [sort, setSort] = useState(searchParams.get("sort") || "ranking");
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));

  useEffect(() => {
    getCandidateFilters().then((res) => setFilters(res.data)).catch(() => {});
  }, []);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20, sort };
      if (q) params.q = q;
      if (state) params.state = state;
      if (party) params.party = party;
      if (winsMin) params.wins_min = winsMin;

      const res = await getCandidates(params);
      setResults(res.data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [q, state, party, winsMin, sort, page]);

  useEffect(() => { fetchResults(); }, [fetchResults]);

  function updateSearch(overrides = {}) {
    const params = {};
    if (q) params.q = q;
    if (state) params.state = state;
    if (party) params.party = party;
    if (winsMin) params.wins_min = winsMin;
    if (sort !== "ranking") params.sort = sort;
    Object.assign(params, overrides);
    setSearchParams(params);
    setPage(1);
  }

  function handleSubmit(e) {
    e.preventDefault();
    updateSearch({ page: 1 });
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Search Candidates</h1>

      <form onSubmit={handleSubmit} className="card mb-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-2">
          <label className="block text-xs font-semibold text-gray-500 mb-1">Search</label>
          <input
            type="text"
            className="input"
            placeholder="Name, constituency, party…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">State</label>
          <select className="input" value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">All states</option>
            {filters.states.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Party</label>
          <select className="input" value={party} onChange={(e) => setParty(e.target.value)}>
            <option value="">All parties</option>
            {filters.parties.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Min. wins</label>
          <input
            type="number"
            className="input"
            min="0"
            placeholder="0"
            value={winsMin}
            onChange={(e) => setWinsMin(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Sort by</label>
          <select className="input" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="ranking">Ranking score</option>
            <option value="rating">User rating</option>
            <option value="wins">Most wins</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <div className="flex items-end gap-2 sm:col-span-2">
          <button type="submit" className="btn-primary flex-1">Search</button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setQ(""); setState(""); setParty(""); setWinsMin(""); setSort("ranking"); setPage(1);
              setSearchParams({});
            }}
          >
            Clear
          </button>
        </div>
      </form>

      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">
          {loading ? "Searching…" : `${results.pagination.total} candidate${results.pagination.total !== 1 ? "s" : ""} found`}
        </p>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card h-24 animate-pulse bg-gray-100" />
          ))}
        </div>
      ) : results.data.length ? (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            {results.data.map((c) => <CandidateCard key={c.id} candidate={c} />)}
          </div>
          {results.pagination.pages > 1 && (
            <div className="flex justify-center gap-2 mt-8">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary">←</button>
              <span className="text-sm text-gray-500 self-center">Page {page} / {results.pagination.pages}</span>
              <button onClick={() => setPage((p) => Math.min(results.pagination.pages, p + 1))} disabled={page === results.pagination.pages} className="btn-secondary">→</button>
            </div>
          )}
        </>
      ) : (
        <div className="card text-center py-16 text-gray-400">
          No candidates found. Try adjusting your filters.
        </div>
      )}
    </div>
  );
}
