import { getPrizes, getRoundLabel } from "./prizes-config.js";
import { watchEventState, getMyVote, submitVote } from "./lottery-service.js";

const STORAGE_KEY = "lottery_student_id";

const entryView = document.getElementById("entry-view");
const voteView = document.getElementById("vote-view");
const studentIdInput = document.getElementById("student-id-input");
const joinBtn = document.getElementById("join-btn");
const roundTitle = document.getElementById("round-title");
const editIdBtn = document.getElementById("edit-id-btn");
const statusBanner = document.getElementById("status-banner");
const pastWinnerCard = document.getElementById("past-winner-card");
const prizeList = document.getElementById("prize-list");

let studentId = localStorage.getItem(STORAGE_KEY) || "";
let currentState = null;
let selectedPrizeId = null;
let lastSyncedKey = null;
let isSubmitting = false;

function showEntry() {
  entryView.classList.remove("hidden");
  voteView.classList.add("hidden");
  studentIdInput.value = studentId;
  studentIdInput.focus();
}

function showVoteView() {
  entryView.classList.add("hidden");
  voteView.classList.remove("hidden");
  editIdBtn.textContent = `番号: ${studentId} (変更)`;
  render();
}

joinBtn.addEventListener("click", () => {
  const normalized = studentIdInput.value.trim().toUpperCase();
  if (!normalized) {
    alert("学籍番号を入力してください");
    return;
  }
  studentId = normalized;
  localStorage.setItem(STORAGE_KEY, studentId);
  selectedPrizeId = null;
  lastSyncedKey = null;
  showVoteView();
});

studentIdInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") joinBtn.click();
});

editIdBtn.addEventListener("click", () => {
  selectedPrizeId = null;
  lastSyncedKey = null;
  showEntry();
});

async function syncMyVote(roundId, syncKey) {
  if (!studentId) return;
  lastSyncedKey = syncKey;
  selectedPrizeId = null;
  render();
  try {
    const existing = await getMyVote(roundId, studentId);
    if (lastSyncedKey === syncKey) {
      selectedPrizeId = existing;
      render();
    }
  } catch (e) {
    console.error("投票状態の復元に失敗:", e);
  }
}

async function handleVote(prizeId) {
  if (!currentState || !studentId || isSubmitting) return;
  if (selectedPrizeId === prizeId) return;

  isSubmitting = true;
  render();
  try {
    await submitVote(currentState.currentRoundId, studentId, prizeId);
    selectedPrizeId = prizeId;
  } catch (e) {
    console.error(e);
    alert("投票の送信に失敗しました。もう一度お試しください。");
  } finally {
    isSubmitting = false;
    render();
  }
}

function updateBanner(phase, isPastWinner) {
  statusBanner.className = "status-banner";
  if (isPastWinner) {
    statusBanner.classList.add("status-winner");
    statusBanner.textContent = "当選済みのため観戦モードです";
    return;
  }
  const map = {
    waiting: ["status-waiting", "投票開始までそのままお待ちください"],
    voting: ["status-voting", "投票受付中！何度でも変更できます"],
    hidden: ["status-hidden", "まもなく締切！最後の変更チャンス！"],
    closed: ["status-closed", "投票を締め切りました。スクリーンに注目！"],
    drawing: ["status-drawing", "抽選発表中！スクリーンに注目！"]
  };
  const [cls, text] = map[phase] || map.waiting;
  statusBanner.classList.add(cls);
  statusBanner.textContent = text;
}

function render() {
  if (!studentId || !currentState) return;

  const syncKey = `${currentState.currentRoundId}:${currentState.resetAt}`;
  if (lastSyncedKey !== syncKey) {
    syncMyVote(currentState.currentRoundId, syncKey);
    return;
  }

  roundTitle.textContent = getRoundLabel(currentState.currentRoundId);
  const isPastWinner = currentState.pastWinners.includes(studentId);
  const canVote =
    !isPastWinner &&
    (currentState.phase === "voting" || currentState.phase === "hidden");

  updateBanner(currentState.phase, isPastWinner);

  if (isPastWinner) {
    pastWinnerCard.classList.remove("hidden");
    prizeList.innerHTML = "";
    return;
  }

  pastWinnerCard.classList.add("hidden");
  prizeList.innerHTML = "";

  const prizes = getPrizes(currentState.currentRoundId);
  prizes.forEach((prize) => {
    const isSelected = selectedPrizeId === prize.id;
    const btn = document.createElement("button");
    btn.className = `prize-button${isSelected ? " selected" : ""}`;
    btn.disabled = !canVote || isSubmitting;

    if (isSelected) {
      btn.style.borderColor = prize.color;
      btn.style.backgroundColor = `${prize.color}18`;
    }

    const badge = document.createElement("div");
    badge.className = "badge-circle";
    badge.style.backgroundColor = prize.color;
    badge.textContent = prize.id;

    const info = document.createElement("div");
    info.className = "prize-info";

    const nameEl = document.createElement("div");
    nameEl.className = "prize-name";
    nameEl.textContent = prize.name;
    info.appendChild(nameEl);

    if (isSelected) {
      const tag = document.createElement("div");
      tag.className = "prize-tag";
      tag.style.color = prize.color;
      tag.textContent = "現在の投票先";
      info.appendChild(tag);
    }

    const mark = document.createElement("div");
    mark.style.fontSize = "24px";
    mark.style.color = isSelected ? prize.color : "#cbd5e1";
    mark.textContent = isSelected ? "✔" : "○";

    btn.append(badge, info, mark);
    btn.addEventListener("click", () => handleVote(prize.id));
    prizeList.appendChild(btn);
  });
}

// 初期化
if (studentId) {
  showVoteView();
} else {
  showEntry();
}

watchEventState(
  (state) => {
    currentState = state;
    render();
  },
  (err) => {
    console.error(err);
    statusBanner.textContent = "通信エラーが発生しました。再読み込みしてください。";
  }
);
