import { ROUND_IDS, getPrizes, getRoundLabel } from "./prizes-config.js";
import {
  watchEventState,
  watchRoundVotes,
  changeRound,
  startVoting,
  hideAndScheduleClose,
  drawWinner,
  calculateRatios,
  resetAllDemoData
} from "./lottery-service.js";

const ADMIN_PASSCODE = "seihoryo";
const AUTH_SESSION_KEY = "lottery_admin_authenticated";

const authGate = document.getElementById("auth-gate");
const adminApp = document.getElementById("admin-app");
const passcodeInput = document.getElementById("admin-passcode-input");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authError = document.getElementById("auth-error");

const adminRoundBadge = document.getElementById("admin-round-badge");
const roundChips = document.getElementById("round-chips");
const phaseBadge = document.getElementById("phase-badge");
const startBtn = document.getElementById("start-btn");
const hideBtn = document.getElementById("hide-btn");
const hideWarning = document.getElementById("hide-warning");
const totalVotesEl = document.getElementById("total-votes");
const voteBarsEl = document.getElementById("vote-bars");
const currentWinnerBanner = document.getElementById("current-winner-banner");
const drawListEl = document.getElementById("draw-list");
const pastWinnersTitle = document.getElementById("past-winners-title");
const pastWinnersList = document.getElementById("past-winners-list");
const resetDemoBtn = document.getElementById("reset-demo-btn");

let currentState = null;
let currentVotes = {};
let watchedRoundId = null;
let unsubscribeVotes = null;
let isBusy = false;
let countdownTimer = null;
let remainingSeconds = 0;
let isAppStarted = false;

// 再抽選の誤タップ防止（キー: "round1:A"）
const drawnWinners = {};

const PHASE_LABELS = {
  waiting: "投票開始前（待機中）",
  voting: "投票受付中（リアルタイム公開）",
  hidden: "割合非公開中（ラスト5秒・変更可）",
  closed: "投票締切済み（抽選待機）",
  drawing: "抽選発表中"
};

function unlockAdminPanel() {
  authGate.classList.add("hidden");
  adminApp.classList.remove("hidden");
  if (!isAppStarted) {
    isAppStarted = true;
    startAdminListeners();
  }
}

function handlePasscodeSubmit() {
  const entered = passcodeInput.value.trim();
  if (entered === ADMIN_PASSCODE) {
    sessionStorage.setItem(AUTH_SESSION_KEY, "true");
    authError.classList.add("hidden");
    unlockAdminPanel();
  } else {
    authError.classList.remove("hidden");
    passcodeInput.value = "";
    passcodeInput.focus();
  }
}

authSubmitBtn.addEventListener("click", handlePasscodeSubmit);
passcodeInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handlePasscodeSubmit();
});

function ensureVotesWatcher(roundId) {
  if (watchedRoundId === roundId) return;
  if (unsubscribeVotes) unsubscribeVotes();
  watchedRoundId = roundId;
  currentVotes = {};
  unsubscribeVotes = watchRoundVotes(roundId, (votes) => {
    currentVotes = votes;
    render();
  });
}

startBtn.addEventListener("click", async () => {
  if (isBusy) return;
  isBusy = true;
  render();
  try {
    await startVoting();
  } catch (e) {
    console.error(e);
    alert("投票開始に失敗しました");
  } finally {
    isBusy = false;
    render();
  }
});

hideBtn.addEventListener("click", async () => {
  if (isBusy || !currentState) return;
  const prizes = getPrizes(currentState.currentRoundId);
  const { ratios } = calculateRatios(currentVotes, prizes);

  isBusy = true;
  remainingSeconds = 5;
  clearInterval(countdownTimer);
  countdownTimer = setInterval(() => {
    remainingSeconds = Math.max(0, remainingSeconds - 1);
    render();
    if (remainingSeconds <= 0) clearInterval(countdownTimer);
  }, 1000);
  render();

  try {
    await hideAndScheduleClose(ratios);
  } catch (e) {
    console.error(e);
    clearInterval(countdownTimer);
    remainingSeconds = 0;
    alert("非公開処理に失敗しました");
  } finally {
    isBusy = false;
    render();
  }
});

resetDemoBtn.addEventListener("click", async () => {
  if (isBusy) return;
  const ok = confirm(
    "【確認】全ラウンドの投票データと当選済みリストをすべて削除し、第1ラウンドの待機状態に戻しますか？"
  );
  if (!ok) return;

  clearInterval(countdownTimer);
  remainingSeconds = 0;
  isBusy = true;
  render();
  try {
    await resetAllDemoData(ROUND_IDS);
    Object.keys(drawnWinners).forEach((k) => delete drawnWinners[k]);
    alert("リセットが完了しました。第1ラウンドからやり直せます。");
  } catch (e) {
    console.error(e);
    alert("リセット処理に失敗しました");
  } finally {
    isBusy = false;
    render();
  }
});

async function handleRoundChange(targetRoundId) {
  if (!currentState || targetRoundId === currentState.currentRoundId || isBusy) return;
  const ok = confirm(
    `${getRoundLabel(targetRoundId)}へ切り替え、状態を「投票開始前」に戻しますか？`
  );
  if (!ok) return;

  clearInterval(countdownTimer);
  remainingSeconds = 0;
  isBusy = true;
  render();
  try {
    await changeRound(targetRoundId);
  } catch (e) {
    console.error(e);
    alert("ラウンド切替に失敗しました");
  } finally {
    isBusy = false;
    render();
  }
}

async function handleDraw(prize) {
  if (!currentState || isBusy) return;
  const key = `${currentState.currentRoundId}:${prize.id}`;
  if (drawnWinners[key]) return;

  isBusy = true;
  render();
  try {
    const winnerId = await drawWinner(
      currentState.currentRoundId,
      prize,
      currentState.pastWinners
    );
    if (!winnerId) {
      alert(`${prize.name} には抽選可能な投票者がいませんでした`);
    } else {
      drawnWinners[key] = winnerId;
    }
  } catch (e) {
    console.error(e);
    alert("抽選処理に失敗しました");
  } finally {
    isBusy = false;
    render();
  }
}

function render() {
  if (!currentState) return;

  const roundId = currentState.currentRoundId;
  const prizes = getPrizes(roundId);
  const { total, counts, ratios } = calculateRatios(currentVotes, prizes);

  adminRoundBadge.textContent = `現在: ${getRoundLabel(roundId)}`;
  phaseBadge.textContent = PHASE_LABELS[currentState.phase] || currentState.phase;

  // 1. ラウンド選択
  roundChips.innerHTML = "";
  ROUND_IDS.forEach((id) => {
    const btn = document.createElement("button");
    btn.className = `round-chip${id === roundId ? " active" : ""}`;
    btn.textContent = getRoundLabel(id);
    btn.disabled = isBusy;
    btn.addEventListener("click", () => handleRoundChange(id));
    roundChips.appendChild(btn);
  });

  // 2. 進行ボタン
  startBtn.disabled = currentState.phase !== "waiting" || isBusy;
  hideBtn.disabled = currentState.phase !== "voting" || isBusy;
  resetDemoBtn.disabled = isBusy;
  hideBtn.textContent =
    currentState.phase === "hidden"
      ? `非公開中（締切まであと約 ${remainingSeconds} 秒）`
      : "割合を非公開にする（5秒後に自動締切）";
  hideWarning.classList.toggle("hidden", currentState.phase !== "hidden");

  // 3. 投票状況バー
  totalVotesEl.textContent = `合計 ${total} 票`;
  voteBarsEl.innerHTML = "";
  prizes.forEach((prize) => {
    const count = counts[prize.id] || 0;
    const ratio = ratios[prize.id] || 0;
    const locked = currentState.lockedRatios[prize.id];

    const wrap = document.createElement("div");
    wrap.style.marginBottom = "14px";

    const row = document.createElement("div");
    row.style.display = "flex";
    row.style.alignItems = "center";
    row.style.gap = "8px";

    const dot = document.createElement("span");
    dot.className = "badge-circle";
    dot.style.width = "26px";
    dot.style.height = "26px";
    dot.style.borderRadius = "8px";
    dot.style.fontSize = "13px";
    dot.style.backgroundColor = prize.color;
    dot.textContent = prize.id;

    const label = document.createElement("strong");
    label.style.flex = "1";
    label.textContent = prize.name;

    const stat = document.createElement("strong");
    stat.textContent = `${count} 票 (${ratio.toFixed(1)}%)`;

    row.append(dot, label, stat);

    if (currentState.phase === "hidden" && typeof locked === "number") {
      const lockEl = document.createElement("span");
      lockEl.style.fontSize = "12px";
      lockEl.style.color = "#ea580c";
      lockEl.textContent = `[画面固定: ${locked.toFixed(1)}%]`;
      row.appendChild(lockEl);
    }

    const track = document.createElement("div");
    track.className = "progress-track";
    const fill = document.createElement("div");
    fill.className = "progress-fill";
    fill.style.width = `${ratio}%`;
    fill.style.backgroundColor = prize.color;
    track.appendChild(fill);

    wrap.append(row, track);
    voteBarsEl.appendChild(wrap);
  });

  // 4. 抽選リスト
  if (currentState.currentWinnerStudentId) {
    currentWinnerBanner.classList.remove("hidden");
    currentWinnerBanner.textContent = `現在スクリーン表示中の当選者: ${currentState.currentWinnerPrizeName} → ${currentState.currentWinnerStudentId}`;
  } else {
    currentWinnerBanner.classList.add("hidden");
  }

  const isDrawPhase =
    currentState.phase === "closed" || currentState.phase === "drawing";
  drawListEl.innerHTML = "";

  prizes.forEach((prize) => {
    const key = `${roundId}:${prize.id}`;
    const winner = drawnWinners[key];
    const eligibleCount = Object.entries(currentVotes).filter(
      ([sid, pid]) => pid === prize.id && !currentState.pastWinners.includes(sid)
    ).length;

    const row = document.createElement("div");
    row.className = "draw-row";

    const badge = document.createElement("div");
    badge.className = "badge-circle";
    badge.style.backgroundColor = prize.color;
    badge.textContent = prize.id;

    const info = document.createElement("div");
    info.style.flex = "1";
    const title = document.createElement("div");
    title.style.fontWeight = "800";
    title.textContent = prize.name;
    const sub = document.createElement("div");
    sub.style.fontSize = "13px";
    sub.style.color = "#4b666b";
    sub.textContent = winner ? `当選確定: ${winner}` : `抽選対象: ${eligibleCount} 人`;
    info.append(title, sub);

    const btn = document.createElement("button");
    btn.className = "btn";
    btn.style.background = prize.color;
    btn.style.boxShadow = "none";
    btn.textContent = winner ? "抽選済み" : "抽選する";
    btn.disabled = !isDrawPhase || Boolean(winner) || eligibleCount === 0 || isBusy;
    btn.addEventListener("click", () => handleDraw(prize));

    row.append(badge, info, btn);
    drawListEl.appendChild(row);
  });

  // 5. 当選済み一覧
  pastWinnersTitle.textContent = `5. 当選済み学籍番号（以降自動除外: ${currentState.pastWinners.length} 人）`;
  pastWinnersList.innerHTML = "";
  if (currentState.pastWinners.length === 0) {
    const empty = document.createElement("span");
    empty.style.color = "#4b666b";
    empty.style.fontSize = "13px";
    empty.textContent = "まだ当選者はいません";
    pastWinnersList.appendChild(empty);
  } else {
    currentState.pastWinners.forEach((sid) => {
      const chip = document.createElement("span");
      chip.className = "winner-chip";
      chip.textContent = `🏆 ${sid}`;
      pastWinnersList.appendChild(chip);
    });
  }
}

function startAdminListeners() {
  watchEventState(
    (state) => {
      currentState = state;
      ensureVotesWatcher(state.currentRoundId);
      render();
    },
    (err) => {
      console.error(err);
      phaseBadge.textContent = "通信エラー";
    }
  );
}

// 初期化：同一セッション内で認証済みならスキップ
if (sessionStorage.getItem(AUTH_SESSION_KEY) === "true") {
  unlockAdminPanel();
} else {
  passcodeInput.focus();
}
