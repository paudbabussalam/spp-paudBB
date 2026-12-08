-- =====================================================================
--  SISTEM PENCATATAN SPP SEKOLAH (PAUD / TK / SD)
--  Jalankan SELURUH file ini SATU KALI di Supabase -> SQL Editor -> Run
--  Aman dijalankan ulang (idempotent) untuk fungsi, policy, dan view.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. TABEL
-- ---------------------------------------------------------------------

create table if not exists public.profil (
  id          uuid primary key references auth.users on delete cascade,
  nama        text not null,
  email       text,
  peran       text not null default 'petugas' check (peran in ('admin','petugas')),
  created_at  timestamptz not null default now()
);

alter table public.profil add column if not exists aktif boolean not null default true;


create table if not exists public.pengaturan (
  id                  int primary key default 1 check (id = 1),
  nama_lembaga        text not null default 'NAMA LEMBAGA / SEKOLAH',
  nama_singkat        text not null default 'NAMA SEKOLAH',
  alamat_1            text not null default 'Desa ... Kecamatan ... Kabupaten ...',
  alamat_2            text not null default 'Jl. ... Kode Pos ... Hp ...',
  telepon             text not null default '',
  email               text not null default '',
  tempat_ttd          text not null default '',
  kode_sekolah        text not null default 'SKL',
  kepala_sekolah      text not null default '',
  bendahara           text not null default '',
  nominal_spp         int  not null default 40000 check (nominal_spp >= 0),
  nominal_uang_masuk  int  not null default 0     check (nominal_uang_masuk >= 0),
  nominal_seragam     int  not null default 0     check (nominal_seragam >= 0),
  tahun_ajaran_aktif  text not null default '2026/2027' check (tahun_ajaran_aktif ~ '^\d{4}/\d{4}$'),
  daftar_kelompok     text[] not null default array['Kelompok A','Kelompok B'],
  updated_at          timestamptz not null default now()
);
insert into public.pengaturan (id) values (1) on conflict (id) do nothing;
-- Templat pesan pengingat tunggakan WhatsApp (kosong = pesan bawaan aplikasi)
alter table public.pengaturan add column if not exists template_pengingat text;
-- Kode singkat sekolah untuk NIS (SKL-2026-001) & nomor kwitansi (KW/SKL/2026/12/0001).
-- Database lama (sebelum kolom ini ada) memakai kode 'BBS' agar nomor yang sudah berjalan tidak berubah.
alter table public.pengaturan add column if not exists kode_sekolah text not null default 'BBS';
alter table public.pengaturan alter column kode_sekolah set default 'SKL';
-- Logo sekolah (gambar kecil dalam bentuk data URL) & warna tema aplikasi
alter table public.pengaturan add column if not exists logo text;
alter table public.pengaturan add column if not exists warna_tema text not null default '#1D4289';
alter table public.pengaturan add column if not exists warna_aksen text not null default '#F0A229';
-- Banyak lembaga (mis. TK & KB dalam satu yayasan): nomor NIS/kwitansi terpisah per lembaga, jabatan penanda tangan
alter table public.pengaturan add column if not exists nomor_per_lembaga boolean not null default true;
alter table public.pengaturan add column if not exists jabatan_kepala text not null default 'Kepala';
do $$ begin
  alter table public.pengaturan add constraint pengaturan_kode_sekolah_cek check (kode_sekolah ~ '^[A-Z0-9]{2,8}$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.pengaturan add constraint pengaturan_logo_cek check (logo is null or (logo like 'data:image/%' and length(logo) <= 400000));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.pengaturan add constraint pengaturan_warna_cek check (warna_tema ~ '^#[0-9A-Fa-f]{6}$' and warna_aksen ~ '^#[0-9A-Fa-f]{6}$');
exception when duplicate_object then null; end $$;

create table if not exists public.siswa (
  id                     uuid primary key default gen_random_uuid(),
  nis                    text unique,
  nama_anak              text not null check (length(trim(nama_anak)) > 0),
  nama_panggilan         text,
  jenis_kelamin          text check (jenis_kelamin in ('L','P')),
  tempat_lahir           text,
  tanggal_lahir          date,
  nama_wali              text not null check (length(trim(nama_wali)) > 0),
  hubungan_wali          text,
  no_hp_wali             text,
  alamat                 text,
  kelompok               text,
  tanggal_masuk          date not null default current_date,
  status                 text not null default 'aktif' check (status in ('aktif','lulus','keluar')),
  nominal_spp_khusus     int check (nominal_spp_khusus is null or nominal_spp_khusus >= 0),
  keterangan_keringanan  text,
  qr_token               uuid unique not null default gen_random_uuid(),
  foto_url               text,
  created_at             timestamptz not null default now(),
  constraint keringanan_wajib_keterangan check (
    nominal_spp_khusus is null or coalesce(length(trim(keterangan_keringanan)),0) > 0)
);

create table if not exists public.pembayaran_spp (
  id             uuid primary key default gen_random_uuid(),
  siswa_id       uuid not null references public.siswa on delete restrict,
  tahun_ajaran   text not null,
  semester       int  not null check (semester in (1,2)),
  bulan          int  not null check (bulan between 1 and 12),
  tahun          int  not null,
  nominal        int  not null check (nominal >= 0),
  tanggal_bayar  date not null,
  no_kwitansi    text not null,
  petugas_id     uuid references public.profil on delete set null,
  catatan        text,
  created_at     timestamptz not null default now(),
  unique (siswa_id, bulan, tahun)
);
create index if not exists idx_spp_siswa   on public.pembayaran_spp (siswa_id);
create index if not exists idx_spp_tanggal on public.pembayaran_spp (tanggal_bayar);
create index if not exists idx_spp_kw      on public.pembayaran_spp (no_kwitansi);

create table if not exists public.tagihan_lain (
  id             uuid primary key default gen_random_uuid(),
  siswa_id       uuid not null references public.siswa on delete cascade,
  jenis          text not null,
  tahun_ajaran   text,
  total_tagihan  int  not null check (total_tagihan >= 0),
  created_at     timestamptz not null default now()
);

create table if not exists public.pembayaran_lain (
  id             uuid primary key default gen_random_uuid(),
  tagihan_id     uuid not null references public.tagihan_lain on delete restrict,
  siswa_id       uuid not null references public.siswa on delete restrict,
  jenis          text not null,
  nominal        int  not null check (nominal > 0),
  tanggal_bayar  date not null,
  no_kwitansi    text not null,
  petugas_id     uuid references public.profil on delete set null,
  catatan        text,
  created_at     timestamptz not null default now()
);
create index if not exists idx_lain_siswa   on public.pembayaran_lain (siswa_id);
create index if not exists idx_lain_tanggal on public.pembayaran_lain (tanggal_bayar);
create index if not exists idx_lain_kw      on public.pembayaran_lain (no_kwitansi);
create index if not exists idx_lain_tagihan on public.pembayaran_lain (tagihan_id);

create table if not exists public.nomor_urut (
  kunci  text primary key,
  nilai  int not null
);

create table if not exists public.log_aktivitas (
  id          bigserial primary key,
  user_id     uuid,
  aksi        text not null,
  tabel       text,
  keterangan  text,
  data        jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. FUNGSI BANTU
-- ---------------------------------------------------------------------

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profil where id = auth.uid() and aktif);
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profil where id = auth.uid() and peran = 'admin' and aktif);
$$;

create or replace function public.hari_ini() returns date
language sql stable set search_path = public as $$ select (now() at time zone 'Asia/Makassar')::date; $$;

create or replace function public.next_nomor(p_kunci text) returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into public.nomor_urut (kunci, nilai) values (p_kunci, 1)
  on conflict (kunci) do update set nilai = public.nomor_urut.nilai + 1
  returning nilai into v;
  return v;
end $$;

drop function if exists public.buat_no_kwitansi(date);
-- Nomor kwitansi: KW/<kode>/2026/12/0001. Dengan lembaga & nomor terpisah: kode & urutan milik lembaga.
create or replace function public.buat_no_kwitansi(p_tanggal date, p_lembaga text default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  pisah boolean := coalesce((select nomor_per_lembaga from public.pengaturan where id = 1), true);
  kd    text;
  kunci text := 'KW-' || to_char(p_tanggal, 'YYYY-MM');
begin
  if p_lembaga is not null and pisah then
    kd := p_lembaga; kunci := 'KW-' || p_lembaga || '-' || to_char(p_tanggal, 'YYYY-MM');
  else
    kd := coalesce((select kode_sekolah from public.pengaturan where id = 1), 'SKL');
  end if;
  return 'KW/' || kd || '/' || to_char(p_tanggal, 'YYYY/MM') || '/' || lpad(public.next_nomor(kunci)::text, 4, '0');
end $$;

create or replace function public.tahun_ajaran_dari(p_bulan int, p_tahun int) returns text
language sql immutable set search_path = public as $$
  select case when p_bulan >= 7 then p_tahun || '/' || (p_tahun + 1)
              else (p_tahun - 1) || '/' || p_tahun end;
$$;

-- ---------------------------------------------------------------------
-- 2b. JENIS BIAYA (selain SPP) & TARIF SPP PER SEMESTER
-- ---------------------------------------------------------------------

-- Jenis biaya yang bisa diatur admin: uang masuk, seragam, dana pembangunan, ATK, daftar ulang, dll.
--   berlaku = 'baru'         : ditagihkan saat siswa baru didaftarkan
--             'daftar_ulang' : ditagihkan otomatis saat Naik Tahun Ajaran untuk siswa yang naik ke kelompok_tujuan
--             'manual'       : ditagihkan manual (tombol Tagihkan / per siswa)
create table if not exists public.jenis_biaya (
  kode             text primary key check (kode ~ '^[a-z0-9_]+$' and kode <> 'spp'),
  nama             text not null check (length(trim(nama)) > 0),
  nominal          int  not null default 0 check (nominal >= 0),
  berlaku          text not null default 'manual' check (berlaku in ('baru','daftar_ulang','manual')),
  kelompok_tujuan  text,
  aktif            boolean not null default true,
  urutan           int not null default 0,
  created_at       timestamptz not null default now()
);

-- Nominal SPP per tahun ajaran & semester. Jika tidak diisi, dipakai pengaturan.nominal_spp.
create table if not exists public.tarif_spp (
  tahun_ajaran  text not null check (tahun_ajaran ~ '^\d{4}/\d{4}$'),
  semester      int  not null check (semester in (1,2)),
  nominal       int  not null check (nominal >= 0),
  lembaga       text not null default '',   -- '' = berlaku umum; kode lembaga = khusus lembaga itu
  primary key (tahun_ajaran, semester, lembaga)
);
alter table public.tarif_spp add column if not exists lembaga text not null default '';
do $$ begin
  if (select array_length(conkey, 1) from pg_constraint where conname = 'tarif_spp_pkey') = 2 then
    alter table public.tarif_spp drop constraint tarif_spp_pkey;
    alter table public.tarif_spp add primary key (tahun_ajaran, semester, lembaga);
  end if;
end $$;

-- Nominal biaya berbeda per lembaga: {"KB": 100000, "TK": 150000}. 0 = tidak berlaku untuk lembaga itu.
alter table public.jenis_biaya add column if not exists nominal_lembaga jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------
-- LEMBAGA / UNIT (opsional). Contoh: satu yayasan dengan KB dan TK.
-- Jika tabel ini kosong, aplikasi berjalan sebagai satu lembaga (identitas di pengaturan).
-- Siswa masuk lembaga sesuai kelompoknya (kolom kelompok).
-- Kolom identitas yang kosong mengikuti identitas umum di pengaturan.
-- ---------------------------------------------------------------------
create table if not exists public.lembaga (
  kode            text primary key check (kode ~ '^[A-Z0-9]{2,8}$'),
  nama_lembaga    text not null check (length(trim(nama_lembaga)) > 0),
  nama_singkat    text not null check (length(trim(nama_singkat)) > 0),
  alamat_1        text not null default '',
  alamat_2        text not null default '',
  telepon         text not null default '',
  email           text not null default '',
  tempat_ttd      text not null default '',
  kepala_sekolah  text not null default '',
  jabatan_kepala  text not null default 'Kepala',
  bendahara       text not null default '',
  kelompok        text[] not null default '{}',
  nominal_spp     int check (nominal_spp is null or nominal_spp >= 0),
  logo            text check (logo is null or (logo like 'data:image/%' and length(logo) <= 400000)),
  urutan          int not null default 0,
  created_at      timestamptz not null default now()
);
-- Petugas yang dibatasi ke satu lembaga (null = semua lembaga). Admin selalu melihat semua.
alter table public.profil add column if not exists lembaga text references public.lembaga (kode) on update cascade on delete set null;

-- Lembaga dari nama kelompok (null = tidak termasuk lembaga mana pun)
create or replace function public.lembaga_dari_kelompok(p_kelompok text) returns text
language sql stable security definer set search_path = public as $$
  select kode from public.lembaga where p_kelompok is not null and p_kelompok = any(kelompok) order by urutan, kode limit 1;
$$;
-- Lembaga yang boleh diakses akun yang sedang login (null = semua)
create or replace function public.lembaga_saya() returns text
language sql stable security definer set search_path = public as $$
  select lembaga from public.profil where id = auth.uid() and peran = 'petugas';
$$;
create or replace function public.boleh_akses_kelompok(p_kelompok text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.lembaga_saya() is null or public.lembaga_dari_kelompok(p_kelompok) is not distinct from public.lembaga_saya();
$$;
create or replace function public.boleh_akses_siswa(p_siswa_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.lembaga_saya() is null
      or exists (select 1 from public.siswa s where s.id = p_siswa_id
                 and public.lembaga_dari_kelompok(s.kelompok) is not distinct from public.lembaga_saya());
$$;
-- Nominal satu jenis biaya untuk siswa di kelompok tertentu (mengikuti nominal khusus lembaganya)
create or replace function public.nominal_biaya(p_jenis text, p_kelompok text) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((jb.nominal_lembaga ->> public.lembaga_dari_kelompok(p_kelompok))::int, jb.nominal)
  from public.jenis_biaya jb where jb.kode = p_jenis;
$$;

create table if not exists public.migrasi (kode text primary key, waktu timestamptz not null default now());

-- ---------------------------------------------------------------------
-- KELOMPOK & TINGKAT
-- Kelompok setara (mis. TK B1 & TK B2) memakai tingkat yang sama.
-- "lulus" = tingkat akhir: siswanya lulus saat naik tahun ajaran.
-- pengaturan.daftar_kelompok tetap ada (urut tingkat) dan disinkronkan otomatis.
-- ---------------------------------------------------------------------
create table if not exists public.kelompok (
  nama        text primary key check (length(trim(nama)) > 0),
  tingkat     int  not null default 1 check (tingkat between 1 and 99),
  lulus       boolean not null default false,
  urutan      int  not null default 0,
  created_at  timestamptz not null default now()
);
do $$
begin
  if not exists (select 1 from public.migrasi where kode = 'kelompok-v1') then
    -- tingkat awal mengikuti urutan; nama yang hanya beda angka setelah huruf (TK B1, TK B2) dianggap setara.
    -- "Kelas 1", "Kelas 2" (angka setelah spasi) tetap tingkat berbeda.
    with d as (
      select trim(u.k) as nama, u.i, regexp_replace(trim(u.k), '([A-Za-z])[0-9]+$', '\1') as dasar
      from public.pengaturan p, unnest(p.daftar_kelompok) with ordinality as u(k, i)
      where p.id = 1 and trim(u.k) <> ''
    ), g as (
      select dasar, dense_rank() over (order by min(i)) as tingkat from d group by dasar
    )
    insert into public.kelompok (nama, tingkat, lulus, urutan)
    select d.nama, g.tingkat, g.tingkat = (select max(tingkat) from g), d.i
    from d join g using (dasar)
    on conflict (nama) do nothing;
    insert into public.migrasi (kode) values ('kelompok-v1');
  end if;
end $$;

create or replace function public.sinkron_daftar_kelompok() returns void
language sql security definer set search_path = public as $$
  update public.pengaturan
     set daftar_kelompok = coalesce((select array_agg(nama order by tingkat, urutan, nama) from public.kelompok), daftar_kelompok),
         updated_at = now()
   where id = 1;
$$;

-- Simpan seluruh daftar kelompok sekaligus.
-- p_data: [{nama, nama_lama?, tingkat, lulus, lembaga?}] (urutan array = urutan tampil)
-- Ganti nama -> siswa, lembaga & jenis biaya ikut pindah. Hapus -> ditolak jika masih ada siswa aktif.
create or replace function public.simpan_kelompok(p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  el       jsonb;
  v_nama   text;
  v_names  text[] := '{}';
  v_lama   text[] := '{}';
  v_sisa   text;
  pakai_lembaga boolean := false;
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'array' or jsonb_array_length(p_data) = 0 then
    raise exception 'Minimal satu kelompok.';
  end if;
  for el in select * from jsonb_array_elements(p_data) loop
    v_nama := trim(coalesce(el->>'nama', ''));
    if v_nama = '' then raise exception 'Nama kelompok tidak boleh kosong.'; end if;
    if v_nama like E'\001%' then raise exception 'Nama kelompok tidak valid.'; end if;
    if v_nama = any(v_names) then raise exception 'Nama kelompok "%" dipakai dua kali.', v_nama; end if;
    if coalesce((el->>'tingkat')::int, 0) not between 1 and 99 then raise exception 'Tingkat kelompok "%" harus angka 1–99.', v_nama; end if;
    if el ? 'lembaga' then
      pakai_lembaga := true;
      if nullif(el->>'lembaga', '') is not null and not exists (select 1 from public.lembaga where kode = el->>'lembaga') then
        raise exception 'Lembaga untuk kelompok "%" tidak dikenal.', v_nama;
      end if;
    end if;
    v_names := v_names || v_nama;
    v_lama  := v_lama || coalesce(nullif(trim(el->>'nama_lama'), ''), v_nama);
  end loop;

  -- kelompok yang dihapus tidak boleh masih punya siswa aktif
  select string_agg(k.nama, ', ') into v_sisa
  from public.kelompok k
  where not (k.nama = any(v_lama))
    and exists (select 1 from public.siswa s where s.kelompok = k.nama and s.status = 'aktif');
  if v_sisa is not null then
    raise exception 'Kelompok % masih punya siswa aktif. Pindahkan siswanya dulu (Data Siswa → centang → Pindahkan ke kelompok).', v_sisa;
  end if;

  -- ganti nama (dua tahap agar pertukaran nama A<->B aman)
  for el in select * from jsonb_array_elements(p_data) loop
    if nullif(trim(el->>'nama_lama'), '') is not null and trim(el->>'nama_lama') <> trim(el->>'nama') then
      update public.siswa set kelompok = E'\001' || trim(el->>'nama') where kelompok = trim(el->>'nama_lama');
      update public.lembaga set kelompok = array_replace(kelompok, trim(el->>'nama_lama'), E'\001' || trim(el->>'nama')) where trim(el->>'nama_lama') = any(kelompok);
      update public.jenis_biaya set kelompok_tujuan = E'\001' || trim(el->>'nama') where kelompok_tujuan = trim(el->>'nama_lama');
    end if;
  end loop;
  update public.siswa set kelompok = substr(kelompok, 2) where kelompok like E'\001%';
  update public.lembaga set kelompok = array(select case when x like E'\001%' then substr(x, 2) else x end from unnest(kelompok) x) where true;
  update public.jenis_biaya set kelompok_tujuan = substr(kelompok_tujuan, 2) where kelompok_tujuan like E'\001%';

  delete from public.kelompok where true;
  insert into public.kelompok (nama, tingkat, lulus, urutan)
  select trim(e.v->>'nama'), (e.v->>'tingkat')::int, coalesce((e.v->>'lulus')::boolean, false), e.i
  from jsonb_array_elements(p_data) with ordinality as e(v, i);

  -- keanggotaan lembaga
  if pakai_lembaga then
    update public.lembaga l set kelompok = coalesce((
      select array_agg(trim(e.v->>'nama') order by e.i)
      from jsonb_array_elements(p_data) with ordinality as e(v, i)
      where e.v->>'lembaga' = l.kode), '{}') where true;
  else
    update public.lembaga set kelompok = array(select x from unnest(kelompok) x where x = any(v_names)) where true;
  end if;
  update public.jenis_biaya set kelompok_tujuan = null where kelompok_tujuan is not null and not (kelompok_tujuan = any(v_names));

  perform public.sinkron_daftar_kelompok();
  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan)
  values (auth.uid(), 'KELOMPOK', 'kelompok', array_to_string(v_names, ', '));
end $$;

-- Migrasi satu kali: uang masuk & seragam lama menjadi jenis biaya + biaya baru
do $$
begin
  if not exists (select 1 from public.migrasi where kode = 'jenis-biaya-v1') then
    insert into public.jenis_biaya (kode, nama, nominal, berlaku, kelompok_tujuan, urutan)
    select 'uang_masuk', 'Uang Masuk', nominal_uang_masuk, 'baru', null, 1 from public.pengaturan where id = 1
    union all select 'seragam', 'Seragam', nominal_seragam, 'baru', null, 2 from public.pengaturan where id = 1
    union all select 'dana_pembangunan', 'Dana Pembangunan', 50000, 'baru', null, 3
    union all select 'uang_atk', 'Uang ATK', 200000, 'baru', null, 4
    union all select 'daftar_ulang', 'Daftar Ulang', 150000, 'daftar_ulang',
                     coalesce((select daftar_kelompok[2] from public.pengaturan where id = 1), 'Kelompok B'), 5
    on conflict (kode) do nothing;
    insert into public.migrasi (kode) values ('jenis-biaya-v1');
  end if;
end $$;

-- Tagihan & pembayaran kini memakai kode jenis_biaya (bukan hanya uang_masuk/seragam)
alter table public.tagihan_lain    drop constraint if exists tagihan_lain_jenis_check;
alter table public.pembayaran_lain drop constraint if exists pembayaran_lain_jenis_check;
alter table public.tagihan_lain    drop constraint if exists tagihan_lain_siswa_id_jenis_key;
alter table public.tagihan_lain    add column if not exists tahun_ajaran text;
-- tagihan lama: tahun ajaran = tahun ajaran saat siswa masuk
update public.tagihan_lain t
   set tahun_ajaran = public.tahun_ajaran_dari(extract(month from s.tanggal_masuk)::int, extract(year from s.tanggal_masuk)::int)
  from public.siswa s
 where s.id = t.siswa_id and t.tahun_ajaran is null;
-- jenis yang belum terdaftar (jaga-jaga) dibuatkan agar relasi tetap sah
insert into public.jenis_biaya (kode, nama, berlaku, aktif)
select distinct t.jenis, initcap(replace(t.jenis, '_', ' ')), 'manual', false
from public.tagihan_lain t where t.jenis ~ '^[a-z0-9_]+$' and t.jenis <> 'spp'
on conflict (kode) do nothing;
alter table public.tagihan_lain alter column tahun_ajaran set not null;
create unique index if not exists tagihan_lain_unik on public.tagihan_lain (siswa_id, jenis, tahun_ajaran);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'tagihan_lain_jenis_fkey') then
    alter table public.tagihan_lain add constraint tagihan_lain_jenis_fkey
      foreign key (jenis) references public.jenis_biaya (kode) on update cascade on delete restrict;
  end if;
end $$;

-- Nominal SPP satu siswa untuk satu bulan:
-- keringanan -> tarif semester lembaganya -> SPP standar lembaganya -> tarif semester umum -> SPP standar umum
create or replace function public.nominal_spp_bulan(p_siswa public.siswa, p_bulan int, p_tahun int)
returns int language sql stable security definer set search_path = public as $$
  with lk as (select public.lembaga_dari_kelompok(p_siswa.kelompok) as kode)
  select coalesce(
    p_siswa.nominal_spp_khusus,
    (select t.nominal from public.tarif_spp t, lk
      where lk.kode is not null and t.lembaga = lk.kode
        and t.tahun_ajaran = public.tahun_ajaran_dari(p_bulan, p_tahun)
        and t.semester = case when p_bulan >= 7 then 1 else 2 end),
    (select l.nominal_spp from public.lembaga l, lk where l.kode = lk.kode),
    (select nominal from public.tarif_spp
      where lembaga = '' and tahun_ajaran = public.tahun_ajaran_dari(p_bulan, p_tahun)
        and semester = case when p_bulan >= 7 then 1 else 2 end),
    (select nominal_spp from public.pengaturan where id = 1));
$$;

-- ---------------------------------------------------------------------
-- 3. TRIGGER
-- ---------------------------------------------------------------------

-- Profil otomatis untuk setiap akun baru. Akun pertama otomatis jadi admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profil (id, nama, email, peran)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'nama',''), split_part(new.email,'@',1)),
          new.email,
          case when exists (select 1 from public.profil where peran = 'admin') then 'petugas' else 'admin' end)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Akun yang sudah ada sebelum skema dijalankan
insert into public.profil (id, nama, email, peran)
select u.id, split_part(u.email,'@',1), u.email, 'petugas'
from auth.users u on conflict (id) do nothing;
update public.profil set peran = 'admin'
where id = (select id from public.profil order by created_at, id limit 1)
  and not exists (select 1 from public.profil where peran = 'admin');

-- NIS otomatis: <kode sekolah>-2026-001
create or replace function public.set_nis() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  th    text;
  kd    text := coalesce((select kode_sekolah from public.pengaturan where id = 1), 'SKL');
  lk    text := public.lembaga_dari_kelompok(new.kelompok);
  kunci text;
begin
  if new.nis is null or trim(new.nis) = '' then
    th := to_char(coalesce(new.tanggal_masuk, public.hari_ini()), 'YYYY');
    kunci := 'NIS-' || th;
    if lk is not null and coalesce((select nomor_per_lembaga from public.pengaturan where id = 1), true) then
      kd := lk; kunci := 'NIS-' || lk || '-' || th;
    end if;
    loop
      new.nis := kd || '-' || th || '-' || lpad(public.next_nomor(kunci)::text, 3, '0');
      exit when not exists (select 1 from public.siswa where nis = new.nis);
    end loop;
  else
    new.nis := trim(new.nis);
  end if;
  return new;
end $$;

drop trigger if exists trg_set_nis on public.siswa;
create trigger trg_set_nis before insert on public.siswa
  for each row execute function public.set_nis();

-- Log audit
create or replace function public.catat_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('app.hapus_massal', true) = '1' then return coalesce(new, old); end if;
  insert into public.log_aktivitas (user_id, aksi, tabel, data)
  values (auth.uid(), tg_op, tg_table_name,
          case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end);
  return coalesce(new, old);
end $$;

drop trigger if exists trg_log_spp on public.pembayaran_spp;
create trigger trg_log_spp after insert or update or delete on public.pembayaran_spp
  for each row execute function public.catat_log();
drop trigger if exists trg_log_lain on public.pembayaran_lain;
create trigger trg_log_lain after insert or update or delete on public.pembayaran_lain
  for each row execute function public.catat_log();
drop trigger if exists trg_log_tagihan on public.tagihan_lain;
create trigger trg_log_tagihan after insert or update or delete on public.tagihan_lain
  for each row execute function public.catat_log();
drop trigger if exists trg_log_biaya on public.jenis_biaya;
create trigger trg_log_biaya after insert or update or delete on public.jenis_biaya
  for each row execute function public.catat_log();
drop trigger if exists trg_log_tarif on public.tarif_spp;
create trigger trg_log_tarif after insert or update or delete on public.tarif_spp
  for each row execute function public.catat_log();
drop trigger if exists trg_log_siswa on public.siswa;
create trigger trg_log_siswa after insert or update or delete on public.siswa
  for each row execute function public.catat_log();

-- ---------------------------------------------------------------------
-- 4. FUNGSI TRANSAKSI (dipanggil aplikasi lewat supabase.rpc)
-- ---------------------------------------------------------------------

-- Bayar SPP beberapa bulan sekaligus. p_bulan = [{"bulan":7,"tahun":2026}, ...]
-- Nominal tiap bulan mengikuti tarif semester (atau keringanan siswa).
create or replace function public.bayar_spp(
  p_siswa_id uuid, p_bulan jsonb, p_tanggal date default null, p_catatan text default null)
returns text
language plpgsql security definer set search_path = public as $$
declare
  s        public.siswa%rowtype;
  v_nom    int;
  v_tgl    date := coalesce(p_tanggal, public.hari_ini());
  v_kw     text;
  el       jsonb;
  b        int;
  t        int;
  nama_bln text[] := array['Januari','Februari','Maret','April','Mei','Juni','Juli',
                           'Agustus','September','Oktober','November','Desember'];
begin
  if not public.is_staff() then raise exception 'Akses ditolak. Silakan login.'; end if;
  select * into s from public.siswa where id = p_siswa_id;
  if not found or not public.boleh_akses_siswa(p_siswa_id) then raise exception 'Data siswa tidak ditemukan.'; end if;
  if p_bulan is null or jsonb_typeof(p_bulan) <> 'array' or jsonb_array_length(p_bulan) = 0 then
    raise exception 'Pilih minimal satu bulan.';
  end if;
  if v_tgl > public.hari_ini() then raise exception 'Tanggal bayar tidak boleh di masa depan.'; end if;

  v_kw := public.buat_no_kwitansi(v_tgl, public.lembaga_dari_kelompok(s.kelompok));

  for el in select * from jsonb_array_elements(p_bulan) loop
    b := (el->>'bulan')::int;
    t := (el->>'tahun')::int;
    if b is null or t is null or b not between 1 and 12 then
      raise exception 'Data bulan tidak valid.';
    end if;
    if make_date(t, b, 1) < date_trunc('month', s.tanggal_masuk)::date then
      raise exception 'Bulan % % sebelum tanggal masuk siswa (tidak wajib).', nama_bln[b], t;
    end if;
    v_nom := public.nominal_spp_bulan(s, b, t);
    if v_nom = 0 then
      raise exception 'SPP bulan % % untuk % bernilai Rp 0 (bebas SPP).', nama_bln[b], t, s.nama_anak;
    end if;
    begin
      insert into public.pembayaran_spp
        (siswa_id, tahun_ajaran, semester, bulan, tahun, nominal, tanggal_bayar, no_kwitansi, petugas_id, catatan)
      values
        (s.id, public.tahun_ajaran_dari(b, t), case when b >= 7 then 1 else 2 end,
         b, t, v_nom, v_tgl, v_kw, auth.uid(), nullif(trim(p_catatan),''));
    exception when unique_violation then
      raise exception 'SPP bulan % % untuk % sudah lunas.', nama_bln[b], t, s.nama_anak;
    end;
  end loop;
  return v_kw;
end $$;

-- Fungsi lama (diganti bayar_tagihan)
drop function if exists public.bayar_lain(uuid, text, int, date, text);

-- Buat tagihan biaya untuk satu siswa (petugas & admin)
create or replace function public.buat_tagihan(
  p_siswa_id uuid, p_jenis text, p_tahun_ajaran text default null, p_total int default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  jb    public.jenis_biaya%rowtype;
  v_ta  text := coalesce(p_tahun_ajaran, (select tahun_ajaran_aktif from public.pengaturan where id = 1));
  v_id  uuid;
  v_nom int;
begin
  if not public.is_staff() then raise exception 'Akses ditolak. Silakan login.'; end if;
  select * into jb from public.jenis_biaya where kode = p_jenis;
  if not found then raise exception 'Jenis biaya tidak dikenal.'; end if;
  if not exists (select 1 from public.siswa where id = p_siswa_id) or not public.boleh_akses_siswa(p_siswa_id) then
    raise exception 'Data siswa tidak ditemukan.';
  end if;
  v_nom := public.nominal_biaya(p_jenis, (select kelompok from public.siswa where id = p_siswa_id));
  if coalesce(p_total, v_nom) <= 0 then raise exception 'Nominal % belum diatur (atau tidak berlaku untuk lembaga siswa ini).', jb.nama; end if;
  if p_total is not null and not public.is_admin() and p_total <> v_nom then
    raise exception 'Hanya admin yang boleh mengubah nominal tagihan.';
  end if;
  insert into public.tagihan_lain (siswa_id, jenis, tahun_ajaran, total_tagihan)
  values (p_siswa_id, p_jenis, v_ta, coalesce(p_total, v_nom))
  on conflict (siswa_id, jenis, tahun_ajaran) do nothing
  returning id into v_id;
  if v_id is null then raise exception 'Tagihan % tahun ajaran % sudah ada untuk siswa ini.', jb.nama, v_ta; end if;
  return v_id;
end $$;

-- Tagihkan satu jenis biaya ke banyak siswa aktif sekaligus (admin). Yang sudah punya dilewati.
drop function if exists public.terapkan_biaya(text, text, text);
create or replace function public.terapkan_biaya(p_jenis text, p_kelompok text default null, p_tahun_ajaran text default null, p_lembaga text default null)
returns int
language plpgsql security definer set search_path = public as $$
declare
  jb   public.jenis_biaya%rowtype;
  v_ta text := coalesce(p_tahun_ajaran, (select tahun_ajaran_aktif from public.pengaturan where id = 1));
  n    int;
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  select * into jb from public.jenis_biaya where kode = p_jenis;
  if not found then raise exception 'Jenis biaya tidak dikenal.'; end if;
  if jb.nominal <= 0 and not exists (select 1 from jsonb_each_text(jb.nominal_lembaga) e where e.value::int > 0) then
    raise exception 'Nominal % masih Rp 0. Atur dulu nominalnya.', jb.nama;
  end if;
  insert into public.tagihan_lain (siswa_id, jenis, tahun_ajaran, total_tagihan)
  select x.id, jb.kode, v_ta, x.nom from (
    select s.id, public.nominal_biaya(jb.kode, s.kelompok) as nom from public.siswa s
    where s.status = 'aktif' and (p_kelompok is null or s.kelompok = p_kelompok)
      and (p_lembaga is null or public.lembaga_dari_kelompok(s.kelompok) = p_lembaga)
  ) x where x.nom > 0
  on conflict (siswa_id, jenis, tahun_ajaran) do nothing;
  get diagnostics n = row_count;
  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan)
  values (auth.uid(), 'TAGIHKAN', 'tagihan_lain', format('%s ke %s siswa (%s, TA %s)', jb.nama, n, coalesce(p_kelompok, p_lembaga, 'semua'), v_ta));
  return n;
end $$;

-- Bayar tagihan biaya (boleh dicicil)
create or replace function public.bayar_tagihan(
  p_tagihan_id uuid, p_nominal int, p_tanggal date default null, p_catatan text default null)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_tag   public.tagihan_lain%rowtype;
  v_nama  text;
  v_sudah int;
  v_tgl   date := coalesce(p_tanggal, public.hari_ini());
  v_kw    text;
begin
  if not public.is_staff() then raise exception 'Akses ditolak. Silakan login.'; end if;
  if p_nominal is null or p_nominal <= 0 then raise exception 'Nominal harus lebih dari 0.'; end if;
  if v_tgl > public.hari_ini() then raise exception 'Tanggal bayar tidak boleh di masa depan.'; end if;
  select * into v_tag from public.tagihan_lain where id = p_tagihan_id for update;
  if not found or not public.boleh_akses_siswa(v_tag.siswa_id) then raise exception 'Tagihan tidak ditemukan.'; end if;
  select nama into v_nama from public.jenis_biaya where kode = v_tag.jenis;
  select coalesce(sum(nominal),0) into v_sudah from public.pembayaran_lain where tagihan_id = v_tag.id;
  if v_sudah >= v_tag.total_tagihan then raise exception '% sudah lunas.', v_nama; end if;
  if p_nominal > v_tag.total_tagihan - v_sudah then
    raise exception 'Nominal melebihi sisa tagihan % (sisa Rp %).', v_nama,
      replace(to_char(v_tag.total_tagihan - v_sudah, 'FM999,999,999'), ',', '.');
  end if;
  v_kw := public.buat_no_kwitansi(v_tgl, public.lembaga_dari_kelompok((select kelompok from public.siswa where id = v_tag.siswa_id)));
  insert into public.pembayaran_lain
    (tagihan_id, siswa_id, jenis, nominal, tanggal_bayar, no_kwitansi, petugas_id, catatan)
  values (v_tag.id, v_tag.siswa_id, v_tag.jenis, p_nominal, v_tgl, v_kw, auth.uid(), nullif(trim(p_catatan),''));
  return v_kw;
end $$;

-- Bayar beberapa tagihan biaya sekaligus dalam SATU kwitansi (boleh sebagian/cicil per tagihan)
-- p_items = [{"tagihan_id":"...","nominal":50000}, ...]  (semua tagihan harus milik siswa yang sama)
create or replace function public.bayar_tagihan_banyak(
  p_items jsonb, p_tanggal date default null, p_catatan text default null)
returns text
language plpgsql security definer set search_path = public as $$
declare
  el      jsonb;
  v_tag   public.tagihan_lain%rowtype;
  v_nama  text;
  v_nom   int;
  v_sudah int;
  v_siswa uuid;
  v_tgl   date := coalesce(p_tanggal, public.hari_ini());
  v_kw    text;
  v_ids   uuid[] := '{}';
begin
  if not public.is_staff() then raise exception 'Akses ditolak. Silakan login.'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Pilih minimal satu biaya yang dibayar.';
  end if;
  if v_tgl > public.hari_ini() then raise exception 'Tanggal bayar tidak boleh di masa depan.'; end if;
  select t.siswa_id into v_siswa from public.tagihan_lain t where t.id = (p_items->0->>'tagihan_id')::uuid;
  if v_siswa is null or not public.boleh_akses_siswa(v_siswa) then raise exception 'Tagihan tidak ditemukan.'; end if;
  v_kw := public.buat_no_kwitansi(v_tgl, public.lembaga_dari_kelompok((select kelompok from public.siswa where id = v_siswa)));
  for el in select * from jsonb_array_elements(p_items) loop
    v_nom := (el->>'nominal')::int;
    select * into v_tag from public.tagihan_lain where id = (el->>'tagihan_id')::uuid for update;
    if not found then raise exception 'Tagihan tidak ditemukan.'; end if;
    if v_tag.id = any(v_ids) then raise exception 'Tagihan yang sama dipilih dua kali.'; end if;
    v_ids := v_ids || v_tag.id;
    if v_siswa <> v_tag.siswa_id then raise exception 'Semua tagihan dalam satu kwitansi harus milik siswa yang sama.';
    end if;
    select nama into v_nama from public.jenis_biaya where kode = v_tag.jenis;
    if v_nom is null or v_nom <= 0 then raise exception 'Nominal % harus lebih dari 0.', v_nama; end if;
    select coalesce(sum(nominal),0) into v_sudah from public.pembayaran_lain where tagihan_id = v_tag.id;
    if v_sudah >= v_tag.total_tagihan then raise exception '% sudah lunas.', v_nama; end if;
    if v_nom > v_tag.total_tagihan - v_sudah then
      raise exception 'Nominal % melebihi sisa tagihan (sisa Rp %).', v_nama,
        replace(to_char(v_tag.total_tagihan - v_sudah, 'FM999,999,999'), ',', '.');
    end if;
    insert into public.pembayaran_lain
      (tagihan_id, siswa_id, jenis, nominal, tanggal_bayar, no_kwitansi, petugas_id, catatan)
    values (v_tag.id, v_tag.siswa_id, v_tag.jenis, v_nom, v_tgl, v_kw, auth.uid(), nullif(trim(p_catatan),''));
  end loop;
  return v_kw;
end $$;

-- Batalkan transaksi berdasarkan nomor kwitansi (khusus admin, wajib alasan)
create or replace function public.batal_kwitansi(p_no_kwitansi text, p_alasan text)
returns int
language plpgsql security definer set search_path = public as $$
declare n1 int; n2 int;
begin
  if not public.is_admin() then raise exception 'Hanya admin yang boleh membatalkan transaksi.'; end if;
  if coalesce(length(trim(p_alasan)),0) < 5 then raise exception 'Alasan pembatalan wajib diisi (min. 5 huruf).'; end if;
  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan, data)
  values (auth.uid(), 'BATAL', 'kwitansi', 'No ' || p_no_kwitansi || ' - ' || trim(p_alasan),
          jsonb_build_object(
            'spp',  (select jsonb_agg(to_jsonb(x)) from public.pembayaran_spp  x where no_kwitansi = p_no_kwitansi),
            'lain', (select jsonb_agg(to_jsonb(y)) from public.pembayaran_lain y where no_kwitansi = p_no_kwitansi)));
  delete from public.pembayaran_spp  where no_kwitansi = p_no_kwitansi; get diagnostics n1 = row_count;
  delete from public.pembayaran_lain where no_kwitansi = p_no_kwitansi; get diagnostics n2 = row_count;
  if n1 + n2 = 0 then raise exception 'Kwitansi % tidak ditemukan.', p_no_kwitansi; end if;
  return n1 + n2;
end $$;

-- Naik tahun ajaran: kelompok bertanda lulus (tingkat akhir) -> lulus, lainnya naik ke tingkat berikutnya.
-- Biaya "daftar ulang" otomatis ditagihkan ke siswa yang naik ke kelompok tujuannya.
create or replace function public.naik_tahun_ajaran()
returns text
language plpgsql security definer set search_path = public as $$
declare
  p     public.pengaturan%rowtype;
  k     text[];
  n     int;
  baru  text;
  i     int;
  naik  uuid[] := '{}';
  ids   uuid[];
  v_tag int := 0;
  m     int;
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  select * into p from public.pengaturan where id = 1;
  k := p.daftar_kelompok; n := coalesce(array_length(k,1),0);
  baru := (split_part(p.tahun_ajaran_aktif,'/',1)::int + 1) || '/' || (split_part(p.tahun_ajaran_aktif,'/',2)::int + 1);
  if exists (select 1 from public.kelompok) then
    -- tingkat akhir (lulus) atau tanpa tingkat berikutnya -> lulus
    update public.siswa s set status = 'lulus'
    from public.kelompok kk
    where s.status = 'aktif' and s.kelompok = kk.nama
      and (kk.lulus or not exists (select 1 from public.kelompok k2 where k2.tingkat > kk.tingkat));
    -- lainnya naik ke kelompok pertama pada tingkat berikutnya (sekali jalan, tanpa naik dua kali)
    with peta as (
      select kk.nama, (select k2.nama from public.kelompok k2 where k2.tingkat > kk.tingkat
                       order by k2.tingkat, k2.urutan, k2.nama limit 1) as tujuan
      from public.kelompok kk where not kk.lulus
    ), u as (
      update public.siswa s set kelompok = peta.tujuan
      from peta where s.status = 'aktif' and s.kelompok = peta.nama and peta.tujuan is not null
      returning s.id
    )
    select coalesce(array_agg(id), '{}') into naik from u;
  elsif n > 0 then
    update public.siswa set status = 'lulus' where status = 'aktif' and kelompok = k[n];
    for i in reverse n-1 .. 1 loop
      with u as (update public.siswa set kelompok = k[i+1] where status = 'aktif' and kelompok = k[i] returning id)
      select coalesce(array_agg(id), '{}') into ids from u;
      naik := naik || ids;
    end loop;
  end if;
  update public.pengaturan set tahun_ajaran_aktif = baru, updated_at = now() where id = 1;
  -- tagihan daftar ulang untuk siswa yang baru saja naik
  insert into public.tagihan_lain (siswa_id, jenis, tahun_ajaran, total_tagihan)
  select x.id, x.kode, baru, x.nom from (
    select s.id, jb.kode, public.nominal_biaya(jb.kode, s.kelompok) as nom
    from public.siswa s join public.jenis_biaya jb on jb.kelompok_tujuan = s.kelompok
    where s.id = any(naik) and jb.berlaku = 'daftar_ulang' and jb.aktif
  ) x where x.nom > 0
  on conflict (siswa_id, jenis, tahun_ajaran) do nothing;
  get diagnostics v_tag = row_count;
  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan)
  values (auth.uid(), 'NAIK_TA', 'pengaturan', p.tahun_ajaran_aktif || ' -> ' || baru || ', tagihan daftar ulang: ' || v_tag);
  return baru;
end $$;

-- Buat ulang QR (kartu hilang). Kartu lama tidak berlaku lagi.
create or replace function public.ganti_qr(p_siswa_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid := gen_random_uuid();
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  update public.siswa set qr_token = v where id = p_siswa_id;
  if not found then raise exception 'Data siswa tidak ditemukan.'; end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- 4b. MANAJEMEN AKUN (admin membuat & mengelola akun dari aplikasi)
-- ---------------------------------------------------------------------

-- Pengaman: harus selalu ada minimal satu admin aktif
create or replace function public.jaga_admin_terakhir() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profil where peran = 'admin' and aktif) then
    raise exception 'Harus ada minimal satu admin aktif.';
  end if;
  return null;
end $$;
drop trigger if exists trg_jaga_admin on public.profil;
create constraint trigger trg_jaga_admin after update or delete on public.profil
  deferrable initially deferred for each row execute function public.jaga_admin_terakhir();

-- Daftar akun beserta email, login terakhir, dan status
drop function if exists public.daftar_akun();
create or replace function public.daftar_akun()
returns table (id uuid, nama text, email text, peran text, aktif boolean, login_terakhir timestamptz, dibuat timestamptz, lembaga text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  return query
    select p.id, p.nama, coalesce(u.email, p.email)::text, p.peran, p.aktif, u.last_sign_in_at, p.created_at, p.lembaga
    from public.profil p left join auth.users u on u.id = p.id
    order by p.created_at;
end $$;

-- Batasi akun petugas ke satu lembaga (null = semua lembaga)
create or replace function public.atur_lembaga_akun(p_user_id uuid, p_lembaga text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  if p_lembaga is not null and not exists (select 1 from public.lembaga where kode = p_lembaga) then
    raise exception 'Lembaga tidak dikenal.';
  end if;
  update public.profil set lembaga = nullif(p_lembaga, '') where id = p_user_id;
  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan)
  values (auth.uid(), 'AKUN_LEMBAGA', 'profil', coalesce(p_lembaga, 'semua lembaga'));
end $$;

-- Buat akun baru (langsung aktif, tanpa konfirmasi email)
create or replace function public.buat_akun(p_email text, p_password text, p_nama text, p_peran text default 'petugas')
returns uuid
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_id    uuid := gen_random_uuid();
  v_email text := lower(trim(p_email));
  v_nama  text := trim(p_nama);
begin
  if not public.is_admin() then raise exception 'Hanya admin yang boleh membuat akun.'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Format email tidak valid.'; end if;
  if coalesce(length(p_password),0) < 6 then raise exception 'Kata sandi minimal 6 karakter.'; end if;
  if coalesce(length(v_nama),0) = 0 then raise exception 'Nama wajib diisi.'; end if;
  if p_peran not in ('admin','petugas') then raise exception 'Peran tidak valid.'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Email % sudah terdaftar.', v_email;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    crypt(p_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('nama', v_nama), now(), now(),
    '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', now(), now(), now());

  -- profil dibuat oleh trigger on_auth_user_created; pastikan nama & peran sesuai
  insert into public.profil (id, nama, email, peran) values (v_id, v_nama, v_email, p_peran)
  on conflict (id) do update set nama = excluded.nama, email = excluded.email, peran = excluded.peran;

  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan)
  values (auth.uid(), 'BUAT_AKUN', 'profil', v_nama || ' <' || v_email || '> sebagai ' || p_peran);
  return v_id;
end $$;

-- Ganti kata sandi akun lain (lupa sandi)
create or replace function public.reset_sandi_akun(p_user_id uuid, p_password text)
returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  if coalesce(length(p_password),0) < 6 then raise exception 'Kata sandi minimal 6 karakter.'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now()
  where id = p_user_id;
  if not found then raise exception 'Akun tidak ditemukan.'; end if;
  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan)
  values (auth.uid(), 'RESET_SANDI', 'profil', (select nama from public.profil where id = p_user_id));
end $$;

-- Nonaktifkan / aktifkan akun (akun nonaktif tidak bisa login & tidak bisa membuka data)
create or replace function public.atur_status_akun(p_user_id uuid, p_aktif boolean)
returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  if p_user_id = auth.uid() and not p_aktif then raise exception 'Tidak bisa menonaktifkan akun sendiri.'; end if;
  update public.profil set aktif = p_aktif where id = p_user_id;
  if not found then raise exception 'Akun tidak ditemukan.'; end if;
  update auth.users set banned_until = case when p_aktif then null else 'infinity'::timestamptz end, updated_at = now()
  where id = p_user_id;
  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan)
  values (auth.uid(), case when p_aktif then 'AKTIFKAN_AKUN' else 'NONAKTIFKAN_AKUN' end, 'profil',
          (select nama from public.profil where id = p_user_id));
end $$;

-- Hapus akun (hanya jika belum pernah mencatat transaksi; jika sudah, nonaktifkan saja)
create or replace function public.hapus_akun(p_user_id uuid)
returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_nama text;
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  if p_user_id = auth.uid() then raise exception 'Tidak bisa menghapus akun sendiri.'; end if;
  if exists (select 1 from public.pembayaran_spp where petugas_id = p_user_id)
     or exists (select 1 from public.pembayaran_lain where petugas_id = p_user_id) then
    raise exception 'Akun ini sudah pernah mencatat pembayaran. Nonaktifkan saja agar riwayat petugas tetap tercatat.';
  end if;
  select nama into v_nama from public.profil where id = p_user_id;
  if v_nama is null then raise exception 'Akun tidak ditemukan.'; end if;
  delete from auth.users where id = p_user_id;   -- profil ikut terhapus (cascade)
  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan)
  values (auth.uid(), 'HAPUS_AKUN', 'profil', v_nama);
end $$;

-- Hapus data untuk mulai dari awal (khusus admin). Akun & pengaturan TIDAK ikut terhapus.
--   'transaksi' : semua pembayaran SPP, uang masuk, seragam (data siswa tetap)
--   'semua'     : semua siswa + semua transaksi + nomor urut NIS/kwitansi kembali ke awal
-- Pengaman: wajib ketik HAPUS dan memasukkan kata sandi login admin (diperiksa di server).
drop function if exists public.hapus_data(text, text);
create or replace function public.hapus_data(p_mode text, p_konfirmasi text, p_sandi text)
returns text
language plpgsql security definer set search_path = public, extensions, auth as $$
declare n_siswa int := 0; n_spp int; n_lain int;
begin
  if not public.is_admin() then raise exception 'Hanya admin.'; end if;
  if p_konfirmasi is distinct from 'HAPUS' then raise exception 'Ketik HAPUS untuk konfirmasi.'; end if;
  if p_mode not in ('transaksi','semua') then raise exception 'Pilihan tidak valid.'; end if;
  if not exists (select 1 from auth.users
                 where id = auth.uid() and encrypted_password = crypt(coalesce(p_sandi, ''), encrypted_password)) then
    raise exception 'Kata sandi salah. Tidak ada data yang dihapus.';
  end if;
  perform set_config('app.hapus_massal', '1', true);
  delete from public.pembayaran_lain where true; get diagnostics n_lain = row_count;
  delete from public.pembayaran_spp  where true; get diagnostics n_spp  = row_count;
  if p_mode = 'semua' then
    delete from public.tagihan_lain where true;
    delete from public.siswa where true; get diagnostics n_siswa = row_count;
    delete from public.nomor_urut where true;
  else
    delete from public.nomor_urut where kunci like 'KW-%';
  end if;
  perform set_config('app.hapus_massal', '0', true);
  insert into public.log_aktivitas (user_id, aksi, tabel, keterangan)
  values (auth.uid(), 'HAPUS_DATA', p_mode,
          format('%s siswa, %s pembayaran SPP, %s pembayaran biaya lain dihapus', n_siswa, n_spp, n_lain));
  return format('%s siswa, %s pembayaran SPP, %s pembayaran biaya lain dihapus.', n_siswa, n_spp, n_lain);
end $$;

-- ---------------------------------------------------------------------
-- 4c. DETAK DATABASE (mencegah proyek Supabase gratis dijeda karena tidak aktif)
-- ---------------------------------------------------------------------
-- Dipanggil otomatis oleh GitHub Actions (.github/workflows/jaga-database.yml) 2x seminggu.
-- Hanya mencatat waktu; tidak membuka data siswa apa pun.
create table if not exists public.detak (
  id     int primary key default 1 check (id = 1),
  waktu  timestamptz not null default now(),
  jumlah bigint not null default 0
);

-- Identitas sekolah untuk halaman login (sebelum login): hanya nama, logo & warna, tanpa data siswa
create or replace function public.identitas_publik() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('nama_singkat', nama_singkat, 'nama_lembaga', nama_lembaga, 'alamat_1', alamat_1,
                           'logo', logo, 'warna_tema', warna_tema, 'warna_aksen', warna_aksen)
  from public.pengaturan where id = 1;
$$;

create or replace function public.ping()
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v public.detak%rowtype;
begin
  insert into public.detak (id, waktu, jumlah) values (1, now(), 1)
  on conflict (id) do update set waktu = now(), jumlah = public.detak.jumlah + 1
  returning * into v;
  return jsonb_build_object('ok', true, 'waktu', v.waktu, 'ke', v.jumlah);
end $$;

-- ---------------------------------------------------------------------
-- 4d. BACKUP OTOMATIS (dipanggil GitHub Actions .github/workflows/backup-gdrive.yml)
-- Hanya MEMBACA data. Wajib kunci backup; yang tersimpan di database hanya hash-nya.
-- Ganti/aktifkan kunci: update public.kunci_backup set hash = crypt('KUNCI-BARU', gen_salt('bf')) where id = 1;
-- ---------------------------------------------------------------------
create table if not exists public.kunci_backup (
  id    int primary key default 1 check (id = 1),
  hash  text
);
drop function if exists public.backup_data(text);
create or replace function public.backup_data(p_kunci text) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare h text := (select hash from public.kunci_backup where id = 1);
begin
  if h is null or coalesce(length(p_kunci), 0) < 20 or crypt(p_kunci, h) <> h then
    raise exception 'Kunci backup salah.';
  end if;
  return json_build_object(
    'dibuat',          now(),
    'pengaturan',      (select coalesce(json_agg(to_json(x)), '[]'::json) from public.pengaturan x),
    'lembaga',         (select coalesce(json_agg(to_json(x) order by x.urutan, x.kode), '[]'::json) from public.lembaga x),
    'kelompok',        (select coalesce(json_agg(to_json(x) order by x.tingkat, x.urutan), '[]'::json) from public.kelompok x),
    'siswa',           (select coalesce(json_agg(to_json(x) order by x.kelompok, x.nama_anak), '[]'::json) from public.siswa x),
    'pembayaran_spp',  (select coalesce(json_agg(to_json(x) order by x.tanggal_bayar, x.no_kwitansi), '[]'::json) from public.pembayaran_spp x),
    'tagihan_lain',    (select coalesce(json_agg(to_json(x) order by x.created_at), '[]'::json) from public.tagihan_lain x),
    'pembayaran_lain', (select coalesce(json_agg(to_json(x) order by x.tanggal_bayar, x.no_kwitansi), '[]'::json) from public.pembayaran_lain x),
    'jenis_biaya',     (select coalesce(json_agg(to_json(x) order by x.urutan), '[]'::json) from public.jenis_biaya x),
    'tarif_spp',       (select coalesce(json_agg(to_json(x) order by x.tahun_ajaran, x.semester), '[]'::json) from public.tarif_spp x),
    'profil',          (select coalesce(json_agg(to_json(x) order by x.created_at), '[]'::json) from public.profil x),
    'nomor_urut',      (select coalesce(json_agg(to_json(x) order by x.kunci), '[]'::json) from public.nomor_urut x),
    'log_aktivitas',   (select coalesce(json_agg(to_json(x) order by x.id), '[]'::json) from public.log_aktivitas x
                          where x.created_at > now() - interval '400 days'));
end $$;

-- Riwayat backup otomatis (ditampilkan di Pengaturan → Backup Data)
create table if not exists public.riwayat_backup (
  id         bigserial primary key,
  waktu      timestamptz not null default now(),
  status     text not null check (status in ('berhasil','gagal')),
  pesan      text,
  file       text,
  ukuran_kb  int,
  folder     text
);
create or replace function public.catat_backup(p_kunci text, p_status text, p_pesan text default null,
  p_file text default null, p_ukuran_kb int default null, p_folder text default null) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare h text := (select hash from public.kunci_backup where id = 1);
begin
  if h is null or coalesce(length(p_kunci), 0) < 20 or crypt(p_kunci, h) <> h then
    raise exception 'Kunci backup salah.';
  end if;
  insert into public.riwayat_backup (status, pesan, file, ukuran_kb, folder)
  values (p_status, left(p_pesan, 500), left(p_file, 300), p_ukuran_kb, left(p_folder, 300));
  delete from public.riwayat_backup where waktu < now() - interval '400 days';
end $$;

-- ---------------------------------------------------------------------
-- 5. VIEW LAPORAN (bisa dibuka di Supabase Table Editor)
-- ---------------------------------------------------------------------

drop view if exists public.v_status_spp_semester;
create view public.v_status_spp_semester with (security_invoker = true) as
with ta as (
  select split_part(tahun_ajaran_aktif,'/',1)::int as th1, tahun_ajaran_aktif from public.pengaturan where id = 1
), bln as (
  select g as urut, case when g <= 6 then g + 6 else g - 6 end as bulan,
         case when g <= 6 then ta.th1 else ta.th1 + 1 end as tahun,
         case when g <= 6 then 1 else 2 end as semester, ta.tahun_ajaran_aktif
  from ta, generate_series(1,12) g
)
select s.id as siswa_id, s.nis, s.nama_anak, s.nama_wali, s.kelompok, b.tahun_ajaran_aktif as tahun_ajaran,
       b.semester, b.bulan, b.tahun,
       case
         when p.id is not null then 'lunas'
         when make_date(b.tahun,b.bulan,1) < date_trunc('month', s.tanggal_masuk)::date then 'tidak_wajib'
         when public.nominal_spp_bulan(s, b.bulan, b.tahun) = 0 then 'bebas'
         when make_date(b.tahun,b.bulan,1) <= date_trunc('month', public.hari_ini())::date then 'menunggak'
         else 'belum_jatuh_tempo'
       end as status,
       coalesce(p.nominal, public.nominal_spp_bulan(s, b.bulan, b.tahun)) as nominal,
       p.tanggal_bayar, p.no_kwitansi
from public.siswa s
cross join bln b
left join public.pembayaran_spp p on p.siswa_id = s.id and p.bulan = b.bulan and p.tahun = b.tahun
where s.status = 'aktif';

drop view if exists public.v_rekap_tagihan_lain;
create view public.v_rekap_tagihan_lain with (security_invoker = true) as
select s.id as siswa_id, s.nis, s.nama_anak, s.nama_wali, s.kelompok, t.tahun_ajaran,
       t.jenis, jb.nama as nama_biaya, t.total_tagihan,
       coalesce(sum(p.nominal),0)::int as sudah_dibayar,
       (t.total_tagihan - coalesce(sum(p.nominal),0))::int as sisa,
       case when coalesce(sum(p.nominal),0) >= t.total_tagihan then 'Lunas'
            when coalesce(sum(p.nominal),0) > 0 then 'Cicil' else 'Belum Bayar' end as status
from public.tagihan_lain t
join public.siswa s on s.id = t.siswa_id
join public.jenis_biaya jb on jb.kode = t.jenis
left join public.pembayaran_lain p on p.tagihan_id = t.id
group by s.id, t.id, jb.nama;

-- ---------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------

alter table public.profil          enable row level security;
alter table public.pengaturan      enable row level security;
alter table public.siswa           enable row level security;
alter table public.pembayaran_spp  enable row level security;
alter table public.tagihan_lain    enable row level security;
alter table public.pembayaran_lain enable row level security;
alter table public.nomor_urut      enable row level security;
alter table public.log_aktivitas   enable row level security;
alter table public.jenis_biaya     enable row level security;
alter table public.tarif_spp       enable row level security;
alter table public.lembaga         enable row level security;
alter table public.kelompok        enable row level security;
drop policy if exists "kelompok_select" on public.kelompok;
create policy "kelompok_select" on public.kelompok for select to authenticated using (public.is_staff());
drop policy if exists "lembaga_select" on public.lembaga;
create policy "lembaga_select" on public.lembaga for select to authenticated using (public.is_staff());
drop policy if exists "lembaga_tulis" on public.lembaga;
create policy "lembaga_tulis" on public.lembaga for all to authenticated using (public.is_admin()) with check (public.is_admin());
alter table public.migrasi         enable row level security;
alter table public.detak           enable row level security;
alter table public.kunci_backup    enable row level security;
alter table public.riwayat_backup  enable row level security;
drop policy if exists "riwayat_backup_select" on public.riwayat_backup;
create policy "riwayat_backup_select" on public.riwayat_backup for select to authenticated using (public.is_staff());
drop policy if exists "detak_select" on public.detak;
create policy "detak_select" on public.detak for select to authenticated using (public.is_staff());

drop policy if exists "jenis_biaya_select" on public.jenis_biaya;
create policy "jenis_biaya_select" on public.jenis_biaya for select to authenticated using (public.is_staff());
drop policy if exists "jenis_biaya_tulis" on public.jenis_biaya;
create policy "jenis_biaya_tulis" on public.jenis_biaya for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "tarif_spp_select" on public.tarif_spp;
create policy "tarif_spp_select" on public.tarif_spp for select to authenticated using (public.is_staff());
drop policy if exists "tarif_spp_tulis" on public.tarif_spp;
create policy "tarif_spp_tulis" on public.tarif_spp for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "profil_select" on public.profil;
create policy "profil_select" on public.profil for select to authenticated using (public.is_staff());
drop policy if exists "profil_update_admin" on public.profil;
create policy "profil_update_admin" on public.profil for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "pengaturan_select" on public.pengaturan;
create policy "pengaturan_select" on public.pengaturan for select to authenticated using (public.is_staff());
drop policy if exists "pengaturan_update" on public.pengaturan;
create policy "pengaturan_update" on public.pengaturan for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "siswa_select" on public.siswa;
create policy "siswa_select" on public.siswa for select to authenticated
  using (public.is_staff() and public.boleh_akses_kelompok(kelompok));
drop policy if exists "siswa_insert" on public.siswa;
create policy "siswa_insert" on public.siswa for insert to authenticated
  with check (public.is_staff() and public.boleh_akses_kelompok(kelompok));
drop policy if exists "siswa_update" on public.siswa;
create policy "siswa_update" on public.siswa for update to authenticated
  using (public.is_staff() and public.boleh_akses_kelompok(kelompok))
  with check (public.is_staff() and public.boleh_akses_kelompok(kelompok));
drop policy if exists "siswa_delete" on public.siswa;
create policy "siswa_delete" on public.siswa for delete to authenticated using (public.is_admin());

-- Pembayaran: hanya bisa DIBACA langsung. Menambah lewat fungsi bayar_spp/bayar_tagihan,
-- membatalkan lewat batal_kwitansi (admin). Petugas tidak bisa ubah/hapus.
drop policy if exists "spp_select" on public.pembayaran_spp;
create policy "spp_select" on public.pembayaran_spp for select to authenticated
  using (public.is_staff() and public.boleh_akses_siswa(siswa_id));
drop policy if exists "lain_select" on public.pembayaran_lain;
create policy "lain_select" on public.pembayaran_lain for select to authenticated
  using (public.is_staff() and public.boleh_akses_siswa(siswa_id));

drop policy if exists "tagihan_select" on public.tagihan_lain;
create policy "tagihan_select" on public.tagihan_lain for select to authenticated
  using (public.is_staff() and public.boleh_akses_siswa(siswa_id));
drop policy if exists "tagihan_insert" on public.tagihan_lain;
create policy "tagihan_insert" on public.tagihan_lain for insert to authenticated with check (public.is_admin());
drop policy if exists "tagihan_update" on public.tagihan_lain;
create policy "tagihan_update" on public.tagihan_lain for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "tagihan_delete" on public.tagihan_lain;
create policy "tagihan_delete" on public.tagihan_lain for delete to authenticated using (public.is_admin());

drop policy if exists "log_select" on public.log_aktivitas;
create policy "log_select" on public.log_aktivitas for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- 7. HAK AKSES
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on public.nomor_urut from authenticated;
revoke all on public.migrasi from authenticated;
revoke all on public.kunci_backup from anon, authenticated;
revoke all on public.riwayat_backup from anon, authenticated;
grant select on public.riwayat_backup to authenticated;
grant select, insert, update, delete on
  public.profil, public.pengaturan, public.siswa, public.pembayaran_spp,
  public.tagihan_lain, public.pembayaran_lain, public.log_aktivitas,
  public.jenis_biaya, public.tarif_spp, public.lembaga to authenticated;
grant select on public.kelompok to authenticated;
revoke all on public.detak from anon, authenticated;
grant select on public.detak to authenticated;
grant select on public.v_status_spp_semester, public.v_rekap_tagihan_lain to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_staff(), public.is_admin(), public.hari_ini(), public.tahun_ajaran_dari(int,int),
  public.bayar_spp(uuid,jsonb,date,text), public.bayar_tagihan(uuid,int,date,text),
  public.bayar_tagihan_banyak(jsonb,date,text),
  public.buat_tagihan(uuid,text,text,int), public.terapkan_biaya(text,text,text,text),
  public.lembaga_dari_kelompok(text), public.lembaga_saya(), public.boleh_akses_kelompok(text), public.boleh_akses_siswa(uuid),
  public.nominal_biaya(text,text), public.atur_lembaga_akun(uuid,text), public.simpan_kelompok(jsonb),
  public.batal_kwitansi(text,text), public.naik_tahun_ajaran(), public.ganti_qr(uuid),
  public.daftar_akun(), public.buat_akun(text,text,text,text), public.reset_sandi_akun(uuid,text),
  public.atur_status_akun(uuid,boolean), public.hapus_akun(uuid), public.hapus_data(text,text,text)
to authenticated;
-- Fungsi internal: hanya dipakai dari dalam fungsi lain
revoke execute on function public.next_nomor(text), public.buat_no_kwitansi(date, text) from authenticated;
-- fungsi trigger & internal tidak perlu dipanggil langsung dari aplikasi
revoke execute on function public.catat_log(), public.handle_new_user(), public.jaga_admin_terakhir(),
  public.set_nis(), public.sinkron_daftar_kelompok() from public, anon, authenticated;
grant execute on function public.nominal_spp_bulan(public.siswa, int, int) to authenticated;
-- ping boleh dipanggil tanpa login (oleh jadwal GitHub Actions memakai anon/publishable key)
grant execute on function public.ping() to anon, authenticated;
grant execute on function public.identitas_publik() to anon, authenticated;
-- backup otomatis: dipanggil tanpa login, dilindungi kunci backup
grant execute on function public.backup_data(text), public.catat_backup(text,text,text,text,int,text) to anon;

-- Minta Supabase (PostgREST) langsung mengenali fungsi baru
notify pgrst, 'reload schema';
