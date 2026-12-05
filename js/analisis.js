// Modul analisis bersama (dipakai browser DAN Node):
// dari titik sekolah -> titik+skor, polyline (jalur survei), polygon (wilayah), polygon analisis (zona aksesibilitas)
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Analisis = factory();
})(this, function () {
  const R = 6371008.8; // jari-jari bumi (m)
  const rad = (d) => (d * Math.PI) / 180;
  const r6 = (n) => Math.round(n * 1e6) / 1e6;
  const r2 = (n) => Math.round(n * 100) / 100;

  const PARAM = {
    bobot: { kondisi: 0.35, pedestrian: 0.25, waktu: 0.25, jarak: 0.15 },
    nilaiKondisi: { Baik: 100, "Sedikit Baik": 70, "Sedikit Buruk": 40, Buruk: 10 },
    nilaiPedestrian: { Ada: 100, "Ada sebagian": 55, "Tidak Ada": 10 },
    waktuMaks: 30, // menit -> nilai 0
    jarakMaks: 3.5, // km  -> nilai 0
    kelas: [
      ["Tinggi", 70],
      ["Sedang", 50],
      ["Rendah", 0],
    ],
    koridorM: 110, // lebar koridor akses di kiri-kanan jalur survei (m)
    koridorPanjangM: 600, // sejauh apa jalur survei diikuti dari titik sekolah (m)
    titikM: 160, // lingkaran di sekitar titik sekolah (m)
    zonaM: 500, // radius zona aksesibilitas (m)
    wilayahM: 300, // buffer wilayah survei (m)
  };
  // kunci cache untuk satu titik / satu pasang titik
  const kt = (c) => c[0].toFixed(5) + "," + c[1].toFixed(5);
  const panjangKm = (coords) => {
    let s = 0;
    for (let i = 1; i < coords.length; i++) s += jarakKm(coords[i - 1], coords[i]);
    return s;
  };
  const URUT_KONDISI = ["Baik", "Sedikit Baik", "Sedikit Buruk", "Buruk"];

  // jarak haversine (km) antar [lon,lat]
  function jarakKm(a, b) {
    const dLat = rad(b[1] - a[1]),
      dLon = rad(b[0] - a[0]);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
    return (2 * R * Math.asin(Math.sqrt(h))) / 1000;
  }

  // lingkaran geodesik sederhana (cincin tertutup) radius rM meter
  function lingkaran([lon, lat], rM, n = 48) {
    const ring = [];
    for (let i = 0; i < n; i++) {
      const t = (2 * Math.PI * i) / n;
      ring.push([
        r6(lon + ((rM * Math.cos(t)) / (R * Math.cos(rad(lat)))) * (180 / Math.PI)),
        r6(lat + ((rM * Math.sin(t)) / R) * (180 / Math.PI)),
      ]);
    }
    ring.push(ring[0]);
    return ring;
  }

  // convex hull (monotone chain) -> cincin tertutup
  function hull(pts) {
    const p = [...new Map(pts.map((q) => [q.join(","), q])).values()].sort(
      (a, b) => a[0] - b[0] || a[1] - b[1],
    );
    if (p.length < 3) return p.concat([p[0]]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [],
      up = [];
    for (const q of p) {
      while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
      lo.push(q);
    }
    for (const q of [...p].reverse()) {
      while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
      up.push(q);
    }
    const h = lo.slice(0, -1).concat(up.slice(0, -1));
    return h.concat([h[0]]);
  }

  // luas cincin (km2), proyeksi equirectangular lokal
  function luasKm2(ring) {
    const lat0 = ring.reduce((a, q) => a + q[1], 0) / ring.length;
    const xy = ring.map(([lo, la]) => [R * rad(lo) * Math.cos(rad(lat0)), R * rad(la)]);
    let s = 0;
    for (let i = 0; i < xy.length - 1; i++)
      s += xy[i][0] * xy[i + 1][1] - xy[i + 1][0] * xy[i][1];
    return Math.abs(s) / 2 / 1e6;
  }

  // titik-dalam-poligon (ray casting) untuk Polygon / MultiPolygon GeoJSON
  function dalamRing(p, ring) {
    let in_ = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) in_ = !in_;
    }
    return in_;
  }
  function dalam(p, g) {
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    return polys.some((pl) => dalamRing(p, pl[0]) && !pl.slice(1).some((h) => dalamRing(p, h)));
  }
  // kecamatan diambil dari teks alamat (token sebelum "Kota Pekanbaru")
  function kecamatan(alamat) {
    const t = String(alamat || "")
      .split(",")
      .map((s) => s.trim());
    const i = t.findIndex((s) => /^Kota Pekanbaru/i.test(s));
    if (i < 1) return "Tidak diketahui";
    let k = t[i - 1].replace(/^Kec\.?\s*/i, "").trim();
    if (/^Rumbai/i.test(k)) k = "Rumbai"; // Rumbai Timur, Rumbai Barat, dst.
    return k || "Tidak diketahui";
  }

  function kelasDari(skor) {
    for (const [nama, min] of PARAM.kelas) if (skor >= min) return nama;
    return "Rendah";
  }

  // skor aksesibilitas 0-100 (bobot: kondisi jalan, pedestrian, waktu, jarak)
  function skor(p) {
    const b = PARAM.bobot;
    const nW = 100 * (1 - Math.min(p.waktu_menit, PARAM.waktuMaks) / PARAM.waktuMaks);
    const nJ = 100 * (1 - Math.min(p.jarak_km, PARAM.jarakMaks) / PARAM.jarakMaks);
    const s =
      b.kondisi * (PARAM.nilaiKondisi[p.kondisi] ?? 0) +
      b.pedestrian * (PARAM.nilaiPedestrian[p.pedestrian] ?? 0) +
      b.waktu * nW +
      b.jarak * nJ;
    return r2(s);
  }

  // tambahkan atribut analisis ke properties tiap titik (in-place) lalu kembalikan array
  function perkaya(features, ctx) {
    const batas = (ctx && ctx.batas) || {};
    features.forEach((f) => {
      const p = f.properties;
      p.kecamatan = kecamatan(p.alamat);
      p.kecamatan_alamat = p.kecamatan;
      // jika batas administratif tersedia, kecamatan ditentukan secara spasial (titik berada di poligon mana)
      const hit = Object.keys(batas).find((k) => batas[k] && dalam(f.geometry.coordinates, batas[k]));
      const norm = (x) => String(x).toLowerCase().replace(/[^a-z]/g, "");
      if (hit) p.kecamatan = hit;
      else { const sama = Object.keys(batas).find((k) => norm(k) === norm(p.kecamatan)); if (sama) p.kecamatan = sama; }
      p.skor = skor(p);
      p.kelas = kelasDari(p.skor);
      p.kecepatan_kmh = p.waktu_menit > 0 ? r2(p.jarak_km / (p.waktu_menit / 60)) : null;
    });
    [...features]
      .sort((a, b) => b.properties.skor - a.properties.skor)
      .forEach((f, i) => (f.properties.peringkat = i + 1));
    return features;
  }

  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const fc = (features) => ({ type: "FeatureCollection", features });
  const poly = (ring, properties) => ({
    type: "Feature",
    geometry: { type: "Polygon", coordinates: [ring] },
    properties,
  });

  function getTurf() {
    if (typeof turf !== "undefined") return turf;
    try { return require("../vendor/turf.min.js"); } catch (e) { return null; }
  }
  const dekatKm = (co, p) => Math.min(...co.map((c) => jarakKm(c, p)));

  // Polyline: jalur survei hasil digitasi lapangan (Avenza Maps), tiap ruas dikaitkan ke sekolah terdekat.
  // Bila file jalur tidak ada -> cadangan: jaringan terpendek (MST) garis lurus.
  function jalur(features, ctx) {
    const garis = ctx && ctx.garis;
    if (garis && garis.length && features.length) {
      return fc(
        garis.map((g, i) => {
          const co = g.geometry.coordinates;
          const jr = features.map((f) => ({ f, d: dekatKm(co, f.geometry.coordinates) })).sort((x, y) => x.d - y.d);
          const dilalui = jr.filter((x) => x.d <= 0.25);
          const dasar = dilalui.length ? dilalui : [jr[0]];
          const idx = Math.round(avg(dasar.map((x) => URUT_KONDISI.indexOf(x.f.properties.kondisi))));
          const nama = g.properties.nama || "Garis " + (i + 1);
          return {
            type: "Feature",
            geometry: g.geometry,
            properties: {
              id: i + 1,
              nama,
              tipe: /^jalur/i.test(nama) ? "Jalur utama" : "Ruas akses",
              kondisi: URUT_KONDISI[idx],
              sekolah_ids: dasar.map((x) => x.f.properties.id),
              sekolah_dilalui: dasar.map((x) => x.f.properties.nama).join("; "),
              sekolah_terdekat: jr[0].f.properties.nama,
              kecamatan: jr[0].f.properties.kecamatan,
              panjang_km: r2(panjangKm(co)),
              jumlah_vertex: co.length,
              mengikuti_jalan: true,
              sumber: "Digitasi survei lapangan (Avenza Maps)",
            },
          };
        }),
      );
    }
    return jalurMst(features);
  }
  function jalurMst(features) {
    const n = features.length,
      out = [];
    if (n < 2) return fc(out);
    const C = features.map((f) => f.geometry.coordinates);
    const inT = Array(n).fill(false),
      best = Array(n).fill(Infinity),
      from = Array(n).fill(-1);
    best[0] = 0;
    for (let k = 0; k < n; k++) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!inT[i] && (u < 0 || best[i] < best[u])) u = i;
      inT[u] = true;
      if (from[u] >= 0) {
        const a = features[from[u]].properties, b = features[u].properties;
        const kondisi = URUT_KONDISI.indexOf(a.kondisi) >= URUT_KONDISI.indexOf(b.kondisi) ? a.kondisi : b.kondisi;
        out.push({ type: "Feature", geometry: { type: "LineString", coordinates: [C[from[u]], C[u]] }, properties: { id: out.length + 1, nama: "Ruas " + (out.length + 1), tipe: "Ruas akses", sekolah_ids: [a.id, b.id], sekolah_dilalui: a.nama + "; " + b.nama, sekolah_terdekat: b.nama, kondisi, kecamatan: b.kecamatan, panjang_km: r2(best[u]), mengikuti_jalan: false, sumber: "garis lurus sementara (jalur survei belum ada)" } });
      }
      for (let v = 0; v < n; v++) {
        if (inT[v]) continue;
        const d = jarakKm(C[u], C[v]);
        if (d < best[v]) { best[v] = d; from[v] = u; }
      }
    }
    return fc(out);
  }

  // gabung banyak polygon dengan tahan-banting (pembulatan koordinat, buffer tipis, terakhir MultiPolygon)
  function gabung(T, list) {
    const bersih = (x) => T.truncate(x, { precision: 5, mutate: false });
    const polys = (x) => (x.geometry.type === "Polygon" ? [x.geometry.coordinates] : x.geometry.coordinates);
    let u = bersih(list[0]);
    for (let i = 1; i < list.length; i++) {
      const b = bersih(list[i]);
      let r = null;
      try { r = T.union(u, b); } catch (e) {}
      if (!r) { try { r = T.union(T.buffer(u, 0.0003, { units: "kilometers", steps: 4 }), T.buffer(b, 0.0003, { units: "kilometers", steps: 4 })); } catch (e) {} }
      u = r || { type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: [...polys(u), ...polys(b)] } };
    }
    return u;
  }
  // padatkan garis (titik tiap ~stepM) lalu ambil bagian yang berjarak <= R dari titik c
  function padat(co, stepM) {
    const out = [co[0]];
    for (let i = 1; i < co.length; i++) {
      const d = jarakKm(co[i - 1], co[i]) * 1000, n = Math.max(1, Math.ceil(d / stepM));
      for (let k = 1; k <= n; k++) out.push([co[i - 1][0] + ((co[i][0] - co[i - 1][0]) * k) / n, co[i - 1][1] + ((co[i][1] - co[i - 1][1]) * k) / n]);
    }
    return out;
  }
  function potong(co, c, RM) {
    const runs = [];
    let cur = [];
    padat(co, 40).forEach((p) => {
      if (jarakKm(p, c) * 1000 <= RM) cur.push(p);
      else { if (cur.length > 1) runs.push(cur); cur = []; }
    });
    if (cur.length > 1) runs.push(cur);
    return runs;
  }
  // Koridor akses sekolah: buffer di sepanjang bagian jalur survei di sekitar sekolah + lingkaran di titik sekolah
  function koridor(f, garis) {
    const T = getTurf();
    if (!T) return null;
    try {
      const c = f.geometry.coordinates;
      const bagian = [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [lingkaran(c, PARAM.titikM, 20)] } }];
      let ada = false;
      garis.forEach((g) =>
        potong(g.geometry.coordinates, c, PARAM.koridorPanjangM).forEach((run) => {
          const bf = T.buffer({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: run } }, PARAM.koridorM / 1000, { units: "kilometers", steps: 6 });
          if (bf) { bagian.push(bf); ada = true; }
        }),
      );
      if (!ada) return null;
      return gabung(T, bagian).geometry;
    } catch (e) { return null; }
  }
  function koridorSemua(features, garis) {
    const m = new Map();
    features.forEach((f) => m.set(f.properties.id, koridor(f, garis.features)));
    return m;
  }

  // Polygon hasil analisis: koridor akses tiap sekolah (mengikuti jalur survei), diberi skor & kelas
  function zona(features, ctx, garis) {
    const kor = koridorSemua(features, garis || jalur(features, ctx));
    return fc(
      features.map((f) => {
        const p = f.properties, g = kor.get(p.id);
        const props = { id: p.id, nama: p.nama, jenis: p.jenis, kecamatan: p.kecamatan, radius_m: g ? null : PARAM.zonaM, koridor_m: g ? PARAM.koridorM : null, sumber: g ? "Koridor akses " + PARAM.koridorM + " m di kiri-kanan jalur survei (radius " + PARAM.koridorPanjangM + " m dari sekolah)" : "buffer lingkaran (jalur survei belum ada)", sesuai_peta: !!g, skor: p.skor, kelas: p.kelas, peringkat: p.peringkat, kecepatan_kmh: p.kecepatan_kmh };
        return g ? { type: "Feature", geometry: g, properties: props } : poly(lingkaran(f.geometry.coordinates, PARAM.zonaM), props);
      }),
    );
  }

  // Polygon: wilayah survei per kecamatan = gabungan koridor akses sekolah-sekolahnya
  function wilayahAdmin(features, batas) {
    // hanya kecamatan yang memuat sekolah survei yang digambar
    const nama = Object.keys(batas).filter((k) => batas[k] && features.some((f) => f.properties.kecamatan === k)).sort();
    return fc(
      nama.map((k, i) => {
        const fs = features.filter((f) => f.properties.kecamatan === k);
        const sk = fs.length ? r2(avg(fs.map((f) => f.properties.skor))) : null;
        const geom = batas[k];
        const T = getTurf();
        return {
          type: "Feature",
          geometry: geom,
          properties: {
            kecamatan: k, warna_idx: i, jumlah_sekolah: fs.length, rata_skor: sk, kelas: sk == null ? null : kelasDari(sk),
            rata_waktu_menit: fs.length ? r2(avg(fs.map((f) => f.properties.waktu_menit))) : null,
            rata_jarak_km: fs.length ? r2(avg(fs.map((f) => f.properties.jarak_km))) : null,
            luas_km2: T ? r2(T.area({ type: "Feature", properties: {}, geometry: geom }) / 1e6) : null,
            sumber: "Batas administratif kecamatan (OpenStreetMap)", sesuai_peta: true,
          },
        };
      }),
    );
  }
  function wilayah(features, ctx, zn) {
    if (ctx && ctx.batas && Object.values(ctx.batas).some(Boolean)) {
      const admin = wilayahAdmin(features, ctx.batas);
      // sekolah yang kecamatannya tidak punya batas administratif tetap diberi polygon (koridor akses)
      const tanpa = features.filter((f) => !ctx.batas[f.properties.kecamatan]);
      if (tanpa.length) admin.features.push(...wilayahKoridor(tanpa, ctx, zn).features);
      return admin;
    }
    return wilayahKoridor(features, ctx, zn);
  }
  function wilayahKoridor(features, ctx, zn) {
    const T = getTurf(), g = {};
    features.forEach((f) => (g[f.properties.kecamatan] ||= []).push(f));
    zn = zn || zona(features, ctx);
    return fc(
      Object.entries(g).map(([nama, fs]) => {
        const sk = r2(avg(fs.map((f) => f.properties.skor)));
        const zs = fs.map((f) => zn.features.find((z) => z.properties.id === f.properties.id));
        const lengkap = zs.every((z) => z && z.properties.sesuai_peta);
        let geom = null;
        if (T && zs.some((z) => z && z.properties.sesuai_peta)) {
          try { geom = gabung(T, zs).geometry; } catch (e) { geom = null; }
        }
        const ring = hull(fs.flatMap((f) => lingkaran(f.geometry.coordinates, PARAM.wilayahM, 24).slice(0, -1)));
        const props = { kecamatan: nama, jumlah_sekolah: fs.length, rata_skor: sk, kelas: kelasDari(sk), rata_waktu_menit: r2(avg(fs.map((f) => f.properties.waktu_menit))), rata_jarak_km: r2(avg(fs.map((f) => f.properties.jarak_km))), luas_km2: r2(geom && T ? T.area({ type: "Feature", properties: {}, geometry: geom }) / 1e6 : luasKm2(ring)), sumber: geom ? "Gabungan koridor akses sekolah di kecamatan (mengikuti jalur survei)" : "convex hull + buffer (sementara)", sesuai_peta: !!geom && lengkap };
        return geom ? { type: "Feature", geometry: geom, properties: props } : poly(ring, props);
      }),
    );
  }

  function hitungPer(features, key, extra) {
    const g = {};
    features.forEach((f) => (g[f.properties[key]] ||= []).push(f.properties));
    const o = {};
    Object.keys(g)
      .sort()
      .forEach((k) => (o[k] = extra(g[k])));
    return o;
  }

  function ringkasan(features, garis, wil, zn) {
    const P = features.map((f) => f.properties);
    const stat = (a) => ({
      jumlah: a.length,
      rata_skor: r2(avg(a.map((x) => x.skor))),
      rata_waktu_menit: r2(avg(a.map((x) => x.waktu_menit))),
      rata_jarak_km: r2(avg(a.map((x) => x.jarak_km))),
    });
    return {
      dibuat: new Date().toISOString(),
      metode: {
        deskripsi:
          "Skor aksesibilitas 0-100 = bobot x nilai(kondisi jalan, pedestrian, waktu tempuh, jarak). Zona = buffer radius tetap dari titik sekolah.",
        bobot: PARAM.bobot,
        nilai_kondisi_jalan: PARAM.nilaiKondisi,
        nilai_pedestrian: PARAM.nilaiPedestrian,
        waktu_nol_pada_menit: PARAM.waktuMaks,
        jarak_nol_pada_km: PARAM.jarakMaks,
        kelas: PARAM.kelas.map(([k, m]) => ({ kelas: k, skor_min: m })),
        zona_aksesibilitas_m: PARAM.zonaM,
        buffer_wilayah_m: PARAM.wilayahM,
        polyline: "Jalur hasil digitasi survei lapangan (Avenza Maps), tiap ruas dikaitkan ke sekolah terdekat. Cadangan bila tidak ada: MST garis lurus.",
        polygon_wilayah: "Wilayah per kecamatan = gabungan koridor akses sekolah-sekolahnya (mengikuti jalur survei, selalu memuat sekolah).",
        polygon_analisis: "Koridor akses per sekolah: buffer " + PARAM.koridorM + " m di sepanjang jalur survei + lingkaran " + PARAM.titikM + " m di titik sekolah.",
      },
      umum: {
        ...stat(P),
        panjang_jalur_km: r2(garis.features.reduce((a, f) => a + f.properties.panjang_km, 0)),
        jumlah_segmen_jalur: garis.features.length,
        jumlah_wilayah: wil.features.length,
        total_panjang_jalur_km: r2(garis.features.reduce((a, f) => a + f.properties.panjang_km, 0)),
        segmen_mengikuti_jalan: garis.features.filter((f) => f.properties.mengikuti_jalan).length,
        wilayah_sesuai_peta: wil.features.filter((f) => f.properties.sesuai_peta).length,
        zona_sesuai_peta: zn ? zn.features.filter((f) => f.properties.sesuai_peta).length : 0,
        rata_kecepatan_kmh: r2(avg(P.map((p) => p.kecepatan_kmh).filter((x) => x != null))),
      },
      per_jenis: hitungPer(features, "jenis", stat),
      per_kondisi_jalan: hitungPer(features, "kondisi", stat),
      per_pedestrian: hitungPer(features, "pedestrian", stat),
      per_kelas: hitungPer(features, "kelas", stat),
      per_kecamatan: hitungPer(features, "kecamatan", stat),
      peringkat: [...P]
        .sort((a, b) => a.peringkat - b.peringkat)
        .map((p) => ({ peringkat: p.peringkat, id: p.id, nama: p.nama, kecamatan: p.kecamatan, skor: p.skor, kelas: p.kelas })),
    };
  }

  // Bangun semua layer dari array fitur titik (properties dasar sudah ada)
  function bangun(features, cache) {
    perkaya(features, cache);
    const titik = fc(features);
    const garis = jalur(features, cache);
    const zn = zona(features, cache, garis);
    const wil = wilayah(features, cache, zn);
    return { titik, garis, wilayah: wil, zona: zn, ringkasan: ringkasan(features, garis, wil, zn) };
  }

  return { dalam, kt, panjangKm, PARAM, URUT_KONDISI, bangun, perkaya, jalur, wilayah, zona, ringkasan, skor, kelasDari, kecamatan, jarakKm, lingkaran, hull };
});
