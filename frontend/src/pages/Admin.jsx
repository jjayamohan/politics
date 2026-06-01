import React, { useState, useEffect } from "react";
import {
  getAdminStats, getAdminFlagged, approveArticle, rejectArticle,
  deleteReviewAdmin, refreshSentiment, getAdminUsers, makeAdmin,
  createCandidate,
} from "../api";

function Section({ title, children }) {
  return (
    <div className="card space-y-4">
      <h2 className="font-bold text-gray-900 text-lg border-b border-gray-100 pb-2">{title}</h2>
      {children}
    </div>
  );
}

export default function Admin() {
  const [stats, setStats] = useState(null);
  const [flagged, setFlagged] = useState({ flagged_reviews: [], pending_articles: [] });
  const [users, setUsers] = useState([]);
  const [refreshId, setRefreshId] = useState("");
  const [refreshMsg, setRefreshMsg] = useState("");
  const [newCandidate, setNewCandidate] = useState({
    name: "", party: "", constituency: "", state: "", district: "",
    total_wins: "", win_margin: "", education: "", career: "",
    criminal_cases: "", assets_cr: "", political_views: "", achievements: "",
    profile_picture: "",
  });
  const [candidateMsg, setCandidateMsg] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  function reload() {
    getAdminStats().then((r) => setStats(r.data)).catch(() => {});
    getAdminFlagged().then((r) => setFlagged(r.data)).catch(() => {});
    getAdminUsers().then((r) => setUsers(r.data)).catch(() => {});
  }

  useEffect(() => { reload(); }, []);

  async function handleApprove(id) {
    try { await approveArticle(id); reload(); } catch (e) { alert(e.response?.data?.error); }
  }
  async function handleReject(id) {
    try { await rejectArticle(id); reload(); } catch (e) { alert(e.response?.data?.error); }
  }
  async function handleDeleteReview(id) {
    if (!confirm("Delete this review?")) return;
    try { await deleteReviewAdmin(id); reload(); } catch (e) { alert(e.response?.data?.error); }
  }
  async function handleRefreshSentiment() {
    const id = parseInt(refreshId);
    if (!id) return;
    setRefreshMsg("Running…");
    try {
      const res = await refreshSentiment(id);
      setRefreshMsg(`Done: ${res.data.sentiment_label} (${res.data.snippets_analyzed} snippets)`);
    } catch (e) {
      setRefreshMsg(e.response?.data?.error || "Error");
    }
  }
  async function handleMakeAdmin(userId) {
    if (!confirm("Grant admin rights to this user?")) return;
    try { await makeAdmin(userId); reload(); } catch (e) { alert(e.response?.data?.error); }
  }
  async function handleCreateCandidate(e) {
    e.preventDefault();
    setCandidateMsg("");
    try {
      const payload = { ...newCandidate };
      if (payload.total_wins) payload.total_wins = parseInt(payload.total_wins);
      if (payload.win_margin) payload.win_margin = parseInt(payload.win_margin);
      if (payload.criminal_cases) payload.criminal_cases = parseInt(payload.criminal_cases);
      if (payload.assets_cr) payload.assets_cr = parseFloat(payload.assets_cr);
      if (!payload.profile_picture) delete payload.profile_picture;
      await createCandidate(payload);
      setCandidateMsg("Candidate created successfully!");
      setNewCandidate({
        name: "", party: "", constituency: "", state: "", district: "",
        total_wins: "", win_margin: "", education: "", career: "",
        criminal_cases: "", assets_cr: "", political_views: "", achievements: "",
        profile_picture: "",
      });
      reload();
    } catch (err) {
      setCandidateMsg(err.response?.data?.error || err.response?.data?.errors?.[0]?.msg || "Error creating candidate");
    }
  }

  const tabs = ["overview", "moderation", "candidates", "users", "tools"];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>

      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg flex-wrap">
        {tabs.map((tab) => (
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

      {/* Overview */}
      {activeTab === "overview" && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Candidates", value: stats.candidates },
            { label: "Users", value: stats.users },
            { label: "Reviews", value: stats.reviews },
            { label: "Articles (approved)", value: stats.articles?.approved || 0 },
            { label: "Articles (pending)", value: stats.articles?.pending || 0 },
            { label: "Articles (rejected)", value: stats.articles?.rejected || 0 },
          ].map((s) => (
            <div key={s.label} className="card text-center">
              <div className="text-3xl font-bold text-saffron">{s.value}</div>
              <div className="text-xs text-gray-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Moderation */}
      {activeTab === "moderation" && (
        <div className="space-y-6">
          <Section title={`Pending articles (${flagged.pending_articles.length})`}>
            {flagged.pending_articles.length === 0 && <p className="text-sm text-gray-400">No pending articles</p>}
            {flagged.pending_articles.map((a) => (
              <div key={a.id} className="border border-gray-100 rounded-lg p-3 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-blue-700 hover:underline line-clamp-1">
                      {a.title || a.url}
                    </a>
                    <p className="text-xs text-gray-500">
                      {a.domain} · for {a.candidate_name} · by {a.submitted_by || "anon"}
                      {a.is_flagged && <span className="ml-1 text-red-500">⚑ Flagged</span>}
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                    a.status === "pending" ? "bg-yellow-100 text-yellow-700" : a.status === "approved" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                  }`}>{a.status}</span>
                </div>
                {a.status === "pending" && (
                  <div className="flex gap-2 pt-1">
                    <button onClick={() => handleApprove(a.id)} className="btn-primary text-xs py-1 px-3">Approve</button>
                    <button onClick={() => handleReject(a.id)} className="bg-red-50 text-red-700 border border-red-200 text-xs py-1 px-3 rounded-lg hover:bg-red-100">Reject</button>
                  </div>
                )}
              </div>
            ))}
          </Section>

          <Section title={`Flagged reviews (${flagged.flagged_reviews.length})`}>
            {flagged.flagged_reviews.length === 0 && <p className="text-sm text-gray-400">No flagged reviews</p>}
            {flagged.flagged_reviews.map((r) => (
              <div key={r.id} className="border border-red-100 rounded-lg p-3 space-y-1">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-700">{"★".repeat(r.rating)} — {r.review_text?.slice(0, 120) || "No text"}</p>
                    <p className="text-xs text-gray-500">for {r.candidate_name} · by {r.author_name || "anon"} · {r.flag_count} flags</p>
                  </div>
                  <button onClick={() => handleDeleteReview(r.id)} className="text-xs text-red-600 hover:text-red-800">Delete</button>
                </div>
              </div>
            ))}
          </Section>
        </div>
      )}

      {/* Add candidate */}
      {activeTab === "candidates" && (
        <Section title="Add candidate">
          <form onSubmit={handleCreateCandidate} className="grid sm:grid-cols-2 gap-4">
            {[
              ["name","Name *","text",true],
              ["party","Party","text",false],
              ["constituency","Constituency","text",false],
              ["state","State","text",false],
              ["district","District","text",false],
              ["total_wins","Total wins","number",false],
              ["win_margin","Win margin (votes)","number",false],
              ["criminal_cases","Criminal cases","number",false],
              ["assets_cr","Assets (₹ Cr)","number",false],
              ["profile_picture","Profile picture URL","url",false],
            ].map(([field, label, type, required]) => (
              <div key={field}>
                <label className="block text-xs font-semibold text-gray-500 mb-1">{label}</label>
                <input
                  type={type}
                  className="input"
                  required={required}
                  value={newCandidate[field]}
                  min={type === "number" ? 0 : undefined}
                  step={field === "assets_cr" ? "0.01" : undefined}
                  onChange={(e) => setNewCandidate((c) => ({ ...c, [field]: e.target.value }))}
                />
              </div>
            ))}
            {["education","career","family","political_views","achievements"].map((field) => (
              <div key={field} className="sm:col-span-2">
                <label className="block text-xs font-semibold text-gray-500 mb-1 capitalize">{field.replace("_", " ")}</label>
                <textarea
                  className="input resize-none"
                  rows={2}
                  value={newCandidate[field]}
                  onChange={(e) => setNewCandidate((c) => ({ ...c, [field]: e.target.value }))}
                />
              </div>
            ))}
            {candidateMsg && (
              <div className={`sm:col-span-2 text-sm rounded-lg px-4 py-3 ${candidateMsg.includes("success") ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                {candidateMsg}
              </div>
            )}
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary">Create candidate</button>
            </div>
          </form>
        </Section>
      )}

      {/* Users */}
      {activeTab === "users" && (
        <Section title="Users">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                  <th className="pb-2 pr-4">Name</th>
                  <th className="pb-2 pr-4">Email</th>
                  <th className="pb-2 pr-4">Role</th>
                  <th className="pb-2 pr-4">Rep</th>
                  <th className="pb-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-gray-50">
                    <td className="py-2 pr-4 font-medium">{u.name}</td>
                    <td className="py-2 pr-4 text-gray-500">{u.email}</td>
                    <td className="py-2 pr-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${u.role === "admin" ? "bg-purple-100 text-purple-700" : "bg-gray-100 text-gray-600"}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2 pr-4 text-gray-600">{u.reputation}</td>
                    <td className="py-2">
                      {u.role !== "admin" && (
                        <button onClick={() => handleMakeAdmin(u.id)} className="text-xs text-purple-600 hover:underline">Make admin</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* Tools */}
      {activeTab === "tools" && (
        <Section title="Sentiment refresh">
          <p className="text-sm text-gray-600">Manually trigger AI sentiment analysis for a candidate by ID.</p>
          <div className="flex gap-2">
            <input
              type="number"
              className="input w-32"
              placeholder="Candidate ID"
              value={refreshId}
              onChange={(e) => setRefreshId(e.target.value)}
              min="1"
            />
            <button onClick={handleRefreshSentiment} className="btn-primary">Run</button>
          </div>
          {refreshMsg && <p className="text-sm text-gray-700 mt-2">{refreshMsg}</p>}
        </Section>
      )}
    </div>
  );
}
