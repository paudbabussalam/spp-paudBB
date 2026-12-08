"""Backup otomatis data SPP ke Google Drive.

Dijalankan oleh GitHub Actions (.github/workflows/backup-gdrive.yml).
1. Mengambil seluruh data dari Supabase lewat fungsi backup_data (hanya membaca, wajib kunci backup).
2. Menyimpannya sebagai file Excel (satu sheet per tabel) dan JSON (untuk pemulihan lengkap).
3. Mengunggah keduanya ke folder "Backup SPP" di Google Drive, lalu menghapus backup yang lebih tua dari BACKUP_SIMPAN_HARI.

Variabel lingkungan (dari GitHub Secrets):
  SUPABASE_URL, SUPABASE_ANON_KEY, BACKUP_KUNCI,
  GDRIVE_CLIENT_ID, GDRIVE_CLIENT_SECRET, GDRIVE_REFRESH_TOKEN
Opsional: GDRIVE_FOLDER (nama folder), BACKUP_SIMPAN_HARI (bawaan 180), BACKUP_LOKAL (1 = hanya simpan file, tanpa unggah)
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

WITA = dt.timezone(dt.timedelta(hours=8))
URUTAN = ['siswa', 'pembayaran_spp', 'tagihan_lain', 'pembayaran_lain', 'jenis_biaya', 'tarif_spp',
          'kelompok', 'lembaga', 'pengaturan', 'profil', 'nomor_urut', 'log_aktivitas']


def gagal(pesan):
    print(f'::error::{pesan}')
    catat('gagal', pesan)
    sys.exit(1)


def catat(status, pesan=None, file=None, ukuran_kb=None, folder=None):
    """Catat hasil backup ke database (tampil di Pengaturan aplikasi). Tidak menggagalkan backup bila gagal."""
    url, kunci, kb = (os.environ.get(k, '').strip() for k in ('SUPABASE_URL', 'SUPABASE_ANON_KEY', 'BACKUP_KUNCI'))
    if not (url and kunci and kb) or os.environ.get('BACKUP_LOKAL') == '1':
        return
    try:
        req = urllib.request.Request(url.rstrip('/') + '/rest/v1/rpc/catat_backup', json.dumps({
            'p_kunci': kb, 'p_status': status, 'p_pesan': pesan, 'p_file': file,
            'p_ukuran_kb': ukuran_kb, 'p_folder': folder}).encode(),
            {'apikey': kunci, 'Authorization': f'Bearer {kunci}', 'Content-Type': 'application/json'}, method='POST')
        urllib.request.urlopen(req, timeout=60).read()
    except Exception as e:  # noqa: BLE001
        print(f'(Catatan riwayat backup tidak tersimpan: {e})')


def env(nama, wajib=True):
    v = os.environ.get(nama, '').strip()
    if wajib and not v:
        gagal(f'Secret {nama} belum diisi (Settings → Secrets and variables → Actions).')
    return v


def minta(url, data=None, headers=None, method=None, coba=4):
    for i in range(coba):
        req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                isi = r.read()
                return json.loads(isi) if isi else None
        except urllib.error.HTTPError as e:
            badan = e.read().decode('utf-8', 'replace')
            if e.code < 500 and e.code != 429:
                raise RuntimeError(f'HTTP {e.code}: {badan[:500]}') from None
            terakhir = f'HTTP {e.code}: {badan[:300]}'
        except urllib.error.URLError as e:
            terakhir = str(e)
        time.sleep(15 * (i + 1))
    raise RuntimeError(f'Gagal setelah {coba} percobaan: {terakhir}')


# ---------- 1. Ambil data dari Supabase ----------
def ambil_data():
    url = env('SUPABASE_URL').rstrip('/') + '/rest/v1/rpc/backup_data'
    kunci = env('SUPABASE_ANON_KEY')
    try:
        return minta(url, json.dumps({'p_kunci': env('BACKUP_KUNCI')}).encode(),
                     {'apikey': kunci, 'Authorization': f'Bearer {kunci}', 'Content-Type': 'application/json'}, 'POST')
    except RuntimeError as e:
        s = str(e)
        if 'Kunci backup salah' in s:
            gagal('Kunci backup ditolak database. Samakan secret BACKUP_KUNCI dengan kunci yang dipasang di database.')
        if 'backup_data' in s and ('does not exist' in s or 'Could not find' in s):
            gagal('Fungsi backup_data belum ada di database. Jalankan ulang supabase/schema.sql.')
        gagal(f'Gagal mengambil data dari Supabase. {s} — jika proyek dijeda, buka dashboard Supabase lalu Resume project.')


# ---------- 2. Simpan sebagai Excel & JSON ----------
def sel(v):
    if v is None:
        return None
    if isinstance(v, (dict, list)):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, str) and v.startswith('data:image/'):
        return '(gambar)'
    return v


def buat_excel(data, nama_file):
    wb = Workbook()
    wb.remove(wb.active)
    ringkas = wb.create_sheet('Ringkasan')
    ringkas.append(['Backup data SPP'])
    ringkas.append(['Dibuat', dt.datetime.now(WITA).strftime('%d-%m-%Y %H:%M WITA')])
    ringkas.append([])
    ringkas.append(['Tabel', 'Jumlah baris'])
    ringkas['A1'].font = Font(bold=True, size=14)
    for kolom in ('A4', 'B4'):
        ringkas[kolom].font = Font(bold=True)
    tebal, isi = Font(bold=True, color='FFFFFF'), PatternFill('solid', fgColor='1D4289')
    for tabel in URUTAN + sorted(k for k in data if k not in URUTAN and k != 'dibuat'):
        baris = data.get(tabel)
        if not isinstance(baris, list):
            continue
        ringkas.append([tabel, len(baris)])
        ws = wb.create_sheet(tabel[:31])
        kolom = []
        for b in baris:
            for k in b:
                if k not in kolom:
                    kolom.append(k)
        if not kolom:
            ws.append(['(kosong)'])
            continue
        ws.append(kolom)
        for c in ws[1]:
            c.font, c.fill = tebal, isi
        for b in baris:
            ws.append([sel(b.get(k)) for k in kolom])
        ws.freeze_panes = 'A2'
        for i, k in enumerate(kolom, 1):
            lebar = max([len(str(k))] + [len(str(sel(b.get(k)) or '')) for b in baris[:300]])
            ws.column_dimensions[get_column_letter(i)].width = min(max(10, lebar + 2), 50)
    ringkas.column_dimensions['A'].width = 22
    ringkas.column_dimensions['B'].width = 24
    wb.save(nama_file)


# ---------- 3. Google Drive ----------
def token_drive():
    try:
        r = minta('https://oauth2.googleapis.com/token', urllib.parse.urlencode({
            'client_id': env('GDRIVE_CLIENT_ID'), 'client_secret': env('GDRIVE_CLIENT_SECRET'),
            'refresh_token': env('GDRIVE_REFRESH_TOKEN'), 'grant_type': 'refresh_token'}).encode(),
            {'Content-Type': 'application/x-www-form-urlencoded'}, 'POST')
    except RuntimeError as e:
        gagal('Login Google Drive gagal. Biasanya refresh token kedaluwarsa/dicabut, atau aplikasi Google masih '
              f'berstatus "Testing" (token hanya berlaku 7 hari). Buat ulang refresh token. Detail: {e}')
    return r['access_token']


def drive(token, path, params=None, **kw):
    url = 'https://www.googleapis.com/drive/v3/' + path + ('?' + urllib.parse.urlencode(params) if params else '')
    h = kw.pop('headers', {})
    h['Authorization'] = f'Bearer {token}'
    return minta(url, headers=h, **kw)


def cari_folder(token, nama):
    q = f"name = '{nama.replace(chr(39), chr(92) + chr(39))}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
    r = drive(token, 'files', {'q': q, 'fields': 'files(id,name)', 'spaces': 'drive'})
    if r['files']:
        return r['files'][0]['id']
    r = drive(token, 'files', {'fields': 'id'}, data=json.dumps(
        {'name': nama, 'mimeType': 'application/vnd.google-apps.folder'}).encode(),
        headers={'Content-Type': 'application/json'}, method='POST')
    print(f'Folder baru dibuat di Google Drive: {nama}')
    return r['id']


def unggah(token, folder, path, mime):
    batas = uuid.uuid4().hex
    meta = json.dumps({'name': os.path.basename(path), 'parents': [folder]}).encode()
    with open(path, 'rb') as f:
        isi = f.read()
    badan = (f'--{batas}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'.encode() + meta +
             f'\r\n--{batas}\r\nContent-Type: {mime}\r\n\r\n'.encode() + isi + f'\r\n--{batas}--'.encode())
    r = minta('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size',
              badan, {'Authorization': f'Bearer {token}', 'Content-Type': f'multipart/related; boundary={batas}'}, 'POST')
    print(f"Terunggah: {r['name']} ({int(r.get('size', 0)) // 1024} KB)")
    return int(r.get('size', 0)) // 1024


def bersihkan(token, folder, hari):
    batas = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=hari)).strftime('%Y-%m-%dT%H:%M:%S')
    q = f"'{folder}' in parents and trashed = false and createdTime < '{batas}' and name contains 'Backup SPP'"
    r = drive(token, 'files', {'q': q, 'fields': 'files(id,name)', 'pageSize': 200})
    for f in r['files']:
        drive(token, f"files/{f['id']}", method='DELETE')
        print(f"Dihapus (lebih dari {hari} hari): {f['name']}")


def main():
    data = ambil_data()
    p = (data.get('pengaturan') or [{}])[0]
    nama = (p.get('nama_singkat') or 'Sekolah').strip()
    cap = dt.datetime.now(WITA).strftime('%Y-%m-%d %H.%M')
    dasar = f'Backup SPP {nama} {cap}'.replace('/', '-')
    os.makedirs('backup', exist_ok=True)
    f_xlsx, f_json = f'backup/{dasar}.xlsx', f'backup/{dasar}.json'
    buat_excel(data, f_xlsx)
    with open(f_json, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print('Data: ' + ', '.join(f'{k} {len(v)}' for k, v in data.items() if isinstance(v, list)))
    if os.environ.get('BACKUP_LOKAL') == '1':
        print('BACKUP_LOKAL=1: file hanya disimpan di folder backup/.')
        return
    token = token_drive()
    folder = cari_folder(token, os.environ.get('GDRIVE_FOLDER') or f'Backup SPP {nama}')
    kb = unggah(token, folder, f_xlsx, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    kb += unggah(token, folder, f_json, 'application/json')
    bersihkan(token, folder, int(os.environ.get('BACKUP_SIMPAN_HARI') or 180))
    jumlah = ', '.join(f'{k.replace("_", " ")} {len(data[k])}' for k in ('siswa', 'pembayaran_spp', 'pembayaran_lain') if isinstance(data.get(k), list))
    catat('berhasil', jumlah, os.path.basename(f_xlsx), kb, f'https://drive.google.com/drive/folders/{folder}')
    print('Backup selesai ✅')


if __name__ == '__main__':
    try:
        main()
    except RuntimeError as e:
        s = str(e)
        if 'drive.googleapis.com' in s and ('not been used' in s or 'disabled' in s):
            gagal('Google Drive API belum diaktifkan. Buka Google Cloud Console -> APIs & Services -> Library -> '
                  'Google Drive API -> Enable, tunggu beberapa menit, lalu jalankan ulang.')
        if 'storageQuotaExceeded' in s:
            gagal('Penyimpanan Google Drive penuh. Kosongkan ruang Drive lalu jalankan ulang.')
        gagal(f'Backup gagal: {s}')
