// Ikon (gaya garis, 24x24), logo, penanda peta berbentuk pin, dan ilustrasi sekolah.
(function (root) {
  const P = {
    map: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    mosque: '<path d="M5 20v-7a7 7 0 0 1 14 0v7"/><path d="M3 20h18"/><path d="M12 2v4"/><path d="M10 20v-4a2 2 0 0 1 4 0v4"/>',
    school: '<path d="M3 21h18"/><path d="M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6"/><path d="M12 9.5v.01"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    pie: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
    route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    walk: '<circle cx="13" cy="4" r="1.5"/><path d="M7 21l3-6 2.5 2V21"/><path d="M10 15l1-5 3 2 3 1"/><path d="M11 10l-3 1"/>',
    road: '<path d="M4 22 8 2"/><path d="M20 22 16 2"/><path d="M12 6v2"/><path d="M12 12v2"/><path d="M12 18v2"/>',
    gauge: '<path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    nav: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    thumbup: '<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>',
    thumbdown: '<path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3z"/><path d="M17 2h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    palette: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.67 1.5-1.5 0-.4-.15-.76-.4-1.04-.23-.27-.37-.62-.37-1 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9z"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    trend: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
    arrow: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="15" y1="3" x2="15" y2="21"/>',
    panell: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  };
  const ikon = (n, s = 18, w = 2) =>
    `<svg class="ik" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
  const hidrasi = (el = document) =>
    el.querySelectorAll("i[data-i]").forEach((i) => {
      i.outerHTML = ikon(i.dataset.i, +i.dataset.s || 18, i.dataset.w || 2);
    });

  const logo = (s = 36) => `<svg class="logo" width="${s}" height="${s}" viewBox="0 0 48 48" aria-label="Logo SIG Sekolah Pekanbaru">
  <defs><linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#06b6d4"/><stop offset=".55" stop-color="#6366f1"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient>
  <linearGradient id="lg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e0e7ff"/></linearGradient></defs>
  <rect width="48" height="48" rx="13" fill="url(#lg1)"/>
  <path d="M-2 34c9-3 14 4 24 1s15-9 28-5v20H-2z" fill="#fff" opacity=".13"/>
  <path d="M6 38c8-1 10-8 18-8s10 5 18 4" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1 4.6"/>
  <path d="M24 5.5c-6.4 0-11.5 5-11.5 11.2 0 8 11.5 19.8 11.5 19.8S35.5 24.7 35.5 16.7C35.5 10.5 30.4 5.5 24 5.5z" fill="url(#lg2)"/>
  <path d="M24 10.2 17.4 13.6 24 17l6.6-3.4z" fill="#4f46e5"/><path d="M19.6 16v3.2c2.4 2 6.4 2 8.8 0V16l-4.4 2.2z" fill="#6366f1"/><path d="M31 14.3v4" stroke="#4f46e5" stroke-width="1.3" stroke-linecap="round"/>
  </svg>`;

  // --- penanda peta: pin berwarna + glyph per jenis (SMA=topi wisuda, SMK=kunci pas, MAN=masjid)
  const GLYPH = { SMA: "cap", SMK: "wrench", MAN: "mosque" };
  const cachePin = {};
  function pin(jenis, warna, opsi = {}) {
    const k = jenis + warna + (opsi.cincin ? "c" : "");
    if (cachePin[k]) return cachePin[k];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="56" viewBox="0 0 44 56">
<defs><filter id="s" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0f172a" flood-opacity=".38"/></filter></defs>
<g filter="url(#s)"><path d="M22 52S5 33 5 20a17 17 0 0 1 34 0c0 13-17 32-17 32z" fill="${warna}" stroke="#fff" stroke-width="2.6"/></g>
<circle cx="22" cy="20" r="11.5" fill="#fff"/>
<g transform="translate(14.5 12.5) scale(.625)" fill="none" stroke="${warna}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${P[GLYPH[jenis] || "school"]}</g></svg>`;
    return (cachePin[k] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
  }

  // --- ilustrasi sekolah (dipakai bila foto survei belum ada)
  function ilustrasi(p) {
    const w = { SMA: ["#3b82f6", "#1d4ed8"], SMK: ["#fb923c", "#c2410c"], MAN: ["#22c55e", "#15803d"] }[p.jenis] || ["#64748b", "#334155"];
    const nama = String(p.nama || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const atap =
      p.jenis === "MAN"
        ? `<path d="M138 78a42 42 0 0 1 84 0z" fill="${w[1]}"/><rect x="178" y="26" width="4" height="14" fill="${w[1]}"/><path d="M180 20a5 5 0 1 0 4 8 4 4 0 1 1-4-8z" fill="#fde68a"/>`
        : `<path d="M110 80 180 42 250 80z" fill="${w[1]}"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 200"><defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#e0f2fe"/></linearGradient></defs>
<rect width="360" height="200" fill="url(#sk)"/><circle cx="305" cy="40" r="20" fill="#fde68a" opacity=".9"/>
<ellipse cx="70" cy="46" rx="30" ry="9" fill="#fff" opacity=".8"/><ellipse cx="92" cy="40" rx="20" ry="8" fill="#fff" opacity=".8"/>
<rect y="150" width="360" height="50" fill="#86c785"/><rect y="168" width="360" height="32" fill="#475569"/><rect x="0" y="182" width="360" height="3" fill="#e2e8f0" opacity=".6" stroke-dasharray="14 10"/>
${atap}<rect x="120" y="80" width="120" height="72" fill="${w[0]}"/><rect x="120" y="80" width="120" height="6" fill="${w[1]}" opacity=".5"/>
${[0, 1, 2, 3].map((i) => `<rect x="${130 + i * 27}" y="94" width="17" height="20" rx="2" fill="#e0f2fe"/>`).join("")}
<rect x="166" y="120" width="28" height="32" rx="3" fill="${w[1]}"/><rect x="170" y="124" width="20" height="28" fill="#bae6fd" opacity=".7"/>
<rect x="60" y="106" width="64" height="46" fill="${w[0]}" opacity=".85"/><rect x="236" y="106" width="64" height="46" fill="${w[0]}" opacity=".85"/>
${[0, 1].map((i) => `<rect x="${70 + i * 28}" y="116" width="16" height="16" rx="2" fill="#e0f2fe"/><rect x="${246 + i * 28}" y="116" width="16" height="16" rx="2" fill="#e0f2fe"/>`).join("")}
<rect x="40" y="108" width="3" height="44" fill="#64748b"/><path d="M43 109h22l-5 6 5 6H43z" fill="#ef4444"/>
<circle cx="322" cy="128" r="18" fill="#4ade80"/><rect x="320" y="140" width="4" height="14" fill="#92400e"/><circle cx="20" cy="136" r="14" fill="#22c55e"/><rect x="18" y="146" width="4" height="8" fill="#92400e"/>
<rect x="100" y="156" width="160" height="22" rx="6" fill="#0f172a" opacity=".72"/><text x="180" y="171" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${nama.length > 30 ? 9.5 : 11.5}" font-weight="700" fill="#fff">${nama}</text></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  const slug = (s) =>
    String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  root.Ikon = { ikon, hidrasi, logo, pin, ilustrasi, slug, GLYPH };
})(this);
