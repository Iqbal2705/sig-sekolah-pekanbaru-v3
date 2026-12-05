// Pemuat data bersama: coba database (API) dulu, jika tidak ada pakai file GeoJSON statis
const WARNA = {
  jenis: { SMA: "#3b82f6", SMK: "#f97316", MAN: "#22c55e" },
  kondisi: { Baik: "#16a34a", "Sedikit Baik": "#84cc16", "Sedikit Buruk": "#f59e0b", Buruk: "#dc2626" },
  pedestrian: { Ada: "#16a34a", "Ada sebagian": "#f59e0b", "Tidak Ada": "#dc2626" },
  kelas: { Tinggi: "#16a34a", Sedang: "#f59e0b", Rendah: "#dc2626" },
};
const JENIS_NAMA = { SMA: "Sekolah Menengah Atas", SMK: "Sekolah Menengah Kejuruan", MAN: "Madrasah Aliyah Negeri" };
// indikator baik vs buruk (dipisah)
const INDIKATOR = {
  kondisi: { baik: ["Baik", "Sedikit Baik"], buruk: ["Sedikit Buruk", "Buruk"] },
  pedestrian: { baik: ["Ada"], sedang: ["Ada sebagian"], buruk: ["Tidak Ada"] },
};
async function loadSchools() {
  for (const url of ["/api/schools", "data/schools.geojson"]) {
    try {
      const r = await fetch(url);
      if (r.ok) {
        const g = await r.json();
        g.sumber = url.startsWith("/api") ? "Database SQLite" : "File GeoJSON";
        return g;
      }
    } catch (e) {}
  }
  throw new Error("Data tidak dapat dimuat. Jalankan dengan Live Server atau npm start.");
}
// jalur survei hasil digitasi lapangan (Avenza Maps)
async function loadGaris() {
  try {
    const r = await fetch("data/survei-garis.geojson");
    if (r.ok) return (await r.json()).features;
  } catch (e) {}
  return [];
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function setTema(t) {
  document.documentElement.dataset.tema = t;
  try { localStorage.setItem("tema", t); } catch (e) {}
}
(function () {
  let t = "terang";
  try { t = localStorage.getItem("tema") || (matchMedia("(prefers-color-scheme: dark)").matches ? "gelap" : "terang"); } catch (e) {}
  document.documentElement.dataset.tema = t;
})();

// cache batas kecamatan: berkas server/statis + localStorage
// Batas kecamatan bawaan (data/batas-kecamatan.geojson, dari batas desa Dukcapil yang digabung per kecamatan)
async function batasBawaan() {
  const out = {};
  try {
    const gj = await (await fetch("data/batas-kecamatan.geojson")).json();
    (gj.features || []).forEach((f) => { if (f.properties && f.properties.kecamatan) out[f.properties.kecamatan] = f.geometry; });
  } catch (e) {}
  return out;
}
async function loadCache() {
  let c = {};
  for (const url of ["/api/cache-geo", "data/cache-geo.json"]) {
    try { const r = await fetch(url); if (r.ok) { c = await r.json(); break; } } catch (e) {}
  }
  if (c.v !== 3) c = { batas: {} };
  try { const l = JSON.parse(localStorage.getItem("cacheGeo") || "{}"); if (l.v === 3) c.batas = { ...(l.batas || {}), ...(c.batas || {}) }; } catch (e) {}
  c.batas = { ...(await batasBawaan()), ...(c.batas || {}) }; c.v = 3;
  return c;
}
async function saveCache(c) {
  try { localStorage.setItem("cacheGeo", JSON.stringify({ v: 3, batas: c.batas })); } catch (e) {}
  try { await fetch("/api/cache-geo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ v: 3, batas: c.batas, replace: !!c.replace }) }); } catch (e) {}
}
