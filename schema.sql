CREATE TABLE IF NOT EXISTS park_users (
  id SERIAL PRIMARY KEY,
  login TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','worker'))
);

CREATE TABLE IF NOT EXISTS attractions (
  id SERIAL PRIMARY KEY,
  title VARCHAR(150) NOT NULL CHECK (trim(title) <> ''),
  kind TEXT NOT NULL CHECK (kind IN ('Семейный','Экстремальный')),
  age SMALLINT NOT NULL CHECK (age BETWEEN 0 AND 99),
  status SMALLINT NOT NULL CHECK (status IN (0,1)),
  opens TIME NOT NULL,
  closes TIME NOT NULL,
  person_id INTEGER NOT NULL REFERENCES park_users(id),
  CHECK (opens <> closes)
);
