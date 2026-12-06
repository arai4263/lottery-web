import {
  doc,
  collection,
  getDoc,
  getDocs,
  deleteDoc,
  setDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  Timestamp,
  arrayUnion
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { db } from "./firebase-config.js";

const eventDocRef = doc(db, "event", "current");

// サーバー応答が返らない場合にボタンが永久ロックされるのを防ぐタイムアウト処理
function withTimeout(promise, ms = 5000) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error("サーバーへの接続がタイムアウトしました。Firestoreの設定または通信環境を確認してください。")),
        ms
      )
    )
  ]);
}

export function watchEventState(onChange, onError) {
  return onSnapshot(
    eventDocRef,
    (snap) => {
      if (!snap.exists()) {
        onChange({
          currentRoundId: "round1",
          phase: "waiting",
          closeAtMs: null,
          lockedRatios: {},
          pastWinners: [],
          currentWinnerPrizeName: null,
          currentWinnerStudentId: null,
          resetAt: 0
        });
        return;
      }
      const data = snap.data();
      onChange({
        currentRoundId: data.currentRoundId || "round1",
        phase: data.phase || "waiting",
        closeAtMs: data.closeAt ? data.closeAt.toMillis() : null,
        lockedRatios: data.lockedRatios || {},
        pastWinners: Array.isArray(data.pastWinners) ? data.pastWinners : [],
        currentWinnerPrizeName: data.currentWinnerPrizeName || null,
        currentWinnerStudentId: data.currentWinnerStudentId || null,
        resetAt: data.resetAt || 0
      });
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function watchRoundVotes(roundId, onChange, onError) {
  const votesRef = collection(db, "rounds", roundId, "votes");
  return onSnapshot(
    votesRef,
    (snap) => {
      const votes = {};
      snap.forEach((docSnap) => {
        const prizeId = docSnap.data().prizeId;
        if (prizeId) votes[docSnap.id] = prizeId;
      });
      onChange(votes);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function getMyVote(roundId, studentId) {
  const voteRef = doc(db, "rounds", roundId, "votes", studentId);
  const snap = await withTimeout(getDoc(voteRef));
  return snap.exists() ? snap.data().prizeId || null : null;
}

export async function submitVote(roundId, studentId, prizeId) {
  const voteRef = doc(db, "rounds", roundId, "votes", studentId);
  await withTimeout(
    setDoc(voteRef, {
      prizeId,
      updatedAt: serverTimestamp()
    })
  );
}

export async function changeRound(roundId) {
  await withTimeout(
    setDoc(
      eventDocRef,
      {
        currentRoundId: roundId,
        phase: "waiting",
        closeAt: null,
        lockedRatios: {},
        currentWinnerPrizeName: null,
        currentWinnerStudentId: null
      },
      { merge: true }
    )
  );
}

export async function startVoting() {
  await withTimeout(
    setDoc(
      eventDocRef,
      {
        phase: "voting",
        closeAt: null,
        currentWinnerPrizeName: null,
        currentWinnerStudentId: null
      },
      { merge: true }
    )
  );
}

export async function hideAndScheduleClose(currentRatios) {
  const closeAtDate = new Date(Date.now() + 5000);
  await withTimeout(
    setDoc(
      eventDocRef,
      {
        phase: "hidden",
        lockedRatios: currentRatios,
        closeAt: Timestamp.fromDate(closeAtDate)
      },
      { merge: true }
    )
  );

  setTimeout(async () => {
    try {
      await setDoc(eventDocRef, { phase: "closed" }, { merge: true });
    } catch (e) {
      console.error("自動締切の更新に失敗しました:", e);
    }
  }, 5000);
}

export async function drawWinner(roundId, prize, pastWinners) {
  const votesRef = collection(db, "rounds", roundId, "votes");
  const q = query(votesRef, where("prizeId", "==", prize.id));
  const snap = await withTimeout(getDocs(q));

  const candidates = [];
  snap.forEach((docSnap) => {
    if (!pastWinners.includes(docSnap.id)) {
      candidates.push(docSnap.id);
    }
  });

  if (candidates.length === 0) return null;

  const winnerId = candidates[Math.floor(Math.random() * candidates.length)];

  await withTimeout(
    setDoc(
      eventDocRef,
      {
        phase: "drawing",
        currentWinnerPrizeName: prize.name,
        currentWinnerStudentId: winnerId,
        pastWinners: arrayUnion(winnerId)
      },
      { merge: true }
    )
  );

  return winnerId;
}

export function calculateRatios(votes, prizes) {
  const voteValues = Object.values(votes);
  const total = voteValues.length;
  const counts = {};
  prizes.forEach((p) => (counts[p.id] = 0));
  voteValues.forEach((prizeId) => {
    if (prizeId in counts) counts[prizeId] += 1;
  });

  const ratios = {};
  prizes.forEach((p) => {
    ratios[p.id] = total === 0 ? 0 : (counts[p.id] / total) * 100;
  });
  return { total, counts, ratios };
}

export async function resetAllDemoData(roundIds) {
  for (const roundId of roundIds) {
    const votesRef = collection(db, "rounds", roundId, "votes");
    const snap = await withTimeout(getDocs(votesRef));
    await Promise.all(snap.docs.map((docSnap) => deleteDoc(docSnap.ref)));
  }

  await withTimeout(
    setDoc(eventDocRef, {
      currentRoundId: "round1",
      phase: "waiting",
      closeAt: null,
      lockedRatios: {},
      pastWinners: [],
      currentWinnerPrizeName: null,
      currentWinnerStudentId: null,
      resetAt: Date.now()
    })
  );
}
