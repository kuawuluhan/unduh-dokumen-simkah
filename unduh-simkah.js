(async function () {
  // ===== PENGATURAN =====
  const DELAY_MS = 800;
  const BASE = "https://simkah4.kemenag.go.id/";
  const URL_DAFTAR_AKTA = BASE + "1058eb15-c387-4bb0-900f-95b11d578e56"; // data tabel Akta Nikah
  const URL_BUKTI_DAFTAR = BASE + "c10b0efb-d1bf-4ada-b7ec-5504f18eb180";
  const URL_N8 = BASE + "92002c8b-faaf-431a-8ad0-a2ef95040092";
  const URL_N9 = BASE + "9b659d27-dae0-4b22-ac34-606428019310";
  const URL_CEK_BAYAR = BASE + "c007eac8-06c8-43c0-b023-c872e7f16637";
  const URL_PDF_BAYAR = BASE + "9498471e-b6e2-410f-bdc1-998ebd7794db";
  const URL_SURAT = BASE + "8514c12f-8ebb-4cbb-9455-232994372954";
  const URL_SERTIFIKAT = BASE + "947085cf-3bb7-45c2-85d2-4d361b28a06f";
  const URL_FOTO = BASE + "1542c9bd-2763-41c2-9d3b-c45fcf5c9912";
  const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  // det = perkiraan detik per nomor (untuk estimasi waktu)
  const JENIS_DEF = [
    { id: "bukti_pendaftaran", label: "Bukti pendaftaran", det: 1.2 },
    { id: "n8", label: "N8", det: 1.2 },
    { id: "n9", label: "N9 (pengumuman nikah)", det: 1.2 },
    { id: "bukti_bayar", label: "Bukti bayar (luar kantor)", det: 1.6 },
    { id: "surat_tugas", label: "Surat tugas penghulu (luar kantor)", det: 1.8 },
    { id: "sertifikat", label: "Sertifikat bimbingan perkawinan (suami lalu istri)", det: 2.8 },
    { id: "foto", label: "Foto akad (1.jpg, 2.jpg, ...)", det: 2.6 },
  ];
  // ======================

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const el = (tag, css, txt) => { const x = document.createElement(tag); if (css) x.style.cssText = css; if (txt != null) x.textContent = txt; return x; };

  document.getElementById("unduh-bulanan-overlay")?.remove();
  const overlay = el("div", "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:2147483647;display:flex;align-items:flex-start;justify-content:center;padding-top:4vh;font-family:sans-serif;font-size:14px;color:#000");
  overlay.id = "unduh-bulanan-overlay";
  const panel = el("div", "background:#fff;border:2px solid #198754;border-radius:8px;padding:16px;width:560px;max-width:92vw;max-height:90vh;overflow:auto;box-shadow:0 8px 30px rgba(0,0,0,.4)");
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  const tutup = () => overlay.remove();
  const tombol = (txt, warna) => el("button", `padding:7px 16px;margin-left:6px;border:0;border-radius:4px;cursor:pointer;${warna ? `background:${warna};color:#fff` : "background:#e5e5e5;color:#000"}`, txt);

  // ---------- baca nomor dari teks ----------
  function parse(teks) {
    const semua = teks.match(/[A-Z]{2}\d{17}/g) || [];
    const entries = [], seen = new Set(), dikeluarkan = [];
    semua.forEach((no, i) => {
      if (!no.startsWith("ND")) { dikeluarkan.push({ urutan: i + 1, no_daftar: no, alasan: "bukan ND (mis. isbat IB)" }); return; }
      if (seen.has(no)) { dikeluarkan.push({ urutan: i + 1, no_daftar: no, alasan: "nomor ganda" }); return; }
      seen.add(no);
      entries.push({ no, urut: i + 1 });
    });
    return { total: semua.length, entries, dikeluarkan };
  }

  // ---------- susun urutan menurut No. Akta ----------
  // No. Akta = kode KUA(7) + bulan(2) + tahun(4) + nomor urut(3)
  function susun(items) {
    const dengan = [], tanpa = [];
    items.forEach(it => {
      if (it.akta && /^\d{16}$/.test(it.akta)) {
        dengan.push({ ...it, kunci: it.akta.slice(9, 13) + it.akta.slice(7, 9) + it.akta.slice(13) });
      } else tanpa.push(it);
    });
    dengan.sort((a, b) => a.kunci < b.kunci ? -1 : a.kunci > b.kunci ? 1 : a.idx - b.idx);
    tanpa.sort((a, b) => a.idx - b.idx);
    return {
      urut: [...dengan, ...tanpa],
      jmlDengan: dengan.length, jmlTanpa: tanpa.length,
      pertama: dengan[0]?.akta || "-", terakhir: dengan[dengan.length - 1]?.akta || "-",
    };
  }

  // ---------- sumber 1: dari tabel di layar ----------
  function ambilDariTabel() {
    const grid = document.querySelector("#grid, #gridPencatatan, .dx-datagrid");
    if (!grid) return { error: "Tabel Akta Nikah tidak ditemukan di halaman ini. Pakai tombol Ambil otomatis, atau tempel nomor manual." };
    const seen = new Set(), items = [];
    let idx = 0;
    grid.querySelectorAll(".dx-data-row").forEach(row => {
      const cells = [...row.querySelectorAll("td")].map(td => td.innerText.trim());
      const pos = cells.findIndex(t => /^[A-Z]{2}\d{17}$/.test(t));
      if (pos < 0) return;
      const no = cells[pos];
      if (seen.has(no)) return;
      seen.add(no); idx++;
      const kand = cells[pos + 1] || "";
      items.push({ no, akta: /^\d{16}$/.test(kand) ? kand : "", idx });
    });
    if (!items.length) return { error: "Tidak ada baris nomor pendaftaran terbaca di tabel. Klik Tampilkan Data dulu." };
    return susun(items);
  }

  // ---------- sumber 2: langsung dari server, per bulan ----------
  function cariBaris(j) {
    if (Array.isArray(j)) return j;
    if (!j || typeof j !== "object") return null;
    for (const k of ["data", "items", "rows", "result", "results", "Data"]) {
      if (Array.isArray(j[k])) return j[k];
      if (j[k] && typeof j[k] === "object") { const d = cariBaris(j[k]); if (d) return d; }
    }
    for (const k of Object.keys(j)) if (Array.isArray(j[k]) && (j[k].length === 0 || typeof j[k][0] === "object")) return j[k];
    return null;
  }
  function cariTotal(j) {
    if (!j || typeof j !== "object") return null;
    for (const k of ["totalCount", "total", "recordsTotal", "recordsFiltered", "count"]) if (Number.isFinite(Number(j[k])) && j[k] !== null && j[k] !== "") return Number(j[k]);
    if (j.data && typeof j.data === "object" && !Array.isArray(j.data)) return cariTotal(j.data);
    return null;
  }
  function bacaBaris(row) {
    let no = null, akta = null;
    if (row && typeof row === "object") {
      for (const k of Object.keys(row)) {
        const v = row[k] == null ? "" : String(row[k]);
        if (!no && /^no_?daftar$/i.test(k) && /^[A-Z]{2}\d{17}$/.test(v)) no = v;
        if (!akta && /akta/i.test(k) && /^\d{16}$/.test(v)) akta = v;
      }
    }
    const teks = JSON.stringify(row);
    if (!no) { const m = teks.match(/[A-Z]{2}\d{17}/); if (m) no = m[0]; }
    if (no && !akta) { const m = teks.match(new RegExp(no.slice(6, 13) + "\\d{2}20\\d{2}\\d{3}")); if (m) akta = m[0]; }
    return no ? { no, akta: akta || "" } : null;
  }
  function ambilCsrf() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    if (meta && meta.content) return meta.content;
    try { const t = window.$?.ajaxSettings?.headers?.["X-CSRF-TOKEN"]; if (t) return t; } catch (e) {}
    return "";
  }
  async function ambilOtomatis(bulan, tahun, lapor) {
    const mm = String(bulan).padStart(2, "0");
    const akhir = new Date(tahun, bulan, 0).getDate();
    const dari = `${tahun}-${mm}-01`, sampai = `${tahun}-${mm}-${String(akhir).padStart(2, "0")}`;
    const csrf = ambilCsrf();
    if (!csrf) return { error: "Token CSRF tidak ditemukan di halaman ini. Buka halaman utama SIMKAH atau tabel Akta Nikah sekali, lalu coba lagi." };

    const TAKE = 50, seen = new Set(), items = [];
    let skip = 0, total = null, kolomContoh = null, idx = 0;
    for (let hal = 0; hal < 200; hal++) {
      const body = new URLSearchParams({
        skip: String(skip), take: String(TAKE), no_daftar: "", no_akta: "", no_porforasi: "",
        nik_suami: "", nik_istri: "", nama_suami: "", nama_istri: "",
        tgl_dari: dari, tgl_sampai: sampai,
        f_id_provinsi: "", f_id_kabkot: "", f_id_kecamatan: "", f_id_kua: "",
      });
      const res = await fetch(URL_DAFTAR_AKTA, {
        method: "POST", credentials: "include", body,
        headers: {
          "accept": "application/json, text/javascript, */*; q=0.01",
          "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
          "x-csrf-token": csrf,
          "x-requested-with": "XMLHttpRequest",
        },
      });
      if (!res.ok) return { error: `Server menjawab status ${res.status}. Kalau 419 atau 401, sesi habis: refresh halaman SIMKAH dan login ulang.` };
      let j;
      try { j = await res.json(); } catch (e) { return { error: "Jawaban server bukan JSON (kemungkinan sesi habis). Refresh halaman SIMKAH, login ulang, lalu coba lagi." }; }
      const baris = cariBaris(j);
      if (!baris) return { error: "Bentuk jawaban server tidak dikenali. Nama bagian jawaban: " + Object.keys(j || {}).join(", ") };
      if (total === null) total = cariTotal(j);
      if (!kolomContoh && baris[0]) kolomContoh = Object.keys(baris[0]);
      if (!baris.length) break;
      for (const b of baris) {
        const r = bacaBaris(b);
        if (!r) continue;
        if (seen.has(r.no)) continue;
        seen.add(r.no); idx++;
        items.push({ no: r.no, akta: r.akta, idx });
      }
      skip += baris.length;
      lapor && lapor(`Mengambil data... ${items.length}${total ? " dari " + total : ""}`);
      if (total !== null && skip >= total) break;
      await sleep(250);
    }
    if (!items.length) {
      return { error: `Tidak ada data untuk ${NAMA_BULAN[bulan - 1]} ${tahun} (tanggal akad ${dari} s/d ${sampai}).` + (kolomContoh ? " Kolom yang ditemukan: " + kolomContoh.join(", ") : "") };
    }
    const h = susun(items);
    h.total = total; h.periode = `${dari} s/d ${sampai}`; h.kolom = kolomContoh;
    return h;
  }

  // ---------- layar 1: pilihan ----------
  function tampilPilihan(awal) {
    return new Promise(resolve => {
      panel.replaceChildren();
      panel.appendChild(el("div", "font-weight:bold;font-size:16px;margin-bottom:8px", "Unduh dokumen bulanan"));
      panel.appendChild(el("div", "font-size:12px;margin-bottom:4px", "Pilih dokumen yang mau diunduh:"));
      const daftar = el("div", "border:1px solid #ccc;border-radius:4px;padding:6px 8px;margin-bottom:6px");
      const cbs = {};
      JENIS_DEF.forEach(j => {
        const lab = el("label", "display:block;padding:3px 0;cursor:pointer");
        const cb = document.createElement("input");
        cb.type = "checkbox"; cb.style.marginRight = "8px";
        cb.checked = awal.jenis ? awal.jenis.includes(j.id) : true;
        cb.onchange = perbarui;
        lab.append(cb, document.createTextNode(j.label));
        daftar.appendChild(lab);
        cbs[j.id] = cb;
      });
      panel.appendChild(daftar);

      const baris = el("div", "margin-bottom:10px");
      const bSemua = tombol("Pilih semua"); bSemua.style.marginLeft = "0";
      const bKosong = tombol("Kosongkan");
      bSemua.onclick = () => { Object.values(cbs).forEach(c => c.checked = true); perbarui(); };
      bKosong.onclick = () => { Object.values(cbs).forEach(c => c.checked = false); perbarui(); };
      baris.append(bSemua, bKosong);
      panel.appendChild(baris);

      // --- pilih bulan + ambil otomatis ---
      const kotakBulan = el("div", "border:1px solid #cfe2ff;background:#f3f8ff;border-radius:6px;padding:8px;margin-bottom:8px");
      kotakBulan.appendChild(el("div", "font-size:12px;margin-bottom:4px;font-weight:bold", "Ambil nomor otomatis menurut tanggal akad:"));
      const barisB = el("div", "display:flex;gap:6px;align-items:center;flex-wrap:wrap");
      const selBulan = document.createElement("select");
      selBulan.style.cssText = "padding:6px";
      NAMA_BULAN.forEach((n, i) => { const o = document.createElement("option"); o.value = i + 1; o.textContent = n; selBulan.appendChild(o); });
      const sekarang = new Date();
      selBulan.value = awal.bln || (sekarang.getMonth() + 1);
      const inTahun = document.createElement("input");
      inTahun.type = "number"; inTahun.value = awal.thn || sekarang.getFullYear();
      inTahun.style.cssText = "width:80px;padding:6px";
      const bOto = tombol("Ambil otomatis", "#0d6efd"); bOto.style.marginLeft = "0";
      barisB.append(selBulan, inTahun, bOto);
      kotakBulan.appendChild(barisB);
      panel.appendChild(kotakBulan);

      panel.appendChild(el("div", "font-size:12px;margin-bottom:2px", "Nama bulan (untuk nama file):"));
      const inBulan = document.createElement("input");
      inBulan.value = awal.bulan || NAMA_BULAN[Number(selBulan.value) - 1];
      inBulan.style.cssText = "width:100%;box-sizing:border-box;padding:6px;margin-bottom:8px";
      panel.appendChild(inBulan);
      selBulan.onchange = () => { inBulan.value = NAMA_BULAN[Number(selBulan.value) - 1]; };

      const barisNomor = el("div", "display:flex;align-items:center;justify-content:space-between;margin-bottom:2px");
      barisNomor.appendChild(el("div", "font-size:12px", "Nomor pendaftaran (satu per baris, urutan = urutan halaman dan nomor foto):"));
      const bTabel = tombol("Ambil dari tabel di layar");
      bTabel.style.marginLeft = "8px"; bTabel.style.padding = "4px 10px"; bTabel.style.fontSize = "12px";
      barisNomor.appendChild(bTabel);
      panel.appendChild(barisNomor);

      const ta = document.createElement("textarea");
      ta.rows = 10; ta.value = awal.teks || "";
      ta.placeholder = "ND00...\nND00...";
      ta.style.cssText = "width:100%;box-sizing:border-box;padding:6px;margin-bottom:4px";
      panel.appendChild(ta);
      const infoTabel = el("div", "font-size:12px;color:#055160;min-height:16px;margin-bottom:6px");
      panel.appendChild(infoTabel);

      function tampilHasil(h, sumber) {
        if (h.error) { infoTabel.style.color = "#b00020"; infoTabel.textContent = h.error; return; }
        ta.value = h.urut.map(x => x.no).join("\n");
        infoTabel.style.color = "#055160";
        infoTabel.textContent = `${sumber}: ${h.urut.length} nomor, diurutkan menurut No. Akta (${h.jmlDengan} punya akta, ${h.jmlTanpa} belum punya dan diletakkan di akhir). Akta pertama: ${h.pertama}, terakhir: ${h.terakhir}.` +
          (h.total != null && h.total !== h.urut.length ? ` Server melaporkan total ${h.total}, terbaca ${h.urut.length}. Periksa selisihnya.` : "") +
          (h.periode ? ` Tanggal akad ${h.periode}.` : "") + " Cocokkan jumlahnya dengan data yang kamu ketahui.";
        if (h.jmlDengan === 0) {
          infoTabel.style.color = "#b00020";
          infoTabel.textContent += " Peringatan: tidak satu pun No. Akta terbaca, jadi urutan mengikuti urutan dari server. Kolom di jawaban server: " + (h.kolom ? h.kolom.join(", ") : "-");
        }
      }
      bOto.onclick = async () => {
        bOto.disabled = true; bTabel.disabled = true;
        const teksAwal = bOto.textContent; bOto.textContent = "Mengambil...";
        infoTabel.style.color = "#055160"; infoTabel.textContent = "Mengambil data dari server...";
        try {
          const h = await ambilOtomatis(Number(selBulan.value), Number(inTahun.value), t => { infoTabel.textContent = t; });
          tampilHasil(h, `${NAMA_BULAN[Number(selBulan.value) - 1]} ${inTahun.value}`);
          if (!h.error) console.log("Contoh kolom dari server:", h.kolom);
        } catch (e) {
          infoTabel.style.color = "#b00020"; infoTabel.textContent = "Gagal mengambil data: " + e.message;
        }
        bOto.disabled = false; bTabel.disabled = false; bOto.textContent = teksAwal;
      };
      bTabel.onclick = () => tampilHasil(ambilDariTabel(), "Dari tabel");

      const labSela = el("label", "display:block;margin-bottom:8px;cursor:pointer");
      const cbSela = document.createElement("input");
      cbSela.type = "checkbox"; cbSela.style.marginRight = "8px";
      cbSela.checked = awal.sela !== undefined ? awal.sela : true;
      labSela.append(cbSela, document.createTextNode("Beri halaman kosong setelah tiap lembar bukti bayar"));
      panel.appendChild(labSela);

      const err = el("div", "color:#b00020;font-size:12px;min-height:16px;margin-bottom:6px");
      panel.appendChild(err);

      const aksi = el("div", "text-align:right");
      const bBatal = tombol("Batal");
      const bMulai = tombol("Mulai", "#198754");
      aksi.append(bBatal, bMulai);
      panel.appendChild(aksi);

      function perbarui() {
        const ada = Object.values(cbs).some(c => c.checked);
        bMulai.disabled = !ada;
        bMulai.style.opacity = ada ? "1" : "0.4";
        bMulai.style.cursor = ada ? "pointer" : "not-allowed";
        err.textContent = ada ? "" : "Centang minimal satu dokumen.";
      }
      perbarui();

      bBatal.onclick = () => resolve(null);
      bMulai.onclick = () => {
        const parsed = parse(ta.value);
        if (!parsed.entries.length) { err.textContent = "Tidak ada nomor pendaftaran ND yang terbaca. Klik Ambil otomatis, atau tempel nomor."; return; }
        resolve({
          jenis: JENIS_DEF.filter(j => cbs[j.id].checked).map(j => j.id),
          bulan: inBulan.value.trim() || "Bulan",
          teks: ta.value,
          sela: cbSela.checked,
          bln: Number(selBulan.value), thn: Number(inTahun.value),
          parsed,
        });
      };
    });
  }

  // ---------- layar 2: konfirmasi ----------
  function tampilKonfirmasi(cfg) {
    return new Promise(resolve => {
      const { parsed } = cfg;
      const terpilih = JENIS_DEF.filter(j => cfg.jenis.includes(j.id));
      let detik = 0;
      terpilih.forEach(j => {
        detik += j.det * parsed.entries.length;
        if (j.id === "surat_tugas" && !cfg.jenis.includes("bukti_bayar")) detik += 1.0 * parsed.entries.length;
      });
      const menit = Math.max(1, Math.ceil(detik / 60));

      panel.replaceChildren();
      panel.appendChild(el("div", "font-weight:bold;font-size:16px;margin-bottom:8px", "Konfirmasi sebelum mulai"));
      const rows = [
        ["Bulan", cfg.bulan],
        ["Nomor terbaca", String(parsed.total)],
        ["Nomor diproses", String(parsed.entries.length)],
        ["Dikeluarkan (IB / ganda)", String(parsed.dikeluarkan.length)],
        ["Jumlah dokumen dipilih", String(terpilih.length)],
        ["Perkiraan waktu", `sekitar ${menit} menit`],
      ];
      const tb = el("table", "border-collapse:collapse;width:100%;margin-bottom:8px");
      rows.forEach(([a, b]) => {
        const tr = document.createElement("tr");
        tr.append(el("td", "padding:3px 6px;border-bottom:1px solid #eee;color:#555", a), el("td", "padding:3px 6px;border-bottom:1px solid #eee;font-weight:bold", b));
        tb.appendChild(tr);
      });
      panel.appendChild(tb);

      panel.appendChild(el("div", "font-size:12px;margin-bottom:2px", "Dokumen yang akan diunduh:"));
      const ul = el("ul", "margin:2px 0 8px 18px;padding:0");
      terpilih.forEach(j => ul.appendChild(el("li", "", j.label + (j.id === "bukti_bayar" && cfg.sela ? " (dengan halaman kosong)" : ""))));
      panel.appendChild(ul);

      panel.appendChild(el("div", "font-size:12px;color:#7a4b00;background:#fff4e0;border-radius:4px;padding:6px 8px;margin-bottom:10px",
        "Pastikan lokasi download Chrome sudah diganti ke folder baru, dan jangan tutup tab sampai selesai."));

      const aksi = el("div", "text-align:right");
      const bKembali = tombol("Kembali");
      const bLanjut = tombol("Lanjutkan unduh", "#198754");
      aksi.append(bKembali, bLanjut);
      panel.appendChild(aksi);
      bKembali.onclick = () => resolve(false);
      bLanjut.onclick = () => resolve(true);
    });
  }

  // ---------- layar 3: progres ----------
  const ui = {};
  let totalLangkah = 0, selesaiLangkah = 0;
  function bukaProgres() {
    panel.replaceChildren();
    panel.appendChild(el("div", "font-weight:bold;font-size:16px;margin-bottom:8px", "Sedang mengunduh..."));
    ui.jenis = el("div", "font-weight:bold;margin-bottom:2px", "-");
    ui.nomor = el("div", "font-size:12px;color:#555;margin-bottom:8px", "-");
    const bar = el("div", "background:#e5e5e5;border-radius:4px;height:14px;overflow:hidden;margin-bottom:4px");
    ui.isi = el("div", "background:#198754;height:100%;width:0%");
    bar.appendChild(ui.isi);
    ui.hitung = el("div", "font-size:12px;margin-bottom:10px", "0%");
    ui.catatan = el("div", "font-size:12px;color:#555;margin-bottom:10px", "Jangan tutup tab. Kalau mau berhenti, klik Berhenti.");
    const aksi = el("div", "text-align:right");
    ui.berhenti = tombol("Berhenti", "#c62828");
    ui.berhenti.onclick = () => {
      window.STOP_DOWNLOAD = true;
      ui.berhenti.disabled = true;
      ui.berhenti.textContent = "Menghentikan...";
      ui.catatan.textContent = "Berhenti setelah nomor yang sedang diproses selesai. File gabungan yang sudah terkumpul tetap disimpan.";
    };
    aksi.appendChild(ui.berhenti);
    panel.append(ui.jenis, ui.nomor, bar, ui.hitung, ui.catatan, aksi);
  }
  function laporan(namaJenis, e) {
    ui.jenis.textContent = namaJenis;
    ui.nomor.textContent = `Urutan ${e.urut} - ${e.no}`;
  }
  function tick() {
    selesaiLangkah++;
    const p = totalLangkah ? Math.min(100, Math.round(selesaiLangkah / totalLangkah * 100)) : 100;
    ui.isi.style.width = p + "%";
    ui.hitung.textContent = `${p}%  (${selesaiLangkah} dari ${totalLangkah} langkah)`;
  }

  // ---------- fungsi unduh ----------
  function simpanBlob(blob, nama) {
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u; a.download = nama;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
  let PDFDocument = null;
  async function ambilPdf(url) {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 1000) throw new Error(`ukuran terlalu kecil (${buf.byteLength} byte)`);
    return await PDFDocument.load(buf, { ignoreEncryption: true });
  }
  const cacheBayar = {};
  async function cekBilling(no) {
    if (no in cacheBayar) return cacheBayar[no];
    const res = await fetch(`${URL_CEK_BAYAR}?no_daftar=${no}`, {
      credentials: "include",
      headers: { "X-Requested-With": "XMLHttpRequest", "Accept": "application/json" },
    });
    const data = await res.json();
    if (!data.html) throw new Error("respons cek kode bayar tidak berisi html");
    const m = data.html.match(/"no_billing":"(\d+)"/);
    return (cacheBayar[no] = m ? m[1] : null);
  }
  function ekstrakFoto(text) {
    const s = text.replace(/\\\//g, "/");
    const found = [];
    for (const m of s.matchAll(/data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+\/=]+)/g)) found.push({ ext: m[1] === "png" ? "png" : "jpg", b64: m[2] });
    if (!found.length) for (const m of s.matchAll(/(\/9j\/[A-Za-z0-9+\/=]{1000,}|iVBORw0KGgo[A-Za-z0-9+\/=]{1000,})/g)) found.push({ ext: m[1].startsWith("iVBOR") ? "png" : "jpg", b64: m[1] });
    const u = new Set();
    return found.filter(f => !u.has(f.b64) && u.add(f.b64));
  }

  const semuaGagal = [];

  async function jalankanGabungan(ENTRIES, nama, namaFile, ambilHalaman, selaKosong) {
    console.log(`\n===== ${nama} =====`);
    const merged = await PDFDocument.create();
    const masuk = [], dilewati = [], gagal = [];
    for (const e of ENTRIES) {
      if (window.STOP_DOWNLOAD) break;
      laporan(nama, e);
      try {
        const docs = await ambilHalaman(e);
        if (docs === null) {
          dilewati.push({ urutan: e.urut, no_daftar: e.no, alasan: "nikah di KUA / tanpa kode bayar" });
          console.log(`(${e.urut}) ${e.no} -> dilewati (KUA)`);
        } else {
          const awal = merged.getPageCount() + 1;
          for (const src of docs) {
            const pages = await merged.copyPages(src, src.getPageIndices());
            pages.forEach(pg => {
              merged.addPage(pg);
              if (selaKosong) { const { width, height } = pg.getSize(); merged.addPage([width, height]); }
            });
          }
          masuk.push({ urutan: e.urut, no_daftar: e.no, halaman_di_file: awal });
          console.log(`(${e.urut}) ${e.no} -> halaman ${awal}`);
        }
      } catch (err) {
        gagal.push({ urutan: e.urut, no_daftar: e.no, reason: err.message });
        semuaGagal.push({ jenis: nama, urutan: e.urut, no_daftar: e.no, reason: err.message });
        console.log(`(${e.urut}) ${e.no} -> GAGAL: ${err.message}`);
      }
      tick();
      await sleep(DELAY_MS);
    }
    if (masuk.length) {
      simpanBlob(new Blob([await merged.save()], { type: "application/pdf" }), namaFile);
      await sleep(1500);
    }
    console.log(`--- ${nama}: masuk ${masuk.length}, halaman ${merged.getPageCount()}, dilewati ${dilewati.length}, gagal ${gagal.length} ---`);
    if (dilewati.length) console.table(dilewati);
    if (gagal.length) console.table(gagal);
    return { nama, masuk: masuk.length, dilewati: dilewati.length, gagal: gagal.length };
  }

  const simpleUrl = url => async e => [await ambilPdf(`${url}?no_daftar=${e.no}`)];

  async function jalankanFoto(ENTRIES) {
    const nama = "Foto akad";
    console.log(`\n===== FOTO AKAD =====`);
    const ok = [], gagal = [];
    for (const e of ENTRIES) {
      if (window.STOP_DOWNLOAD) break;
      laporan(nama, e);
      try {
        const res = await fetch(`${URL_FOTO}?no_daftar=${e.no}`, {
          credentials: "include",
          headers: { "X-Requested-With": "XMLHttpRequest", "Accept": "application/json" },
        });
        if (!res.ok) throw new Error(`status ${res.status}`);
        const imgs = ekstrakFoto(await res.text());
        if (!imgs.length) throw new Error("foto belum diupload");
        for (let k = 0; k < imgs.length; k++) {
          const bin = atob(imgs[k].b64);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          const blob = new Blob([arr], { type: imgs[k].ext === "png" ? "image/png" : "image/jpeg" });
          if (blob.size < 1000) throw new Error("ukuran foto terlalu kecil");
          simpanBlob(blob, `${e.urut}${imgs.length > 1 ? "_" + (k + 1) : ""}.${imgs[k].ext}`);
          await sleep(300);
        }
        ok.push(e.no);
        console.log(`(${e.urut}) ${e.no} -> ${e.urut}.jpg`);
      } catch (err) {
        gagal.push({ urutan: e.urut, no_daftar: e.no, reason: err.message });
        semuaGagal.push({ jenis: nama, urutan: e.urut, no_daftar: e.no, reason: err.message });
        console.log(`(${e.urut}) ${e.no} -> GAGAL: ${err.message}`);
      }
      tick();
      await sleep(DELAY_MS + 500);
    }
    console.log(`--- FOTO AKAD: berhasil ${ok.length}, gagal ${gagal.length} ---`);
    if (gagal.length) console.table(gagal);
    return { nama, masuk: ok.length, dilewati: 0, gagal: gagal.length };
  }

  // ---------- layar 4: hasil ----------
  function tampilHasilAkhir(ringkasan, cfg, dihentikan) {
    panel.replaceChildren();
    panel.appendChild(el("div", "font-weight:bold;font-size:16px;margin-bottom:8px", dihentikan ? "Dihentikan" : "Selesai"));
    panel.appendChild(el("div", "font-size:12px;color:#555;margin-bottom:8px",
      `Bulan ${cfg.bulan}, ${cfg.parsed.entries.length} nomor diproses` + (cfg.parsed.dikeluarkan.length ? `, ${cfg.parsed.dikeluarkan.length} dikeluarkan (IB/ganda)` : "") + "."));

    const tb = el("table", "border-collapse:collapse;width:100%;margin-bottom:10px");
    const th = document.createElement("tr");
    ["Dokumen", "Masuk", "Dilewati", "Gagal"].forEach(h => th.appendChild(el("th", "text-align:left;padding:4px 6px;border-bottom:2px solid #198754", h)));
    tb.appendChild(th);
    ringkasan.forEach(r => {
      const tr = document.createElement("tr");
      [r.nama, r.masuk, r.dilewati, r.gagal].forEach((v, i) => tr.appendChild(el("td", `padding:3px 6px;border-bottom:1px solid #eee;${i === 3 && v ? "color:#b00020;font-weight:bold" : ""}`, String(v))));
      tb.appendChild(tr);
    });
    panel.appendChild(tb);

    if (semuaGagal.length) {
      panel.appendChild(el("div", "font-weight:bold;color:#b00020;margin-bottom:4px", `Gagal (${semuaGagal.length}). Jalankan ulang dokumen itu saja:`));
      const kotak = el("div", "max-height:200px;overflow:auto;border:1px solid #ddd;margin-bottom:10px");
      const t2 = el("table", "border-collapse:collapse;width:100%;font-size:12px");
      semuaGagal.forEach(g => {
        const tr = document.createElement("tr");
        [g.jenis, `#${g.urutan}`, g.no_daftar, g.reason].forEach(v => tr.appendChild(el("td", "padding:2px 6px;border-bottom:1px solid #eee", v)));
        t2.appendChild(tr);
      });
      kotak.appendChild(t2);
      panel.appendChild(kotak);
    }
    panel.appendChild(el("div", "font-size:12px;color:#555;margin-bottom:10px", "Rincian lengkap (urutan halaman, nomor yang dilewati) ada di Console."));
    const aksi = el("div", "text-align:right");
    const bTutup = tombol("Tutup", "#198754");
    bTutup.onclick = tutup;
    aksi.appendChild(bTutup);
    panel.appendChild(aksi);
  }

  // ---------- alur utama ----------
  try {
    let cfg = null, awal = {};
    while (true) {
      cfg = await tampilPilihan(awal);
      if (!cfg) { tutup(); console.log("Dibatalkan."); return; }
      if (await tampilKonfirmasi(cfg)) break;
      awal = { jenis: cfg.jenis, bulan: cfg.bulan, teks: cfg.teks, sela: cfg.sela, bln: cfg.bln, thn: cfg.thn };
    }

    const BULAN = cfg.bulan.replace(/[\\\/:*?"<>|]/g, "");
    const ENTRIES = cfg.parsed.entries;
    console.log(`Bulan: ${BULAN}, nomor diproses: ${ENTRIES.length}, dokumen: ${cfg.jenis.join(", ")}`);
    if (cfg.parsed.dikeluarkan.length) { console.log("Dikeluarkan dari proses:"); console.table(cfg.parsed.dikeluarkan); }

    window.STOP_DOWNLOAD = false;
    totalLangkah = ENTRIES.length * cfg.jenis.length;
    selesaiLangkah = 0;
    bukaProgres();

    if (cfg.jenis.some(j => j !== "foto") && !window.PDFLib) {
      ui.jenis.textContent = "Menyiapkan penggabung PDF...";
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js";
        s.onload = resolve;
        s.onerror = () => reject(new Error("pdf-lib gagal dimuat (kemungkinan diblokir)."));
        document.head.appendChild(s);
      });
    }
    if (window.PDFLib) PDFDocument = window.PDFLib.PDFDocument;

    const ringkasan = [];
    for (const j of JENIS_DEF.filter(d => cfg.jenis.includes(d.id))) {
      if (window.STOP_DOWNLOAD) break;
      if (j.id === "bukti_pendaftaran") ringkasan.push(await jalankanGabungan(ENTRIES, "Bukti pendaftaran", `Bukti_Pendaftaran_${BULAN}.pdf`, simpleUrl(URL_BUKTI_DAFTAR), false));
      else if (j.id === "n8") ringkasan.push(await jalankanGabungan(ENTRIES, "N8", `N8_${BULAN}.pdf`, simpleUrl(URL_N8), false));
      else if (j.id === "n9") ringkasan.push(await jalankanGabungan(ENTRIES, "N9", `N9_${BULAN}.pdf`, simpleUrl(URL_N9), false));
      else if (j.id === "bukti_bayar") ringkasan.push(await jalankanGabungan(ENTRIES, "Bukti bayar", `Bukti_Bayar_${BULAN}.pdf`, async e => {
        const bil = await cekBilling(e.no);
        if (!bil) return null;
        return [await ambilPdf(`${URL_PDF_BAYAR}?no_billing=${bil}`)];
      }, cfg.sela));
      else if (j.id === "surat_tugas") ringkasan.push(await jalankanGabungan(ENTRIES, "Surat tugas (luar kantor)", `Surat_Tugas_${BULAN}_LuarKantor.pdf`, async e => {
        if (!(await cekBilling(e.no))) return null;
        return [await ambilPdf(`${URL_SURAT}?no_daftar=${e.no}`)];
      }, false));
      else if (j.id === "sertifikat") ringkasan.push(await jalankanGabungan(ENTRIES, "Sertifikat bimbingan", `Sertifikat_Bimwin_${BULAN}.pdf`, async e => {
        const suami = await ambilPdf(`${URL_SERTIFIKAT}?no_daftar=${e.no}&catin=SUAMI`);
        await sleep(400);
        const istri = await ambilPdf(`${URL_SERTIFIKAT}?no_daftar=${e.no}&catin=ISTRI`);
        return [suami, istri];
      }, false));
      else if (j.id === "foto") ringkasan.push(await jalankanFoto(ENTRIES));
    }

    console.log("\n===== RINGKASAN =====");
    console.table(ringkasan);
    tampilHasilAkhir(ringkasan, cfg, !!window.STOP_DOWNLOAD);
  } catch (err) {
    console.error(err);
    panel.replaceChildren();
    panel.appendChild(el("div", "font-weight:bold;color:#b00020;margin-bottom:8px", "Terjadi kesalahan"));
    panel.appendChild(el("div", "margin-bottom:10px", String(err && err.message ? err.message : err)));
    const bTutup = tombol("Tutup", "#198754");
    bTutup.onclick = tutup;
    panel.appendChild(bTutup);
  }
})();