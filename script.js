// Практикум 15: безпека — перевірка даних зі сховища (sanitizeRecord), без жодного використання небезпечних HTML-вставок (див. SECURITY.md).
// Практикум 14: власний Node.js-сервер (server/server.js), клієнтський fetch перемкнуто на /api/mood-entries.
// Практикум 13: SPA — hash-роутер (#/, #/history, #/history/:id, #/stats), усі «сторінки» рендеряться в #app.
// Практикум 12: Canvas-графік динаміки настрою (requestAnimationFrame) за даними з IndexedDB.
// Практикум 11 (частина 2): збереження записів в IndexedDB (сховище moodEntries) + одноразова міграція з localStorage.
// Практикум 10: Vue 3 (CDN), список рендерить компонент MoodEntry.
// Практикум 6: основи JavaScript. Результат виводиться в консоль браузера.

// Перевірка підключення файлу
console.log('script.js підключено');

// ===== Дані варіанта: записи настрою (mood — число від 1 до 5) =====
// Початкові (демонстраційні) записи; також використовуються в демонстрації практикуму 6
const seedRecords = [
  { id: 5, date: '2026-09-23', mood: 5, note: 'Гарний день, все встигла зробити.' },
  { id: 4, date: '2026-09-22', mood: 3, note: 'Багато навчання, мало сну.' },
  { id: 3, date: '2026-09-21', mood: 4, note: 'Звичайний день.' },
  { id: 2, date: '2026-09-20', mood: 2, note: 'Дощ і нічого не хотілося.' },
  { id: 1, date: '2026-09-19', mood: 1, note: 'Не вийшло з першого разу, дратувало.' },
];

// ===== Практикум 11: localStorage (залишено для одноразової міграції) =====

// Ключ, під яким старі записи зберігались у localStorage (частина 1)
const STORAGE_KEY = 'moodEntries';

// Читає масив записів із localStorage; при пошкоджених даних повертає порожній масив
function loadFromLocalStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Пошкоджені дані в localStorage:', error);
    return [];
  }
}

// Практикум 15: дані в localStorage/IndexedDB недовірені — їх міг змінити будь-який скрипт на сторінці
// або користувач у DevTools. Перед використанням перевіряємо форму запису; некоректний запис повертає null.
function sanitizeRecord(raw, requireId = true) {
  if (!raw || typeof raw !== 'object') return null;

  const mood = Number(raw.mood);
  const hasId = Number.isInteger(raw.id);
  const validDate = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date);

  if (!validDate || !Number.isInteger(mood) || mood < 1 || mood > 5) return null;
  if (requireId && !hasId) return null;

  const record = {
    date: raw.date,
    mood,
    note: typeof raw.note === 'string' ? raw.note.slice(0, 200) : '',   // у формі maxlength = 200
  };
  if (hasId) record.id = raw.id;
  return record;
}

// Vue.reactive робить масив реактивним; спочатку порожній — його заповнює initStorage() з IndexedDB
const moodRecords = Vue.reactive([]);

// ===== Практикум 11: IndexedDB =====

const DB_NAME = 'MoodTrackerDB';
const STORE_NAME = 'moodEntries';

// Відкриває базу; onupgradeneeded створює сховище moodEntries (keyPath id, autoIncrement)
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = event => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Додає або оновлює запис (put); повертає ключ id (для нового запису його видає autoIncrement)
async function addItem(item) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const request = tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
  });
}

// Оновлення наявного запису — той самий put з тим самим id
const updateItem = addItem;

// Повертає всі записи зі сховища (readonly-транзакція)
async function getAllItems() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Видаляє запис за id (readwrite-транзакція)
async function deleteItem(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Одноразова міграція: якщо сховище порожнє, а в localStorage є записи — переносимо їх
// і ставимо прапорець migrated, щоб не повторювати перенесення при наступних запусках
async function migrateFromLocalStorage() {
  if (localStorage.getItem('migrated') === 'true') {
    return;
  }

  const saved = loadFromLocalStorage()
    .map(record => sanitizeRecord(record, false))
    .filter(Boolean);
  const existing = await getAllItems();

  if (existing.length === 0 && saved.length > 0) {
    for (const record of saved) {
      await addItem(record);
    }
    console.log(`Перенесено записів із localStorage: ${saved.length}`);
  }

  localStorage.setItem('migrated', 'true');
}



// Назви рівнів настрою (індекс масиву = рівень, 0 не використовується)
const moodNames = ['', 'Роздратований', 'Сумний', 'Втомлений', 'Спокійний', 'Радісний'];

// Стрілкова функція: перетворює числовий рівень настрою на текстову назву
const moodToLabel = mood => (mood >= 1 && mood <= 5 ? moodNames[mood] : 'невідомо');

// Рахує середній настрій за період класичним циклом for
function calcAverageMood(records) {
  if (records.length === 0) {
    return 0;
  }
  let sum = 0; // накопичувач суми — змінюється, тому let
  for (let i = 0; i < records.length; i++) {
    sum += records[i].mood;
  }
  return sum / records.length;
}

// Виводить кожен запис у консоль (цикл for...of)
function printRecords(records) {
  for (const record of records) {
    console.log(`${record.date}: ${record.mood} — ${moodToLabel(record.mood)}`);
  }
}

// Класифікує середній настрій за допомогою if / else if / else
function classifyWeek(average) {
  if (average >= 3.5) {
    return 'гарний тиждень';
  } else if (average >= 2.5) {
    return 'звичайний тиждень';
  } else {
    return 'важкий тиждень';
  }
}

// ===== Виконання =====
console.log(`Кількість записів: ${seedRecords.length}`);
printRecords(seedRecords);

const averageMood = calcAverageMood(seedRecords);
console.log(`Середній настрій: ${averageMood}`);
console.log(`Висновок: ${classifyWeek(averageMood)}`);

// Потрійний оператор: чи був останній запис кращим за середнє
const lastMood = seedRecords[0].mood;
const comparison = lastMood > averageMood ? 'вище за середнє' : 'не вище за середнє';
console.log(`Останній запис (${moodToLabel(lastMood)}) — ${comparison}`);

// Виклик стрілкової функції з реальними даними
console.log(`Середній настрій словами: ${moodToLabel(Math.round(averageMood))}`);

// ===== Практикум 7: маніпуляція DOM =====
// Функцію renderMoodHistory (createElement + append) видалено: для списку записів
// її замінено Vue-компонентом MoodEntry (практикум 10). Статичної картки в HTML більше немає.

// ===== Практикум 10: Vue-компонент MoodEntry =====

// Компонент одного запису: отримує дані лише через props і не звертається до глобальних змінних
const MoodEntry = {
  props: ['id', 'date', 'mood', 'note'],
  emits: ['remove'],
  computed: {
    // похідне значення: емодзі обчислюється зі значення mood (1–5), окремо не зберігається
    emoji() {
      const emojis = ['❔', '😠', '😢', '😴', '😌', '😄'];
      return emojis[this.mood] || emojis[0];
    },
    // назва настрою за числом
    label() {
      const names = ['невідомо', 'Роздратований', 'Сумний', 'Втомлений', 'Спокійний', 'Радісний'];
      return names[this.mood] || names[0];
    },
    // клас рівня настрою (good / ok / hard)
    level() {
      return this.mood >= 4 ? 'good' : this.mood === 3 ? 'ok' : 'hard';
    },
  },
  template: `
    <article class="record" :class="['mood-' + mood, level]" :data-mood="mood">
      <h3>{{ date }}</h3>
      <p class="mood-badge">{{ emoji }} Настрій: {{ mood }} — {{ label }}</p>
      <p>{{ note || 'Без нотатки' }}</p>
      <a class="detail-link" :href="'#/history/' + id" data-link>Деталі</a>
      <button type="button" class="delete-btn" @click="$emit('remove', id)">Видалити</button>
    </article>
  `,
};

// Кореневий застосунок: records — той самий реактивний масив moodRecords
Vue.createApp({
  components: { MoodEntry },
  data() {
    return { records: moodRecords };
  },
  methods: {
    // подія remove від дочірнього компонента: видаляємо запис за id
    removeRecord,
  },
}).mount('#mood-history');

// Елементи сторінки статистики (беремо один раз: коли секція не в #app, document.querySelector її не знайде)
const statsFrom = document.querySelector('#stats-from');
const statsTo = document.querySelector('#stats-to');
const statsReset = document.querySelector('#stats-reset');
const recordsCountEl = document.querySelector('#records-count');
const avgNumberEl = document.querySelector('#avg-number');
const avgMoodEl = document.querySelector('#avg-mood');
const weekVerdictEl = document.querySelector('#week-verdict');
const storageErrorBox = document.querySelector('#storage-error');

// Записи за обраний період (порожнє поле дати = без обмеження)
function getPeriodRecords() {
  const from = statsFrom.value;
  const to = statsTo.value;
  return moodRecords.filter(record => (!from || record.date >= from) && (!to || record.date <= to));
}

// Оновлює статистику через textContent: середнє рахує calcAverageMood із практикуму 6
function updateSummary() {
  const list = getPeriodRecords();
  recordsCountEl.textContent = `Записів за період: ${list.length}`;

  if (list.length === 0) {
    avgNumberEl.textContent = '— з 5';
    avgMoodEl.textContent = 'За цей період записів немає';
    weekVerdictEl.textContent = '';
    return;
  }

  const average = calcAverageMood(list);
  avgNumberEl.textContent = `${average.toFixed(1)} з 5`;
  avgMoodEl.textContent = `Середній настрій: ${moodToLabel(Math.round(average))}`;
  weekVerdictEl.textContent = `Висновок: ${classifyWeek(average)}`;
}

statsFrom.addEventListener('input', updateSummary);
statsTo.addEventListener('input', updateSummary);
statsReset.addEventListener('click', () => {
  statsFrom.value = '';
  statsTo.value = '';
  updateSummary();
});

updateSummary();

// ===== Практикум 8: події та форма =====

const form = document.querySelector('#mood-entry-form');
const dateInput = document.querySelector('#mood-date');
const moodInput = document.querySelector('#mood-value');
const noteInput = document.querySelector('#mood-note');
const moodError = document.querySelector('#mood-error');
const noteCounter = document.querySelector('#note-counter');
const formStatus = document.querySelector('#form-status');

// Сьогоднішня дата як значення за замовчуванням (формат РРРР-ММ-ДД)
const today = new Date().toLocaleDateString('en-CA');
dateInput.defaultValue = today;
dateInput.value = today;

// Перевірка настрою на подію input: ціле число від 1 до 5
function validateMood() {
  const value = moodInput.value;
  const number = Number(value);
  let message = '';

  if (value !== '' && (!Number.isInteger(number) || number < 1 || number > 5)) {
    message = 'Настрій має бути цілим числом від 1 до 5';
  }

  moodInput.setCustomValidity(message);
  moodError.textContent = message;
}

// Лічильник символів нотатки: оновлюється на кожне натискання клавіші
function updateNoteCounter() {
  const left = noteInput.maxLength - noteInput.value.length;
  noteCounter.textContent = `Залишилось символів: ${left}`;
  noteCounter.classList.toggle('near-limit', left <= 20);
}

moodInput.addEventListener('input', validateMood);
noteInput.addEventListener('input', updateNoteCounter);

// Показує повідомлення про помилку сховища (порожній рядок — ховає)
function showStorageError(message) {
  storageErrorBox.textContent = message;
  storageErrorBox.hidden = message === '';
}

// Видаляє запис за id: спочатку з IndexedDB, потім з масиву на екрані
async function removeRecord(id) {
  try {
    await deleteItem(id);
    const index = moodRecords.findIndex(record => record.id === id);
    if (index !== -1) {
      moodRecords.splice(index, 1);
    }
    updateSummary();
    animateChart();
  } catch (error) {
    console.error(error);
    showStorageError('Не вдалося видалити запис.');
  }
}

// Надсилання форми: без перезавантаження сторінки
form.addEventListener('submit', async event => {
  event.preventDefault();

  // зчитуємо значення полів
  const date = dateInput.value;
  const mood = Number(moodInput.value);
  const note = noteInput.value.trim();

  // додаткова перевірка перед додаванням
  validateMood();
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  try {
    // зберігаємо в IndexedDB; id видає autoIncrement
    const id = await addItem({ date, mood, note });

    // додаємо запис у реактивний масив, найновіші дати зверху
    moodRecords.push({ id, date, mood, note });
    moodRecords.sort((a, b) => b.date.localeCompare(a.date));
    updateSummary();
    animateChart();

    // очищаємо форму та службові повідомлення
    form.reset();
    moodInput.setCustomValidity('');
    moodError.textContent = '';
    updateNoteCounter();
    formStatus.textContent = `Запис за ${date} додано та збережено`;
  } catch (error) {
    console.error(error);
    formStatus.textContent = 'Не вдалося зберегти запис.';
  }
});

// ===== Практикум 9: запит до API (fetch / async / await) =====

// Практикум 14: замість зовнішнього JSONPlaceholder (практикум 9) запит іде на власний сервер:
// GET /api/mood-entries?limit=5 — останні 5 демо-записів настрою (id, date, mood, note).
// Відносна адреса працює, коли сторінку віддає той самий Node-сервер (http://localhost:3000).
const API_URL = '/api/mood-entries?limit=5';

const apiList = document.querySelector('#api-list');
const apiLoading = document.querySelector('#api-loading');
const apiError = document.querySelector('#api-error');
const reloadBtn = document.querySelector('#reload-btn');

// Показує або ховає стан завантаження і блокує кнопку «Оновити»
function showLoading(isLoading) {
  apiLoading.hidden = !isLoading;
  reloadBtn.disabled = isLoading;
}

// Показує зрозуміле повідомлення про помилку (порожній рядок — ховає)
function showError(message) {
  apiError.textContent = message;
  apiError.hidden = message === '';
}

// Рендер списку записів із сервера (той самий підхід, що й у практикумі 7)
function renderApiRecords(entries) {
  apiList.replaceChildren();

  for (const entry of entries) {
    const card = document.createElement('article');
    card.classList.add('record', 'api-record', `mood-${entry.mood}`);

    const title = document.createElement('h3');
    title.textContent = entry.date;

    const badge = document.createElement('p');
    badge.classList.add('mood-badge');
    badge.textContent = `Настрій: ${entry.mood} — ${moodToLabel(entry.mood)}`;

    const note = document.createElement('p');
    note.textContent = entry.note || 'Без нотатки';

    card.append(title, badge, note);
    apiList.append(card);
  }
}

// Завантажує записи з API; обробляє помилки HTTP та мережі
async function loadComments() {
  showLoading(true);
  showError('');

  try {
    const response = await fetch(API_URL);

    // fetch не вважає 404/500 помилкою, тому перевіряємо статус вручну
    if (!response.ok) {
      throw new Error(`Сервер відповів кодом ${response.status}`);
    }

    const data = await response.json();

    if (data.length === 0) {
      apiList.replaceChildren();
      showError('Записів поки немає.');
      return;
    }

    renderApiRecords(data);
  } catch (error) {
    apiList.replaceChildren();
    showError('Записи тимчасово недоступні');
    console.error(error);
  } finally {
    showLoading(false);
  }
}

// Кнопка «Оновити» повторює запит без перезавантаження сторінки
reloadBtn.addEventListener('click', loadComments);

// Перше завантаження при відкритті сторінки
loadComments();

// ===== Практикум 12: Canvas-графік динаміки настрою =====

const chartCanvas = document.querySelector('#mood-chart');
const ctx = chartCanvas.getContext('2d');
const replayBtn = document.querySelector('#replay-chart');

const CHART_POINTS = 7;       // скільки останніх записів показуємо
const CHART_DURATION = 900;   // тривалість анімації малювання, мс
const PAD = { left: 44, right: 20, top: 20, bottom: 36 };

let chartFrame = null;        // id поточного кадру requestAnimationFrame

// Колір точки беремо з CSS-змінних дизайн-системи (--mood-1 … --mood-5)
function moodColor(mood) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--mood-${mood}`).trim() || '#4b3d78';
}

// Дані для графіка: останні N записів з масиву moodRecords за зростанням дати
function getChartData() {
  return [...moodRecords]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-CHART_POINTS);
}

// Підпис дати: РРРР-ММ-ДД → ДД.ММ
const shortDate = date => `${date.slice(8, 10)}.${date.slice(5, 7)}`;

// Малює один кадр: progress від 0 до 1 — яка частина ламаної вже намальована
function drawChart(progress) {
  const w = chartCanvas.width;
  const h = chartCanvas.height;
  const data = getChartData();

  // обов'язково очищаємо попередній кадр
  ctx.clearRect(0, 0, w, h);

  const plotW = w - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  const y = mood => PAD.top + plotH - ((mood - 1) / 4) * plotH;

  // сітка та підписи осі Y (рівні настрою 1–5)
  ctx.font = '14px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.lineWidth = 1;
  for (let level = 1; level <= 5; level++) {
    ctx.strokeStyle = '#e3dcf3';
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(level));
    ctx.lineTo(w - PAD.right, y(level));
    ctx.stroke();
    ctx.fillStyle = '#5f5f5f';
    ctx.fillText(String(level), PAD.left - 10, y(level));
  }

  if (data.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5f5f5f';
    ctx.fillText('Поки немає даних для графіка', w / 2, h / 2);
    return;
  }

  // координати точок: x рівномірно за індексом запису
  const x = i => (data.length === 1 ? PAD.left + plotW / 2 : PAD.left + (i / (data.length - 1)) * plotW);
  const points = data.map((record, i) => ({ x: x(i), y: y(record.mood), record }));

  // скільки сегментів ламаної показати за поточного прогресу
  const reached = progress * (points.length - 1);
  const fullSegments = Math.floor(reached);
  const partial = reached - fullSegments;

  // ламана лінія
  ctx.strokeStyle = '#4b3d78';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    if (i <= fullSegments) {
      ctx.lineTo(points[i].x, points[i].y);
    } else if (i === fullSegments + 1 && partial > 0) {
      const from = points[i - 1];
      const to = points[i];
      ctx.lineTo(from.x + (to.x - from.x) * partial, from.y + (to.y - from.y) * partial);
    }
  }
  ctx.stroke();

  // точки (з'являються, коли лінія до них дійшла) та підписи дат
  ctx.textAlign = 'center';
  points.forEach((point, i) => {
    if (i <= fullSegments || progress >= 1) {
      ctx.fillStyle = moodColor(point.record.mood);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#5f5f5f';
    ctx.fillText(shortDate(point.record.date), point.x, h - PAD.bottom + 20);
  });
}

// Зупиняє цикл анімації (cancelAnimationFrame)
function stopChart() {
  if (chartFrame !== null) {
    cancelAnimationFrame(chartFrame);
    chartFrame = null;
  }
}

// Запускає анімацію малювання графіка спочатку: цикл через requestAnimationFrame
function animateChart() {
  stopChart();
  let start = null;

  function step(now) {
    if (start === null) {
      start = now;
    }
    const progress = Math.min((now - start) / CHART_DURATION, 1);
    drawChart(progress);

    if (progress < 1) {
      chartFrame = requestAnimationFrame(step);
    } else {
      chartFrame = null;   // анімацію завершено
    }
  }

  chartFrame = requestAnimationFrame(step);
}

// Кнопка «Програти знову»
replayBtn.addEventListener('click', animateChart);

// Анімація стартує, коли графік з'являється на екрані, і зупиняється, коли він зникає з виду
const chartObserver = new IntersectionObserver(entries => {
  if (entries[0].isIntersecting) {
    animateChart();
  } else {
    stopChart();
  }
});
chartObserver.observe(chartCanvas);

// ===== Практикум 13: SPA та клієнтська маршрутизація (hash-based) =====

const appRoot = document.querySelector('#app');   // єдиний контейнер для всіх «сторінок»
let storageReady = false;                          // чи вже прочитано записи з IndexedDB

// «Сторінки» складаються з уже наявних секцій розмітки: форма (практикум 8), список (7/10),
// графік (12), API (9). Секції не дублюємо, а переносимо в #app — тому стан форми зберігається.
const pages = {
  form: document.querySelector('#mood-form'),
  api: document.querySelector('#api-records'),
  history: document.querySelector('#history'),
  chart: document.querySelector('#mood-chart-section'),
  stats: document.querySelector('#stats-section'),
};

// Таблиця маршрутів: «патерн — view-функція». Сегмент виду :name — параметр,
// його значення matchRoute() передає у view через об'єкт params.
const routes = [
  { path: '/', view: renderHome },
  { path: '/history', view: renderHistory },
  { path: '/history/:id', view: renderEntry },
  { path: '/stats', view: renderStats },
];

// Зіставляє шлях із таблицею маршрутів; повертає { view, params } або null (404)
function matchRoute(path) {
  const pathParts = path.split('/').filter(Boolean);

  for (const route of routes) {
    const routeParts = route.path.split('/').filter(Boolean);
    if (routeParts.length !== pathParts.length) continue;

    const params = {};
    const isMatch = routeParts.every((part, i) => {
      if (part.startsWith(':')) {
        params[part.slice(1)] = decodeURIComponent(pathParts[i]);
        return true;
      }
      return part === pathParts[i];
    });

    if (isMatch) return { view: route.view, params };
  }
  return null;
}

// Очищає контейнер і вставляє в нього задані вузли; оновлює заголовок вкладки
function setPage(title, ...nodes) {
  appRoot.replaceChildren(...nodes);
  document.title = `${title} — Трекер настрою`;
}

// Створює картку одного запису засобами DOM (той самий підхід, що в практикумі 7)
function createRecordCard(record) {
  const emojis = ['❔', '😠', '😢', '😴', '😌', '😄'];
  const level = record.mood >= 4 ? 'good' : record.mood === 3 ? 'ok' : 'hard';

  const card = document.createElement('article');
  card.classList.add('record', `mood-${record.mood}`, level);
  card.dataset.mood = record.mood;

  const title = document.createElement('h3');
  title.textContent = record.date;

  const badge = document.createElement('p');
  badge.classList.add('mood-badge');
  badge.textContent = `${emojis[record.mood] || emojis[0]} Настрій: ${record.mood} — ${moodToLabel(record.mood)}`;

  const note = document.createElement('p');
  note.textContent = record.note || 'Без нотатки';

  card.append(title, badge, note);
  return card;
}

// Створює посилання, яке перехоплює роутер (атрибут data-link)
function createLink(href, text) {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = text;
  link.dataset.link = '';
  return link;
}

// Маршрут «/» — форма швидкого додавання запису (+ записи із сервера)
function renderHome() {
  setPage('Відмітити настрій', pages.form, pages.api);
}

// Маршрут «/history» — повна історія записів з IndexedDB + графік
function renderHistory() {
  setPage('Історія', pages.history, pages.chart);
}

// Маршрут «/stats» — середній настрій за період
function renderStats() {
  updateSummary();
  setPage('Статистика', pages.stats);
}

// Маршрут «/history/:id» — один запис; :id — ключ запису в IndexedDB
function renderEntry(params) {
  const section = document.createElement('section');
  const heading = document.createElement('h2');
  section.append(heading);

  if (!storageReady) {
    heading.textContent = 'Запис';
    const loading = document.createElement('p');
    loading.classList.add('status');
    loading.textContent = 'Завантаження…';
    section.append(loading);
  } else {
    const record = moodRecords.find(item => item.id === Number(params.id));
    if (record) {
      heading.textContent = `Запис за ${record.date}`;
      section.append(createRecordCard(record));
    } else {
      heading.textContent = 'Запис не знайдено';
      const text = document.createElement('p');
      text.textContent = `Запису з номером «${params.id}» немає в історії.`;
      section.append(text);
    }
  }

  section.append(createLink('#/history', '← До історії'));
  setPage('Запис', section);
}

// Невідомий маршрут — проста сторінка «Не знайдено» з посиланням на головну
function renderNotFound(path) {
  const section = document.createElement('section');
  const heading = document.createElement('h2');
  heading.textContent = 'Сторінку не знайдено';
  const text = document.createElement('p');
  text.textContent = `Адреси «${path}» не існує.`;
  section.append(heading, text, createLink('#/', 'На головну'));
  setPage('Не знайдено', section);
}

// Підсвічує пункт меню поточного розділу (для /history/:id активна «Історія»)
function highlightNav(path) {
  const base = '/' + (path.split('/').filter(Boolean)[0] || '');
  document.querySelectorAll('.site-header nav a').forEach(link => {
    const isActive = link.getAttribute('href') === '#' + base;
    link.classList.toggle('active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

// Визначає шлях із location.hash, знаходить маршрут і викликає його view
function renderRoute(scrollToTop = true) {
  const path = location.hash.slice(1) || '/';
  const match = matchRoute(path);

  if (match) {
    match.view(match.params);
  } else {
    renderNotFound(path);
  }

  highlightNav(path);
  if (scrollToTop) {
    window.scrollTo(0, 0);
  }
}

// Клієнтська навігація: змінюємо хеш — браузер сам не перезавантажує сторінку
function navigate(path) {
  if (location.hash === '#' + path) {
    renderRoute();
  } else {
    location.hash = '#' + path;
  }
}

// Перехоплюємо кліки по посиланнях з data-link (меню, картки, «назад»)
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-link]');
  if (!link) return;
  event.preventDefault();
  navigate(link.getAttribute('href').slice(1));
});

// Кнопки «назад»/«вперед» браузера та ручна зміна адреси
window.addEventListener('hashchange', () => renderRoute());

// Перший показ сторінки відповідно до адреси
renderRoute();

// ===== Початкове завантаження з IndexedDB =====

// Мігрує старі дані, читає всі записи й заповнює реактивний масив;
// якщо IndexedDB недоступна (наприклад, у приватному режимі) — показуємо зрозуміле повідомлення
async function initStorage() {
  try {
    await migrateFromLocalStorage();
    const stored = await getAllItems();
    const items = stored.map(record => sanitizeRecord(record)).filter(Boolean);
    if (items.length < stored.length) {
      console.warn(`Пропущено некоректних записів у сховищі: ${stored.length - items.length}`);
    }
    items.sort((a, b) => b.date.localeCompare(a.date));
    moodRecords.splice(0, moodRecords.length, ...items);
    updateSummary();
    animateChart();
  } catch (error) {
    console.error(error);
    showStorageError('Сховище IndexedDB недоступне: записи не будуть збережені.');
  }
  // дані готові (або недоступні) — перемальовуємо поточну сторінку, не гортаючи вгору
  storageReady = true;
  renderRoute(false);
}

initStorage();
