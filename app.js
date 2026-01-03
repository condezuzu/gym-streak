// ===== LECCIÓN 2: Descansos fijos =====
// Cada checkbox representa un día (L M X J V S D)
const dayCheckboxes = document.querySelectorAll(".day input");

// Cargar descansos guardados al abrir la página
const savedRestDays = JSON.parse(localStorage.getItem("restDays")) || [];

// Marcar los checkboxes guardados
dayCheckboxes.forEach((checkbox, index) => {
  if (savedRestDays.includes(index)) {
    checkbox.checked = true;
  }

  // Cuando el usuario cambia un checkbox
  checkbox.addEventListener("change", saveRestDays);
});

function saveRestDays() {
  const restDays = [];

  dayCheckboxes.forEach((checkbox, index) => {
    if (checkbox.checked) {
      restDays.push(index);
    }
  });

  localStorage.setItem("restDays", JSON.stringify(restDays));
  updateTodayUI();
  if (typeof updateStreakUI === "function") updateStreakUI();
}
// ===== LECCIÓN 3: Hoy (descanso o gym) =====
const todayLabel = document.getElementById("todayLabel");
const todayPill = document.getElementById("todayPill");
const todayMessage = document.getElementById("todayMessage");

const markTodayBtn = document.getElementById("markTodayBtn");
const undoTodayBtn = document.getElementById("undoTodayBtn");

// Solo correr esto si estamos en index.html
if (todayLabel && todayPill && todayMessage) {
  updateTodayUI();
}

function updateTodayUI() {
  const restDays = JSON.parse(localStorage.getItem("restDays")) || [];

  const now = new Date();
  const dayIndexJS = now.getDay(); // 0=Dom,1=Lun,...6=Sáb

  // Conversión explícita: JS -> nuestro orden L M X J V S D
  const jsToOurDayIndex = {
    1: 0, // Lunes
    2: 1, // Martes
    3: 2, // Miércoles
    4: 3, // Jueves
    5: 4, // Viernes
    6: 5, // Sábado
    0: 6  // Domingo
  };

  const dayIndexOur = jsToOurDayIndex[dayIndexJS];

  const dayNames = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  const dayName = dayNames[dayIndexOur];

  const isRest = restDays.includes(dayIndexOur);

  if (isRest) {
    todayLabel.textContent = `${dayName} • Descanso`;
    todayPill.textContent = "Descanso";
    todayMessage.textContent = "El streak se mantiene. Hoy no cuenta.";

    markTodayBtn.disabled = true;
    undoTodayBtn.disabled = true;

    todayPill.style.background = "rgba(255,255,255,.10)";
    todayPill.style.borderColor = "rgba(255,255,255,.18)";
    todayPill.style.color = "rgba(234,240,255,.85)";
  } else {
    todayLabel.textContent = `${dayName} • Día de gym`;
    todayPill.textContent = "Gym";
    todayMessage.textContent = "Si vas hoy, tu racha sube.";

    todayPill.style.background = "rgba(59,130,246,.18)";
    todayPill.style.borderColor = "rgba(59,130,246,.35)";
    todayPill.style.color = "#60a5fa";
    updateTodayButtons();
  }
}
// ===== LECCIÓN 4: Marcar "Fui hoy" (sin foto) =====

if (markTodayBtn && undoTodayBtn) {
  markTodayBtn.addEventListener("click", () => {
  if (typeof startPhotoFlow === "function") {
    startPhotoFlow();
  } else {
    alert("Falta la función startPhotoFlow en app.js");
  }
});

  undoTodayBtn.addEventListener("click", undoTodayWent);

  updateTodayButtons();
}

function getTodayKey() {
  // formato: YYYY-MM-DD
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function loadLogs() {
  return JSON.parse(localStorage.getItem("logs")) || {};
}

function saveLogs(logs) {
  localStorage.setItem("logs", JSON.stringify(logs));
}

// ===== FOTO OBLIGATORIA (flujo) =====
const photoInput = document.getElementById("photoInput");

// Escucha cuando el usuario elige una foto
if (photoInput) {
  photoInput.addEventListener("change", handlePhotoSelected);
}

// 1) Al apretar "Fui hoy" abrimos selector/cámara
function startPhotoFlow() {
  if (!photoInput) {
    alert("No encuentro #photoInput en index.html");
    return;
  }
  photoInput.value = "";   // permite elegir la misma foto otra vez
  photoInput.click();
}

// 2) Cuando elige foto: la guardamos + marcamos el día
async function handlePhotoSelected() {
  const file = photoInput.files && photoInput.files[0];
  if (!file) return;

  // Convertimos imagen a bitmap
  const bitmap = await createImageBitmap(file);

  // Estampamos fecha discreta sobre la imagen
  const dateKey = getTodayKey();
  const stampedBlob = await stampDateOnImage(bitmap, dateKey);

  // Guardamos en IndexedDB
  const photoId = crypto.randomUUID();
  await window.db.putPhoto({
    id: photoId,
    dateKey,
    createdAt: Date.now(),
    blob: stampedBlob
  });

  // Marcamos que "fuiste hoy" en logs
  const logs = loadLogs();
  logs[dateKey] = { went: true, ts: Date.now(), photoId };
  saveLogs(logs);

  // Actualizamos UI
  updateTodayButtons();
  if (typeof updateStreakUI === "function") updateStreakUI();
  if (typeof updateTodayUI === "function") updateTodayUI();
}

// Dibuja un “sello” de fecha discreto en esquina inferior derecha
function stampDateOnImage(bitmap, dateKey) {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0);

    const text = dateKey;
    const pad = Math.round(canvas.width * 0.012);
    const fontSize = Math.max(18, Math.round(canvas.width * 0.028));
    ctx.font = `600 ${fontSize}px system-ui, Arial`;
    ctx.textBaseline = "bottom";

    const metrics = ctx.measureText(text);
    const boxW = metrics.width + pad * 2;
    const boxH = fontSize + pad * 2;

    const x = canvas.width - boxW - pad * 2;
    const y = canvas.height - pad * 2;

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    roundRect(ctx, x, y - boxH, boxW, boxH, Math.round(fontSize * 0.5));
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText(text, x + pad, y - pad);

    canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92);
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function markTodayWent() {
  const todayKey = getTodayKey();
  const logs = loadLogs();

  logs[todayKey] = { went: true, ts: Date.now() };
  saveLogs(logs);

  updateTodayButtons();
  updateStreakUI();
  rerenderYearIfExists();
}

async function undoTodayWent() {
  const todayKey = getTodayKey();
  const logs = loadLogs();

  const entry = logs[todayKey];
  const photoId = entry && entry.photoId;

  // borrar foto asociada (si existe)
  if (photoId && window.db && typeof window.db.deletePhoto === "function") {
    try {
      await window.db.deletePhoto(photoId);
    } catch (e) {
      console.warn("No se pudo borrar la foto:", e);
    }
  }

  // borrar el día
  delete logs[todayKey];
  saveLogs(logs);

  // refrescar UI
  updateTodayButtons();
  if (typeof updateStreakUI === "function") updateStreakUI();
  if (typeof updateTodayUI === "function") updateTodayUI();

  // si estamos en galería, refrescarla
  if (typeof renderGallery === "function") renderGallery();
}


function updateTodayButtons() {
  const todayKey = getTodayKey();
  const logs = loadLogs();

  const didGo = !!logs[todayKey];

  // si ya fue hoy, deshabilitamos "Fui hoy" y habilitamos deshacer
  markTodayBtn.disabled = didGo;
  undoTodayBtn.disabled = !didGo;
}
// ===== LECCIÓN 5: Racha real (Actual + Mejor) =====
const streakValueEl = document.getElementById("streakValue");
const bestStreakValueEl = document.getElementById("bestStreakValue");

if (streakValueEl && bestStreakValueEl) {
  updateStreakUI();
}

// Convierte Date.getDay() (Dom=0) a nuestro índice (L=0...D=6)
function jsDayToOurIndex(jsDay) {
  const map = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 };
  return map[jsDay];
}

function isRestDayDate(d, restDays) {
  const our = jsDayToOurIndex(d.getDay());
  return restDays.includes(our);
}

// Convierte Date -> "YYYY-MM-DD"
function dateToKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Retrocede hasta encontrar el último "día esperado" (no descanso)
function getLastExpectedDate(fromDate, restDays) {
  const d = new Date(fromDate);
  while (isRestDayDate(d, restDays)) {
    d.setDate(d.getDate() - 1);
  }
  return d;
}

function updateStreakUI() {
  const logs = loadLogs();
  const restDays = JSON.parse(localStorage.getItem("restDays")) || [];

  const current = calcCurrentStreak(new Date(), logs, restDays);
  const best = calcBestStreak(logs, restDays);

  streakValueEl.textContent = current;
  bestStreakValueEl.textContent = best;
}

// Racha actual: cuenta días esperados consecutivos cumplidos hacia atrás
function calcCurrentStreak(today, logs, restDays) {
  let streak = 0;

  // Si hoy es descanso, arrancamos desde el último día esperado anterior
  let d = getLastExpectedDate(today, restDays);

  while (true) {
    // Saltar descansos por seguridad
    if (isRestDayDate(d, restDays)) {
      d.setDate(d.getDate() - 1);
      continue;
    }

    const key = dateToKey(d);

    if (logs[key]?.went) {
      streak += 1;
      d.setDate(d.getDate() - 1);
      continue;
    }

    break;
  }

  return streak;
}

// Mejor racha: recorre todos los días desde el primer log hasta hoy
function calcBestStreak(logs, restDays) {
  const keys = Object.keys(logs).sort(); // "YYYY-MM-DD" ordena bien
  if (keys.length === 0) return 0;

  const start = new Date(keys[0] + "T00:00:00");
  const end = new Date();

  let best = 0;
  let current = 0;

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    if (isRestDayDate(d, restDays)) continue;

    const key = dateToKey(d);

    if (logs[key]?.went) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }

  return best;
}
// ===== LECCIÓN A2: Galería (mostrar fotos) =====
const galleryGrid = document.getElementById("galleryGrid");

if (galleryGrid) {
  renderGallery().catch(console.error);
}

async function renderGallery() {
  galleryGrid.innerHTML = `<div class="muted">Cargando fotos...</div>`;

  const photos = await window.db.getAllPhotos();

  if (!photos || photos.length === 0) {
    galleryGrid.innerHTML = `<div class="muted">Todavía no hay fotos. Volvé y registrá un día 💪</div>`;
    return;
  }

  // Más nuevas primero
  photos.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  // Crear HTML
  galleryGrid.innerHTML = "";
  for (const p of photos) {
    const url = URL.createObjectURL(p.blob);

    const item = document.createElement("div");
    item.className = "gallery-item";
    item.innerHTML = `
      <img src="${url}" alt="Foto ${p.dateKey || ""}">
      <div class="gallery-meta">${p.dateKey || ""}</div>
    `;
    // Botón borrar (🗑️)
const delBtn = document.createElement("button");
delBtn.className = "photo-delete";
delBtn.type = "button";
delBtn.textContent = "🗑️";
delBtn.title = "Eliminar foto";

delBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  e.stopPropagation();

  const ok = confirm("¿Eliminar esta foto?");
  if (!ok) return;

  await window.db.deletePhoto(p.id);
  renderGallery().catch(console.error);
});

item.appendChild(delBtn);

    // Liberar memoria cuando ya cargó
    const img = item.querySelector("img");
    img.addEventListener("load", () => URL.revokeObjectURL(url), { once: true });
    img.style.cursor = "zoom-in";

img.addEventListener("click", (e) => {
  // si tocás el botón borrar, NO abrir modal
  if (e.target.closest(".photo-delete")) return;

  const modalUrl = URL.createObjectURL(p.blob); // url NUEVO solo para el modal
  openPhotoModal(modalUrl, p.dateKey || "");
});



    galleryGrid.appendChild(item);
  }
}
function ensurePhotoModal() {
  if (document.getElementById("photoModal")) return;

  const modal = document.createElement("div");
  modal.id = "photoModal";
  modal.className = "modal";

  const card = document.createElement("div");
  card.className = "modal-card";

  const img = document.createElement("img");
  img.className = "modal-img";
  img.alt = "Foto";

  const bar = document.createElement("div");
  bar.className = "modal-bar";

  const date = document.createElement("div");
  date.className = "modal-date";

  const closeBtn = document.createElement("button");
  closeBtn.className = "modal-close";
  closeBtn.type = "button";
  closeBtn.textContent = "Cerrar";

  bar.appendChild(date);
  bar.appendChild(closeBtn);

  card.appendChild(img);
  card.appendChild(bar);

  modal.appendChild(card);
  document.body.appendChild(modal);

  const close = () => modal.classList.remove("open");

  // cerrar tocando afuera
  modal.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });

  // cerrar con botón
  closeBtn.addEventListener("click", close);

  // cerrar con ESC
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
}

function openPhotoModal(src, dateText) {
  ensurePhotoModal();
  const modal = document.getElementById("photoModal");
  modal.querySelector(".modal-img").src = src;
  modal.querySelector(".modal-date").textContent = dateText || "";
  modal.classList.add("open");
}
// ====== CALENDARIO TIPO GITHUB (Año) ======
const yearCalEl = document.getElementById("yearCalendar");

if (yearCalEl) {
  renderYearCalendar().catch(console.error);
}

async function renderYearCalendar() {
  const logs = loadLogs(); // ya lo tenés
  const restDays = JSON.parse(localStorage.getItem("restDays") || "[]");

  const now = new Date();
  const year = now.getFullYear();

  const start = new Date(year, 0, 1);   // 1 enero
  const end   = new Date(year, 11, 31); // 31 diciembre

  // Limpiar
  yearCalEl.innerHTML = "";

  // Para alinear por semanas tipo GitHub:
  // Convertimos domingo(0) a 6, lunes(1) a 0...
  const jsToOurDayIndex = { 1:0, 2:1, 3:2, 4:3, 5:4, 6:5, 0:6 };

  // Crear todos los días del año
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const cell = document.createElement("div");
    cell.className = "day-cell";

    const dateKey = toKey(d); // YYYY-MM-DD
    const isFuture = d > stripTime(new Date());
    const ourIndex = jsToOurDayIndex[d.getDay()];
    const isRest = restDays.includes(ourIndex);

    // Estado:
    // - gym: existe logs[dateKey]
    // - rest: es descanso fijo
    // - miss: no hay log y no es descanso
    // - future: días futuros
    if (isFuture) cell.classList.add("future");

    if (logs[dateKey]?.went) {
      cell.classList.add("gym");
    } else if (isRest) {
      cell.classList.add("rest");
    } else {
      cell.classList.add("miss");
    }

    // Tooltip simple
    const label = logs[dateKey]?.went
      ? "Fui"
      : (isRest ? "Descanso" : "No fui");

    cell.title = `${dateKey} • ${label}`;

    // Posición en grilla: fila = día de semana (0..6)
    // Para eso usamos gridRowStart
    cell.style.gridRowStart = (d.getDay() + 1); // 1..7 (DOM)

    yearCalEl.appendChild(cell);
  }
}

// Helpers
function toKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function stripTime(date) {
  const x = new Date(date);
  x.setHours(0,0,0,0);
  return x;
}
function rerenderYearIfExists() {
  const el = document.getElementById("yearCalendar");
  if (!el) return;
  if (typeof renderYearCalendar !== "function") return;
  renderYearCalendar();
}
