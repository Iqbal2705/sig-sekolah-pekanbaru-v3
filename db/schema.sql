CREATE TABLE IF NOT EXISTS schools (
  id INTEGER PRIMARY KEY,
  nama TEXT NOT NULL,
  alamat TEXT,
  jenis TEXT CHECK (jenis IN ('SMA','SMK','MAN')),
  kondisi TEXT,
  jarak_km REAL,
  pedestrian TEXT,
  transportasi TEXT,
  waktu_menit INTEGER,
  keterangan TEXT,
  lon REAL NOT NULL,
  lat REAL NOT NULL
);
