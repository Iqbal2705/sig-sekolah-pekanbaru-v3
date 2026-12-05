// Jalankan: npm run build-data   (atau: node db/build-data.js --db  untuk membaca dari database SQLite)
// Menghasilkan paket data hasil survei di data/hasil-survei/ (polyline = jalur digitasi survei, polygon = koridor akses):
//   01-titik.geojson · 02-polyline.geojson · 03-polygon.geojson · 04-analisis.geojson · 04-analisis.json · data-hasil-survei.zip
const fs = require("fs"),
  path = require("path");
const Analisis = require("../js/analisis.js"),
  MiniZip = require("../js/zip.js");

let features;
if (process.argv.includes("--db")) {
  const { DatabaseSync } = require("node:sqlite");
  const rows = new DatabaseSync(path.join(__dirname, "sekolah.db")).prepare("SELECT * FROM schools ORDER BY id").all();
  features = rows.map(({ lon, lat, ...p }) => ({ type: "Feature", geometry: { type: "Point", coordinates: [lon, lat] }, properties: p }));
} else {
  features = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/schools.geojson"), "utf8")).features;
}
let ctx = { garis: [], batas: {} };
try {
  JSON.parse(fs.readFileSync(path.join(__dirname, "../data/batas-kecamatan.geojson"), "utf8")).features.forEach((f) => (ctx.batas[f.properties.kecamatan] = f.geometry));
} catch (e) {}
try {
  const c = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/cache-geo.json"), "utf8"));
  if (c.v === 3) Object.assign(ctx.batas, c.batas || {});
} catch (e) {}
console.log("Batas kecamatan dipakai:", Object.keys(ctx.batas).length);
try {
  ctx.garis = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/survei-garis.geojson"), "utf8")).features;
} catch (e) {
  console.log("Catatan: data/survei-garis.geojson tidak ditemukan -> polyline memakai garis lurus sementara.");
}
const L = Analisis.bangun(features, ctx);
const out = path.join(__dirname, "../data/hasil-survei");
fs.mkdirSync(out, { recursive: true });
const berkas = [
  ["01-titik.geojson", JSON.stringify(L.titik, null, 1)],
  ["02-polyline.geojson", JSON.stringify(L.garis, null, 1)],
  ["03-polygon.geojson", JSON.stringify(L.wilayah, null, 1)],
  ["04-analisis.geojson", JSON.stringify(L.zona, null, 1)],
  ["04-analisis.json", JSON.stringify(L.ringkasan, null, 1)],
];
berkas.forEach(([n, d]) => fs.writeFileSync(path.join(out, n), d));
fs.writeFileSync(path.join(out, "data-hasil-survei.zip"), MiniZip.buat(berkas.map(([name, data]) => ({ name, data }))));
const u = L.ringkasan.umum;
console.log(`Selesai: ${L.titik.features.length} titik · ${u.jumlah_segmen_jalur} ruas jalur survei (${u.total_panjang_jalur_km} km) · ${u.wilayah_sesuai_peta}/${u.jumlah_wilayah} wilayah · ${u.zona_sesuai_peta}/${L.zona.features.length} koridor akses -> data/hasil-survei/`);
