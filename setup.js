const { Client } = require('pg')
const { randomBytes, scryptSync } = require('node:crypto')
const { readFileSync } = require('node:fs')
const { db, theme } = require('./config')

// Учебные данные. Для другого билета замени имена и примеры.
const users = [
  ['admin', 'Мария Белова', 'manager'],
  ['ivan', 'Иван Орлов', 'worker'],
  ['anna', 'Анна Волкова', 'worker']
]
const examples = [
  ['Согласовать смету', 'ivan', 2],
  ['Обновить презентацию', 'anna', 1],
  ['Подготовить макет сайта', 'anna', 0],
  ['Составить план проекта', 'ivan', 1]
]

async function setup() {
  const client = new Client(db)
  await client.connect()
  try {
    await client.query('BEGIN')
    await client.query(readFileSync(__dirname + '/schema.sql', 'utf8'))
    const empty = !(await client.query('SELECT 1 FROM users LIMIT 1')).rowCount
    for (const [login, name, role] of users) {
      const salt = randomBytes(16).toString('hex')
      const hash = scryptSync('1234', salt, 64).toString('hex')
      await client.query(`INSERT INTO users(login,name,role,password_hash)
        VALUES ($1,$2,$3,$4) ON CONFLICT(login) DO NOTHING`,
        [login, name, role, salt + ':' + hash])
    }
    if (empty) {
      for (const [title, login, status] of examples) {
        await client.query(`INSERT INTO items(title,person_id,status)
          SELECT $1,id,$3 FROM users WHERE login=$2`,
          [title, login, status % theme.statuses.length])
      }
    }
    await client.query('COMMIT')
    console.log('База готова:', db.database)
  } finally {
    await client.end()
  }
}

// Если база уже выдана, подключаемся к ней напрямую.
setup().catch(async error => {
  if (error.code !== '3D000') throw error
  const admin = new Client({ ...db, database: 'postgres' })
  await admin.connect()
  try {
    await admin.query('CREATE DATABASE "' + db.database.replaceAll('"', '""') + '"')
  } finally {
    await admin.end()
  }
  await setup()
}).catch(error => {
  console.error(error.message, 'Проверь config.js и права на создание базы.')
  process.exitCode = 1
})
