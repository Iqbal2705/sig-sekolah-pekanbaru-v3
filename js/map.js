/* global ol, Ikon, Analisis, Geo, MiniZip, WARNA, JENIS_NAMA, INDIKATOR, loadSchools, loadGaris, loadCache, saveCache, Geo, $, $$, esc, setTema */
Ikon.hidrasi();
$$("[data-logo]").forEach((e) => (e.outerHTML = Ikon.logo(38)));
const KONDISI = ["Baik", "Sedikit Baik", "Sedikit Buruk", "Buruk"],
  PED = ["Ada", "Ada sebagian", "Tidak Ada"],
  KELAS = ["Tinggi", "Sedang", "Rendah"],
  JENIS = ["SMA", "SMK", "MAN"];
const MODE_NAMA = { jenis: "Jenis sekolah", kondisi: "Kondisi jalan", pedestrian: "Pedestrian", kelas: "Kelas aksesibilitas" };
const KOND_INFO = {
  Baik: "Jalan mulus, layak, dan aman dilalui.",
  "Sedikit Baik": "Umumnya baik, ada bagian kecil yang kurang rata.",
  "Sedikit Buruk": "Ada kerusakan/lubang di beberapa titik.",
  Buruk: "Rusak cukup parah; mengganggu perjalanan siswa.",
};

/* ---------------- state ---------------- */
let DATA = [], L = null, CTX = { garis: [], batas: {} }, SUMBER = "-", STATIC = false;
let mode = "jenis", sel = null, tambah = false, pilihAsal = null, tujuan = null, RUTE = null;
const F = { jenis: new Set(JENIS), kondisi: new Set(KONDISI), pedestrian: new Set(PED), kelas: new Set(KELAS), kec: new Set(), waktu: 20, jarak: 3.5 };
const fmt = new ol.format.GeoJSON({ dataProjection: "EPSG:4326", featureProjection: "EPSG:3857" });
const warnaKelas = (k) => WARNA.kelas[k] || "#64748b";
const warnaTitik = (p) => (mode === "jenis" ? WARNA.jenis[p.jenis] : mode === "kondisi" ? WARNA.kondisi[p.kondisi] : mode === "pedestrian" ? WARNA.pedestrian[p.pedestrian] : WARNA.kelas[p.kelas]) || "#64748b";
const toast = (m) => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2800); };

/* ---------------- peta & layer ---------------- */
const dasar = {
  osm: new ol.layer.Tile({ source: new ol.source.OSM() }),
  jalan: new ol.layer.Tile({ visible: false, source: new ol.source.XYZ({ url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", attributions: "Esri, HERE, Garmin, OpenStreetMap contributors", maxZoom: 19 }) }),
  terang: new ol.layer.Tile({ visible: false, source: new ol.source.XYZ({ url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", attributions: "Esri, HERE, Garmin, OpenStreetMap contributors", maxZoom: 19 }) }),
  gelap: new ol.layer.Tile({ visible: false, source: new ol.source.XYZ({ url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", attributions: "Esri, HERE, Garmin, OpenStreetMap contributors", maxZoom: 19 }) }),
  topo: new ol.layer.Tile({ visible: false, source: new ol.source.XYZ({ url: "https://{a-c}.tile.opentopomap.org/{z}/{x}/{y}.png", attributions: "© OpenTopoMap (CC-BY-SA), © OpenStreetMap", maxZoom: 17 }) }),
  esri: new ol.layer.Tile({ visible: false, source: new ol.source.XYZ({ url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", attributions: "Esri, Maxar, Earthstar Geographics", maxZoom: 19 }) }),
};
const src = { rute: new ol.source.Vector(), wil: new ol.source.Vector(), zona: new ol.source.Vector(), garis: new ol.source.Vector(), pt: new ol.source.Vector(), cari: new ol.source.Vector() };
const lay = {
  wil: new ol.layer.Vector({ source: src.wil, zIndex: 2, style: styWil }),
  zona: new ol.layer.Vector({ source: src.zona, zIndex: 3, visible: false, style: styZona }),
  garis: new ol.layer.Vector({ source: src.garis, zIndex: 4, style: styGaris }),
  pt: new ol.layer.Vector({ source: src.pt, zIndex: 6, style: styPt }),
  rute: new ol.layer.Vector({ source: src.rute, zIndex: 5, style: styRute }),
  cari: new ol.layer.Vector({ source: src.cari, zIndex: 7, style: styCari }),
};
const map = new ol.Map({
  target: "map",
  layers: [...Object.values(dasar), lay.wil, lay.zona, lay.garis, lay.rute, lay.pt, lay.cari],
  view: new ol.View({ center: ol.proj.fromLonLat([101.44, 0.51]), zoom: 12, minZoom: 9, maxZoom: 19 }),
  controls: [new ol.control.Attribution({ collapsible: true }), new ol.control.ScaleLine({ units: "metric" })],
});

function lolos(p, lewati) {
  if (lewati !== "jenis" && !F.jenis.has(p.jenis)) return false;
  if (lewati !== "kondisi" && !F.kondisi.has(p.kondisi)) return false;
  if (lewati !== "pedestrian" && !F.pedestrian.has(p.pedestrian)) return false;
  if (lewati !== "kelas" && !F.kelas.has(p.kelas)) return false;
  if (lewati !== "kec" && F.kec.size && !F.kec.has(p.kecamatan)) return false;
  return p.waktu_menit <= F.waktu && p.jarak_km <= F.jarak;
}
const tampil = () => (L ? L.titik.features.map((f) => f.properties).filter((p) => lolos(p)) : []);
const idLolos = () => new Set(tampil().map((p) => p.id));
let _idl = new Set();

const cacheSty = {};
function styPt(f, res) {
  const p = f.getProperties();
  if (!_idl.has(p.id) || (p.jenis && false)) return null;
  const aktif = sel === p.id,
    k = p.jenis + warnaTitik(p) + aktif;
  const st = (cacheSty[k] ||= new ol.style.Style({ image: new ol.style.Icon({ src: Ikon.pin(p.jenis, warnaTitik(p)), anchor: [0.5, 0.95], scale: aktif ? 0.95 : 0.68 }) }));
  st.setZIndex(aktif ? 100 : Math.round(100 - p.skor));
  if ($("#lbl").checked && map.getView().getZoom() >= 13.5) {
    return [st, new ol.style.Style({ text: new ol.style.Text({ text: p.nama.replace(/ Pekanbaru$/, ""), offsetY: 12, font: "700 11px 'Plus Jakarta Sans',sans-serif", fill: new ol.style.Fill({ color: "#0f172a" }), stroke: new ol.style.Stroke({ color: "#fff", width: 3.5 }) }) })];
  }
  return st;
}
function styGaris(f) {
  const p = f.getProperties();
  if (!(p.sekolah_ids || []).some((i) => _idl.has(i))) return null;
  const w = WARNA.kondisi[p.kondisi] || "#6366f1", utama = p.tipe === "Jalur utama";
  return [
    new ol.style.Style({ stroke: new ol.style.Stroke({ color: "#fff", width: utama ? 8 : 6, lineCap: "round", lineJoin: "round" }) }),
    new ol.style.Style({ stroke: new ol.style.Stroke({ color: w, width: utama ? 4.6 : 3.2, lineCap: "round", lineJoin: "round", lineDash: p.mengikuti_jalan ? undefined : [7, 8] }) }),
  ];
}
const PAL = [["#b9f6a3", "#2e7d1b"], ["#bfe9ff", "#0b57a4"], ["#ffd9c2", "#ef6c00"], ["#ffb3e0", "#e0189b"], ["#c3b8ff", "#7b1fa2"], ["#fff1a8", "#b38600"], ["#b8f2e6", "#00897b"], ["#ffc8c8", "#c62828"]];
function styWil(f) {
  const p = f.getProperties(), [fi, st] = PAL[(p.warna_idx ?? Math.abs([...p.kecamatan].reduce((a, c) => a * 31 + c.charCodeAt(0), 7))) % PAL.length];
  const redup = F.kec.size && !F.kec.has(p.kecamatan);
  return new ol.style.Style({
    fill: new ol.style.Fill({ color: fi + (redup ? "33" : "99") }),
    stroke: new ol.style.Stroke({ color: st + (redup ? "66" : ""), width: redup ? 1.5 : 3.2, lineJoin: "round" }),
    text: new ol.style.Text({ text: map.getView().getZoom() < 15 ? p.kecamatan.toUpperCase() : "", font: "700 12px 'Plus Jakarta Sans',sans-serif", fill: new ol.style.Fill({ color: "#1f2937" }), stroke: new ol.style.Stroke({ color: "#ffffffcc", width: 3 }), overflow: true }),
  });
}
function styZona(f) {
  const p = f.getProperties();
  if (!_idl.has(p.id)) return null;
  const c = warnaKelas(p.kelas);
  return new ol.style.Style({ fill: new ol.style.Fill({ color: c + "26" }), stroke: new ol.style.Stroke({ color: c, width: 1.6 }) });
}
function styRute(f) {
  const t = f.get("t");
  if (t === "garis") return [new ol.style.Style({ stroke: new ol.style.Stroke({ color: "#ffffff", width: 9, lineCap: "round", lineJoin: "round" }) }), new ol.style.Style({ stroke: new ol.style.Stroke({ color: "#8e7cc3", width: 5.5, lineCap: "round", lineJoin: "round" }) })];
  if (t === "sorot") return new ol.style.Style({ stroke: new ol.style.Stroke({ color: "#6366f1", width: 9, lineCap: "round", lineJoin: "round" }) });
  return new ol.style.Style({ image: new ol.style.Circle({ radius: 13, fill: new ol.style.Fill({ color: "#8e7cc3" }), stroke: new ol.style.Stroke({ color: "#fff", width: 3 }) }), text: new ol.style.Text({ text: String(f.get("no")), font: "800 13px 'Plus Jakarta Sans',sans-serif", fill: new ol.style.Fill({ color: "#fff" }) }) });
}
function styCari(f) {
  return [
    new ol.style.Style({ image: new ol.style.Circle({ radius: 18, fill: new ol.style.Fill({ color: "#6366f126" }), stroke: new ol.style.Stroke({ color: "#6366f1", width: 2 }) }) }),
    new ol.style.Style({ image: new ol.style.Circle({ radius: 6, fill: new ol.style.Fill({ color: "#6366f1" }), stroke: new ol.style.Stroke({ color: "#fff", width: 2.5 }) }), text: new ol.style.Text({ text: f.get("nama"), offsetY: -30, font: "700 12px 'Plus Jakarta Sans',sans-serif", fill: new ol.style.Fill({ color: "#312e81" }), stroke: new ol.style.Stroke({ color: "#fff", width: 4 }) }) }),
  ];
}

/* ---------------- data ---------------- */
function bangunLayer() {
  const feats = DATA.map((f) => ({ type: "Feature", geometry: f.geometry, properties: { ...f.properties } }));
  L = Analisis.bangun(feats, CTX);
  src.pt.clear(); src.garis.clear(); src.wil.clear(); src.zona.clear();
  src.pt.addFeatures(fmt.readFeatures(L.titik));
  src.garis.addFeatures(fmt.readFeatures(L.garis));
  src.wil.addFeatures(fmt.readFeatures({ type: "FeatureCollection", features: L.wilayah.features.filter((f) => f.properties.sesuai_peta && f.properties.sumber.startsWith("Batas")) }));
  src.zona.addFeatures(fmt.readFeatures(L.zona));
}
async function muatData() {
  const g = await loadSchools();
  SUMBER = g.sumber;
  DATA = g.features;
  STATIC = g.sumber !== "Database SQLite";
  bangunLayer();
}

/* ---------------- panel kiri: filter ---------------- */
function opt(g, v, warna, ket) {
  return `<label class="opt"><input type="checkbox" data-g="${g}" data-v="${esc(v)}" checked><span class="dot" style="background:${warna};color:${warna}"></span>${esc(v)}${ket ? `<small class="note" style="margin-left:.2rem">${ket}</small>` : ""}<span class="n" data-n="${g}|${esc(v)}">0</span></label>`;
}
function bangunFilter() {
  $("#fKondBaik").innerHTML = INDIKATOR.kondisi.baik.map((v) => opt("kondisi", v, WARNA.kondisi[v])).join("");
  $("#fKondBuruk").innerHTML = INDIKATOR.kondisi.buruk.map((v) => opt("kondisi", v, WARNA.kondisi[v])).join("");
  $("#fPedBaik").innerHTML = INDIKATOR.pedestrian.baik.map((v) => opt("pedestrian", v, WARNA.pedestrian[v], "trotoar memadai")).join("");
  $("#fPedSedang").innerHTML = INDIKATOR.pedestrian.sedang.map((v) => opt("pedestrian", v, WARNA.pedestrian[v], "tidak menerus")).join("");
  $("#fPedBuruk").innerHTML = INDIKATOR.pedestrian.buruk.map((v) => opt("pedestrian", v, WARNA.pedestrian[v], "siswa jalan di badan jalan")).join("");
  $("#fKelas").innerHTML = KELAS.map((v) => opt("kelas", v, WARNA.kelas[v], v === "Tinggi" ? "skor ≥ 70" : v === "Sedang" ? "50–70" : "< 50")).join("");
  $("#lyrJenis").innerHTML = JENIS.map((v) => `<label class="opt"><input type="checkbox" data-g="jenis" data-v="${v}" checked><span class="pinmini" style="background-image:url('${Ikon.pin(v, WARNA.jenis[v])}')"></span>${v}<small class="note" style="margin-left:.2rem">${JENIS_NAMA[v]}</small><span class="n" data-n="jenis|${v}">0</span></label>`).join("");
  isiKec();
  $$("[data-g]").forEach((c) => c.addEventListener("change", () => { const s = F[c.dataset.g]; c.checked ? s.add(c.dataset.v) : s.delete(c.dataset.v); $$(`[data-g="${c.dataset.g}"][data-v="${c.dataset.v}"]`).forEach((x) => (x.checked = c.checked)); refresh(); }));
}
function isiKec() {
  const kec = [...new Set(L.titik.features.map((f) => f.properties.kecamatan))].sort(), terpilih = F.kec;
  $("#fKec").innerHTML = kec.map((k) => `<option value="${esc(k)}" ${terpilih.has(k) ? "selected" : ""}>${esc(k)} (${L.titik.features.filter((f) => f.properties.kecamatan === k).length})</option>`).join("");
}
function hitungBadge() {
  if (!L) return;
  const P = L.titik.features.map((f) => f.properties);
  $$("[data-n]").forEach((n) => { const [g, v] = n.dataset.n.split("|"); n.textContent = P.filter((p) => p[g] === v && lolos(p, g)).length; });
  const T = tampil();
  const jml = (a, g) => T.filter((p) => a.includes(p[g])).length;
  $("#tBaik").textContent = jml(INDIKATOR.kondisi.baik, "kondisi") + " sekolah";
  $("#tBuruk").textContent = jml(INDIKATOR.kondisi.buruk, "kondisi") + " sekolah";
  const baikAktif = [...F.kondisi].filter((k) => INDIKATOR.kondisi.baik.includes(k)), burukAktif = [...F.kondisi].filter((k) => INDIKATOR.kondisi.buruk.includes(k));
  const sebut = (a) => a.map((k) => `<b>${k}</b> ${T.filter((p) => p.kondisi === k).length}`).join(" · ") || "—";
  $("#ringkasFilter").innerHTML = `<b style="font-size:.95rem;color:var(--tx)">${T.length}</b> dari ${P.length} sekolah ditampilkan.<br><span style="color:var(--ok)">✔ Baik dicentang:</span> ${sebut(baikAktif)}<br><span style="color:var(--bad)">✖ Buruk dicentang:</span> ${sebut(burukAktif)}`;
  $("#nDaftar").textContent = T.length;
}

/* ---------------- panel kanan ---------------- */
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const barHtml = (lab, n, tot, warna, nilai) => `<div class="bar"><span>${esc(lab)}</span><i><s style="width:${tot ? (n / tot) * 100 : 0}%;background:${warna}"></s></i><b>${nilai ?? n}</b></div>`;
function kpi(ic, grad, lab, val, sub) { return `<div class="kpi"><span class="ic" style="background:${grad}">${Ikon.ikon(ic, 16)}</span><small>${lab}</small><b>${val}</b><br><em>${sub}</em></div>`; }
function panelRingkas() {
  const T = tampil(), N = T.length;
  if (!N) { $("#rRingkas").innerHTML = `<div class="empty"><i data-i="filter" data-s="40"></i><p>Tidak ada sekolah yang cocok dengan filter. Longgarkan filter atau tekan <b>Reset</b>.</p></div>`; Ikon.hidrasi($("#rRingkas")); return; }
  const rata = avg(T.map((p) => p.skor)), best = [...T].sort((a, b) => b.skor - a.skor), kecs = {};
  T.forEach((p) => (kecs[p.kecamatan] ||= []).push(p.skor));
  const baik = T.filter((p) => INDIKATOR.kondisi.baik.includes(p.kondisi)).length, rendah = T.filter((p) => p.kelas === "Rendah").length, tanpaTro = T.filter((p) => p.pedestrian === "Tidak Ada").length;
  const grup = (a, g, w) => a.map((v) => barHtml(v, T.filter((p) => p[g] === v).length, N, w[v])).join("");
  const item = (p, i) => `<div class="li" data-id="${p.id}"><span class="skor" style="background:${warnaKelas(p.kelas)}">${p.skor.toFixed(0)}</span><div class="t"><b>${esc(p.nama)}</b><small>${esc(p.kecamatan)} · ${p.waktu_menit} mnt</small></div></div>`;
  $("#rRingkas").innerHTML = `
  <div class="kpis">${kpi("school", "linear-gradient(135deg,#6366f1,#8b5cf6)", "Sekolah tampil", N, `dari ${L.titik.features.length} total`)}${kpi("gauge", "linear-gradient(135deg,#06b6d4,#0ea5e9)", "Rata-rata skor", rata.toFixed(1), `kelas ${Analisis.kelasDari(rata)}`)}${kpi("clock", "linear-gradient(135deg,#f59e0b,#f97316)", "Rata-rata waktu", avg(T.map((p) => p.waktu_menit)).toFixed(1) + " mnt", avg(T.map((p) => p.jarak_km)).toFixed(2) + " km rata-rata")}${kpi("road", "linear-gradient(135deg,#16a34a,#22c55e)", "Jalan kondisi baik", Math.round((baik / N) * 100) + "%", `${baik} dari ${N} sekolah`)}</div>
  <div class="sec"><h4><i data-i="info" data-s="14"></i>Ringkasan otomatis</h4><div class="hint" style="margin-top:0">Dari <b>${N}</b> sekolah yang tampil, <b>${baik}</b> memiliki jalan akses baik, <b>${tanpaTro}</b> tanpa trotoar, dan <b>${rendah}</b> berkelas aksesibilitas <b style="color:var(--bad)">Rendah</b>. ${best.length ? `Skor tertinggi: <b>${esc(best[0].nama)}</b> (${best[0].skor.toFixed(1)}).` : ""}</div></div>
  <div class="sec"><h4><i data-i="thumbup" data-s="14"></i>Indikator baik &nbsp;·&nbsp; <i data-i="thumbdown" data-s="14"></i>buruk</h4><div class="bars">${grup(KONDISI, "kondisi", WARNA.kondisi)}</div></div>
  <div class="sec"><h4><i data-i="walk" data-s="14"></i>Pedestrian</h4><div class="bars">${grup(PED, "pedestrian", WARNA.pedestrian)}</div></div>
  <div class="sec"><h4><i data-i="target" data-s="14"></i>Kelas aksesibilitas</h4><div class="bars">${grup(KELAS, "kelas", WARNA.kelas)}</div></div>
  <div class="sec"><h4><i data-i="pin" data-s="14"></i>Rata-rata skor per kecamatan</h4><div class="bars">${Object.entries(kecs).sort((a, b) => avg(b[1]) - avg(a[1])).map(([k, a]) => barHtml(k, avg(a), 100, warnaKelas(Analisis.kelasDari(avg(a))), avg(a).toFixed(0))).join("")}</div></div>
  <div class="sec"><h4><i data-i="trend" data-s="14"></i>Terbaik</h4>${best.slice(0, 3).map(item).join("")}<h4 style="margin-top:.8rem"><i data-i="alert" data-s="14"></i>Prioritas perbaikan</h4>${best.slice(-3).reverse().map(item).join("")}</div>`;
  Ikon.hidrasi($("#rRingkas"));
}
function panelLegenda() {
  const T = tampil(), tabel = { jenis: WARNA.jenis, kondisi: WARNA.kondisi, pedestrian: WARNA.pedestrian, kelas: WARNA.kelas }[mode];
  const kolom = mode === "kelas" ? "kelas" : mode;
  $("#rLegenda").innerHTML = `
  <div class="sec"><h4><i data-i="palette" data-s="14"></i>Warna ikon = ${MODE_NAMA[mode]}</h4>
   <div class="legend">${Object.entries(tabel).map(([k, c]) => `<div class="lg"><span class="sw" style="background:${c}"></span>${esc(k)}<span class="ct">${T.filter((p) => p[kolom] === k).length}</span></div>`).join("")}</div>
   <p class="note">Ganti dasar pewarnaan lewat tombol <b>Warna ikon</b> di kiri atas peta.</p></div>
  <div class="sec"><h4><i data-i="pin" data-s="14"></i>Bentuk ikon = jenis sekolah</h4><div class="legend">
   ${JENIS.map((j) => `<div class="lg"><span class="pinmini" style="background-image:url('${Ikon.pin(j, WARNA.jenis[j])}')"></span><span><b>${j}</b> <small class="note">${JENIS_NAMA[j]}</small></span><span class="ct">${T.filter((p) => p.jenis === j).length}</span></div>`).join("")}</div></div>
  <div class="sec"><h4><i data-i="route" data-s="14"></i>Garis jalur survei</h4>
   ${KONDISI.map((k) => `<div class="lgl"><span class="ln" style="border-color:${WARNA.kondisi[k]}"></span>Kondisi jalan: ${k}</div>`).join("")}
   <div class="lgl"><span class="ln" style="border-top-width:6px;border-color:#64748b"></span>Tebal = jalur utama · tipis = ruas akses</div>
   <div class="lgl"><span class="ln" style="border-top-style:dashed;border-color:#64748b"></span>Garis putus-putus = jalur survei belum tersedia (sementara lurus)</div>
   <p class="note">Garis digambar langsung di lapangan; warnanya mengikuti kondisi rata-rata sekolah yang dilalui.</p></div>
  <div class="sec"><h4><i data-i="layers" data-s="14"></i>Area (polygon)</h4>
   <div class="lgl"><span class="pg" style="border-color:#16a34a;background:#16a34a22;border-style:dashed"></span>Batas kecamatan (satu warna per kecamatan, label di tengah)</div>
   <div class="lgl"><span class="pg" style="border-color:#f59e0b;background:#f59e0b38"></span>Koridor akses sekolah (${Analisis.PARAM.koridorM} m kiri-kanan jalur), warna = kelas</div></div>
  <div class="sec"><h4><i data-i="gauge" data-s="14"></i>Cara membaca skor</h4><div class="hint">Skor 0–100 = kondisi jalan ${Analisis.PARAM.bobot.kondisi * 100}% + pedestrian ${Analisis.PARAM.bobot.pedestrian * 100}% + waktu tempuh ${Analisis.PARAM.bobot.waktu * 100}% + jarak ${Analisis.PARAM.bobot.jarak * 100}%.<br><b style="color:var(--ok)">Tinggi ≥ 70</b> · <b style="color:#b45309">Sedang 50–70</b> · <b style="color:var(--bad)">Rendah &lt; 50</b></div></div>`;
  Ikon.hidrasi($("#rLegenda"));
}
function panelData() {
  const u = L.ringkasan.umum, adaFoto = DATA.filter((f) => memoAda[f.properties.id]).length;
  const baris = (ic, jud, ket, a, b) => `<div style="margin-bottom:.9rem"><div style="display:flex;gap:.5rem;align-items:center;font-weight:700;font-size:.86rem">${Ikon.ikon(ic, 16)}${jud}<span class="badge ok" style="margin-left:auto">${a}</span></div><div class="note">${ket}</div></div>`;
  $("#rData").innerHTML = `
  <div class="sec"><h4><i data-i="database" data-s="14"></i>Sumber data</h4><div class="hint" style="margin-top:0"><b>${esc(SUMBER)}</b> · ${DATA.length} titik sekolah<br>Survei lapangan 29 Sep 2026 memakai Avenza Maps (foto, titik, dan jalur).${STATIC ? "<br>Mode statis: tambah/hapus sekolah bersifat sementara. Jalankan <code>npm start</code> agar tersimpan di database." : ""}</div></div>
  <div class="sec"><h4><i data-i="route" data-s="14"></i>Layer hasil survei</h4>
   ${baris("pin", "Point · titik sekolah", "Koordinat, jarak, waktu tempuh, kondisi jalan, pedestrian, dan foto tiap sekolah.", DATA.length + " titik")}
   ${baris("road", "Polyline · jalur survei", "Digitasi langsung di peta saat survei: " + u.segmen_mengikuti_jalan + " ruas (5 jalur utama + ruas akses), total " + u.total_panjang_jalur_km + " km. Warna = kondisi jalan sekolah yang dilalui.", u.jumlah_segmen_jalur + " ruas")}
   ${baris("layers", "Polygon · wilayah kecamatan", "Batas administratif kecamatan dari OpenStreetMap, hanya kecamatan yang memuat sekolah survei; tiap kecamatan berwarna berbeda. Sekolah dikaitkan ke kecamatan secara spasial. Bila belum terambil (butuh internet), dipakai gabungan koridor akses.", u.jumlah_wilayah + " kecamatan")}
   ${baris("target", "Polygon · koridor akses (analisis)", `Buffer ${Analisis.PARAM.koridorM} m di kiri-kanan jalur survei sejauh ${Analisis.PARAM.koridorPanjangM} m dari sekolah, diberi skor dan kelas.`, u.zona_sesuai_peta + "/" + L.zona.features.length)}</div>
  <div class="sec"><h4><i data-i="layers" data-s="14"></i>Batas kecamatan</h4>
   <div class="hint" style="margin-top:0">${jmlBatas() ? `<b style="color:var(--ok)">${jmlBatas()} kecamatan</b> berisi sekolah survei digambar dari ${Object.values(CTX.batas).filter(Boolean).length} batas yang tersimpan.` : `<b style="color:var(--bad)">Belum ada batas kecamatan.</b>${galatBatas ? "<br>Penyebab: " + esc(galatBatas) : ""}`}</div>
   <div class="acts" style="margin-top:.5rem"><button class="btn sm pri" id="bAmbil">${Ikon.ikon("zap", 14)}${ambilBatas ? "Mengambil…" : "Ambil dari OpenStreetMap"}</button><button class="btn sm" id="bImpor">${Ikon.ikon("upload", 14)}Impor GeoJSON</button></div>
   <p class="note" style="margin-top:.4rem">Tidak bisa mengambil? Ekspor batas kecamatan Pekanbaru dari ArcGIS/QGIS ke GeoJSON (kolom nama kecamatan), lalu impor di sini.</p></div>
  <div class="sec"><h4><i data-i="info" data-s="14"></i>Metode</h4><div class="hint" style="margin-top:0">Skor = ${Object.entries(Analisis.PARAM.bobot).map(([k, v]) => `${k} ${v * 100}%`).join(" + ")}. Kelas: Tinggi ≥ 70, Sedang 50–70, Rendah &lt; 50. Bobot adalah asumsi analisis dan dapat disimulasikan di Dashboard.</div></div>`;
  Ikon.hidrasi($("#rData"));
  $("#bAmbil").onclick = () => lengkapiBatas(true);
  $("#bImpor").onclick = () => { $("#batasIn").click(); };
  const sb = $("#statusbar");
  sb.innerHTML = `<span class="badge ok">${Ikon.ikon("route", 12)}Jalur survei ${u.jumlah_segmen_jalur} ruas · ${u.total_panjang_jalur_km} km</span><span class="badge ok">${Ikon.ikon("camera", 12)}Foto survei lapangan</span>${jmlBatas() ? `<span class="badge ok">${Ikon.ikon("layers", 12)}${jmlBatas()} kecamatan</span>` : `<span class="badge warn" style="cursor:pointer" id="bWarn">${Ikon.ikon("alert", 12)}Batas kecamatan belum ada · klik</span>`}`;
  const bw = $("#bWarn"); if (bw) { bw.style.pointerEvents = "auto"; bw.onclick = () => { bukaTab("kanan", "rData"); lengkapiBatas(true); }; }
}
const memoAda = {};

/* ---------------- foto sekolah ---------------- */
const memoFoto = {};
function cobaGambar(u) { return new Promise((r) => { const i = new Image(); i.onload = () => r(u); i.onerror = () => r(null); i.src = u; }); }
function cariFoto(p) {
  return (memoFoto[p.id] ||= (async () => {
    const s = Ikon.slug(p.nama), t = Date.now();
    for (const u of [`foto/${s}.jpg`, `foto/${p.id}.jpg`, `foto/${p.id}.png`, `foto/${p.id}.webp`, `foto/${s}.png`]) { const ok = await cobaGambar(u + "?v=" + (memoFoto["v" + p.id] || 0)); if (ok) return ok; }
    return null;
  })());
}
// foto nyata dari Wikimedia Commons (gratis, berlisensi terbuka); hasil disimpan di localStorage
async function fotoCommons(p) {
  const key = "fc:" + p.id + ":" + Ikon.slug(p.nama);
  try { const c = JSON.parse(localStorage.getItem(key)); if (c) return c.u ? c : null; } catch (e) {}
  const umum = new Set(["sma", "smk", "man", "negeri", "swasta", "sekolah", "menengah", "atas", "kejuruan", "pekanbaru", "kota", "riau"]);
  const kata = p.nama.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !umum.has(w));
  const wajib = [...(p.nama.match(/\d+/g) || []), ...kata.filter((w) => !/^\d+$/.test(w))];
  try {
    const q = encodeURIComponent(p.nama + " Pekanbaru");
    const r = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=${q}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=720`);
    const j = await r.json();
    const hit = Object.values((j.query && j.query.pages) || {}).find((x) => {
      const t = x.title.toLowerCase();
      return /\.(jpe?g|png|webp)$/.test(t) && t.includes("pekanbaru") && wajib.every((w) => t.includes(w)) && x.imageinfo;
    });
    const out = hit ? { u: hit.imageinfo[0].thumburl || hit.imageinfo[0].url, page: hit.imageinfo[0].descriptionurl, t: hit.title } : { u: null };
    try { localStorage.setItem(key, JSON.stringify(out)); } catch (e) {}
    return out.u ? out : null;
  } catch (e) { return null; }
}
const satelit = (c) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=${c[0] - 0.0024},${c[1] - 0.00135},${c[0] + 0.0024},${c[1] + 0.00135}&bboxSR=4326&imageSR=4326&size=640,360&format=jpg&f=image`;

/* ---------------- detail sekolah ---------------- */
const jarakKm = Analisis.jarakKm;
function indikator(p) {
  const baik = [], sedang = [], buruk = [];
  const taruh = (tingkat, ic, jud, ket) => (tingkat > 0 ? baik : tingkat === 0 ? sedang : buruk).push(`<div class="${tingkat > 0 ? "g" : tingkat === 0 ? "w" : "b"}">${Ikon.ikon(ic, 17)}<span><b>${jud}</b><small>${ket}</small></span></div>`);
  taruh(INDIKATOR.kondisi.baik.includes(p.kondisi) ? 1 : -1, "road", `Kondisi jalan: ${p.kondisi}`, KOND_INFO[p.kondisi]);
  taruh(p.pedestrian === "Ada" ? 1 : p.pedestrian === "Ada sebagian" ? 0 : -1, "walk", `Pedestrian: ${p.pedestrian}`, p.pedestrian === "Ada" ? "Trotoar tersedia di sepanjang akses." : p.pedestrian === "Ada sebagian" ? "Trotoar ada tetapi tidak menerus." : "Siswa berjalan di badan jalan.");
  taruh(p.waktu_menit <= 7 ? 1 : p.waktu_menit <= 12 ? 0 : -1, "clock", `Waktu tempuh: ${p.waktu_menit} menit`, p.waktu_menit <= 7 ? "Cepat dijangkau." : p.waktu_menit <= 12 ? "Waktu tempuh sedang." : "Perjalanan relatif lama.");
  taruh(p.jarak_km <= 1.2 ? 1 : p.jarak_km <= 2 ? 0 : -1, "route", `Jarak: ${p.jarak_km} km`, p.jarak_km <= 1.2 ? "Dekat dari titik asal survei." : p.jarak_km <= 2 ? "Jarak menengah." : "Jarak cukup jauh.");
  return { baik, sedang, buruk };
}
function detail(id) {
  const f = L.titik.features.find((x) => x.properties.id === id);
  if (!f) return;
  const p = f.properties, c = f.geometry.coordinates, ind = indikator(p), kc = L.titik.features.filter((x) => x.properties.kecamatan === p.kecamatan).map((x) => x.properties.skor), rataAll = avg(L.titik.features.map((x) => x.properties.skor));
  const dekat = L.titik.features.filter((x) => x.properties.id !== id).map((x) => ({ p: x.properties, d: jarakKm(c, x.geometry.coordinates) })).sort((a, b) => a.d - b.d).slice(0, 3);
  const slides = [
    { k: "foto", u: Ikon.ilustrasi(p) },
    { k: "sv", f: `https://www.google.com/maps?q=&layer=c&cbll=${c[1]},${c[0]}&cbp=11,0,0,0,0&output=svembed` },
    { k: "gm", f: `https://www.google.com/maps?q=${encodeURIComponent(p.nama + " Pekanbaru")}&ll=${c[1]},${c[0]}&z=17&output=embed` },
    { k: "sat", u: satelit(c) },
  ];
  const wk = warnaKelas(p.kelas);
  $("#rSekolah").innerHTML = `<div class="det">
  <div class="gal" id="gal">${slides.map((s, i) => (s.f ? `<iframe class="sl" data-src="${s.f}" data-k="${s.k}" title="${esc(p.nama)}" loading="lazy" allowfullscreen referrerpolicy="no-referrer-when-downgrade"></iframe>` : `<img src="${s.u}" alt="${esc(p.nama)} - ${s.k}" class="sl ${i ? "" : "on"}" data-k="${s.k}" onerror="this.remove();galInit()">`)).join("")}<span class="cap" id="galCap"></span><button class="nv p" aria-label="Sebelumnya">‹</button><button class="nv n" aria-label="Berikutnya">›</button><span class="dots"></span></div>
  <div class="dh"><div style="flex:1;min-width:0"><span class="badge pri">${Ikon.ikon(Ikon.GLYPH[p.jenis], 12)}${p.jenis}</span> <span class="badge" style="background:${wk}22;color:${wk}">Kelas ${p.kelas}</span><h3 style="margin-top:.45rem">${esc(p.nama)}</h3><p>${Ikon.ikon("pin", 13)} ${esc(p.alamat || p.kecamatan)}</p></div>
   <div class="ring" style="--v:${p.skor};--c:${wk}"><div style="text-align:center"><b>${p.skor.toFixed(0)}</b><small>skor</small></div></div></div>
  <div class="mt"><div><span class="mi">${Ikon.ikon("trend", 16)}</span><span><small>Peringkat</small><b>#${p.peringkat} / ${L.titik.features.length}</b></span></div><div><span class="mi">${Ikon.ikon("pin", 16)}</span><span><small>Kecamatan</small><b>${esc(p.kecamatan)}</b></span></div><div><span class="mi">${Ikon.ikon("route", 16)}</span><span><small>Jarak</small><b>${p.jarak_km} km</b></span></div><div><span class="mi">${Ikon.ikon("clock", 16)}</span><span><small>Waktu tempuh</small><b>${p.waktu_menit} menit</b></span></div><div><span class="mi">${Ikon.ikon("zap", 16)}</span><span><small>Kecepatan rata</small><b>${p.kecepatan_kmh ?? "-"} km/j</b></span></div><div><span class="mi">${Ikon.ikon("users", 16)}</span><span><small>Transportasi</small><b style="font-size:.8rem">${esc(p.transportasi || "-")}</b></span></div></div>
  <div class="sec"><h4>${Ikon.ikon("thumbup", 14)}Indikator baik</h4><div class="ind">${ind.baik.join("") || '<div class="w"><span><small>Tidak ada indikator baik.</small></span></div>'}</div>
   ${ind.sedang.length ? `<h4>${Ikon.ikon("alert", 14)}Perlu perhatian</h4><div class="ind">${ind.sedang.join("")}</div>` : ""}
   <h4>${Ikon.ikon("thumbdown", 14)}Indikator buruk</h4><div class="ind">${ind.buruk.join("") || '<div class="g"><span><small>Tidak ada indikator buruk 🎉</small></span></div>'}</div></div>
  <div class="sec"><h4>${Ikon.ikon("chart", 14)}Perbandingan skor</h4><div class="cmp">
   <div class="r"><span>Sekolah ini</span><i><s style="width:${p.skor}%;background:${wk}"></s></i><b>${p.skor.toFixed(0)}</b></div>
   <div class="r"><span>Rata ${esc(p.kecamatan).slice(0, 12)}</span><i><s style="width:${avg(kc)}%;background:#6366f1"></s></i><b>${avg(kc).toFixed(0)}</b></div>
   <div class="r"><span>Rata semua</span><i><s style="width:${rataAll}%;background:#06b6d4"></s></i><b>${rataAll.toFixed(0)}</b></div></div></div>
  ${p.keterangan ? `<div class="sec"><h4>${Ikon.ikon("info", 14)}Catatan survei</h4><div class="hint" style="margin-top:0">${esc(p.keterangan)}</div></div>` : ""}
  <div class="sec"><h4>${Ikon.ikon("nav", 14)}Sekolah terdekat</h4>${dekat.map((x) => `<div class="li" data-id="${x.p.id}"><span class="skor" style="background:${warnaKelas(x.p.kelas)}">${x.p.skor.toFixed(0)}</span><div class="t"><b>${esc(x.p.nama)}</b><small>${x.d.toFixed(2)} km dari sini (garis lurus)</small></div></div>`).join("")}</div>
  <div class="acts"><button class="btn sm" id="dZoom">${Ikon.ikon("locate", 14)}Zoom</button><button class="btn sm" id="dFoto">${Ikon.ikon("camera", 14)}Unggah foto</button><button class="btn sm" id="dGoogle">${Ikon.ikon("image", 14)}Foto Google</button><button class="btn sm" id="dGimg">${Ikon.ikon("search", 14)}Cari gambar</button><button class="btn sm pri" id="dArah">${Ikon.ikon("nav", 14)}Petunjuk arah</button><button class="btn sm" id="dGmaps">${Ikon.ikon("map", 14)}Google Maps</button><button class="btn sm bad" id="dHapus">${Ikon.ikon("trash", 14)}Hapus</button></div></div>`;
  galInit();
  cariFoto(p).then(async (u) => {
    if (sel !== id) return;
    const im = $("#gal img[data-k=foto]"); if (!im) return;
    if (u) { im.src = u; im.dataset.asli = 1; capSet(); return; }
    const c = await fotoCommons(p);
    if (c && sel === id && $("#gal img[data-k=foto]")) { im.src = c.u; im.dataset.asli = 1; im.dataset.sumber = "Wikimedia Commons"; capSet(); return; }
    // tidak ada foto: pindahkan ilustrasi ke slide terakhir, tampilkan Street View Google lebih dulu
    const g = $("#gal"); if (!g || sel !== id) return;
    g.appendChild(im); $$(".sl", g).forEach((x) => x.classList.remove("on")); $(".sl", g).classList.add("on"); galInit();
  });
  $("#dZoom").onclick = () => zoomKe(c, 17);
  $("#dFoto").onclick = () => { $("#fotoIn").dataset.id = id; $("#fotoIn").click(); };
  $("#dArah").onclick = () => petunjukKeSekolah(p, c);
  $("#dGimg").onclick = () => window.open("https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(p.nama + " Pekanbaru"), "_blank", "noopener");
  $("#dGoogle").onclick = async () => {
    if (STATIC) return toast("Fitur ini butuh server: jalankan npm start");
    toast("Mengambil foto dari Google Maps…");
    const r = await fetch(`/api/schools/${id}/foto-google`, { method: "POST" }), j = await r.json().catch(() => ({}));
    if (!r.ok) return toast(j.error || "Gagal mengambil foto Google");
    delete memoFoto[id]; memoFoto["v" + id] = Date.now(); detail(id); daftar(); toast("Foto Google tersimpan di folder foto/");
  };
  $("#dGmaps").onclick = () => window.open(`https://www.google.com/maps/dir/?api=1&destination=${c[1]},${c[0]}&travelmode=driving`, "_blank", "noopener");
  $("#dHapus").onclick = () => confirm(`Hapus "${p.nama}" dari data?`) && hapusSekolah(id);
}
function capSet() {
  const g = $("#gal"); if (!g) return; const on = $(".sl.on", g) || $(".sl", g); if (!on) return;
  const k = on.dataset.k;
  $("#galCap").innerHTML = Ikon.ikon("image", 13) + (k === "sat" ? "Citra satelit lokasi" : k === "sv" ? "Street View · Google" : k === "gm" ? "Google Maps · foto &amp; ulasan" : on.dataset.asli ? (on.dataset.sumber ? "Foto · " + on.dataset.sumber : "Foto survei lapangan") : "Ilustrasi · belum ada foto survei");
}
window.galInit = function () {
  const g = $("#gal"); if (!g) return;
  const im = $$(".sl", g); let i = Math.max(0, im.findIndex((x) => x.classList.contains("on")));
  const dots = $(".dots", g); dots.innerHTML = im.map((_, k) => `<button aria-label="Slide ${k + 1}"></button>`).join("");
  const set = (n) => { i = (n + im.length) % im.length; im.forEach((x, k) => { x.classList.toggle("on", k === i); if (k === i && x.dataset.src && !x.src) x.src = x.dataset.src; }); $$("button", dots).forEach((b, k) => b.classList.toggle("on", k === i)); capSet(); };
  $$("button", dots).forEach((b, k) => (b.onclick = () => set(k)));
  $(".nv.p", g).onclick = () => set(i - 1); $(".nv.n", g).onclick = () => set(i + 1);
  set(Math.min(i, im.length - 1));
  g.style.display = im.length ? "" : "none";
};

/* ---------------- daftar ---------------- */
function daftar() {
  const q = $("#qList").value.trim().toLowerCase(), u = $("#urut").value;
  let T = tampil().filter((p) => !q || (p.nama + " " + p.kecamatan + " " + p.jenis).toLowerCase().includes(q));
  T.sort((a, b) => (u === "skor" ? b.skor - a.skor : u === "skorA" ? a.skor - b.skor : u === "waktu" ? a.waktu_menit - b.waktu_menit : a.nama.localeCompare(b.nama)));
  $("#daftar").innerHTML = T.map((p) => `<div class="li ${sel === p.id ? "on" : ""}" data-id="${p.id}"><img alt="" src="${Ikon.ilustrasi(p)}" data-id="${p.id}"><div class="t"><b>${esc(p.nama)}</b><small>${p.jenis} · ${esc(p.kecamatan)} · ${p.waktu_menit} mnt</small></div><span class="skor" style="background:${warnaKelas(p.kelas)}">${p.skor.toFixed(0)}</span></div>`).join("") || `<div class="empty">Tidak ada hasil.</div>`;
  $$("#daftar img").forEach((im) => { const p = L.titik.features.find((f) => f.properties.id === +im.dataset.id).properties; cariFoto(p).then((u) => u && (im.src = u)); });
}

/* ---------------- refresh ---------------- */
function refresh() {
  _idl = idLolos();
  hitungBadge();
  [lay.pt, lay.garis, lay.zona, lay.wil].forEach((l) => l.changed());
  panelRingkas(); panelLegenda(); panelData(); daftar();
  if (sel != null && !L.titik.features.some((f) => f.properties.id === sel)) sel = null;
}
function zoomKe(c, z) { map.getView().animate({ center: ol.proj.fromLonLat(c), zoom: Math.max(z, map.getView().getZoom()), duration: 700 }); }
function pilih(id, zoom = true) {
  const f = L.titik.features.find((x) => x.properties.id === id);
  if (!f) return;
  sel = id; lay.pt.changed();
  if (zoom) zoomKe(f.geometry.coordinates, 15.5);
  detail(id); bukaTab("kanan", "rSekolah"); daftar();
  if (innerWidth <= 1100) $("#kanan").classList.add("open");
}
function bukaTab(sisi, pane) {
  $$(`#t${sisi} .tab`).forEach((t) => t.classList.toggle("on", t.dataset.p === pane));
  $$(`#${sisi} .pane`).forEach((p) => p.classList.toggle("on", p.id === pane));
}
$$(".tabs").forEach((t) => $$(".tab", t).forEach((b) => (b.onclick = () => bukaTab(t.id.slice(1), b.dataset.p))));
document.addEventListener("click", (e) => { const li = e.target.closest(".li[data-id]"); if (li) pilih(+li.dataset.id); });

/* ---------------- interaksi peta ---------------- */
map.on("singleclick", (e) => {
  if (tambah) { tambah = false; $("#addbar").classList.remove("on"); map.getTargetElement().style.cursor = ""; const [lon, lat] = ol.proj.toLonLat(e.coordinate); bukaForm(lon, lat); return; }
  if (pilihAsal) { const cb = pilihAsal; pilihAsal = null; map.getTargetElement().style.cursor = ""; return cb(ol.proj.toLonLat(e.coordinate)); }
  const f = map.forEachFeatureAtPixel(e.pixel, (x, l) => (l === lay.pt ? x : null), { hitTolerance: 6 });
  if (f && _idl.has(f.get("id"))) return pilih(f.get("id"), false);
  const g = map.forEachFeatureAtPixel(e.pixel, (x, l) => (l === lay.garis ? x : null), { hitTolerance: 7 });
  if (g) return infoGaris(g.getProperties());
  const w = map.forEachFeatureAtPixel(e.pixel, (x, l) => (l === lay.wil ? x : null));
  if (w) infoKec(w.getProperties());
});
map.on("pointermove", (e) => {
  if (e.dragging || tambah) return;
  const f = map.forEachFeatureAtPixel(e.pixel, (x, l) => (l === lay.pt ? x : null), { hitTolerance: 6 });
  const tip = $("#tip");
  map.getTargetElement().style.cursor = f ? "pointer" : "";
  if (f && _idl.has(f.get("id"))) { tip.style.display = "block"; tip.style.left = e.pixel[0] + "px"; tip.style.top = e.pixel[1] + "px"; tip.textContent = `${f.get("nama")} · skor ${f.get("skor").toFixed(0)}`; } else tip.style.display = "none";
});
map.getView().on("change:resolution", () => $("#lbl").checked && lay.pt.changed());
$("#zi").onclick = () => map.getView().animate({ zoom: map.getView().getZoom() + 1, duration: 250 });
$("#zo").onclick = () => map.getView().animate({ zoom: map.getView().getZoom() - 1, duration: 250 });
$("#gps").onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => { zoomKe([p.coords.longitude, p.coords.latitude], 15); tandai([p.coords.longitude, p.coords.latitude], "Lokasi Anda"); }, () => toast("Lokasi tidak dapat diakses")) : toast("Browser tidak mendukung lokasi");
$$("[name=base]").forEach((r) => (r.onchange = () => Object.entries(dasar).forEach(([k, l]) => l.setVisible(k === r.value))));
$("#lJalur").onchange = (e) => lay.garis.setVisible(e.target.checked);
$("#lWil").onchange = (e) => lay.wil.setVisible(e.target.checked);
$("#lZona").onchange = (e) => lay.zona.setVisible(e.target.checked);
$("#lbl").onchange = () => lay.pt.changed();
$$(".modebar button").forEach((b) => (b.onclick = () => { mode = b.dataset.m; $$(".modebar button").forEach((x) => x.classList.toggle("on", x === b)); lay.pt.changed(); panelLegenda(); }));
$("#fKec").onchange = (e) => { F.kec = new Set([...e.target.selectedOptions].map((o) => o.value)); refresh(); };
$("#fWaktu").oninput = (e) => { F.waktu = +e.target.value; $("#wLabel").textContent = F.waktu; refresh(); };
$("#fJarak").oninput = (e) => { F.jarak = +e.target.value; $("#jLabel").textContent = F.jarak.toFixed(2).replace(/0$/, ""); refresh(); };
$("#reset").onclick = () => { F.jenis = new Set(JENIS); F.kondisi = new Set(KONDISI); F.pedestrian = new Set(PED); F.kelas = new Set(KELAS); F.kec = new Set(); F.waktu = 20; F.jarak = 3.5; $$("[data-g]").forEach((c) => (c.checked = true)); $("#fKec").selectedIndex = -1; $("#fWaktu").value = 20; $("#fJarak").value = 3.5; $("#wLabel").textContent = 20; $("#jLabel").textContent = 3.5; refresh(); };
$("#fit").onclick = () => { const e = src.pt.getExtent(); map.getView().fit(e, { padding: [70, 60, 60, 60], duration: 700, maxZoom: 14 }); };
$("#tema").onclick = () => { const t = document.documentElement.dataset.tema === "gelap" ? "terang" : "gelap"; setTema(t); temaIkon(); };
const temaIkon = () => ($("#tema").innerHTML = Ikon.ikon(document.documentElement.dataset.tema === "gelap" ? "sun" : "moon"));
temaIkon();
const geser = () => setTimeout(() => map.updateSize(), 330);
$("#tL").onclick = () => { $("#app").classList.toggle("noL"); geser(); };
$("#tR").onclick = () => { $("#app").classList.toggle("noR"); geser(); };
$("#mL").onclick = () => { $("#kiri").classList.toggle("open"); $("#kanan").classList.remove("open"); };
$("#mR").onclick = () => { $("#kanan").classList.toggle("open"); $("#kiri").classList.remove("open"); };

/* ---------------- pencarian ---------------- */
let cj = "", aktif = -1, nomTimer, nomSeq = 0;
const sres = $("#sres"), qi = $("#q");
const hl = (t, q) => { const s = esc(t); if (!q) return s; const ts = q.split(/\s+/).filter(Boolean).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); return s.replace(new RegExp("(" + ts.join("|") + ")", "ig"), "<mark>$1</mark>"); };
function cariLokal(q) {
  const ts = q.toLowerCase().split(/\s+/).filter(Boolean);
  return L.titik.features.map((f) => f.properties).filter((p) => !cj || p.jenis === cj).map((p) => {
    const h = (p.nama + " " + p.kecamatan + " " + p.alamat + " " + p.jenis).toLowerCase();
    if (!ts.every((t) => h.includes(t))) return null;
    return { p, s: ts.reduce((a, t) => a + (p.nama.toLowerCase().includes(t) ? 3 : 1) + (p.nama.toLowerCase().startsWith(t) ? 2 : 0), 0) };
  }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 8).map((x) => x.p);
}
function tampilHasil(q, tempat, memuat) {
  const lokal = q && cj !== "_lokasi" ? cariLokal(q) : [];
  let h = "";
  if (cj !== "_lokasi") h += `<div class="sg">Sekolah (${lokal.length})</div>` + (lokal.map((p) => `<div class="si" data-s="${p.id}"><span class="pm" style="background-image:url('${Ikon.pin(p.jenis, WARNA.jenis[p.jenis])}')"></span><span><b>${hl(p.nama, q)}</b><small>${p.jenis} · ${hl(p.kecamatan, q)} · skor ${p.skor.toFixed(0)}</small></span></div>`).join("") || `<div class="sempty">Tidak ada sekolah yang cocok</div>`);
  if (!cj || cj === "_lokasi") h += `<div class="sg">Lokasi di peta</div>` + (memuat ? `<div class="sempty">Mencari lokasi…</div>` : tempat && tempat.length ? tempat.map((t, i) => `<div class="si" data-t="${i}"><span class="pl">${Ikon.ikon("pin", 15)}</span><span><b>${hl(t.display_name.split(",")[0], q)}</b><small>${esc(t.display_name.split(",").slice(1, 4).join(","))}</small></span></div>`).join("") : `<div class="sempty">${tempat ? "Lokasi tidak ditemukan" : "Perlu internet untuk mencari lokasi"}</div>`);
  sres.innerHTML = h; sres.classList.add("on"); aktif = -1; sres._t = tempat || [];
}
qi.addEventListener("input", () => {
  const q = qi.value.trim(); $("#sbar").classList.toggle("has", !!q);
  clearTimeout(nomTimer);
  if (!q) { sres.classList.remove("on"); return; }
  const lok = !cj || cj === "_lokasi";
  tampilHasil(q, null, lok && q.length > 2);
  if (lok && q.length > 2) nomTimer = setTimeout(async () => {
    const my = ++nomSeq;
    try { const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=id&viewbox=101.30,0.65,101.60,0.38&bounded=1&q=${encodeURIComponent(q)}`); const j = await r.json(); if (my === nomSeq) tampilHasil(q, j, false); } catch (e) { if (my === nomSeq) tampilHasil(q, null, false); }
  }, 600);
});
qi.addEventListener("keydown", (e) => {
  const it = $$(".si", sres);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); aktif = (aktif + (e.key === "ArrowDown" ? 1 : -1) + it.length) % it.length; it.forEach((x, i) => x.classList.toggle("act", i === aktif)); it[aktif]?.scrollIntoView({ block: "nearest" }); }
  else if (e.key === "Enter") { (it[aktif] || it[0])?.click(); }
  else if (e.key === "Escape") { sres.classList.remove("on"); qi.blur(); }
});
sres.addEventListener("click", (e) => {
  const s = e.target.closest("[data-s]"), t = e.target.closest("[data-t]");
  if (s) { restore(+s.dataset.s); }
  else if (t) { const x = sres._t[+t.dataset.t], c = [+x.lon, +x.lat]; zoomKe(c, 16); tandai(c, x.display_name.split(",")[0]); }
  sres.classList.remove("on");
});
function restore(id) { F.jenis = new Set(JENIS); $$('[data-g="jenis"]').forEach((c) => (c.checked = true)); const p = L.titik.features.find((f) => f.properties.id === id).properties; if (!lolos(p)) $("#reset").click(); pilih(id); }
document.addEventListener("click", (e) => { if (!e.target.closest(".searchbox")) sres.classList.remove("on"); });
$("#qclr").onclick = () => { qi.value = ""; $("#sbar").classList.remove("has"); sres.classList.remove("on"); src.cari.clear(); };
$$("#schips .chip").forEach((c) => (c.onclick = () => { $$("#schips .chip").forEach((x) => x.classList.toggle("on", x === c)); cj = c.dataset.j; qi.dispatchEvent(new Event("input")); qi.focus(); }));
function tandai(c, nama) { src.cari.clear(); const f = new ol.Feature({ geometry: new ol.geom.Point(ol.proj.fromLonLat(c)), nama }); src.cari.addFeature(f); }
$("#qList").oninput = daftar; $("#urut").onchange = daftar;

/* ---------------- tambah / hapus / foto ---------------- */
$("#add").onclick = () => { tambah = true; $("#addbar").classList.add("on"); map.getTargetElement().style.cursor = "crosshair"; toast("Klik lokasi sekolah pada peta"); if (innerWidth <= 1100) $("#kiri").classList.remove("open"); };
async function bukaForm(lon, lat) {
  const f = $("#form"); f.reset(); f.lon.value = lon.toFixed(6); f.lat.value = lat.toFixed(6); $("#modal").classList.add("on");
  try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`); const j = await r.json(); if (j.display_name && !f.alamat.value) f.alamat.value = j.display_name; } catch (e) {}
}
$("#cancel").onclick = () => $("#modal").classList.remove("on");
$("#fFoto").onchange = (e) => { const f = e.target.files[0], bx = $("#fPrev"); if (!f) return (bx.style.display = "none"); if (!/^image\//.test(f.type)) { e.target.value = ""; return toast("Pilih berkas gambar"); } $("img", bx).src = URL.createObjectURL(f); bx.style.display = "block"; };
// kecilkan foto (maks 1280 px, JPEG) sebelum diunggah
function kecilkan(file) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); c.toBlob((b) => res(b || file), "image/jpeg", 0.85); };
    im.onerror = () => res(file);
    im.src = URL.createObjectURL(file);
  });
}
$("#form").onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target), foto = fd.get("foto"); fd.delete("foto");
  const b = Object.fromEntries(fd);
  let ok = false, nid = null;
  if (!STATIC) {
    const r = await fetch("/api/schools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
    if (!r.ok) return toast((await r.json()).error || "Gagal menyimpan");
    const baru = await r.json(); nid = baru.properties.id; ok = true;
    if (foto && foto.size) { const blob = await kecilkan(foto); const up = await fetch(`/api/schools/${nid}/foto`, { method: "POST", headers: { "Content-Type": blob.type || "image/jpeg" }, body: blob }); if (!up.ok) toast("Sekolah tersimpan, tetapi foto gagal diunggah"); }
    await muatData();
  } else {
    const id = Math.max(-1, ...DATA.map((f) => f.properties.id)) + 1;
    DATA.push({ type: "Feature", geometry: { type: "Point", coordinates: [+b.lon, +b.lat] }, properties: { id, nama: b.nama, alamat: b.alamat, jenis: b.jenis, kondisi: b.kondisi, jarak_km: +b.jarak_km, pedestrian: b.pedestrian, transportasi: b.transportasi, waktu_menit: +b.waktu_menit, keterangan: b.keterangan } });
    nid = id; bangunLayer(); ok = true;
    if (foto && foto.size) memoFoto[id] = Promise.resolve(URL.createObjectURL(foto));
  }
  if (ok) { $("#modal").classList.remove("on"); $("#fPrev").style.display = "none"; refresh(); pilih(nid); toast(STATIC ? "Sekolah ditambahkan (sementara — jalankan npm start agar tersimpan)" : "Sekolah tersimpan di database");  }
};
window.hapusSekolah = async function (id) {
  if (!STATIC) { const r = await fetch("/api/schools/" + id, { method: "DELETE" }); if (!r.ok) return toast("Gagal menghapus"); await muatData(); }
  else { DATA = DATA.filter((f) => f.properties.id !== id); bangunLayer(); }
  sel = null; $("#rSekolah").innerHTML = `<div class="empty"><i data-i="school" data-s="40"></i><p>Sekolah dihapus. Pilih sekolah lain untuk melihat informasi.</p></div>`; Ikon.hidrasi($("#rSekolah")); bukaTab("kanan", "rRingkas");
  refresh(); toast("Sekolah dihapus"); 
};
$("#batasIn").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) imporBatas(f); };
$("#fotoIn").onchange = async (e) => {
  const file = e.target.files[0], id = +e.target.dataset.id; e.target.value = ""; if (!file) return;
  if (STATIC) { memoFoto[id] = Promise.resolve(URL.createObjectURL(file)); detail(id); daftar(); return toast("Foto hanya tampil sementara (mode statis). Jalankan npm start atau taruh berkas di folder foto/."); }
  const r = await fetch(`/api/schools/${id}/foto`, { method: "POST", headers: { "Content-Type": file.type }, body: file });
  if (!r.ok) return toast("Gagal mengunggah foto");
  delete memoFoto[id]; memoFoto["v" + id] = Date.now(); detail(id); daftar(); toast("Foto tersimpan di folder foto/");
};

/* ---------------- unduh ---------------- */
$$("[data-dl]").forEach((b) => (b.onclick = () => {
  const k = b.dataset.dl, simpan = (n, d, t) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([d], { type: t })); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const nama = { titik: "01-titik.geojson", garis: "02-polyline.geojson", wilayah: "03-polygon.geojson", zona: "04-analisis.geojson", ringkasan: "04-analisis.json" };
  const isi = { titik: L.titik, garis: L.garis, wilayah: L.wilayah, zona: L.zona, ringkasan: L.ringkasan };
  if (k === "zip") simpan("data-hasil-survei.zip", MiniZip.buat(Object.keys(nama).map((x) => ({ name: nama[x], data: JSON.stringify(isi[x], null, 1) }))), "application/zip");
  else simpan(nama[k], JSON.stringify(isi[k], null, 1), "application/json");
}));


/* ---------------- petunjuk arah (ala ArcGIS Directions) ---------------- */
const MOD = { left: "kiri", right: "kanan", "slight left": "serong kiri", "slight right": "serong kanan", "sharp left": "tajam ke kiri", "sharp right": "tajam ke kanan", uturn: "putar balik", straight: "lurus" };
const ROT = { straight: 0, "slight right": 45, right: 90, "sharp right": 135, uturn: 180, "sharp left": -135, left: -90, "slight left": -45 };
function langkahTeks(s, i, n) {
  const mv = s.maneuver || {}, nm = s.name ? ` ke ${s.name}` : "", via = s.name ? ` melalui ${s.name}` : "", md = MOD[mv.modifier] || "";
  switch (mv.type) {
    case "depart": return `Mulai${s.name ? " di " + s.name : ""}${md && md !== "lurus" ? ", menuju " + md : ""}`;
    case "arrive": return "Tiba di tujuan" + (mv.modifier === "left" ? ", di sebelah kiri" : mv.modifier === "right" ? ", di sebelah kanan" : "");
    case "roundabout": case "rotary": case "roundabout turn": return `Masuk bundaran${mv.exit ? ", ambil jalan keluar ke-" + mv.exit : ""}${nm}`;
    case "end of road": return `Di ujung jalan, belok ${md}${nm}`;
    case "fork": return `Di percabangan, ambil jalur ${md}${nm}`;
    case "merge": return `Bergabung ke arah ${md}${nm}`;
    case "on ramp": case "off ramp": return `Ambil jalur ${md}${nm}`;
    case "new name": case "continue": return `Lanjut ${md === "lurus" || !md ? "lurus" : "ke " + md}${via}`;
    default: return md === "lurus" || !md ? `Lurus${via}` : `Belok ${md}${nm}`;
  }
}
const fJarak = (m) => (m < 1000 ? Math.round(m / 5) * 5 + " m" : (m / 1000).toFixed(1).replace(".", ",") + " km");
const fMenit = (d) => (d < 60 ? "< 1 mnt" : Math.round(d / 60) + " mnt");
const panah = (mod) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(${mod === "uturn" ? 180 : ROT[mod] ?? 0}deg)"><line x1="12" y1="20" x2="12" y2="5"/><polyline points="6 11 12 5 18 11"/></svg>`;
function panelArahKosong(extra = "") {
  $("#rArah").innerHTML = `<div class="dir">${extra}<div class="empty"><i data-i="nav" data-s="40"></i><p>Pilih sekolah, lalu tekan <b>Petunjuk arah</b>. Atau klik sebuah <b>jalur survei</b> di peta untuk melihat petunjuk belok demi belok.</p></div></div>`;
  Ikon.hidrasi($("#rArah"));
}
function bersihRute() { src.rute.clear(); RUTE = null; panelArahKosong(); }
function gambarRute(r, awal, akhir, judul) {
  src.rute.clear();
  const ln = new ol.Feature({ geometry: new ol.geom.LineString(r.garis.map((c) => ol.proj.fromLonLat(c))), t: "garis" });
  const a = new ol.Feature({ geometry: new ol.geom.Point(ol.proj.fromLonLat(awal)), no: 1, t: "titik" }), b = new ol.Feature({ geometry: new ol.geom.Point(ol.proj.fromLonLat(akhir)), no: 2, t: "titik" });
  src.rute.addFeatures([ln, a, b]);
  map.getView().fit(ln.getGeometry().getExtent(), { padding: [90, 70, 80, 70], duration: 700, maxZoom: 17 });
  RUTE = r;
  const n = r.langkah.length;
  $("#rArah").innerHTML = `<div class="dir"><h3>${Ikon.ikon("route", 18)}${esc(judul)}</h3><div class="sum"><b>${fJarak(r.jarak)}</b> · sekitar <b>${fMenit(r.durasi)}</b> berkendara</div>
   <div class="stp m1"><span class="ar">1</span><span><b>Titik awal</b></span></div>
   ${r.langkah.map((s, i) => `<div class="stp"><span class="ar">${s.maneuver.type === "arrive" ? Ikon.ikon("pin", 22) : panah(s.maneuver.modifier)}</span><span><b>${esc(langkahTeks(s, i, n))}</b><small>${s.maneuver.type === "arrive" ? "" : fJarak(s.distance) + " · " + fMenit(s.duration)}</small></span></div>`).join("")}
   <div class="stp m2"><span class="ar">2</span><span><b>${esc(tujuan || "Tujuan")}</b></span></div>
   <div class="acts"><button class="btn sm" id="rHapus">${Ikon.ikon("x", 14)}Hapus rute</button></div><p class="note" style="margin-top:.6rem">Rute dihitung OSRM dari jaringan jalan OpenStreetMap.</p></div>`;
  $("#rHapus").onclick = bersihRute;
  bukaTab("kanan", "rArah");
}
async function hitungRute(titik, judul) {
  toast("Menghitung rute…");
  const r = await Geo.rute(titik);
  if (!r) return toast("Layanan rute tidak terjangkau. Periksa internet lalu coba lagi.");
  gambarRute(r, titik[0], titik[titik.length - 1], judul);
}
function petunjukKeSekolah(p, c) {
  tujuan = p.nama;
  panelArahKosong(`<h3>${Ikon.ikon("nav", 18)}Ke ${esc(p.nama)}</h3><div class="sum">Tentukan titik awal perjalanan</div><div class="acts" style="margin:0 0 1rem"><button class="btn sm pri" id="aGps">${Ikon.ikon("locate", 14)}Dari lokasi saya</button><button class="btn sm" id="aPeta">${Ikon.ikon("pin", 14)}Pilih di peta</button></div>`);
  bukaTab("kanan", "rArah");
  if (innerWidth <= 1100) $("#kanan").classList.add("open");
  $("#aGps").onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition((g) => hitungRute([[g.coords.longitude, g.coords.latitude], c], "Rute ke " + p.nama), () => toast("Lokasi tidak dapat diakses")) : toast("Browser tidak mendukung lokasi");
  $("#aPeta").onclick = () => { toast("Klik titik awal pada peta"); map.getTargetElement().style.cursor = "crosshair"; pilihAsal = (ll) => hitungRute([ll, c], "Rute ke " + p.nama); };
}
function infoGaris(g) {
  src.rute.getFeatures().filter((f) => f.get("t") === "sorot").forEach((f) => src.rute.removeFeature(f));
  const f = src.garis.getFeatures().find((x) => x.get("id") === g.id);
  if (f) src.rute.addFeature(new ol.Feature({ geometry: f.getGeometry().clone(), t: "sorot" }));
  $("#rArah").innerHTML = `<div class="dir"><h3>${Ikon.ikon("road", 18)}${esc(g.nama)}</h3><div class="sum"><span class="badge pri">${esc(g.tipe)}</span> <span class="badge" style="background:${WARNA.kondisi[g.kondisi]}22;color:${WARNA.kondisi[g.kondisi]}">${esc(g.kondisi)}</span></div>
   <div class="mt"><div><span class="mi">${Ikon.ikon("route", 16)}</span><span><small>Panjang</small><b>${g.panjang_km} km</b></span></div><div><span class="mi">${Ikon.ikon("pin", 16)}</span><span><small>Kecamatan</small><b>${esc(g.kecamatan)}</b></span></div></div>
   <div class="hint" style="margin-top:0"><b>Sekolah yang dilalui:</b><br>${esc(g.sekolah_dilalui)}</div>
   <p class="note">Garis ini hasil digitasi langsung di lapangan (Avenza Maps). Tekan tombol di bawah untuk membuat petunjuk belok demi belok.</p>
   <div class="acts"><button class="btn sm pri" id="gArah">${Ikon.ikon("nav", 14)}Buat petunjuk arah</button></div></div>`;
  bukaTab("kanan", "rArah");
  $("#gArah").onclick = () => {
    const co = f.getGeometry().getCoordinates().map((c) => ol.proj.toLonLat(c)), k = Math.max(1, Math.ceil(co.length / 18));
    const w = co.filter((_, i) => i % k === 0); if (w[w.length - 1] !== co[co.length - 1]) w.push(co[co.length - 1]);
    tujuan = "Akhir " + g.nama; hitungRute(w, g.nama);
  };
}
function infoKec(k) {
  $("#rArah").innerHTML = `<div class="dir"><h3>${Ikon.ikon("layers", 18)}Kecamatan ${esc(k.kecamatan)}</h3><div class="mt"><div><span class="mi">${Ikon.ikon("school", 16)}</span><span><small>Sekolah disurvei</small><b>${k.jumlah_sekolah}</b></span></div><div><span class="mi">${Ikon.ikon("gauge", 16)}</span><span><small>Rata-rata skor</small><b>${k.rata_skor == null ? "-" : k.rata_skor.toFixed(1) + " · " + k.kelas}</b></span></div><div><span class="mi">${Ikon.ikon("clock", 16)}</span><span><small>Rata-rata waktu</small><b>${k.rata_waktu_menit == null ? "-" : k.rata_waktu_menit.toFixed(1) + " mnt"}</b></span></div><div><span class="mi">${Ikon.ikon("map", 16)}</span><span><small>Luas</small><b>${k.luas_km2 == null ? "-" : k.luas_km2.toFixed(1) + " km²"}</b></span></div></div><p class="note">${esc(k.sumber)}</p></div>`;
  bukaTab("kanan", "rArah");
}

/* ---------------- batas administratif kecamatan (Nominatim) ---------------- */
let ambilBatas = false, galatBatas = "";
const jmlBatas = () => src.wil.getFeatures().length;
async function lengkapiBatas(paksa) {
  if (ambilBatas || (!paksa && Object.values(CTX.batas).filter(Boolean).length >= 8)) return;
  ambilBatas = true; galatBatas = "";
  const sb = $("#statusbar");
  try {
    sb.innerHTML = `<span class="badge pri">${Ikon.ikon("zap", 12)}Mengambil batas kecamatan (Overpass)…</span>`;
    let op = await Geo.batasOverpass((e) => (galatBatas = e));
    if (!op) {
      const nama = [...new Set([...Geo.KECAMATAN, ...L.titik.features.map((f) => f.properties.kecamatan_alamat || f.properties.kecamatan)])].filter((k) => k && k !== "Tidak diketahui");
      const c = { batas: {} };
      await Geo.lengkapiBatas(nama, c, (p) => { sb.innerHTML = `<span class="badge pri">${Ikon.ikon("zap", 12)}Mencoba Nominatim ${p.selesai + p.gagal}/${p.total}</span>`; }, null);
      if (Object.values(c.batas).some(Boolean)) op = c.batas;
    }
    if (op) { CTX.batas = op; await saveCache({ ...CTX, replace: true }); }
  } catch (e) { console.error(e); }
  ambilBatas = false; bangunLayer(); isiKec(); refresh();
  if (!jmlBatas()) toast("Batas kecamatan belum terambil" + (galatBatas ? " (" + galatBatas + ")" : "") + ". Gunakan Impor GeoJSON di tab Data.");
}
async function imporBatas(file) {
  try {
    const out = Geo.dariGeoJSON(JSON.parse(await file.text()));
    if (!Object.keys(out).length) return toast("Tidak ada poligon kecamatan pada berkas ini");
    CTX.batas = out; await saveCache({ ...CTX, replace: true }); bangunLayer(); isiKec(); refresh();
    toast(`${Object.keys(out).length} kecamatan diimpor; ${jmlBatas()} berisi sekolah survei`);
  } catch (e) { toast("Berkas bukan GeoJSON yang valid"); }
}

/* ---------------- start ---------------- */
(async function () {
  try {
    CTX.garis = await loadGaris();
    CTX.batas = (await loadCache()).batas;
    await muatData();
    bangunFilter(); refresh();
    map.getView().fit(src.pt.getExtent(), { padding: [70, 60, 60, 60], maxZoom: 13 });
    $("#load").classList.add("done");
    const h = /id=(\d+)/.exec(location.hash);
    if (h) setTimeout(() => pilih(+h[1]), 400);
    setTimeout(() => lengkapiBatas(false), 1200);
  } catch (e) { $("#load").innerHTML = `<div style="max-width:380px"><b style="color:var(--bad)">Gagal memuat data</b><p>${esc(e.message)}</p></div>`; }
})();
