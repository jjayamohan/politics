import React from "react";

export default function StarRating({ value, max = 5, onChange, size = "md" }) {
  const star = size === "lg" ? "text-2xl" : "text-lg";
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: max }, (_, i) => i + 1).map((star_val) => (
        <button
          key={star_val}
          type="button"
          onClick={() => onChange?.(star_val)}
          disabled={!onChange}
          className={`${star} transition-colors ${
            star_val <= value ? "text-yellow-400" : "text-gray-300"
          } ${onChange ? "hover:text-yellow-300 cursor-pointer" : "cursor-default"}`}
          aria-label={`${star_val} star${star_val !== 1 ? "s" : ""}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}
