/* ============================================================
   app.js — Hábitos 80/20 (MVP, vanilla JS, localStorage)
   Persistencia por fecha (YYYY-MM-DD) + historial navegable.
============================================================ */

const STORAGE_PREFIX = "habits80_";
const THEME_KEY = "habits80_theme";

/* ---------- Utilidades de fecha ---------- */
function todayKey() {
  const d = new Date();
  return toKey(d);
}
function toKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function parseKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function formatLongLabel(key) {
  const d = parseKey(key);
  const opts = { weekday: "long", day: "numeric", month: "long" };
  const s = d.toLocaleDateString("es-ES", opts);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------- Estado por defecto del día ---------- */
function defaultDayState() {
  return {
    portions: {
      protein: { count: 0, goal: 3 },
      carbs:   { count: 0, goal: 3 },
      veggies: { count: 0, goal: 3 },
      fats:    { count: 0, goal: 2 },
    },
    water: { count: 0, goal: 8, unitMl: 250 },
    meals: {
      breakfast: { text: "", tag: null },
      lunch:     { text: "", tag: null },
      snack:     { text: "", tag: null },
      dinner:    { text: "", tag: null },
    },
    routine: {
      days: Array(30).fill(false),
      uniDay: false,
    },
  };
}

/* ---------- Carga / guardado ---------- */
function loadDayByKey(key) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return defaultDayState();
    return mergeWithDefaults(JSON.parse(raw), defaultDayState());
  } catch (e) {
    console.warn("Error leyendo localStorage", e);
    return defaultDayState();
  }
}

function saveDayByKey(key, stateObj) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(stateObj));
  } catch (e) {
    console.warn("No se pudo guardar en localStorage", e);
  }
}

function mergeWithDefaults(saved, def) {
  if (Array.isArray(def)) return Array.isArray(saved) ? saved : def;
  if (typeof def !== "object" || def === null) {
    return saved !== undefined ? saved : def;
  }
  const out = {};
  for (const k of Object.keys(def)) {
    out[k] = mergeWithDefaults(saved?.[k], def[k]);
  }
  return out;
}

/* ---------- Estado global ---------- */
let activeKey = todayKey();               // día que se está editando
let state = loadDayByKey(activeKey);

function persist() {
  saveDayByKey(activeKey, state);
}

/* ---------- Helpers DOM ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ---------- Toast ---------- */
let toastTimer = null;
function toast(msg) {
  let el = $(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1600);
}

/* ============================================================
   TEMA
============================================================ */
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "dark";
  applyTheme(saved);
  $("#themeBtn").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem(THEME_KEY, next);
  });
}
function applyTheme(theme) {
  if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
    $("#themeBtn").textContent = "☀️";
  } else {
    document.documentElement.removeAttribute("data-theme");
    $("#themeBtn").textContent = "🌙";
  }
}

/* ============================================================
   PORCIONES
============================================================ */
function renderPortions() {
  $$(".portion").forEach((card) => {
    const type = card.dataset.portion;
    const data = state.portions[type];
    $("[data-count]", card).textContent = data.count;
    $("[data-goal-input]", card).value = data.goal;
    card.classList.toggle("done", data.count >= data.goal && data.goal > 0);
  });
}
function initPortions() {
  $$(".portion").forEach((card) => {
    const type = card.dataset.portion;
    $$("button[data-step]", card).forEach((btn) => {
      btn.addEventListener("click", () => {
        const step = parseInt(btn.dataset.step, 10);
        const data = state.portions[type];
        data.count = Math.max(0, data.count + step);
        persist();
        renderPortions();
      });
    });
    const goalInput = $("[data-goal-input]", card);
    goalInput.addEventListener("change", () => {
      const val = Math.max(0, Math.min(20, parseInt(goalInput.value, 10) || 0));
      state.portions[type].goal = val;
      goalInput.value = val;
      persist();
      renderPortions();
    });
  });

  $("[data-action='reset-portions']").addEventListener("click", () => {
    Object.keys(state.portions).forEach((k) => (state.portions[k].count = 0));
    persist();
    renderPortions();
    toast("Porciones reiniciadas");
  });
}

/* ============================================================
   AGUA
============================================================ */
function renderWater() {
  const { count, goal, unitMl } = state.water;
  $("#waterCount").textContent = count;
  $("#waterGoalDisplay").textContent = goal;
  $("#waterUnitLabel").textContent = `${unitMl} ml / unidad`;
  $("#waterGoalInput").value = goal;
  $("#waterUnitInput").value = unitMl;
  const pct = goal > 0 ? Math.min(100, (count / goal) * 100) : 0;
  $("#waterFill").style.width = pct + "%";
}
function initWater() {
  $$("[data-water-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const step = parseInt(btn.dataset.waterStep, 10);
      state.water.count = Math.max(0, state.water.count + step);
      persist();
      renderWater();
    });
  });
  $("#waterGoalInput").addEventListener("change", (e) => {
    const val = Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 8));
    state.water.goal = val;
    persist();
    renderWater();
  });
  $("#waterUnitInput").addEventListener("change", (e) => {
    const val = Math.max(50, Math.min(1000, parseInt(e.target.value, 10) || 250));
    state.water.unitMl = val;
    persist();
    renderWater();
  });
}

/* ============================================================
   COMIDAS 80/20
============================================================ */
const MEAL_ORDER = [
  { key: "breakfast", label: "Desayuno" },
  { key: "lunch", label: "Almuerzo" },
  { key: "snack", label: "Merienda / extra" },
  { key: "dinner", label: "Cena" },
];

function buildMealsUI() {
  const list = $("#mealsList");
  list.innerHTML = "";

  MEAL_ORDER.forEach(({ key, label }) => {
    const meal = state.meals[key];

    const row = document.createElement("div");
    row.className = "meal-row";
    row.dataset.meal = key;

    const nameEl = document.createElement("div");
    nameEl.className = "meal-name";
    nameEl.textContent = label;

    const input = document.createElement("input");
    input.type = "text";
    input.className = "meal-input";
    input.placeholder = "¿Qué comiste?";
    input.value = meal.text;
    input.addEventListener("input", () => {
      state.meals[key].text = input.value;
      persist();
    });

    const tags = document.createElement("div");
    tags.className = "meal-tags";

    const btn80 = document.createElement("button");
    btn80.type = "button";
    btn80.className = "tag-btn";
    btn80.textContent = "80%";
    btn80.title = "Casero / medido";

    const btn20 = document.createElement("button");
    btn20.type = "button";
    btn20.className = "tag-btn";
    btn20.textContent = "20%";
    btn20.title = "Flexible / gusto";

    function refreshTags() {
      btn80.className = "tag-btn" + (meal.tag === "80" ? " active-80" : "");
      btn20.className = "tag-btn" + (meal.tag === "20" ? " active-20" : "");
    }
    refreshTags();

    btn80.addEventListener("click", () => {
      meal.tag = meal.tag === "80" ? null : "80";
      refreshTags();
      persist();
      renderRatioLabel();
    });
    btn20.addEventListener("click", () => {
      meal.tag = meal.tag === "20" ? null : "20";
      refreshTags();
      persist();
      renderRatioLabel();
    });

    tags.appendChild(btn80);
    tags.appendChild(btn20);
    row.appendChild(nameEl);
    row.appendChild(input);
    row.appendChild(tags);
    list.appendChild(row);
  });

  renderRatioLabel();
}

function renderRatioLabel() {
  const meals = Object.values(state.meals);
  const tag80 = meals.filter((m) => m.tag === "80").length;
  const tag20 = meals.filter((m) => m.tag === "20").length;
  const el = $("#ratioLabel");
  el.textContent = tag80 + tag20 === 0 ? "80% / 20%" : `${tag80} casero · ${tag20} flexible`;
}

/* ============================================================
   RUTINA
============================================================ */
function renderRoutine() {
  const grid = $("#routineDays");
  grid.innerHTML = "";
  state.routine.days.forEach((done, i) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "day-cell" + (done ? " done" : "");
    cell.textContent = i + 1;
    cell.title = `Día ${i + 1}`;
    cell.addEventListener("click", () => {
      state.routine.days[i] = !state.routine.days[i];
      persist();
      renderRoutine();
    });
    grid.appendChild(cell);
  });
  const doneCount = state.routine.days.filter(Boolean).length;
  $("#routineCount").textContent = `${doneCount}/30`;
  $("#uniDayToggle").checked = state.routine.uniDay;
  $("#uniDayToggle").closest(".switch-row").classList.toggle("active", state.routine.uniDay);
}
function initRoutine() {
  $("#uniDayToggle").addEventListener("change", (e) => {
    state.routine.uniDay = e.target.checked;
    persist();
    renderRoutine();
    if (e.target.checked) toast("Día con entreno fuerte: no dobles esfuerzo");
  });
  $("#routineAllDone").addEventListener("click", () => {
    state.routine.days = Array(30).fill(true);
    persist();
    renderRoutine();
    toast("30 días marcados ✓");
  });
}

/* ============================================================
   CAMBIO DE DÍA ACTIVO (para historial)
============================================================ */
function switchDay(key) {
  persist();                 // guarda el día actual antes de salir
  activeKey = key;
  state = loadDayByKey(activeKey);
  refreshActiveDateLabel();
  renderAll();
}

function refreshActiveDateLabel() {
  const isToday = activeKey === todayKey();
  $("#todayLabel").textContent = isToday
    ? formatLongLabel(activeKey)
    : formatLongLabel(activeKey) + " · histórico";
}

/* ============================================================
   HISTORIAL
============================================================ */
let historyKey = todayKey();   // día que muestra el panel de historial

function initHistory() {
  const overlay = $("#historyOverlay");
  $("#historyBtn").addEventListener("click", openHistory);
  $("#historyCloseBtn").addEventListener("click", closeHistory);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeHistory();
  });
  $("#historyPrevBtn").addEventListener("click", () => moveHistory(-1));
  $("#historyNextBtn").addEventListener("click", () => moveHistory(1));
  $("#historyTodayBtn").addEventListener("click", () => {
    historyKey = todayKey();
    renderHistoryPanel();
  });
}

function openHistory() {
  historyKey = activeKey;
  overlayShow();
  renderHistoryPanel();
}
function closeHistory() {
  $("#historyOverlay").hidden = true;
}
function overlayShow() {
  $("#historyOverlay").hidden = false;
}
function moveHistory(delta) {
  const d = parseKey(historyKey);
  d.setDate(d.getDate() + delta);
  const newKey = toKey(d);
  const today = todayKey();
  // Permitir navegar hacia atrás siempre y hacia adelante hasta hoy
  if (newKey > today) return;
  historyKey = newKey;
  renderHistoryPanel();
}

function listStoredKeys() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(STORAGE_PREFIX) && k !== STORAGE_PREFIX + THEME_KEY) {
      const date = k.replace(STORAGE_PREFIX, "");
      // Validar formato YYYY-MM-DD
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) keys.push(date);
    }
  }
  return keys.sort((a, b) => (a < b ? 1 : -1)); // descendente
}

function renderHistoryPanel() {
  const data = loadDayByKey(historyKey);
  const isToday = historyKey === todayKey();
  const isActive = historyKey === activeKey;

  $("#historyDateLabel").textContent =
    formatLongLabel(historyKey) + (isToday ? " · hoy" : "") + (isActive ? " · en edición" : "");

  // Resumen
  const summary = $("#historySummary");
  const portionsTotal = Object.values(data.portions).reduce((a, p) => a + p.count, 0);
  const routineDone = data.routine.days.filter(Boolean).length;
  const tag80 = Object.values(data.meals).filter((m) => m.tag === "80").length;
  const tag20 = Object.values(data.meals).filter((m) => m.tag === "20").length;

  summary.innerHTML = `
    <div class="history-summary-item">Agua<strong>${data.water.count} / ${data.water.goal}</strong></div>
    <div class="history-summary-item">Porciones totales<strong>${portionsTotal}</strong></div>
    <div class="history-summary-item">Comidas 80%<strong class="tag-80">${tag80}</strong></div>
    <div class="history-summary-item">Comidas 20%<strong class="tag-20">${tag20}</strong></div>
    <div class="history-summary-item">Rutina casera<strong>${routineDone}/30</strong></div>
    <div class="history-summary-item">Entreno fuerte<strong>${data.routine.uniDay ? "Sí" : "No"}</strong></div>
  `;

  // Lista de comidas
  const list = $("#historyList");
  list.innerHTML = "";
  MEAL_ORDER.forEach(({ key, label }) => {
    const meal = data.meals[key];
    const row = document.createElement("div");
    row.className = "history-meal";

    const nameEl = document.createElement("div");
    nameEl.className = "history-meal-name";
    nameEl.textContent = label;

    const textEl = document.createElement("div");
    textEl.className = "history-meal-text" + (meal.text ? "" : " empty");
    textEl.textContent = meal.text || "Sin registrar";

    const tagEl = document.createElement("span");
    if (meal.tag === "80") {
      tagEl.className = "history-meal-tag tag-80";
      tagEl.textContent = "80%";
    } else if (meal.tag === "20") {
      tagEl.className = "history-meal-tag tag-20";
      tagEl.textContent = "20%";
    } else {
      tagEl.className = "history-meal-tag";
      tagEl.textContent = "—";
    }

    row.appendChild(nameEl);
    row.appendChild(textEl);
    row.appendChild(tagEl);
    list.appendChild(row);
  });

  // Lista de días con registro
  const daysBox = $("#historyDays");
  daysBox.innerHTML = "";
  const keys = listStoredKeys();
  if (keys.length === 0) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "Aún no hay días guardados.";
    daysBox.appendChild(empty);
  } else {
    keys.forEach((key) => {
      const dayData = loadDayByKey(key);
      const mealCount = Object.values(dayData.meals).filter((m) => m.text).length;
      const tag80 = Object.values(dayData.meals).filter((m) => m.tag === "80").length;
      const tag20 = Object.values(dayData.meals).filter((m) => m.tag === "20").length;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-day-btn" + (key === historyKey ? " active" : "");
      btn.innerHTML = `
        <span class="hdb-date">${formatLongLabel(key)}</span>
        <span class="hdb-meta">${mealCount} comida${mealCount === 1 ? "" : "s"} · ${tag80}×80% · ${tag20}×20%</span>
      `;
      btn.addEventListener("click", () => {
        historyKey = key;
        renderHistoryPanel();
      });
      // Doble función: clic en la fecha navega, botón "Editar" para cambiar día activo
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "mini-btn";
      editBtn.textContent = key === activeKey ? "En edición" : "Editar";
      editBtn.disabled = key === activeKey;
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        switchDay(key);
        closeHistory();
        toast("Día cargado: " + formatLongLabel(key));
      });

      const wrap = document.createElement("div");
      wrap.className = "history-day-row";
      wrap.style.display = "flex";
      wrap.style.gap = "6px";
      wrap.style.alignItems = "center";
      btn.style.flex = "1";
      wrap.appendChild(btn);
      wrap.appendChild(editBtn);
      daysBox.appendChild(wrap);
    });
  }
}

/* ============================================================
   REINICIAR DÍA ACTIVO
============================================================ */
function initReset() {
  $("#resetDayBtn").addEventListener("click", () => {
    const isToday = activeKey === todayKey();
    const msg = isToday
      ? "¿Reiniciar todos los datos de hoy? No se puede deshacer."
      : `¿Reiniciar los datos del ${formatLongLabel(activeKey)}? No se puede deshacer.`;
    if (!confirm(msg)) return;
    state = defaultDayState();
    persist();
    renderAll();
    toast("Día reiniciado");
  });
}

/* ============================================================
   RENDER GLOBAL
============================================================ */
function renderAll() {
  refreshActiveDateLabel();
  renderPortions();
  renderWater();
  buildMealsUI();
  renderRoutine();
}

/* ============================================================
   PWA
============================================================ */
function initPWA() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
}

/* ============================================================
   INIT
============================================================ */
function init() {
  initTheme();
  initPortions();
  initWater();
  initRoutine();
  initReset();
  initHistory();
  renderAll();
  initPWA();

  // Si cambia de día con la pestaña abierta, mover el "hoy" al nuevo día
  let currentKey = activeKey;
  setInterval(() => {
    const k = todayKey();
    if (k !== currentKey) {
      // Sólo saltar automáticamente si el usuario estaba en "hoy"
      if (activeKey === currentKey) {
        activeKey = k;
        state = loadDayByKey(k);
        renderAll();
        toast("Nuevo día cargado");
      }
      currentKey = k;
    }
  }, 60 * 1000);
}

document.addEventListener("DOMContentLoaded", init);