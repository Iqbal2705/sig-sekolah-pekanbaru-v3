const express = require("express");
const { DatabaseSync } = require("node:sqlite");
const fs = require("fs"),
  path = require("path");

const db = new DatabaseSync(path.join(__dirname, "db/sekolah.db"));
db.exec(fs.readFileSync(path.join(__dirname, "db/schema.sql"), "utf8"));
const FOTO = path.join(__dirname, "foto");
fs.mkdirSync(FOTO, { recursive: true });

const app = express();
app.use(express.json({ limit: "5mb" }));

const OPT = {
  jenis: ["SMA", "SMK", "MAN"],
  kondisi: ["Baik", "Sedikit Baik", "Sedikit Buruk", "Buruk"],
  pedestrian: ["Ada", "Ada sebagian", "Tidak Ada"],
};
const toFeature = ({ lon, lat, ...p }) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: p,
});

// READ: seluruh data sebagai GeoJSON (opsional ?jenis=SMA&kondisi=Baik&pedestrian=Ada)
app.get("/api/schools", (req, res) => {
  const where = [],
    args = [];
  for (const k of Object.keys(OPT))
    if (req.query[k]) {
      where.push(`${k} = ?`);
      args.push(req.query[k]);
    }
  const rows = db.prepare(`SELECT * FROM schools ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id`).all(...args);
  res.json({ type: "FeatureCollection", features: rows.map(toFeature) });
});

// CREATE: tambah sekolah baru
app.post("/api/schools", (req, res) => {
  const b = req.body || {},
    err = [];
  const nama = String(b.nama || "").trim();
  if (!nama) err.push("Nama sekolah wajib diisi");
  for (const k of Object.keys(OPT)) if (!OPT[k].includes(b[k])) err.push(`${k} tidak valid`);
  const lat = +b.lat,
    lon = +b.lon,
    jarak = +b.jarak_km,
    waktu = Math.round(+b.waktu_menit);
  if (!(lat >= -11 && lat <= 6 && lon >= 95 && lon <= 141)) err.push("Koordinat di luar wilayah Indonesia");
  if (!(jarak >= 0 && jarak <= 200)) err.push("Jarak tidak valid");
  if (!(waktu >= 0 && waktu <= 600)) err.push("Waktu tempuh tidak valid");
  if (err.length) return res.status(400).json({ error: err.join("; ") });
  const info = db
    .prepare(`INSERT INTO schools (nama,alamat,jenis,kondisi,jarak_km,pedestrian,transportasi,waktu_menit,keterangan,lon,lat) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(nama, String(b.alamat || "").trim(), b.jenis, b.kondisi, jarak, b.pedestrian, String(b.transportasi || "Motor dan Mobil").trim(), waktu, String(b.keterangan || "").trim(), lon, lat);
  res.status(201).json(toFeature(db.prepare("SELECT * FROM schools WHERE id = ?").get(Number(info.lastInsertRowid))));
});

// DELETE: hapus sekolah (beserta foto unggahannya)
app.delete("/api/schools/:id", (req, res) => {
  const id = +req.params.id;
  const r = db.prepare("DELETE FROM schools WHERE id = ?").run(id);
  if (r.changes) for (const e of ["jpg", "png", "webp"]) fs.rmSync(path.join(FOTO, `${id}.${e}`), { force: true });
  res.status(r.changes ? 200 : 404).json({ deleted: Number(r.changes) });
});

// FOTO: unggah foto sekolah (body = berkas gambar mentah) -> foto/<id>.jpg|png|webp
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
app.post("/api/schools/:id/foto", express.raw({ type: Object.keys(EXT), limit: "6mb" }), (req, res) => {
  const id = +req.params.id,
    ext = EXT[(req.headers["content-type"] || "").split(";")[0]];
  if (!db.prepare("SELECT 1 FROM schools WHERE id = ?").get(id)) return res.status(404).json({ error: "Sekolah tidak ditemukan" });
  if (!ext || !Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: "Kirim berkas JPG, PNG, atau WebP" });
  for (const e of Object.values(EXT)) fs.rmSync(path.join(FOTO, `${id}.${e}`), { force: true });
  fs.writeFileSync(path.join(FOTO, `${id}.${ext}`), req.body);
  res.json({ url: `foto/${id}.${ext}` });
});

// FOTO GOOGLE: ambil foto sekolah dari Google Places (API resmi). Butuh kunci: set GOOGLE_MAPS_API_KEY
app.post("/api/schools/:id/foto-google", async (req, res) => {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return res.status(501).json({ error: "Kunci Google belum diatur. Isi GOOGLE_MAPS_API_KEY (lihat README), atau pakai tombol Cari gambar / Unggah foto." });
  const id = +req.params.id, s = db.prepare("SELECT * FROM schools WHERE id = ?").get(id);
  if (!s) return res.status(404).json({ error: "Sekolah tidak ditemukan" });
  try {
    const r1 = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.displayName,places.photos" },
      body: JSON.stringify({ textQuery: `${s.nama} Pekanbaru`, locationBias: { circle: { center: { latitude: s.lat, longitude: s.lon }, radius: 1500 } }, maxResultCount: 1 }),
    });
    const j = await r1.json();
    if (!r1.ok) return res.status(502).json({ error: "Google menolak permintaan: " + ((j.error && j.error.message) || r1.status) });
    const foto = j.places && j.places[0] && j.places[0].photos && j.places[0].photos[0];
    if (!foto) return res.status(404).json({ error: "Google tidak punya foto untuk sekolah ini" });
    const r2 = await fetch(`https://places.googleapis.com/v1/${foto.name}/media?maxWidthPx=900&key=${key}`);
    if (!r2.ok) return res.status(502).json({ error: "Gagal mengunduh foto dari Google" });
    for (const e of Object.values(EXT)) fs.rmSync(path.join(FOTO, `${id}.${e}`), { force: true });
    fs.writeFileSync(path.join(FOTO, `${id}.jpg`), Buffer.from(await r2.arrayBuffer()));
    res.json({ url: `foto/${id}.jpg` });
  } catch (e) { res.status(502).json({ error: "Tidak dapat menghubungi Google: " + e.message }); }
});

// CACHE BATAS KECAMATAN: disimpan agar ikut ke data hasil survei (npm run build-data)
const CACHE = path.join(__dirname, "data/cache-geo.json");
app.get("/api/cache-geo", (req, res) => res.sendFile(CACHE, (e) => e && res.json({})));
app.post("/api/cache-geo", (req, res) => {
  let lama = {};
  try { lama = JSON.parse(fs.readFileSync(CACHE, "utf8")); } catch (e) {}
  const b = req.body || {};
  if (lama.v !== 3) lama = {};
  const batas = b.replace ? b.batas || {} : { ...lama.batas, ...(b.batas || {}) };
  fs.writeFileSync(CACHE, JSON.stringify({ v: 3, batas }));
  res.json({ batas: Object.keys(batas).length });
});

app.use(express.static(__dirname));
app.listen(3000, () => console.log("Buka http://localhost:3000"));
