(() => {
  // PENGUMUMAN NIKAH -> PUNAKAWAN (cepat, dari halaman SIMKAH mana saja)
  // Cara pakai: login SIMKAH, di halaman apa saja tekan F12, tempel skrip ini di Console, tekan Enter.
  // Skrip langsung membaca semua pernikahan dari hari ini ke depan (yang sudah lewat tidak ikut).
  // Setelah selesai, klik tombol hijau untuk mengirim hasilnya ke Punakawan, lalu periksa dan tekan Simpan di sana.
  // Tidak ada password atau token yang disimpan di skrip ini.
  const PUNAKAWAN = "https://kuawuluhan.vercel.app";
  const BASE = "https://simkah4.kemenag.go.id/be7b63f4-2a68-4023-a236-221dc5982aad?no_daftar=";   // PDF pemeriksaan catin
  const DAFTAR = "/1058eb15-c387-4bb0-900f-95b11d578e56";                                         // daftar pendaftaran (sumber tabel)
  const SIMPAN_EXCEL = false;   // true = selain dikirim, Excelnya ikut diunduh sebagai cadangan
  if (window.__punakawanN9) { window.__punakawanN9.remove(); window.__punakawanN9 = null; }
  const log = (...a) => console.log("[Pengumuman]", ...a);
  const jeda = ms => new Promise(r => setTimeout(r, ms));
  const dua = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
  const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const tglPendek = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? `${+m[3]} ${BLN[+m[2] - 1]}` : "?"; };

  // token pengaman halaman (CSRF)
  let tokenTangkap = "";
  const setAsli = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) { try { if (/^x-csrf-token$/i.test(k) && v) tokenTangkap = v; } catch (e) {} return setAsli.call(this, k, v); };
  const ambilToken = () =>
    (document.querySelector('meta[name="csrf-token"]') || {}).content ||
    (document.querySelector('input[name="_token"]') || {}).value || tokenTangkap || "";

  // ---------- tampilan ----------
  const kotak = document.createElement("div");
  kotak.style.cssText = "position:fixed;top:16px;right:16px;z-index:2147483647;width:330px;background:#fff;color:#14281d;border:2px solid #0f5132;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.35);font:14px system-ui,sans-serif;padding:14px";
  const judul = document.createElement("div");
  judul.style.cssText = "display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:15px;margin-bottom:4px";
  judul.innerHTML = "<span>Pengumuman nikah ke Punakawan</span>";
  const tutup = document.createElement("button");
  tutup.textContent = "✕"; tutup.style.cssText = "border:0;background:none;font-size:18px;cursor:pointer;color:#555";
  tutup.onclick = () => { kotak.remove(); window.__punakawanN9 = null; };
  judul.appendChild(tutup);
  const ket = document.createElement("div");
  ket.style.cssText = "font-size:12.5px;color:#4a5d52;margin-bottom:10px";
  ket.textContent = "Mengambil semua pernikahan dari hari ini ke depan.";
  const status = document.createElement("div");
  status.style.cssText = "margin-top:10px;font-size:13px;min-height:18px;font-weight:600;word-break:break-word";
  const bar = document.createElement("div");
  bar.style.cssText = "height:6px;border-radius:3px;background:#dfe9e3;margin-top:6px;overflow:hidden;display:none";
  const isiBar = document.createElement("div");
  isiBar.style.cssText = "height:100%;width:0;background:#0f5132;transition:width .3s";
  bar.appendChild(isiBar);
  const aksi = document.createElement("div");
  kotak.append(judul, ket, status, bar, aksi);
  document.body.appendChild(kotak);
  window.__punakawanN9 = kotak;
  const tulis = (t, galat) => { status.textContent = t; status.style.color = galat ? "#b3261e" : "#0f5132"; };
  const kemajuan = p => { bar.style.display = p == null ? "none" : "block"; isiBar.style.width = Math.round((p || 0) * 100) + "%"; };
  const ulangi = () => {
    const tb = document.createElement("button");
    tb.textContent = "Coba lagi";
    tb.style.cssText = "width:100%;margin-top:10px;padding:11px;border:1.5px solid #0f5132;border-radius:12px;background:#eef5f0;color:#0f5132;font:700 14px system-ui,sans-serif;cursor:pointer";
    tb.onclick = () => jalankan();
    aksi.innerHTML = ""; aksi.appendChild(tb);
  };

  // ---------- daftar pendaftaran dari SIMKAH ----------
  async function mintaDaftar(skip, take, dari, sampai) {
    const token = ambilToken();
    if (!token) throw new Error("Token halaman tidak ditemukan. Muat ulang halaman SIMKAH (F5), lalu jalankan skrip lagi.");
    const badan = new URLSearchParams({ skip, take, no_daftar: "", no_akta: "", no_porforasi: "", nik_suami: "", nik_istri: "", nama_suami: "", nama_istri: "", tgl_dari: dari, tgl_sampai: sampai, f_id_provinsi: "", f_id_kabkot: "", f_id_kecamatan: "", f_id_kua: "" }).toString();
    const r = await fetch(DAFTAR, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "Accept": "application/json, text/javascript, */*; q=0.01", "X-CSRF-TOKEN": token, "X-Requested-With": "XMLHttpRequest" },
      body: badan,
    });
    if (!r.ok) throw new Error("SIMKAH menjawab " + r.status + " saat meminta daftar. Muat ulang halaman SIMKAH (F5), lalu coba lagi.");
    let j; try { j = await r.json(); } catch (e) { throw new Error("Balasan daftar dari SIMKAH tidak terbaca. Muat ulang halaman SIMKAH (F5), lalu coba lagi."); }
    if (!j || !Array.isArray(j.items)) throw new Error("Balasan daftar dari SIMKAH tidak sesuai harapan.");
    return { total: Number(j.totalCount) || 0, items: j.items };
  }
  // Tanggal akad di dalam [dari, sampai]. Saringan tanggal dari server dicoba dulu (lebih cepat); bila tidak dipercaya,
  // seluruh daftar dibaca per halaman dan disaring di sini. Hasil akhir selalu disaring ulang di sini.
  async function ambilDaftar(dari, sampai) {
    const dalam = it => it.tgl_akad && it.tgl_akad >= dari && it.tgl_akad <= sampai && !Number(it.is_delete);
    const tarik = async (d, s, tulisan) => {
      const semua = []; let skip = 0, total = Infinity;
      while (skip < total) {
        const h = await mintaDaftar(skip, 100, d, s);
        total = h.total; semua.push(...h.items);
        tulis(tulisan(semua.length, total));
        if (h.items.length < 100 || !h.items.length) break;
        skip += 100;
      }
      return semua;
    };
    // 1) saringan dari server, format tanggal dicoba berurutan
    const tgl = (fmt, s) => { const [y, m, d] = s.split("-"); return fmt === 0 ? s : fmt === 1 ? `${d}-${m}-${y}` : `${d}/${m}/${y}`; };
    try {
      const dasar = (await mintaDaftar(0, 1, "", "")).total;
      for (let fmt = 0; fmt < 3; fmt++) {
        const h = await mintaDaftar(0, 100, tgl(fmt, dari), tgl(fmt, sampai));
        if (h.total && h.total < dasar && h.items.every(it => it.tgl_akad >= dari && it.tgl_akad <= sampai)) {
          log("saringan tanggal server dipakai, format", ["YYYY-MM-DD", "DD-MM-YYYY", "DD/MM/YYYY"][fmt], "jumlah", h.total);
          const semua = h.total > 100 ? await tarik(tgl(fmt, dari), tgl(fmt, sampai), (n, t) => `Membaca daftar… ${n} dari ${t}`) : h.items;
          return semua.filter(dalam);
        }
        if (h.total === 0 && fmt === 2) break;
      }
    } catch (e) { log("saringan server tidak dipakai:", e.message); }
    // 2) cadangan: baca semua lalu saring di sini
    log("membaca seluruh daftar lalu menyaring di sini");
    return (await tarik("", "", (n, t) => `Membaca daftar… ${n} dari ${t}`)).filter(dalam);
  }

  // ---------- pembaca PDF (tidak berubah dari skrip sebelumnya) ----------
  const muat = src => new Promise((ok, err) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok;
    s.onerror = () => err(new Error("Gagal memuat " + src));
    document.head.appendChild(s);
  });
  const CDN = "https://cdnjs.cloudflare.com/ajax/libs/";
  async function siapkanPdf() {
    if (!window.pdfjsLib) await muat(CDN + "pdf.js/3.11.174/pdf.min.js");
    if (SIMPAN_EXCEL && !window.XLSX) await muat(CDN + "xlsx/0.18.5/xlsx.full.min.js");
    if (!window.__pdfWorker) {
      const wsrc = await (await fetch(CDN + "pdf.js/3.11.174/pdf.worker.min.js")).text();
      window.__pdfWorker = URL.createObjectURL(new Blob([wsrc], { type: "text/javascript" }));
    }
    pdfjsLib.GlobalWorkerOptions.workerSrc = window.__pdfWorker;
  }

  // Susunan form: label di kiri, ": isian" di kanan. Isian dua baris mengapit labelnya,
  // jadi tiap isian dipasangkan dengan label yang posisinya paling dekat dengan TENGAH isian.
  function urai(halaman) {
    const hasil = {}, tingkat = [];
    let bagian = "", nomor = "";
    for (const items of halaman) {
      const isi = items.filter(i => i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], s: i.str }));
      const hitung = {};
      isi.filter(i => /^\s*:/.test(i.s)).forEach(i => { const k = Math.round(i.x); hitung[k] = (hitung[k] || 0) + 1; });
      const titik = Object.keys(hitung).sort((a, b) => hitung[b] - hitung[a])[0];
      const batas = titik ? Number(titik) - 3 : Infinity;
      const jadiBaris = daftarItem => {
        const rows = [];
        for (const it of daftarItem) {
          let r = rows.find(r => Math.abs(r.y - it.y) < 3);
          if (!r) rows.push(r = { y: it.y, items: [] });
          r.items.push(it);
        }
        rows.sort((a, b) => b.y - a.y);
        return rows.map(r => ({ y: r.y, s: r.items.sort((a, b) => a.x - b.x).map(i => i.s).join(" ").replace(/\s+/g, " ").trim() }));
      };
      const n = jadiBaris(isi).map(b => b.s).join("\n").match(/Nomor\s*:\s*(NP\d+)/);
      if (n && !nomor) nomor = n[1];

      const label = jadiBaris(isi.filter(i => i.x < batas));
      const kelompok = [];
      for (const b of jadiBaris(isi.filter(i => i.x >= batas))) {
        const akhir = kelompok[kelompok.length - 1];
        if (b.s.startsWith(":")) kelompok.push({ atas: b.y, bawah: b.y, s: b.s.slice(1).trim() });
        else if (akhir && akhir.bawah - b.y < 18 && !label.some(l => Math.abs(l.y - b.y) < 3)) { akhir.bawah = b.y; akhir.s = (akhir.s + " " + b.s).trim(); }
      }
      for (const k of kelompok) {
        const tengah = (k.atas + k.bawah) / 2;
        const l = label.reduce((a, b) => !a || Math.abs(b.y - tengah) < Math.abs(a.y - tengah) ? b : a, null);
        if (l && Math.abs(l.y - tengah) < 10) l.isian = k.s;
      }

      for (const l of label) {
        const j = l.s.match(/^(VIII|VII|VI|V|IV|III|II|I)\.\s*(.*)$/);
        if (j) { bagian = j[1]; tingkat.length = 0; continue; }
        if (!bagian) continue;
        const m = l.s.match(/^(\d{1,2}\.|[a-z]\.|\d\)|[a-z]\))\s*(.*)$/);
        const nama = (m ? m[2] : l.s).replace(/\s*:\s*$/, "").trim();
        if (m) {
          const lv = /^\d+\.$/.test(m[1]) ? 0 : /^[a-z]\.$/.test(m[1]) ? 1 : /^\d\)$/.test(m[1]) ? 2 : 3;
          tingkat.length = lv; tingkat[lv] = nama;
        }
        if (l.isian === undefined) continue;
        const dasar = bagian + " | " + (m ? tingkat : [...tingkat, nama]).filter(Boolean).join(" > ");
        let kunci = dasar;
        for (let i = 2; kunci in hasil; i++) kunci = dasar + " " + i;
        hasil[kunci] = l.isian;
      }
    }
    return { nomor, hasil };
  }

  async function ambilPdf(no) {
    const res = await fetch(BASE + no, { credentials: "include" });
    const tipe = res.headers.get("content-type") || "";
    if (!res.ok || !tipe.includes("pdf")) throw new Error(res.status + " " + tipe);
    const pdf = await pdfjsLib.getDocument({ data: await res.arrayBuffer(), isEvalSupported: false }).promise;
    const halaman = [];
    for (let p = 1; p <= pdf.numPages; p++) halaman.push((await (await pdf.getPage(p)).getTextContent()).items);
    return halaman;
  }

  // kolom pilihan: [kelompok, judul, bagian, pola label]
  const catin = (grup, b) => [
    ["Nama", /^Nama Lengkap$/], ["Tempat, Tanggal Lahir", /^Tanggal Lahir$/], ["Pekerjaan", /^Pekerjaan$/],
    ["Pendidikan", /^Pendidikan/], ["Alamat", /^Alamat Tempat/], ["Status Perkawinan", /^Status Perkawinan$/],
    ["Nama Ayah", /Ayah Kandung > Nama/], ["Nama Ibu", /Ibu Kandung > Nama/],
  ].map(([judul, pola]) => [grup, judul, b, pola]);
  const KOLOM = [
    ["Rencana Akad", "Hari / Tanggal", "I", /^Hari/], ["Rencana Akad", "Waktu", "I", /^Waktu$/], ["Rencana Akad", "Tempat", "I", /^Tempat$/],
    ...catin("Calon Suami", "II"), ...catin("Calon Istri", "III"),
    ["Wali Nikah", "Nama", "IV", /^Nama Lengkap$/], ["Wali Nikah", "Hubungan", "IV", /^Hubungan Wali$/],
    ["Wali Nikah", "Tempat, Tanggal Lahir", "IV", /^Tempat dan Tanggal Lahir$/], ["Wali Nikah", "Pekerjaan", "IV", /^Pekerjaan$/],
    ["Wali Nikah", "Alamat", "IV", /^Alamat/], ["Mas Kawin", "Mas Kawin", "VI", /^Berupa/],
  ];
  const cari = (o, bagian, pola) => {
    const k = Object.keys(o).find(k => k.startsWith(bagian + " | ") && pola.test(k.slice(bagian.length + 3)));
    return k ? o[k] : "";
  };

  // ---------- kirim ke Punakawan ----------
  function tombolKirim(baris, jumlah, gagal) {
    aksi.innerHTML = "";
    const tb = document.createElement("button");
    tb.textContent = `Kirim ${jumlah} pasangan ke Punakawan`;
    tb.style.cssText = "width:100%;margin-top:10px;padding:13px;border:0;border-radius:12px;background:#0f5132;color:#fff;font:700 15px system-ui,sans-serif;cursor:pointer";
    tb.onclick = () => {
      const w = window.open(PUNAKAWAN + "/?admin", "_blank");
      if (!w) { tulis("Pop-up diblokir. Izinkan pop-up untuk situs ini di browser, lalu klik tombol lagi.", true); return; }
      tb.textContent = "Menunggu Punakawan…";
      const t = setTimeout(() => window.removeEventListener("message", h), 180000);
      function h(e) {
        if (e.origin !== PUNAKAWAN || !e.data || e.data.punakawan !== "siap") return;
        w.postMessage({ punakawan: "n9", rows: baris }, PUNAKAWAN);
        clearTimeout(t); window.removeEventListener("message", h);
        tb.textContent = "✓ Terkirim. Lanjutkan di tab Punakawan"; tb.style.background = "#4a5d52";
        tulis(`✓ ${jumlah} pasangan terkirim. Periksa di Punakawan lalu tekan Simpan.` + (gagal.length ? ` (${gagal.length} gagal dibaca, lihat Console.)` : ""));
        log("Terkirim:", jumlah, "pasangan");
      }
      window.addEventListener("message", h);
    };
    aksi.appendChild(tb);
  }

  // ---------- proses ----------
  async function jalankan() {
    aksi.innerHTML = ""; kemajuan(0);
    try {
      const kini = new Date(), akhir = new Date(2099, 11, 31);
      const dari = iso(kini), sampai = iso(akhir);
      tulis("Mengambil daftar pendaftaran…");
      const daftar = (await ambilDaftar(dari, sampai))
        .sort((a, b) => (a.tgl_akad + (a.jam_akad || "")).localeCompare(b.tgl_akad + (b.jam_akad || "")));
      if (!daftar.length) { tulis("Tidak ada pernikahan yang akan datang (dari hari ini ke depan)."); kemajuan(null); ulangi(); return; }
      log(`${daftar.length} pernikahan dari ${dari} ke depan`);
      tulis(`${daftar.length} pernikahan ditemukan. Menyiapkan pembaca PDF…`);
      await siapkanPdf();

      const rekap = [], gagal = [];
      for (let i = 0; i < daftar.length; i++) {
        const it = daftar[i], no = it.no_daftar;
        tulis(`Membaca ${i + 1} dari ${daftar.length}: ${(it.nama_suami || "").split(" ").slice(0, 2).join(" ")} (${tglPendek(it.tgl_akad)})`);
        kemajuan(i / daftar.length);
        try {
          let halaman;
          for (let coba = 1; ; coba++) {
            try { halaman = await ambilPdf(no); break; }
            catch (e) { if (coba >= 3) throw e; await jeda(2000 * coba); }
          }
          const d = urai(halaman);
          if (!cari(d.hasil, "II", /^Nama Lengkap$/)) throw new Error("Isi PDF tidak terbaca");
          rekap.push({ no, ...d });
          log(`[${i + 1}/${daftar.length}] ${no}`);
        } catch (e) { console.warn("GAGAL", no, e.message); gagal.push(no); }
        await jeda(300);
      }
      kemajuan(1);
      if (!rekap.length) { tulis("Tidak ada PDF yang berhasil dibaca. Lihat Console.", true); ulangi(); return; }

      const h1 = [], h2 = [];
      KOLOM.forEach(([grup, judulK], i) => { h1.push(i === 0 || KOLOM[i - 1][0] !== grup ? grup : ""); h2.push(judulK); });
      const baris = [h1, h2, ...rekap.map(r => KOLOM.map(([, , b, p]) => cari(r.hasil, b, p)))];
      window.__hasilPengumuman = baris;
      if (SIMPAN_EXCEL) {
        const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(baris), w = new Date();
        ws["!merges"] = KOLOM.map(([g], i) => i === 0 || KOLOM[i - 1][0] !== g ? { s: { r: 0, c: i }, e: { r: 0, c: i + KOLOM.filter(k => k[0] === g).length - 1 } } : null).filter(Boolean);
        XLSX.utils.book_append_sheet(wb, ws, "Pemeriksaan Catin");
        XLSX.writeFile(wb, `pemeriksaan-catin-${dua(w.getDate())}-${dua(w.getMonth() + 1)}-${w.getFullYear()}-${dua(w.getHours())}.${dua(w.getMinutes())}.xlsx`);
      }
      tulis(`Selesai: ${rekap.length} pasangan terbaca` + (gagal.length ? `, ${gagal.length} gagal.` : "."));
      if (gagal.length) log("Nomor gagal:\n" + gagal.join("\n"));
      tombolKirim(baris, rekap.length, gagal);
    } catch (e) { tulis("Gagal: " + e.message, true); log("Gagal:", e.message); kemajuan(null); ulangi(); }
  }

  log("berjalan otomatis. Lihat kotak di pojok kanan atas halaman.");
  jalankan();
})();
