// Jalankan: npm run seed  -> membuat db/sekolah.db dari data/schools.geojson
// (memakai SQLite bawaan Node.js >= 22.13, tidak perlu kompilasi native)
const { DatabaseSync } = require("node:sqlite");
const fs = require("fs"),
  path = require("path");
const db = new DatabaseSync(path.join(__dirname, "sekolah.db"));
db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
const ada = db.prepare("SELECT COUNT(*) n FROM schools").get().n;
if (ada > 0 && !process.argv.includes("--force")) {
  console.log(`Database sudah berisi ${ada} data. Seed dilewati (pakai "npm run seed -- --force" untuk reset ke data awal).`);
  process.exit(0);
}
db.exec("DELETE FROM schools");
const gj = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/schools.geojson"), "utf8"));
const ins = db.prepare(
  `INSERT INTO schools (id,nama,alamat,jenis,kondisi,jarak_km,pedestrian,transportasi,waktu_menit,keterangan,lon,lat)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
);
db.exec("BEGIN");
gj.features.forEach((f) => {
  const p = f.properties;
  ins.run(p.id, p.nama, p.alamat, p.jenis, p.kondisi, p.jarak_km, p.pedestrian, p.transportasi, p.waktu_menit, p.keterangan, f.geometry.coordinates[0], f.geometry.coordinates[1]);
});
db.exec("COMMIT");
console.log("Seed selesai:", db.prepare("SELECT COUNT(*) n FROM schools").get().n, "data");
