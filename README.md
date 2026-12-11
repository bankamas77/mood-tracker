# mood-tracker

Трекер настрою та емоцій — навчальний проєкт курсу «Програмування веб-застосувань» (2 курс, ФІОТ КПІ), варіант №3.

- Практикум 1: базовий HTML5-каркас.
- Практикум 2: семантична розмітка HTML5.
- Практикум 3: базові стилі CSS, box model.
- Практикум 4: адаптивна верстка (Flexbox, Grid, медіа-запити).
- Практикум 5: візуальний дизайн (кольори, типографіка), див. DESIGN.md.
- Практикум 6: основи JavaScript (script.js).

Практикум 7: маніпуляція DOM за допомогою JavaScript (querySelector, createElement, textContent, classList, dataset).
Практикум 8: обробка подій та форми, клієнтська валідація (addEventListener, preventDefault, setCustomValidity, form.reset).
Практикум 9: клієнт для API (fetch, async/await, обробка помилок, стан завантаження).
Практикум 10: Vue 3 через CDN, компонент MoodEntry (props, v-for, computed).
Практикум 11 (частина 2): IndexedDB (сховище moodEntries) і міграція даних із localStorage.
Практикум 12: Canvas-графік динаміки настрою (requestAnimationFrame, clearRect, cancelAnimationFrame).

Практикум 13: SPA — клієнтська hash-маршрутизація (#/, #/history, #/history/:id, #/stats) без перезавантаження сторінки.

Практикум 14: власний Node.js-сервер (server/server.js, модуль http): ендпоінти /api/mood-entries, роздача статики; клієнтський fetch перемкнуто на локальний API.

Запуск: `cd server && node server.js`, далі відкрити http://localhost:3000.

Практикум 15: аудит безпеки (див. SECURITY.md): перевірка даних зі сховища (sanitizeRecord), без innerHTML, демо XSS у security/xss-demo.html.
