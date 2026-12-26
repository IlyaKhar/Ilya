const { Client } = require('pg')
const { randomBytes, scryptSync } = require('node:crypto')
const { readFileSync } = require('node:fs')
const { db } = require('./config')

// Учебные данные. Для другого билета замени имена и примеры.
const users = [
  ['admin', 'Мария Белова', 'admin'],
  ['ivan', 'Иван Орлов', 'worker'],
  ['anna', 'Анна Волкова', 'worker']
]
const examples = [
  ['Колесо обозрения', 'ivan', 'Семейный', 0, 0, '10:00', '22:00'],
  ['Свободное падение', 'anna', 'Экстремальный', 14, 1, '12:00', '21:00'],
  ['Карусель', 'anna', 'Семейный', 3, 0, '09:00', '19:00'],
  ['Американские горки', 'ivan', 'Экстремальный', 12, 0, '11:00', '22:00'],
  ['Детский поезд', 'ivan', 'Семейный', 3, 1, '10:00', '18:00']
]

async function setup() {
  const client = new Client(db)
  await client.connect()
  try {
    await client.query('BEGIN')
    await client.query(readFileSync(__dirname + '/schema.sql', 'utf8'))
    const empty = !(await client.query('SELECT 1 FROM park_users LIMIT 1')).rowCount
    for (const [login, name, role] of users) {
      const salt = randomBytes(16).toString('hex')
      const hash = scryptSync('1234', salt, 64).toString('hex')
      await client.query(`INSERT INTO park_users(login,name,role,password_hash)
        VALUES ($1,$2,$3,$4) ON CONFLICT(login) DO NOTHING`,
        [login, name, role, salt + ':' + hash])
    }
    if (empty) {
      for (const ride of examples) {
        await client.query(`INSERT INTO attractions(title,person_id,kind,age,status,opens,closes)
          SELECT $1,id,$3,$4,$5,$6,$7 FROM park_users WHERE login=$2`, ride)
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
