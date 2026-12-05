// Layanan terbuka OpenStreetMap (browser & Node >= 18): batas kecamatan (Nominatim) dan rute + petunjuk arah (OSRM)
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Geo = factory();
})(this, function () {
  const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
  const r6 = (n) => Math.round(n * 1e6) / 1e6;
  // kecamatan Kota Pekanbaru (selain yang muncul di data survei)
  const KECAMATAN = ["Tampan", "Payung Sekaki", "Bukit Raya", "Marpoyan Damai", "Tenayan Raya", "Lima Puluh", "Sail", "Pekanbaru Kota", "Sukajadi", "Senapelan", "Rumbai", "Rumbai Barat", "Rumbai Timur", "Binawidya", "Kulim", "Tuah Madani"];
  async function getJson(url, coba = 2) {
    for (let i = 0; i <= coba; i++) {
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
        const r = await fetch(url, { signal: ctl.signal });
        clearTimeout(t);
        if (r.ok) return await r.json();
        if (r.status !== 429 && r.status < 500) return null;
      } catch (e) {}
      await tidur(1500 * (i + 1));
    }
    return null;
  }
  async function batasKecamatan(nama) {
    const q = encodeURIComponent(`Kecamatan ${nama}, Kota Pekanbaru, Riau`);
    const j = await getJson(`https://nominatim.openstreetmap.org/search?q=${q}&format=jsonv2&polygon_geojson=1&polygon_threshold=0.0004&limit=5&countrycodes=id`);
    const hit = (j || []).find((x) => x.geojson && /Polygon/.test(x.geojson.type) && +x.lon > 101.2 && +x.lon < 101.65 && +x.lat > 0.3 && +x.lat < 0.7);
    return hit ? hit.geojson : null;
  }
  // lengkapi cache.batas {nama: geometry}; onProgress({selesai,total,gagal}); simpan(cache) dipanggil berkala
  async function lengkapiBatas(nama, cache, onProgress, simpan) {
    cache.batas ||= {};
    const sisa = nama.filter((k) => !(k in cache.batas));
    let selesai = 0, gagal = 0, beruntun = 0;
    onProgress && onProgress({ selesai, total: sisa.length, gagal });
    for (const k of sisa) {
      const g = await batasKecamatan(k);
      if (g) { cache.batas[k] = g; selesai++; beruntun = 0; } else { gagal++; beruntun++; if (beruntun >= 3 && !selesai) break; }
      onProgress && onProgress({ selesai, total: sisa.length, gagal });
      if (selesai % 3 === 0) simpan && (await simpan(cache));
      await tidur(1100);
    }
    simpan && (await simpan(cache));
    return { selesai, gagal };
  }
  // rute OSRM lengkap dengan langkah (turn-by-turn). titik = [[lon,lat],...]
  async function rute(titik) {
    const path = titik.map((c) => c[0].toFixed(6) + "," + c[1].toFixed(6)).join(";");
    const j = await getJson(`https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson&steps=true&continue_straight=false`, 1);
    const r = j && j.routes && j.routes[0];
    if (!r) return null;
    return { jarak: r.distance, durasi: r.duration, garis: r.geometry.coordinates.map((c) => [r6(c[0]), r6(c[1])]), langkah: r.legs.flatMap((l) => l.steps) };
  }
  // ---- Overpass: seluruh kecamatan (admin_level=6) Kota Pekanbaru sekaligus, geometri akurat
  const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  const kunci = (c) => c[0].toFixed(6) + "," + c[1].toFixed(6);
  // rakit potongan jalur (way) menjadi cincin tertutup
  function rakitCincin(ways) {
    const sisa = ways.filter((w) => w.length > 1).map((w) => w.slice()), rings = [];
    while (sisa.length) {
      let cur = sisa.shift(), guard = 0;
      while (kunci(cur[0]) !== kunci(cur[cur.length - 1]) && guard++ < 5000) {
        const ujung = kunci(cur[cur.length - 1]);
        let i = sisa.findIndex((w) => kunci(w[0]) === ujung), balik = false;
        if (i < 0) { i = sisa.findIndex((w) => kunci(w[w.length - 1]) === ujung); balik = true; }
        if (i < 0) break;
        const w = sisa.splice(i, 1)[0];
        cur = cur.concat((balik ? w.slice().reverse() : w).slice(1));
      }
      if (cur.length > 3 && kunci(cur[0]) === kunci(cur[cur.length - 1])) rings.push(cur);
    }
    return rings;
  }
  const dalamRing = (p, ring) => { let d = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) d = !d; } return d; };
  function relasiKeGeometri(rel) {
    const garis = (role) => (rel.members || []).filter((m) => m.type === "way" && m.geometry && (m.role === role || (role === "outer" && !m.role))).map((m) => m.geometry.map((p) => [p.lon, p.lat]));
    const luar = rakitCincin(garis("outer")), dalam = rakitCincin(garis("inner"));
    if (!luar.length) return null;
    const polys = luar.map((o) => [o]);
    dalam.forEach((h) => { const p = polys.find((pl) => dalamRing(h[0], pl[0])); if (p) p.push(h); });
    return polys.length === 1 ? { type: "Polygon", coordinates: polys[0] } : { type: "MultiPolygon", coordinates: polys };
  }
  const QUERI = [
    // 1) lewat area Kota Pekanbaru
    '[out:json][timeout:90];area["boundary"="administrative"]["name"~"^(Kota )?Pekanbaru$"]->.k;rel(area.k)["boundary"="administrative"]["admin_level"="6"];out geom;',
    // 2) lewat kotak koordinat (tanpa bergantung nama area)
    '[out:json][timeout:90];rel["boundary"="administrative"]["admin_level"="6"](0.32,101.22,0.72,101.66);out geom;',
  ];
  async function batasOverpass(lapor) {
    let galat = "";
    for (const q of QUERI) {
      for (const url of OVERPASS) {
        try {
          const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 100000);
          const r = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ctl.signal });
          clearTimeout(t);
          if (!r.ok) { galat = `${new URL(url).host}: HTTP ${r.status}`; continue; }
          const j = await r.json(), out = {};
          (j.elements || []).forEach((e) => {
            const nm = ((e.tags && (e.tags.name || e.tags["name:id"])) || "").replace(/^Kecamatan\s+/i, "").trim();
            const g = nm && relasiKeGeometri(e);
            if (g) out[nm] = g;
          });
          if (Object.keys(out).length) return out;
          galat = `${new URL(url).host}: hasil kosong`;
        } catch (e) { galat = `${new URL(url).host}: ${e.name === "AbortError" ? "waktu habis" : e.message}`; }
      }
    }
    lapor && lapor(galat);
    return null;
  }
  // GeoJSON FeatureCollection (shapefile hasil ekspor) -> {nama: geometry}
  function dariGeoJSON(gj) {
    const out = {}, kandidat = ["kecamatan", "KECAMATAN", "Kecamatan", "nama", "NAMA", "Nama", "name", "NAME", "NAMOBJ", "WADMKC", "nm_kecamatan"];
    (gj.features || []).forEach((f) => {
      if (!f.geometry || !/Polygon/.test(f.geometry.type)) return;
      const p = f.properties || {};
      const k = kandidat.find((c) => typeof p[c] === "string" && p[c].trim()) || Object.keys(p).find((c) => typeof p[c] === "string" && p[c].trim());
      if (k) out[p[k].replace(/^Kecamatan\s+/i, "").trim()] = f.geometry;
    });
    return out;
  }
  return { KECAMATAN, batasKecamatan, lengkapiBatas, batasOverpass, dariGeoJSON, relasiKeGeometri, rute };
});
