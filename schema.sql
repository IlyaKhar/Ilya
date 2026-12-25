CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  login TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('manager','worker'))
);

CREATE TABLE IF NOT EXISTS items (
  id SERIAL PRIMARY KEY,
  title VARCHAR(150) NOT NULL CHECK (trim(title) <> ''),
  person_id INTEGER NOT NULL REFERENCES users(id),
  status INTEGER NOT NULL DEFAULT 0 CHECK (status >= 0)
);
