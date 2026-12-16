export const ROUND_IDS = ["round1", "round2", "round3"];

export const ROUND_LABELS = {
  round1: "第1ラウンド",
  round2: "第2ラウンド",
  round3: "第3ラウンド"
};

export const ROUND_PRIZES = {
  round1: [
    { id: "A", name: "ルームソックス", color: "#ef4444" },
    { id: "B", name: "静ゴロー", color: "#3b82f6" },
    { id: "C", name: "筋膜ローラー", color: "#22c55e" }
  ],
  round2: [
    { id: "A", name: "プロテイン", color: "#ef4444" },
    { id: "B", name: "スタバチケット 1000円分", color: "#3b82f6" },
    { id: "C", name: "リンドロール", color: "#22c55e" }
  ],
  round3: [
    { id: "A", name: "ヘッドホン", color: "#ef4444" },
    { id: "B", name: "Amazonギフトカード 2000円分", color: "#3b82f6" },
    { id: "C", name: "ホットプレート", color: "#22c55e" }
  ]
};

export function getPrizes(roundId) {
  return ROUND_PRIZES[roundId] || [];
}

export function getRoundLabel(roundId) {
  return ROUND_LABELS[roundId] || roundId;
}
