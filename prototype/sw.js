/* Service worker — Assistente Financeiro IA (PWA offline) */
const CACHE = "afia-v2";
const ASSETS = [
  ".",
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Guarda uma cópia no cache. O clone é feito na hora, antes de o navegador
   consumir a resposta, e o waitUntil mantém o worker vivo até gravar. */
function guardar(e, chave, res) {
  const copia = res.clone();
  e.waitUntil(caches.open(CACHE).then(c => c.put(chave, copia)).catch(() => {}));
}

/* Navegações: rede primeiro, cai para o cache quando offline.
   Demais recursos: cache primeiro, atualiza em segundo plano. */
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req, { cache: "no-cache" }).then(res => { // revalida: não aceita cópia velha do cache HTTP
        if (res.ok && res.type === "basic") guardar(e, "index.html", res);
        return res;
      }).catch(() => caches.match("index.html").then(r => r || caches.match(".")))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req).then(res => {
        if (res && res.status === 200 && res.type === "basic")
          guardar(e, req, res);
        return res;
      }).catch(() => cached || Response.error());
      e.waitUntil(net);
      return cached || net;
    })
  );
});
