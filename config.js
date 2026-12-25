// Подключение к PostgreSQL. На экзамене подставь данные своего сервера.
exports.db = {
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT || 5432,
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  database: process.env.PGDATABASE || 'Проектное агентство'
}

// Здесь меняется тема. Порядок статусов соответствует номерам в базе с нуля.
exports.theme = {
  name: 'Проектное агентство',
  list: 'Задачи',
  title: 'Название',
  person: 'Исполнитель',
  roles: { manager: 'Менеджер', worker: 'Исполнитель' },
  statuses: ['Новая', 'В работе', 'Завершена']
}
