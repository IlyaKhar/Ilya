const express = require('express')
const session = require('express-session')
const { Pool } = require('pg')
const { randomBytes, scryptSync, timingSafeEqual } = require('node:crypto')
const { db, theme } = require('./config')
const pool = new Pool(db)
const app = express()

app.use(express.json())
app.use(session({
  secret: randomBytes(32).toString('hex'),
  resave: false, saveUninitialized: false,
  cookie: { sameSite: 'strict', httpOnly: true }
}))
app.use(express.static(__dirname + '/public'))
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

app.get('/api/session', (req, res) => res.json({ theme, user: req.session.user }))

app.post('/api/login', async (req, res) => {
  const { login, password } = req.body || {}
  if (typeof login !== 'string' || typeof password !== 'string') return res.sendStatus(400)
  const { rows } = await pool.query('SELECT * FROM park_users WHERE login=$1', [login.trim()])
  const user = rows[0]
  const [salt, hash] = user ? user.password_hash.split(':') : ['', '']
  if (!user || !timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'))) {
    return res.status(401).send('Неверный логин или пароль')
  }
  req.session.user = { name: user.name, role: user.role }
  res.sendStatus(204)
})

// Всё ниже доступно только после входа.
app.use('/api', (req, res, next) => {
  if (!req.session.user) return res.sendStatus(401)
  next()
})
app.post('/api/logout', (req, res) => req.session.destroy(() => res.sendStatus(204)))

const validId = n => Number.isInteger(n) && n > 0 && n <= 2147483647
const validStatus = n => Number.isInteger(n) && n >= 0 && n < theme.statuses.length

const validTime = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)

app.get('/api/items', async (req, res) => {
  const { kind, time, repair } = req.query
  if (repair !== undefined && req.session.user.role !== 'admin') return res.sendStatus(403)
  if (kind !== undefined && !theme.types.includes(kind)) return res.sendStatus(400)
  if (time !== undefined && !validTime(time)) return res.sendStatus(400)
  // Начало включено, закрытие исключено. Учитываем график через полночь.
  const result = await pool.query(`
    SELECT a.*, u.name FROM attractions a JOIN park_users u ON u.id=a.person_id
    WHERE ($1::text IS NULL OR kind=$1)
      AND (NOT $2::boolean OR status=1)
      AND ($3::time IS NULL OR
        CASE WHEN opens < closes THEN opens <= $3 AND $3 < closes
             ELSE opens <= $3 OR $3 < closes END)
    ORDER BY a.id DESC`, [kind, repair === '1', time])
  res.json(result.rows)
})

// Дальше только менеджер.
app.use('/api', (req, res, next) => {
  if (req.session.user.role !== 'admin') return res.sendStatus(403)
  next()
})
app.get('/api/people', async (req, res) => {
  const result = await pool.query("SELECT id,name FROM park_users WHERE role='worker' ORDER BY name")
  res.json(result.rows)
})

app.post('/api/items', async (req, res) => {
  const { id, title, kind, age, status, opens, closes, person } = req.body || {}
  if (typeof title !== 'string' || !title.trim() || title.length > 150 ||
      !validId(person) || !validStatus(status) || (id !== null && !validId(id)) ||
      !theme.types.includes(kind) || !Number.isInteger(age) || age < 0 || age > 99 ||
      !validTime(opens) || !validTime(closes) || opens === closes) {
    return res.status(400).send('Проверьте поля и укажите разное время открытия и закрытия')
  }
  const worker = await pool.query("SELECT id FROM park_users WHERE id=$1 AND role='worker'", [person])
  if (!worker.rowCount) return res.status(400).send('Выберите сотрудника')
  const values = [title.trim(), kind, age, status, opens, closes, person]
  if (id === null) {
    await pool.query(`INSERT INTO attractions(title,kind,age,status,opens,closes,person_id)
      VALUES($1,$2,$3,$4,$5,$6,$7)`, values)
  } else {
    const result = await pool.query(`UPDATE attractions SET title=$1,kind=$2,age=$3,
      status=$4,opens=$5,closes=$6,person_id=$7 WHERE id=$8`, [...values, id])
    if (!result.rowCount) return res.sendStatus(404)
  }
  res.sendStatus(204)
})

app.delete('/api/items/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!validId(id)) return res.sendStatus(400)
  const result = await pool.query('DELETE FROM attractions WHERE id=$1', [id])
  res.sendStatus(result.rowCount ? 204 : 404)
})
app.use((error, req, res, next) => {
  console.error(error.message)
  res.status(500).send('Ошибка сервера. Проверьте подключение к базе данных.')
})
const port = process.env.PORT || 3000
app.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
