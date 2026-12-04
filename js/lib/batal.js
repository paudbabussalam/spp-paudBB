// Dialog pembatalan transaksi (admin)
import { batalKwitansi } from './db.js';
import { modal, gagal, sukses, denganLoading } from './ui.js';
import { h } from './format.js';

export function dialogBatal(no, selesai) {
  const m = modal(`
    <h2>Batalkan Transaksi</h2>
    <div class="alert merah">Kwitansi <b>${h(no)}</b> beserta seluruh isinya akan dibatalkan. Tindakan ini tercatat di log.</div>
    <form>
      <div class="field"><label class="req">Alasan pembatalan</label>
        <textarea name="alasan" rows="2" required minlength="5" placeholder="mis. Salah pilih bulan / salah siswa"></textarea></div>
      <div class="aksi"><button type="button" class="btn polos" data-tutup>Tutup</button><button class="btn merah">Batalkan Transaksi</button></div>
    </form>`);
  const f = m.el.querySelector('form');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    denganLoading(f.querySelector('.btn.merah'), async () => {
      try {
        await batalKwitansi(no, f.alasan.value.trim());
        sukses('Transaksi dibatalkan.');
        m.tutup();
        selesai && selesai();
      } catch (err) { gagal(err); }
    });
  });
}
