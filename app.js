import { initializeApp } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  addDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  runTransaction,
  limit
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

// 관리자 닉네임은 원문 대신 SHA-256 값으로만 비교합니다.
const ADMIN_NICKNAME_SHA256 = "934488ff3dde11187b6e0b93192e78788c65a5c69b7fb6b94a47582cd8c11588";
const INITIAL_RAMEN = 3;
const MAX_COMBO_MULTIPLIER = 5;

const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
const STATUS = Object.freeze({
  dating: "연애중",
  broken: "헤어져있음"
});

const $ = (id) => document.getElementById(id);
const el = {
  setupNotice: $("setupNotice"),
  loginView: $("loginView"),
  mainView: $("mainView"),
  nicknameInput: $("nicknameInput"),
  enterBtn: $("enterBtn"),
  logoutBtn: $("logoutBtn"),
  userNick: $("userNick"),
  ramenCount: $("ramenCount"),
  weekTitle: $("weekTitle"),
  calendar: $("calendar"),
  predictionStatus: $("predictionStatus"),
  openPredictionBtn: $("openPredictionBtn"),
  predictionDialog: $("predictionDialog"),
  closePredictionBtn: $("closePredictionBtn"),
  predictionEditor: $("predictionEditor"),
  savePredictionBtn: $("savePredictionBtn"),
  activityList: $("activityList"),
  leaderboard: $("leaderboard"),
  historyList: $("historyList"),
  refreshHistoryBtn: $("refreshHistoryBtn"),
  adminPanel: $("adminPanel"),
  adminResults: $("adminResults"),
  settleBtn: $("settleBtn"),
  settleMessage: $("settleMessage")
};

let db = null;
let currentUser = null;
let currentWeekId = null;
let currentWeekDates = [];
let currentPrediction = Array(7).fill(null);
let unsubscribers = [];

function configIsReady() {
  return Object.values(firebaseConfig).every((value) =>
    typeof value === "string" && value.length > 0 && !value.includes("YOUR_")
  );
}

if (configIsReady()) {
  db = getFirestore(initializeApp(firebaseConfig));
} else {
  el.setupNotice.classList.remove("hidden");
  el.setupNotice.textContent = "Firebase 설정 전입니다. firebase-config.js에 본인의 firebaseConfig 값을 붙여넣은 뒤 다시 열어주세요.";
  el.enterBtn.disabled = true;
}

function cleanNickname(value) {
  return value
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[<>]/g, "")
    .slice(0, 16);
}

function getMonday(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  return d;
}

function toDateId(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDate(date) {
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function setupWeek() {
  const monday = getMonday();
  currentWeekDates = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return date;
  });
  currentWeekId = toDateId(monday);
  el.weekTitle.textContent = `${toDateId(currentWeekDates[0])} ~ ${toDateId(currentWeekDates[6])}`;
}

async function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function nicknameKey(nickname) {
  return sha256(nickname.toLocaleLowerCase("ko-KR"));
}

async function isAdminNickname(nickname) {
  return (await sha256(nickname)) === ADMIN_NICKNAME_SHA256;
}

function statusClass(status) {
  if (status === "dating") return "dating";
  if (status === "broken") return "broken";
  return "empty";
}

function statusLabel(status) {
  return STATUS[status] ?? "미선택";
}

function appendTextElement(parent, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  parent.appendChild(node);
  return node;
}

function renderCalendar(predictions = Array(7).fill(null), results = null) {
  el.calendar.replaceChildren();
  currentWeekDates.forEach((date, i) => {
    const day = document.createElement("div");
    day.className = "day";
    appendTextElement(day, "span", "date", formatDate(date));
    appendTextElement(day, "span", "label", `${DAYS[i]}요일`);
    appendTextElement(day, "span", `status ${statusClass(predictions[i])}`, statusLabel(predictions[i]));
    if (results) {
      appendTextElement(day, "span", "tiny result-line", `실제: ${statusLabel(results[i])}`);
    }
    el.calendar.appendChild(day);
  });
}

function renderPredictionEditor() {
  el.predictionEditor.replaceChildren();
  currentWeekDates.forEach((date, i) => {
    const day = document.createElement("button");
    day.type = "button";
    day.className = `day editor-day selected-${currentPrediction[i] ?? ""}`;
    day.setAttribute("aria-label", `${DAYS[i]}요일 상태 변경`);
    appendTextElement(day, "span", "date", formatDate(date));
    appendTextElement(day, "span", "label", `${DAYS[i]}요일`);
    appendTextElement(day, "span", `status ${statusClass(currentPrediction[i])}`, statusLabel(currentPrediction[i]));
    appendTextElement(day, "span", "tiny", "눌러서 변경");
    day.addEventListener("click", () => {
      currentPrediction[i] = currentPrediction[i] === "dating" ? "broken" : "dating";
      renderPredictionEditor();
    });
    el.predictionEditor.appendChild(day);
  });
}

async function ensureWeekDoc() {
  const weekRef = doc(db, "weeks", currentWeekId);
  const snap = await getDoc(weekRef);
  if (!snap.exists()) {
    await setDoc(weekRef, {
      weekId: currentWeekId,
      subject: "이도윤",
      startDate: toDateId(currentWeekDates[0]),
      endDate: toDateId(currentWeekDates[6]),
      settled: false,
      results: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
}

async function addActivity(message) {
  await addDoc(collection(db, "weeks", currentWeekId, "activity"), {
    message,
    createdAt: serverTimestamp()
  });
}

async function enterSite() {
  if (!db) return;
  const nickname = cleanNickname(el.nicknameInput.value);
  if (!nickname) {
    alert("닉네임을 입력해줘!");
    return;
  }

  el.enterBtn.disabled = true;
  try {
    setupWeek();
    const userKey = await nicknameKey(nickname);
    currentUser = { nickname, userKey };
    localStorage.setItem("idoyoonForecastNickname", nickname);

    const userRef = doc(db, "users", userKey);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        nickname,
        ramen: INITIAL_RAMEN,
        totalRounds: 0,
        correctDays: 0,
        wrongDays: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else {
      const old = userSnap.data();
      const updates = { nickname, updatedAt: serverTimestamp() };
      if (typeof old.ramen !== "number") {
        updates.ramen = Math.max(INITIAL_RAMEN, Number(old.score ?? 0));
      }
      await updateDoc(userRef, updates);
    }

    await ensureWeekDoc();
    if (!userSnap.exists()) {
      await addActivity(`${nickname} 님이 처음 참가해 기본 라면 ${INITIAL_RAMEN}개를 받았습니다.`);
    }

    showMainView(nickname);
    await loadMyPrediction();
    attachRealtimeListeners();
    await loadHistory();

    if (await isAdminNickname(nickname)) {
      el.adminPanel.classList.remove("hidden");
      await renderAdminPanel();
    } else {
      el.adminPanel.classList.add("hidden");
    }
  } catch (error) {
    console.error(error);
    alert("사이트 입장 중 오류가 발생했습니다. Firebase 설정과 Firestore 규칙을 확인해줘.");
  } finally {
    el.enterBtn.disabled = false;
  }
}

function showMainView(nickname) {
  el.loginView.classList.add("hidden");
  el.mainView.classList.remove("hidden");
  el.userNick.textContent = nickname;
}

function logout() {
  unsubscribers.forEach((unsubscribe) => unsubscribe());
  unsubscribers = [];
  currentUser = null;
  currentPrediction = Array(7).fill(null);
  localStorage.removeItem("idoyoonForecastNickname");
  el.mainView.classList.add("hidden");
  el.loginView.classList.remove("hidden");
}

async function loadMyPrediction() {
  const predictionRef = doc(db, "weeks", currentWeekId, "predictions", currentUser.userKey);
  const snap = await getDoc(predictionRef);
  if (snap.exists()) {
    currentPrediction = snap.data().predictions ?? Array(7).fill(null);
    el.predictionStatus.textContent = "이번 주 예측이 저장되어 있습니다. 결과 확정 전까지 수정할 수 있습니다.";
  } else {
    currentPrediction = Array(7).fill(null);
    el.predictionStatus.textContent = "아직 이번 주 예측을 제출하지 않았습니다.";
  }
  renderCalendar(currentPrediction);
}

function renderEmpty(container, text) {
  container.replaceChildren();
  appendTextElement(container, "div", "empty-message", text);
}

function attachRealtimeListeners() {
  unsubscribers.forEach((unsubscribe) => unsubscribe());
  unsubscribers = [];

  unsubscribers.push(onSnapshot(doc(db, "users", currentUser.userKey), (snap) => {
    if (snap.exists()) {
      el.ramenCount.textContent = `🍜 ${Number(snap.data().ramen ?? INITIAL_RAMEN)}라면`;
    }
  }));

  const userQuery = query(collection(db, "users"), orderBy("ramen", "desc"), limit(20));
  unsubscribers.push(onSnapshot(userQuery, (snap) => {
    el.leaderboard.replaceChildren();
    if (snap.empty) {
      renderEmpty(el.leaderboard, "아직 참가자가 없습니다.");
      return;
    }
    snap.docs.forEach((userDoc, index) => {
      const user = userDoc.data();
      const row = document.createElement("div");
      row.className = "leader-row";
      appendTextElement(row, "strong", "", `${index + 1}. ${user.nickname}`);
      appendTextElement(row, "span", "", `🍜 ${Number(user.ramen ?? INITIAL_RAMEN)}개`);
      el.leaderboard.appendChild(row);
    });
  }, (error) => {
    console.error(error);
    renderEmpty(el.leaderboard, "순위를 불러오지 못했습니다. 기존 데이터에 ramen 필드가 없는지 확인하세요.");
  }));

  const activityQuery = query(
    collection(db, "weeks", currentWeekId, "activity"),
    orderBy("createdAt", "desc"),
    limit(30)
  );
  unsubscribers.push(onSnapshot(activityQuery, (snap) => {
    el.activityList.replaceChildren();
    if (snap.empty) {
      renderEmpty(el.activityList, "아직 활동이 없습니다.");
      return;
    }
    snap.docs.forEach((activityDoc) => {
      const item = document.createElement("div");
      item.className = "notice";
      appendTextElement(item, "strong", "", "알림");
      appendTextElement(item, "p", "", activityDoc.data().message ?? "");
      el.activityList.appendChild(item);
    });
  }));

  unsubscribers.push(onSnapshot(doc(db, "weeks", currentWeekId), (snap) => {
    if (!snap.exists()) return;
    const week = snap.data();
    el.openPredictionBtn.disabled = Boolean(week.settled);
    if (week.settled) {
      el.predictionStatus.textContent = "이번 주 결과가 확정되었습니다.";
      renderCalendar(currentPrediction, week.results);
    } else {
      renderCalendar(currentPrediction);
    }
  }));
}

function predictionSummary(predictions) {
  return predictions.map((status, i) => `${DAYS[i]} ${statusLabel(status)}`).join(" · ");
}

async function savePrediction(event) {
  event.preventDefault();
  if (currentPrediction.some((value) => !value)) {
    alert("월요일부터 일요일까지 모두 선택해야 저장할 수 있어!");
    return;
  }

  el.savePredictionBtn.disabled = true;
  try {
    const weekSnap = await getDoc(doc(db, "weeks", currentWeekId));
    if (weekSnap.data()?.settled) {
      alert("이미 결과가 확정된 주라 수정할 수 없어!");
      return;
    }

    const predictionRef = doc(db, "weeks", currentWeekId, "predictions", currentUser.userKey);
    const existing = await getDoc(predictionRef);
    const payload = {
      userKey: currentUser.userKey,
      nickname: currentUser.nickname,
      predictions: [...currentPrediction],
      weekId: currentWeekId,
      updatedAt: serverTimestamp()
    };

    if (existing.exists()) {
      await updateDoc(predictionRef, payload);
    } else {
      await setDoc(predictionRef, { ...payload, createdAt: serverTimestamp() });
    }

    await updateDoc(doc(db, "users", currentUser.userKey), { updatedAt: serverTimestamp() });
    await addActivity(`${currentUser.nickname} 님이 예측을 ${existing.exists() ? "수정" : "제출"}했습니다: ${predictionSummary(currentPrediction)}`);

    el.predictionDialog.close();
    el.predictionStatus.textContent = "이번 주 예측이 저장되었습니다.";
    renderCalendar(currentPrediction);
  } catch (error) {
    console.error(error);
    alert("예측 저장 중 오류가 발생했습니다.");
  } finally {
    el.savePredictionBtn.disabled = false;
  }
}

async function renderAdminPanel() {
  el.adminResults.replaceChildren();
  const weekSnap = await getDoc(doc(db, "weeks", currentWeekId));
  const savedResults = weekSnap.data()?.results;

  DAYS.forEach((day, i) => {
    const label = document.createElement("label");
    label.textContent = `${day}요일`;
    const select = document.createElement("select");
    select.dataset.day = String(i);

    Object.entries(STATUS).forEach(([value, text]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      select.appendChild(option);
    });

    if (savedResults?.[i]) select.value = savedResults[i];
    label.appendChild(select);
    el.adminResults.appendChild(label);
  });

  if (weekSnap.data()?.settled) {
    el.settleBtn.disabled = true;
    el.settleMessage.textContent = "이미 결과 확정이 완료된 주입니다.";
  }
}

function calculateRamenReward(predictions, results) {
  let earnedRamen = 0;
  let correct = 0;
  let wrong = 0;
  let streak = 0;
  const steps = [];

  for (let i = 0; i < 7; i += 1) {
    const isCorrect = predictions[i] === results[i];
    let multiplier = 0;
    let dailyGain = 0;

    if (isCorrect) {
      correct += 1;
      streak += 1;
      multiplier = Math.min(streak, MAX_COMBO_MULTIPLIER);
      dailyGain = multiplier;
      earnedRamen += dailyGain;
    } else {
      wrong += 1;
      streak = 0;
    }

    steps.push({
      day: DAYS[i],
      prediction: predictions[i],
      result: results[i],
      correct: isCorrect,
      multiplier,
      dailyGain
    });
  }

  const weeklyBonus = correct === 7 ? 10 : correct === 6 ? 5 : correct === 5 ? 3 : 0;
  return { earnedRamen, weeklyBonus, correct, wrong, steps };
}

async function settleWeek() {
  if (!(await isAdminNickname(currentUser.nickname))) return;
  const confirmed = confirm("이번 주 결과를 확정할까요? 확정 후에는 참가자들이 예측을 수정할 수 없습니다.");
  if (!confirmed) return;

  const results = [...el.adminResults.querySelectorAll("select")].map((select) => select.value);
  el.settleBtn.disabled = true;
  el.settleMessage.textContent = "결과를 반영하고 있습니다...";

  try {
    const weekRef = doc(db, "weeks", currentWeekId);
    const weekSnap = await getDoc(weekRef);
    if (weekSnap.data()?.settled) {
      el.settleMessage.textContent = "이미 확정된 주입니다.";
      return;
    }

    const predictionsSnap = await getDocs(collection(db, "weeks", currentWeekId, "predictions"));
    const summaries = [];

    for (const predictionDoc of predictionsSnap.docs) {
      const prediction = predictionDoc.data();
      const calc = calculateRamenReward(prediction.predictions, results);
      const userRef = doc(db, "users", prediction.userKey);
      const historyRef = doc(db, "users", prediction.userKey, "history", currentWeekId);

      const applied = await runTransaction(db, async (transaction) => {
        const [userSnap, historySnap] = await Promise.all([
          transaction.get(userRef),
          transaction.get(historyRef)
        ]);

        if (historySnap.exists()) return false;
        const user = userSnap.data() ?? {};
        const startRamen = Number(user.ramen ?? INITIAL_RAMEN);
        const totalEarned = calc.earnedRamen + calc.weeklyBonus;
        const endRamen = startRamen + totalEarned;

        transaction.set(userRef, {
          nickname: prediction.nickname,
          ramen: endRamen,
          totalRounds: Number(user.totalRounds ?? 0) + 1,
          correctDays: Number(user.correctDays ?? 0) + calc.correct,
          wrongDays: Number(user.wrongDays ?? 0) + calc.wrong,
          updatedAt: serverTimestamp()
        }, { merge: true });

        transaction.set(historyRef, {
          weekId: currentWeekId,
          startRamen,
          endRamen,
          earnedRamen: calc.earnedRamen,
          weeklyBonus: calc.weeklyBonus,
          predictions: prediction.predictions,
          results,
          correct: calc.correct,
          wrong: calc.wrong,
          steps: calc.steps,
          settledAt: serverTimestamp()
        });
        return true;
      });

      if (applied) {
        const total = calc.earnedRamen + calc.weeklyBonus;
        summaries.push(`${prediction.nickname} +${total}라면`);
      }
    }

    await updateDoc(weekRef, {
      settled: true,
      results,
      settledAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    await addActivity(`이번 주 결과가 확정되었습니다. ${summaries.join(" / ") || "제출자 없음"}`);
    el.settleMessage.textContent = "결과 확정과 라면 지급이 완료되었습니다.";
    await loadHistory();
  } catch (error) {
    console.error(error);
    el.settleMessage.textContent = "처리 중 오류가 발생했습니다. 다시 눌러도 이미 반영된 기록은 중복 계산되지 않습니다.";
    el.settleBtn.disabled = false;
  }
}

async function loadHistory() {
  if (!currentUser) return;
  try {
    const snap = await getDocs(collection(db, "users", currentUser.userKey, "history"));
    el.historyList.replaceChildren();
    if (snap.empty) {
      renderEmpty(el.historyList, "아직 확정된 기록이 없습니다.");
      return;
    }

    snap.docs
      .map((historyDoc) => historyDoc.data())
      .sort((a, b) => String(b.weekId).localeCompare(String(a.weekId)))
      .forEach((history) => {
        const item = document.createElement("div");
        item.className = "history-item";
        const totalEarned = Number(history.earnedRamen ?? 0) + Number(history.weeklyBonus ?? 0);
        appendTextElement(item, "strong", "", `${history.weekId} 주차 · +${totalEarned}라면`);
        appendTextElement(item, "p", "", `🍜 ${Number(history.startRamen ?? INITIAL_RAMEN)}개 → ${Number(history.endRamen ?? INITIAL_RAMEN)}개`);
        appendTextElement(item, "span", "tiny", `정답 ${history.correct}일 · 오답 ${history.wrong}일 · 주간 보너스 +${Number(history.weeklyBonus ?? 0)}`);
        const detail = (history.steps ?? [])
          .map((step) => `${step.day}${step.correct ? `O(+${Number(step.dailyGain ?? 0)}, x${Number(step.multiplier ?? 0)})` : "X(+0)"}`)
          .join(" · ");
        appendTextElement(item, "span", "tiny history-detail", detail);
        el.historyList.appendChild(item);
      });
  } catch (error) {
    console.error(error);
    renderEmpty(el.historyList, "기록을 불러오지 못했습니다.");
  }
}

el.enterBtn.addEventListener("click", enterSite);
el.nicknameInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") enterSite();
});
el.logoutBtn.addEventListener("click", logout);
el.openPredictionBtn.addEventListener("click", () => {
  renderPredictionEditor();
  el.predictionDialog.showModal();
});
el.closePredictionBtn.addEventListener("click", () => el.predictionDialog.close());
el.savePredictionBtn.addEventListener("click", savePrediction);
el.settleBtn.addEventListener("click", settleWeek);
el.refreshHistoryBtn.addEventListener("click", loadHistory);

const savedNickname = localStorage.getItem("idoyoonForecastNickname");
if (savedNickname) el.nicknameInput.value = savedNickname;
