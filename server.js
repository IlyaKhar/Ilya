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
  const { rows } = await pool.query('SELECT * FROM users WHERE login=$1', [login.trim()])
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

app.get('/api/items', async (req, res) => {
  const { status, person } = req.query
  if (person !== undefined && req.session.user.role !== 'manager') return res.sendStatus(403)
  if (status !== undefined && !validStatus(Number(status))) return res.sendStatus(400)
  if (person !== undefined && !validId(Number(person))) return res.sendStatus(400)
  const result = await pool.query(`
    SELECT items.*, users.name FROM items JOIN users ON users.id=items.person_id
    WHERE ($1::int IS NULL OR status=$1) AND ($2::int IS NULL OR person_id=$2)
    ORDER BY items.id DESC`, [status, person])
  res.json(result.rows)
})

// Дальше только менеджер.
app.use('/api', (req, res, next) => {
  if (req.session.user.role !== 'manager') return res.sendStatus(403)
  next()
})
app.get('/api/people', async (req, res) => {
  const result = await pool.query("SELECT id,name FROM users WHERE role='worker' ORDER BY name")
  res.json(result.rows)
})

app.post('/api/items', async (req, res) => {
  const { id, title, person, status } = req.body || {}
  if (typeof title !== 'string' || !title.trim() || title.length > 150 ||
      !validId(person) || !validStatus(status) || (id !== null && !validId(id))) {
    return res.status(400).send('Проверьте поля формы')
  }
  const worker = await pool.query("SELECT id FROM users WHERE id=$1 AND role='worker'", [person])
  if (!worker.rowCount) return res.status(400).send('Выберите исполнителя')
  if (id === null) {
    await pool.query('INSERT INTO items(title,person_id,status) VALUES($1,$2,$3)',
      [title.trim(), person, status])
  } else {
    const result = await pool.query('UPDATE items SET title=$1,person_id=$2,status=$3 WHERE id=$4',
      [title.trim(), person, status, id])
    if (!result.rowCount) return res.sendStatus(404)
  }
  res.sendStatus(204)
})

app.delete('/api/items/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!validId(id)) return res.sendStatus(400)
  const result = await pool.query('DELETE FROM items WHERE id=$1', [id])
  res.sendStatus(result.rowCount ? 204 : 404)
})
app.use((error, req, res, next) => {
  console.error(error.message)
  res.status(500).send('Ошибка сервера. Проверьте подключение к базе данных.')
})
const port = process.env.PORT || 3000
app.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
