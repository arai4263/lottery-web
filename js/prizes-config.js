export const ROUND_IDS = ["round1", "round2", "round3"];

export const ROUND_LABELS = {
  round1: "第1ラウンド",
  round2: "第2ラウンド",
  round3: "第3ラウンド"
};

export const ROUND_PRIZES = {
  round1: [
    { id: "A", name: "第1R 景品A", color: "#ef4444" },
    { id: "B", name: "第1R 景品B", color: "#3b82f6" },
    { id: "C", name: "第1R 景品C", color: "#22c55e" }
  ],
  round2: [
    { id: "A", name: "第2R 景品A", color: "#ef4444" },
    { id: "B", name: "第2R 景品B", color: "#3b82f6" },
    { id: "C", name: "第2R 景品C", color: "#22c55e" }
  ],
  round3: [
    { id: "A", name: "第3R 景品A", color: "#ef4444" },
    { id: "B", name: "第3R 景品B", color: "#3b82f6" },
    { id: "C", name: "第3R 景品C", color: "#22c55e" }
  ]
};

export function getPrizes(roundId) {
  return ROUND_PRIZES[roundId] || [];
}

export function getRoundLabel(roundId) {
  return ROUND_LABELS[roundId] || roundId;
}
