const CACHE_NAME = 'habits-cache-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  // Запросы к другим доменам (например, к API Википедии для "Факта дня"
  // или к таблице расписания колледжа) не трогаем — пусть браузер
  // обрабатывает их как обычно, без кэширования.
  if (new URL(event.request.url).origin !== self.location.origin) return;

  // Саму страницу всегда пробуем сначала взять из сети, чтобы при каждом
  // обновлении кода на сайте приложение подтягивало свежую версию, как только
  // есть интернет. Если сети нет — отдаём последнюю сохранённую копию.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          return response;
        })
        .catch(() =>
          caches.match(event.request).then(cached => cached || caches.match('./index.html'))
        )
    );
    return;
  }

  // Остальные файлы (иконки, manifest) меняются редко, поэтому для них
  // быстрее и надёжнее сначала смотреть в кэш, а сеть — как запасной вариант.
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      return fetch(event.request)
        .then(response => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => {});
    })
  );
});