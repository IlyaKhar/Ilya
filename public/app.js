const $ = id => document.getElementById(id)
let theme, manager, editing

async function api(url, data, method = 'POST') {
  const response = await fetch('/api/' + url, data ? {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  } : {})
  if (response.status === 401 && url !== 'login') return location.reload()
  if (!response.ok) throw new Error(await response.text())
  if (response.status !== 204) return response.json()
}
window.onunhandledrejection = event => alert(event.reason.message)

$('loginForm').onsubmit = async event => {
  event.preventDefault()
  try {
    await api('login', { login: $('login').value, password: $('password').value })
    location.reload()
  } catch (error) {
    $('error').textContent = error.message
  }
}
$('logout').onclick = async () => {
  await api('logout', {})
  location.reload()
}

async function start() {
  const session = await api('session')
  theme = session.theme
  const user = session.user
  document.title = theme.name
  for (const key of ['brand', 'title', 'person']) {
    document.querySelectorAll('.' + key).forEach(el => {
      el.textContent = key === 'brand' ? theme.name : theme[key]
    })
  }
  if (!user) {
    $('welcome').hidden = false
    return
  }
  manager = user.role === 'manager'
  $('board').hidden = false
  $('account').textContent = user.name + ' · ' + theme.roles[user.role]
  $('heading').textContent = theme.list
  theme.statuses.forEach((name, id) => {
    $('statusFilter').add(new Option(name, id))
    $('status').add(new Option(name, id))
  })
  if (manager) {
    for (const id of ['byPerson', 'add', 'actions']) $(id).hidden = false
    for (const person of await api('people')) {
      $('personFilter').add(new Option(person.name, person.id))
      $('person').add(new Option(person.name, person.id))
    }
  }
  await showItems()
}

let request = 0
async function showItems() {
  const current = ++request
  const query = new URLSearchParams()
  if ($('statusFilter').value) query.set('status', $('statusFilter').value)
  if (manager && $('personFilter').value) query.set('person', $('personFilter').value)
  const items = await api('items?' + query)
  if (current !== request) return
  $('list').replaceChildren()
  $('empty').hidden = items.length > 0
  for (const item of items) {
    const row = $('list').insertRow()
    for (const value of [item.id, item.title, item.name]) row.insertCell().textContent = value
    const badge = document.createElement('span')
    badge.textContent = theme.statuses[item.status]
    badge.className = 'badge s' + item.status
    row.insertCell().append(badge)
    if (!manager) continue
    const actions = row.insertCell()
    const edit = document.createElement('button')
    edit.textContent = 'Изменить'
    edit.onclick = () => openEditor(item)
    const remove = document.createElement('button')
    remove.textContent = 'Удалить'
    remove.onclick = async () => {
      if (!confirm('Удалить «' + item.title + '»?')) return
      await api('items/' + item.id, {}, 'DELETE')
      await showItems()
    }
    actions.append(edit, remove)
  }
}
$('statusFilter').onchange = $('personFilter').onchange = showItems
function resetFilters() {
  $('statusFilter').value = $('personFilter').value = ''
  return showItems()
}
$('clear').onclick = resetFilters

function openEditor(item) {
  editing = item?.id ?? null
  $('caption').textContent = item ? 'Редактирование' : 'Новая запись'
  $('title').value = item?.title ?? ''
  $('person').value = item?.person_id ?? ($('personFilter').value || $('person').options[0]?.value)
  $('status').value = item?.status ?? ($('statusFilter').value || 0)
  $('editor').showModal()
}
$('add').onclick = () => openEditor()
$('cancel').onclick = () => $('editor').close()
$('itemForm').onsubmit = async event => {
  event.preventDefault()
  await api('items', {
    id: editing, title: $('title').value,
    person: Number($('person').value), status: Number($('status').value)
  })
  $('editor').close()
  await resetFilters()
}
start()
