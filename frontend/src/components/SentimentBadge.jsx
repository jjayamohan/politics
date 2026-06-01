import React from "react";

const config = {
  positive: { label: "Positive", cls: "badge-positive", dot: "bg-green-500" },
  neutral:  { label: "Neutral",  cls: "badge-neutral",  dot: "bg-gray-400" },
  negative: { label: "Negative", cls: "badge-negative", dot: "bg-red-500" },
};

export default function SentimentBadge({ label, size = "sm" }) {
  const c = config[label] || config.neutral;
  return (
    <span className={`inline-flex items-center gap-1 ${c.cls} ${size === "lg" ? "text-sm px-3 py-1" : ""}`}>
      <span className={`inline-block w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  );
}
