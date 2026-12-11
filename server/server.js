// Практикум 14: найпростіший сервер на вбудованому модулі http (без зовнішніх залежностей).
// Один порт — один origin: той самий сервер віддає і статичні файли застосунку, і JSON-ендпоінти,
// тому fetch з клієнта не потребує CORS.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, '..');   // корінь застосунку: index.html, script.js, css/, assets/

// Локальні демо-записи настрою (найновіші першими)
const entries = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'mood-entries.json'), 'utf8'));

// Що дозволено роздавати з кореня проєкту (server/, .git тощо назовні не віддаємо)
const PUBLIC_ITEMS = ['index.html', 'script.js', 'css', 'assets', 'security'];

// Content-Type за розширенням файлу
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

// Відповідь у форматі JSON із потрібним статус-кодом і заголовком Content-Type
function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

// Віддає файл застосунку; для невідомого шляху — 404 у форматі JSON
function serveStatic(res, pathname) {
  let relative;
  try {
    relative = decodeURIComponent(pathname === '/' ? '/index.html' : pathname).replace(/^\/+/, '');
  } catch (error) {
    return sendJson(res, 400, { error: 'Некоректна адреса' });
  }

  const file = path.join(ROOT, relative);
  const topItem = relative.split('/')[0];

  // дозволяємо лише потрібні файли й не виходимо за межі кореня (захист від ../)
  if (!PUBLIC_ITEMS.includes(topItem) || !file.startsWith(ROOT + path.sep)) {
    return sendJson(res, 404, { error: 'Не знайдено' });
  }

  fs.readFile(file, (error, data) => {
    if (error) {
      return sendJson(res, 404, { error: 'Не знайдено' });
    }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  console.log(`${req.method} ${req.url}`);

  const url = new URL(req.url, `http://${req.headers.host}`);
  const { pathname, searchParams } = url;

  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Дозволено лише GET' });
  }

  // GET /api/mood-entries[?limit=N] — усі записи або останні N
  if (pathname === '/api/mood-entries') {
    let list = entries;

    if (searchParams.has('limit')) {
      const limit = Number(searchParams.get('limit'));
      if (!Number.isInteger(limit) || limit < 1) {
        return sendJson(res, 400, { error: 'Параметр limit має бути цілим числом від 1' });
      }
      list = entries.slice(0, limit);
    }

    return sendJson(res, 200, list);
  }

  // GET /api/mood-entries/:id — один запис або 404
  const match = pathname.match(/^\/api\/mood-entries\/(\d+)$/);
  if (match) {
    const entry = entries.find(item => item.id === Number(match[1]));
    if (!entry) {
      return sendJson(res, 404, { error: 'Запис не знайдено' });
    }
    return sendJson(res, 200, entry);
  }

  // будь-який інший шлях під /api — 404 з JSON-повідомленням
  if (pathname.startsWith('/api/')) {
    return sendJson(res, 404, { error: 'Ендпоінт не знайдено' });
  }

  serveStatic(res, pathname);
});

server.listen(PORT, () => console.log(`Сервер запущено на http://localhost:${PORT}`));
