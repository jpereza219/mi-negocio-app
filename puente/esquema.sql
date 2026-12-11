CREATE TABLE IF NOT EXISTS mensajes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  canal TEXT NOT NULL,
  datos TEXT NOT NULL,
  creado INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS mensajes_canal ON mensajes (canal, id);
CREATE INDEX IF NOT EXISTS mensajes_creado ON mensajes (creado);
