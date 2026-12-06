import { getPrizes, getRoundLabel } from "./prizes-config.js";
import {
  watchEventState,
  watchRoundVotes,
  calculateRatios
} from "./lottery-service.js";

const boardStage = document.getElementById("board-stage");
const winnerStage = document.getElementById("winner-stage");
const screenRound = document.getElementById("screen-round");
const screenPhase = document.getElementById("screen-phase");
const screenTotal = document.getElementById("screen-total");
const screenMain = document.getElementById("screen-main");

const winnerRound = document.getElementById("winner-round");
const winnerPrize = document.getElementById("winner-prize");
const winnerIdEl = document.getElementById("winner-id");

let currentState = null;
let currentVotes = {};
let watchedRoundId = null;
let unsubscribeVotes = null;

// バーのCSSアニメーションを途切れさせないため、ボードのDOMを再利用する
let renderedBoardKey = null;
const barRefs = {};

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

function calcRemainingSeconds(closeAtMs) {
  if (!closeAtMs) return 0;
  const diff = closeAtMs - Date.now();
  if (diff <= 0) return 0;
  const sec = Math.ceil(diff / 1000);
  return Math.min(5, sec);
}

function updateHeaderPhase() {
  if (!currentState) return;
  const p = currentState.phase;
  if (p === "waiting") {
    screenPhase.style.background = "#475569";
    screenPhase.textContent = "まもなく投票開始";
  } else if (p === "voting") {
    screenPhase.style.background = "#16a34a";
    screenPhase.textContent = "投票受付中！";
  } else if (p === "hidden") {
    const rem = calcRemainingSeconds(currentState.closeAtMs);
    screenPhase.style.background = "#ea580c";
    screenPhase.textContent = `割合非公開・ラストチャンス！ 残り ${rem} 秒`;
  } else if (p === "closed") {
    screenPhase.style.background = "#4f46e5";
    screenPhase.textContent = "投票締め切り！最終結果";
  } else {
    screenPhase.style.background = "#9333ea";
    screenPhase.textContent = "当選発表";
  }
}

function buildWaitingView(prizes) {
  screenMain.innerHTML = "";

  const guide = document.createElement("div");
  guide.style.textAlign = "center";
  guide.style.fontSize = "28px";
  guide.style.color = "#cbd5e1";
  guide.style.fontWeight = "700";
  guide.textContent = "スマホから学籍番号を入力して待機してください";

  const grid = document.createElement("div");
  grid.className = "screen-waiting-grid";

  prizes.forEach((prize) => {
    const card = document.createElement("div");
    card.className = "screen-waiting-card";
    card.style.borderColor = prize.color;

    const badge = document.createElement("div");
    badge.className = "badge-circle";
    badge.style.width = "84px";
    badge.style.height = "84px";
    badge.style.fontSize = "38px";
    badge.style.backgroundColor = prize.color;
    badge.textContent = prize.id;

    const name = document.createElement("div");
    name.style.fontSize = "30px";
    name.style.fontWeight = "800";
    name.textContent = prize.name;

    card.append(badge, name);
    grid.appendChild(card);
  });

  screenMain.append(guide, grid);
}

function buildRatioBoard(prizes) {
  screenMain.innerHTML = "";
  Object.keys(barRefs).forEach((k) => delete barRefs[k]);

  const notice = document.createElement("div");
  notice.id = "hidden-notice";
  notice.className = "screen-notice hidden";
  notice.textContent =
    "※表示は非公開時点の割合で固定中！手元のスマホではまだ変更できます！";
  screenMain.appendChild(notice);

  prizes.forEach((prize) => {
    const item = document.createElement("div");
    item.className = "screen-ratio-item";

    const head = document.createElement("div");
    head.className = "screen-ratio-head";

    const badge = document.createElement("div");
    badge.className = "badge-circle";
    badge.style.width = "54px";
    badge.style.height = "54px";
    badge.style.fontSize = "26px";
    badge.style.backgroundColor = prize.color;
    badge.textContent = prize.id;

    const name = document.createElement("div");
    name.className = "screen-ratio-name";
    name.textContent = prize.name;

    const pct = document.createElement("div");
    pct.className = "screen-ratio-pct";
    pct.textContent = "0.0%";

    head.append(badge, name, pct);

    const track = document.createElement("div");
    track.className = "screen-bar-track";
    const fill = document.createElement("div");
    fill.className = "screen-bar-fill";
    fill.style.width = "0%";
    fill.style.backgroundColor = prize.color;
    track.appendChild(fill);

    item.append(head, track);
    screenMain.appendChild(item);

    barRefs[prize.id] = { pct, fill };
  });
}

function render() {
  if (!currentState) return;

  const roundId = currentState.currentRoundId;
  const prizes = getPrizes(roundId);

  // 当選発表フェーズ
  if (currentState.phase === "drawing" && currentState.currentWinnerStudentId) {
    boardStage.classList.add("hidden");
    winnerStage.classList.remove("hidden");

    const matched = prizes.find((p) => p.name === currentState.currentWinnerPrizeName);
    const accent = matched ? matched.color : "#f59e0b";

    winnerStage.style.background = `radial-gradient(circle, ${accent}55 0%, #0f172a 75%)`;
    winnerRound.textContent = getRoundLabel(roundId);
    winnerPrize.textContent = currentState.currentWinnerPrizeName || "";
    winnerPrize.style.backgroundColor = accent;
    winnerIdEl.textContent = currentState.currentWinnerStudentId;
    winnerIdEl.style.boxShadow = `0 0 50px ${accent}99`;
    return;
  }

  boardStage.classList.remove("hidden");
  winnerStage.classList.add("hidden");

  screenRound.textContent = getRoundLabel(roundId);
  updateHeaderPhase();

  const { total, ratios: liveRatios } = calculateRatios(currentVotes, prizes);

  // 非公開中は票数の動きが見えないよう総票数を隠す
  const showTotal =
    currentState.phase === "voting" || currentState.phase === "closed";
  screenTotal.classList.toggle("hidden", !showTotal);
  screenTotal.textContent = `投票数: ${total} 票`;

  if (currentState.phase === "waiting") {
    const key = `waiting:${roundId}`;
    if (renderedBoardKey !== key) {
      renderedBoardKey = key;
      buildWaitingView(prizes);
    }
    return;
  }

  const key = `ratio:${roundId}`;
  if (renderedBoardKey !== key) {
    renderedBoardKey = key;
    buildRatioBoard(prizes);
  }

  const isHidden = currentState.phase === "hidden";
  const noticeEl = document.getElementById("hidden-notice");
  if (noticeEl) noticeEl.classList.toggle("hidden", !isHidden);

  const displayRatios = isHidden ? currentState.lockedRatios : liveRatios;
  prizes.forEach((prize) => {
    const ratio = Math.max(0, Math.min(100, Number(displayRatios[prize.id] || 0)));
    const ref = barRefs[prize.id];
    if (ref) {
      ref.pct.textContent = `${ratio.toFixed(1)}%`;
      ref.pct.style.color = isHidden ? "#fdba74" : "#ffffff";
      ref.fill.style.width = `${ratio}%`;
    }
  });
}

// 非公開中カウントダウンの定期更新（バーの再描画は行わずヘッダーだけ更新）
setInterval(() => {
  if (currentState && currentState.phase === "hidden") {
    updateHeaderPhase();
  }
}, 200);

watchEventState(
  (state) => {
    currentState = state;
    ensureVotesWatcher(state.currentRoundId);
    render();
  },
  (err) => {
    console.error(err);
    screenPhase.textContent = "接続エラーが発生しました";
  }
);
