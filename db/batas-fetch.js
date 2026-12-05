// Jalankan: npm run batas   (perlu internet)
// Mengambil batas kecamatan Kota Pekanbaru dari OpenStreetMap (Overpass) -> data/cache-geo.json, lalu membangun ulang data/hasil-survei/.
const fs = require("fs"),
  path = require("path");
const Geo = require("../js/geo.js");
const file = path.join(__dirname, "../data/cache-geo.json");
let galat = "";
Geo.batasOverpass((e) => (galat = e)).then((b) => {
  if (!b) { console.error("Gagal mengambil batas kecamatan. Penyebab terakhir: " + (galat || "tidak diketahui") + "\nCoba lagi nanti atau pakai tombol Impor GeoJSON di halaman Peta (tab Data)."); process.exit(1); }
  fs.writeFileSync(file, JSON.stringify({ v: 3, batas: b }));
  console.log(`Tersimpan ${Object.keys(b).length} kecamatan: ${Object.keys(b).sort().join(", ")}`);
  require("./build-data.js");
});
