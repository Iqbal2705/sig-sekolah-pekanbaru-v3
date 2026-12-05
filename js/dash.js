/* global Chart, Analisis, Ikon, WARNA, INDIKATOR, loadSchools, loadCache, loadCache, $, $$, esc, setTema */
Ikon.hidrasi();
$$("[data-logo]").forEach((e) => (e.outerHTML = Ikon.logo(38)));
const KONDISI = ["Baik", "Sedikit Baik", "Sedikit Buruk", "Buruk"], PED = ["Ada", "Ada sebagian", "Tidak Ada"], KELAS = ["Tinggi", "Sedang", "Rendah"], JENIS = ["SMA", "SMK", "MAN"];
const BOBOT0 = { ...Analisis.PARAM.bobot };
const NAMA_B = { kondisi: "Kondisi jalan", pedestrian: "Pedestrian", waktu: "Waktu tempuh", jarak: "Jarak" };
let CTX = { batas: {} }, ROWS = [], flt = { jenis: "", kec: "" }, urut = ["skor", -1], charts = [], first = true, DATA = [];
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const temaIkon = () => ($("#tema").innerHTML = Ikon.ikon(document.documentElement.dataset.tema === "gelap" ? "sun" : "moon"));
temaIkon();
$("#tema").onclick = () => { setTema(document.documentElement.dataset.tema === "gelap" ? "terang" : "gelap"); temaIkon(); render(); };

function hitung() {
  const feats = DATA.map((f) => ({ type: "Feature", geometry: f.geometry, properties: { ...f.properties } }));
  Analisis.perkaya(feats, CTX);
  ROWS = feats.map((f) => f.properties);
}
const subset = () => ROWS.filter((p) => (!flt.jenis || p.jenis === flt.jenis) && (!flt.kec || p.kecamatan === flt.kec));
const kelasWarna = (k) => WARNA.kelas[k];
function nilaiKomp(p) {
  const A = Analisis.PARAM;
  return { kondisi: A.nilaiKondisi[p.kondisi] ?? 0, pedestrian: A.nilaiPedestrian[p.pedestrian] ?? 0, waktu: 100 * (1 - Math.min(p.waktu_menit, A.waktuMaks) / A.waktuMaks), jarak: 100 * (1 - Math.min(p.jarak_km, A.jarakMaks) / A.jarakMaks) };
}
window.fb = (im, id) => { im.onerror = null; im.src = Ikon.ilustrasi(ROWS.find((r) => r.id === id)); };
function kosong() { charts.forEach((c) => c.destroy()); charts = []; }
function chart(id, cfg) {
  const c = new Chart($(id), cfg); charts.push(c); return c;
}

function render() {
  const S = subset(), N = S.length;
  kosong();
  Chart.defaults.font.family = "'Plus Jakarta Sans',system-ui,sans-serif"; Chart.defaults.color = css("--mut"); Chart.defaults.borderColor = css("--line");
  Chart.defaults.animation = first ? { duration: 900 } : { duration: 250 }; first = false;
  Chart.defaults.plugins.legend.labels.usePointStyle = true; Chart.defaults.plugins.legend.labels.boxWidth = 8;
  const baik = S.filter((p) => INDIKATOR.kondisi.baik.includes(p.kondisi)).length, tanpa = S.filter((p) => p.pedestrian === "Tidak Ada").length, rendah = S.filter((p) => p.kelas === "Rendah").length;
  const rata = avg(S.map((p) => p.skor));
  const K = [["school", "linear-gradient(135deg,#6366f1,#8b5cf6)", "Sekolah", N, "titik survei"], ["gauge", "linear-gradient(135deg,#06b6d4,#0ea5e9)", "Rata-rata skor", rata.toFixed(1), "kelas " + Analisis.kelasDari(rata)], ["clock", "linear-gradient(135deg,#f59e0b,#f97316)", "Waktu tempuh", avg(S.map((p) => p.waktu_menit)).toFixed(1) + " mnt", avg(S.map((p) => p.jarak_km)).toFixed(2) + " km rata-rata"], ["thumbup", "linear-gradient(135deg,#16a34a,#22c55e)", "Jalan kondisi baik", N ? Math.round((baik / N) * 100) + "%" : "-", baik + " sekolah"], ["walk", "linear-gradient(135deg,#ef4444,#f97316)", "Tanpa trotoar", N ? Math.round((tanpa / N) * 100) + "%" : "-", tanpa + " sekolah"], ["alert", "linear-gradient(135deg,#dc2626,#be123c)", "Kelas Rendah", rendah, "prioritas perbaikan"]];
  $("#kpi").innerHTML = K.map(([i, g, l, v, s]) => `<div class="kc"><div class="ic" style="background:${g}">${Ikon.ikon(i, 20)}</div><small>${l}</small><b>${v}</b><em>${s}</em></div>`).join("");
  const hitungK = (a, g) => a.map((v) => S.filter((p) => p[g] === v).length);
  chart("#cJenis", { type: "doughnut", data: { labels: JENIS, datasets: [{ data: hitungK(JENIS, "jenis"), backgroundColor: JENIS.map((j) => WARNA.jenis[j]), borderColor: css("--panel"), borderWidth: 3, hoverOffset: 8 }] }, options: { maintainAspectRatio: false, cutout: "66%", plugins: { legend: { position: "bottom" } } } });
  chart("#cKond", { type: "bar", data: { labels: KONDISI, datasets: [{ data: hitungK(KONDISI, "kondisi"), backgroundColor: KONDISI.map((k) => WARNA.kondisi[k]), borderRadius: 8, maxBarThickness: 46 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: css("--line") } }, x: { grid: { display: false } } } } });
  chart("#cKelas", { type: "polarArea", data: { labels: KELAS, datasets: [{ data: hitungK(KELAS, "kelas"), backgroundColor: KELAS.map((k) => WARNA.kelas[k] + "cc"), borderColor: css("--panel"), borderWidth: 2 }] }, options: { maintainAspectRatio: false, scales: { r: { ticks: { display: false }, grid: { color: css("--line") } } }, plugins: { legend: { position: "bottom" } } } });
  chart("#cScatter", { type: "scatter", data: { datasets: KELAS.map((k) => ({ label: "Kelas " + k, data: S.filter((p) => p.kelas === k).map((p) => ({ x: p.jarak_km, y: p.waktu_menit, p })), backgroundColor: WARNA.kelas[k] + "cc", borderColor: "#fff", borderWidth: 1.5, pointRadius: 8, pointHoverRadius: 11 })) }, options: { maintainAspectRatio: false, onClick: (e, el, ch) => { if (el.length) location.href = "peta.html#id=" + ch.data.datasets[el[0].datasetIndex].data[el[0].index].p.id; }, onHover: (e, el) => (e.native.target.style.cursor = el.length ? "pointer" : ""), scales: { x: { title: { display: true, text: "Jarak (km)" }, grid: { color: css("--line") } }, y: { title: { display: true, text: "Waktu tempuh (menit)" }, grid: { color: css("--line") } } }, plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { label: (c) => `${c.raw.p.nama}: ${c.raw.x} km · ${c.raw.y} mnt · skor ${c.raw.p.skor.toFixed(0)}` } } } } });
  const kec = {}; S.forEach((p) => (kec[p.kecamatan] ||= []).push(p.skor));
  const ke = Object.entries(kec).map(([k, a]) => [k, avg(a), a.length]).sort((a, b) => b[1] - a[1]);
  chart("#cKec", { type: "bar", data: { labels: ke.map((x) => `${x[0]} (${x[2]})`), datasets: [{ data: ke.map((x) => +x[1].toFixed(1)), backgroundColor: ke.map((x) => kelasWarna(Analisis.kelasDari(x[1]))), borderRadius: 8 }] }, options: { indexAxis: "y", maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { min: 0, max: 100, grid: { color: css("--line") } }, y: { grid: { display: false } } } } });
  const kompGrup = (js) => { const a = S.filter((p) => !js || p.jenis === js).map(nilaiKomp); return Object.keys(NAMA_B).map((k) => avg(a.map((x) => x[k]))); };
  chart("#cRadar", { type: "radar", data: { labels: Object.values(NAMA_B), datasets: JENIS.filter((j) => S.some((p) => p.jenis === j)).map((j) => ({ label: j, data: kompGrup(j), borderColor: WARNA.jenis[j], backgroundColor: WARNA.jenis[j] + "33", pointBackgroundColor: WARNA.jenis[j], borderWidth: 2 })) }, options: { maintainAspectRatio: false, scales: { r: { min: 0, max: 100, ticks: { display: false }, grid: { color: css("--line") }, angleLines: { color: css("--line") } } }, plugins: { legend: { position: "bottom" } } } });
  // heatmap
  const mx = Math.max(1, ...PED.flatMap((pd) => KONDISI.map((k) => S.filter((p) => p.pedestrian === pd && p.kondisi === k).length)));
  $("#heat").innerHTML = `<div class="heat"><div class="h"><span></span>${KONDISI.map((k) => `<span class="hd">${k}</span>`).join("")}</div>${PED.map((pd) => `<div class="h"><span class="hd" style="text-align:left">${pd}</span>${KONDISI.map((k) => { const n = S.filter((p) => p.pedestrian === pd && p.kondisi === k).length; return `<span class="c" title="${pd} + ${k}: ${n} sekolah" style="background:color-mix(in srgb,#6366f1 ${n ? 18 + (n / mx) * 82 : 6}%,var(--panel2));${n ? "" : "color:var(--mut)"}">${n}</span>`; }).join("")}</div>`).join("")}</div><p class="note" style="margin-top:.7rem">Pojok kanan-bawah = jalan buruk <b>dan</b> tanpa trotoar: kombinasi paling kritis.</p>`;
  // top/bottom
  const urutS = [...S].sort((a, b) => b.skor - a.skor);
  const li = (p) => `<a class="li" href="peta.html#id=${p.id}"><img alt="" loading="lazy" src="foto/${p.id}.jpg" onerror="fb(this,${p.id})"><div class="t"><b>${esc(p.nama)}</b><small>${p.jenis} · ${esc(p.kecamatan)} · ${p.waktu_menit} mnt · ${p.jarak_km} km</small></div><span class="skor" style="background:${kelasWarna(p.kelas)}">${p.skor.toFixed(0)}</span></a>`;
  $("#best").innerHTML = urutS.slice(0, 5).map(li).join("") || "<div class=empty>Tidak ada data</div>";
  $("#worst").innerHTML = urutS.slice(-5).reverse().map(li).join("") || "<div class=empty>Tidak ada data</div>";
  tabel(S);
}
function tabel(S) {
  const kol = [["nama", "Sekolah"], ["jenis", "Jenis"], ["kecamatan", "Kecamatan"], ["kondisi", "Kondisi jalan"], ["pedestrian", "Pedestrian"], ["waktu_menit", "Waktu"], ["jarak_km", "Jarak"], ["skor", "Skor"], ["peringkat", "Peringkat"]];
  $("#tbl thead").innerHTML = "<tr>" + kol.map(([k, t]) => `<th data-k="${k}">${t}${urut[0] === k ? (urut[1] > 0 ? " ▲" : " ▼") : ""}</th>`).join("") + "</tr>";
  const [k, d] = urut, R = [...S].sort((a, b) => (typeof a[k] === "string" ? a[k].localeCompare(b[k]) : a[k] - b[k]) * d);
  $("#tbl tbody").innerHTML = R.map((p) => `<tr class="r" data-id="${p.id}"><td><div class="nm"><img alt="" loading="lazy" src="foto/${p.id}.jpg" onerror="fb(this,${p.id})"><span><b>${esc(p.nama)}</b></span></div></td><td><span class="tag" style="background:${WARNA.jenis[p.jenis]}22;color:${WARNA.jenis[p.jenis]}">${p.jenis}</span></td><td>${esc(p.kecamatan)}</td><td><span class="tag" style="background:${WARNA.kondisi[p.kondisi]}22;color:${WARNA.kondisi[p.kondisi]}">${p.kondisi}</span></td><td><span class="tag" style="background:${WARNA.pedestrian[p.pedestrian]}22;color:${WARNA.pedestrian[p.pedestrian]}">${p.pedestrian}</span></td><td>${p.waktu_menit} mnt</td><td>${p.jarak_km} km</td><td><div class="mb"><i><s style="width:${p.skor}%;background:${kelasWarna(p.kelas)}"></s></i><b>${p.skor.toFixed(0)}</b></div></td><td>#${p.peringkat}</td></tr>`).join("");
  $$("#tbl th").forEach((th) => (th.onclick = () => { urut = urut[0] === th.dataset.k ? [urut[0], -urut[1]] : [th.dataset.k, th.dataset.k === "nama" || th.dataset.k === "peringkat" ? 1 : -1]; tabel(subset()); }));
  $$("#tbl tr.r").forEach((tr) => (tr.onclick = () => (location.href = "peta.html#id=" + tr.dataset.id)));
}
function bobotUI() {
  $("#wts").innerHTML = Object.keys(NAMA_B).map((k) => `<div class="w"><span>${NAMA_B[k]}</span><input type="range" min="0" max="100" value="${Math.round(Analisis.PARAM.bobot[k] * 100)}" data-w="${k}"><b>${Math.round(Analisis.PARAM.bobot[k] * 100)}%</b></div>`).join("");
  $$("[data-w]").forEach((r) => (r.oninput = () => {
    const nilai = {}; $$("[data-w]").forEach((x) => (nilai[x.dataset.w] = +x.value));
    const tot = Object.values(nilai).reduce((a, b) => a + b, 0) || 1;
    Object.keys(nilai).forEach((k) => (Analisis.PARAM.bobot[k] = nilai[k] / tot));
    $$("[data-w]").forEach((x) => (x.nextElementSibling.textContent = Math.round((nilai[x.dataset.w] / tot) * 100) + "%"));
    hitung(); render();
  }));
}
$("#wReset").onclick = () => { Object.assign(Analisis.PARAM.bobot, BOBOT0); bobotUI(); hitung(); render(); };
$$("#dJenis .chip").forEach((c) => (c.onclick = () => { $$("#dJenis .chip").forEach((x) => x.classList.toggle("on", x === c)); flt.jenis = c.dataset.j; render(); }));
$("#dKec").onchange = (e) => { flt.kec = e.target.value; render(); };
$("#dCsv").onclick = () => {
  const S = subset(), kol = ["peringkat", "id", "nama", "jenis", "kecamatan", "kondisi", "pedestrian", "jarak_km", "waktu_menit", "skor", "kelas"];
  const csv = [kol.join(","), ...S.sort((a, b) => a.peringkat - b.peringkat).map((p) => kol.map((k) => `"${String(p[k]).replace(/"/g, '""')}"`).join(","))].join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })); a.download = "sekolah-pekanbaru.csv"; a.click();
};
(async function () {
  const g = await loadSchools(); DATA = g.features;
  try { CTX.batas = (await loadCache()).batas || {}; } catch (e) {}
  hitung();
  $("#dKec").innerHTML += [...new Set(ROWS.map((p) => p.kecamatan))].sort().map((k) => `<option>${esc(k)}</option>`).join("");
  bobotUI(); render();
})();
