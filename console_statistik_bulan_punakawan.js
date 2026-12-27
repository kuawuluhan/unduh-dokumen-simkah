(() => {
  // STATISTIK NIKAH PER BULAN -> PUNAKAWAN (cepat)
  // Cara pakai: buka SIMKAH (halaman apa saja setelah login), tekan F12, tempel skrip ini di Console, tekan Enter.
  // Muncul pilihan bulan. Klik bulannya: laporan peristiwa nikah bulan itu diminta ke SIMKAH, lalu dikirim ke Punakawan.
  // Di Punakawan, periksa angkanya lalu tekan "Kirim rekap". Tidak ada password atau token yang disimpan di skrip ini.
  const PUNAKAWAN = "https://kuawuluhan.vercel.app";
  // wilayah KUA Wuluhan (kode wilayah, sama seperti yang dikirim SIMKAH saat Anda menekan Unduh)
  const WILAYAH = { tipe: "4", provinsi_id: "35", id_kabkota: "3509", id_kecamatan: "350911", id_kua: "3509111", f_provinsi: "35", f_kabkot: "3509", f_kua: "3509111" };
  const MENU = "laporan_peristiwa_nikah";
  if (window.__punakawanBulan) { window.__punakawanBulan.remove(); window.__punakawanBulan = null; }
  const log = (...a) => console.log("[Kirim]", ...a);
  const BLN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const jeda = ms => new Promise(r => setTimeout(r, ms));

  // token pengaman halaman (CSRF): dibaca dari halaman, atau dari permintaan yang dikirim halaman sendiri
  let tokenTangkap = "";
  const setAsli = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) { try { if (/^x-csrf-token$/i.test(k) && v) tokenTangkap = v; } catch (e) {} return setAsli.call(this, k, v); };
  const ambilToken = () =>
    (document.querySelector('meta[name="csrf-token"]') || {}).content ||
    (document.querySelector('input[name="_token"]') || {}).value || tokenTangkap || "";

  // ---------- tampilan ----------
  const kotak = document.createElement("div");
  kotak.style.cssText = "position:fixed;top:16px;right:16px;z-index:2147483647;width:320px;background:#fff;color:#14281d;border:2px solid #0f5132;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.35);font:14px system-ui,sans-serif;padding:14px";
  const judul = document.createElement("div");
  judul.style.cssText = "display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:15px;margin-bottom:4px";
  judul.innerHTML = "<span>Kirim statistik nikah ke Punakawan</span>";
  const tutup = document.createElement("button");
  tutup.textContent = "✕"; tutup.style.cssText = "border:0;background:none;font-size:18px;cursor:pointer;color:#555";
  tutup.onclick = () => { kotak.remove(); window.__punakawanBulan = null; };
  judul.appendChild(tutup);
  const ket = document.createElement("div");
  ket.style.cssText = "font-size:12.5px;color:#4a5d52;margin-bottom:10px";
  ket.textContent = "Klik bulan yang ingin dikirim.";
  const grid = document.createElement("div");
  grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px";
  const status = document.createElement("div");
  status.style.cssText = "margin-top:10px;font-size:13px;min-height:18px;font-weight:600";
  kotak.append(judul, ket, grid, status);
  document.body.appendChild(kotak);
  window.__punakawanBulan = kotak;
  const tulis = (t, galat) => { status.textContent = t; status.style.color = galat ? "#b3261e" : "#0f5132"; };
  const tombolSemua = [];
  const kunci = hidup => tombolSemua.forEach(b => { b.disabled = !hidup; b.style.opacity = hidup ? "1" : ".55"; });

  // ---------- kirim ke Punakawan ----------
  // Tab Punakawan dibuka tepat saat bulan diklik (supaya tidak diblokir pop-up); data menyusul begitu siap.
  function kirim(buf) {
    return new Promise(selesai => {
      const w = window.open(PUNAKAWAN + "/?admin", "_blank");
      if (!w) return selesai(false);
      let siap = false, kirimSudah = false;
      const coba = () => { if (siap && buf && !kirimSudah) { kirimSudah = true; w.postMessage({ punakawan: "rekap", buffer: buf.slice(0) }, PUNAKAWAN); window.removeEventListener("message", h); selesai(true); } };
      function h(e) { if (e.origin === PUNAKAWAN && e.data && e.data.punakawan === "siap") { siap = true; coba(); } }
      window.addEventListener("message", h);
      kirim.sekarang = b => { buf = b; coba(); };
      setTimeout(() => { window.removeEventListener("message", h); selesai(kirimSudah); }, 180000);
    });
  }

  // ---------- minta laporan satu bulan ----------
  async function ambilLaporan(tahun, bulan) {
    const token = ambilToken();
    if (!token) throw new Error("Token halaman tidak ditemukan. Buka halaman laporan peristiwa nikah di SIMKAH, lalu coba lagi.");
    const badan = new URLSearchParams({ menu: MENU, year: String(tahun), month: String(bulan), ...WILAYAH, _token: token }).toString();
    const minta = async () => {
      const r = await fetch("/export/request", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "Accept": "application/json, text/javascript, */*; q=0.01", "X-CSRF-TOKEN": token, "X-Requested-With": "XMLHttpRequest" },
        body: badan,
      });
      const t = await r.text();
      let j = null; try { j = JSON.parse(t); } catch (e) {}
      if (!r.ok && !j) throw new Error("SIMKAH menjawab " + r.status + ". Muat ulang halaman SIMKAH lalu coba lagi.");
      return j || {};
    };
    let j = {};
    for (let i = 0; i < 60; i++) {                          // sampai ±2 menit menunggu laporan selesai dibuat
      j = await minta();
      const ringkas = JSON.stringify(j).replace(/("?_?token"?\s*:\s*")[^"]+/gi, "$1XXX").slice(0, 300);
      log("balasan SIMKAH:", ringkas);
      const url = j.download_url || (j.data && j.data.download_url);
      if (url) return await unduh(url);
      if (/fail|error|gagal/i.test(String(j.status || "")) && !j.job_id) throw new Error(j.message || "SIMKAH menolak permintaan.");
      if (/fail|error|gagal/i.test(String(j.status || ""))) throw new Error(j.message || "Pembuatan laporan gagal di SIMKAH.");
      tulis("Menunggu SIMKAH menyiapkan laporan… (" + (i + 1) + ")");
      await jeda(2000);
    }
    throw new Error("Laporan belum selesai dibuat oleh SIMKAH. Coba lagi beberapa menit lagi.");
  }
  async function unduh(url) {
    const r = await fetch(url, { credentials: "include" });
    if (!r.ok) throw new Error("Gagal mengunduh laporan (" + r.status + ").");
    const buf = await r.arrayBuffer();
    const u = new Uint8Array(buf, 0, 4);
    if (buf.byteLength < 500 || u[0] !== 0x50 || u[1] !== 0x4B) throw new Error("File yang diterima bukan Excel. Muat ulang halaman SIMKAH lalu coba lagi.");
    return buf;
  }

  // ---------- tombol bulan ----------
  const kini = new Date();
  for (let k = 0; k < 12; k++) {
    const d = new Date(kini.getFullYear(), kini.getMonth() - k, 1), tahun = d.getFullYear(), bulan = d.getMonth() + 1;
    const b = document.createElement("button");
    b.textContent = BLN[bulan - 1] + " " + tahun;
    b.style.cssText = "padding:10px 6px;border:1.5px solid #0f5132;border-radius:10px;background:" + (k === 0 ? "#0f5132" : "#eef5f0") + ";color:" + (k === 0 ? "#fff" : "#0f5132") + ";font:600 13px system-ui,sans-serif;cursor:pointer";
    b.onclick = async () => {
      kunci(false); tulis("Membuka Punakawan dan meminta laporan " + BLN[bulan - 1] + " " + tahun + "…");
      const hasilKirim = kirim(null);
      try {
        const buf = await ambilLaporan(tahun, bulan);
        tulis("Laporan diterima, mengirim ke Punakawan…");
        kirim.sekarang(buf);
        if (await hasilKirim) { tulis("✓ Terkirim. Lanjutkan di tab Punakawan: periksa lalu tekan Kirim rekap."); log("Terkirim:", BLN[bulan - 1], tahun); }
        else tulis("Pop-up Punakawan diblokir. Izinkan pop-up untuk situs ini di browser, lalu klik bulannya lagi.", true);
      } catch (e) { tulis("Gagal: " + e.message, true); log("Gagal:", e.message); }
      kunci(true);
    };
    tombolSemua.push(b); grid.appendChild(b);
  }
  log("siap. Klik bulan di kotak yang muncul di pojok kanan atas halaman.");
})();
