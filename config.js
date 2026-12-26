// Подключение к PostgreSQL. На экзамене подставь данные своего сервера.
exports.db = {
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT || 5432,
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  database: process.env.PGDATABASE || 'Парк аттракционов'
}

exports.theme = {
  name: 'Парк аттракционов',
  list: 'Аттракционы',
  title: 'Название',
  person: 'Ответственный',
  roles: { admin: 'Администратор', worker: 'Сотрудник' },
  types: ['Семейный', 'Экстремальный'],
  statuses: ['Работает', 'Ремонт']
}
