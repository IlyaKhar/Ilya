const $ = id => document.getElementById(id)
let theme, admin, editing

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
  admin = user.role === 'admin'
  $('board').hidden = false
  $('account').textContent = user.name + ' · ' + theme.roles[user.role]
  $('heading').textContent = theme.list
  theme.statuses.forEach((name, id) => {

    $('status').add(new Option(name, id))
  })
  theme.types.forEach(name => {
    $('typeFilter').add(new Option(name, name))
    $('kind').add(new Option(name, name))
  })
  if (admin) {
    for (const id of ['repairLabel', 'add', 'actions']) $(id).hidden = false
    for (const person of await api('people')) {
      $('person').add(new Option(person.name, person.id))
    }
  }
  await showItems()
}

let request = 0
async function showItems() {
  const current = ++request
  const query = new URLSearchParams()
  if ($('typeFilter').value) query.set('kind', $('typeFilter').value)
  if ($('timeFilter').value) query.set('time', $('timeFilter').value)
  if (admin && $('repair').checked) query.set('repair', '1')
  const items = await api('items?' + query)
  if (current !== request) return
  $('list').replaceChildren()
  $('empty').hidden = items.length > 0
  for (const item of items) {
    const row = $('list').insertRow()
    for (const value of [item.id, item.title, item.kind, item.age + '+', item.opens.slice(0,5) + '–' + item.closes.slice(0,5)]) row.insertCell().textContent = value
    const badge = document.createElement('span')
    badge.textContent = theme.statuses[item.status]
    badge.className = 'badge s' + item.status
    row.insertCell().append(badge)
    row.insertCell().textContent = item.name
    if (!admin) continue
    const actions = row.insertCell()
    const edit = document.createElement('button')
    edit.textContent = 'Изменить'
    edit.onclick = () => openEditor(item)
    const remove = document.createElement('button')
    remove.textContent = 'Удалить'
    remove.onclick = async () => {
      if (!confirm('Удалить «' + item.title + '»?')) return
      await api('items/' + item.id, {}, 'DELETE')
      $('notice').textContent = 'Аттракцион удалён'
      await showItems()
    }
    actions.append(edit, remove)
  }
}
for (const id of ['typeFilter', 'timeFilter', 'repair']) {
  $(id).onchange = () => {
    $('notice').textContent = ''
    return showItems()
  }
}
function resetFilters() {
  $('typeFilter').value = $('timeFilter').value = ''
  $('repair').checked = false
  return showItems()
}
$('clear').onclick = () => {
  $('notice').textContent = ''
  return resetFilters()
}

function openEditor(item) {
  editing = item?.id ?? null
  $('caption').textContent = item ? 'Изменить аттракцион' : 'Новый аттракцион'
  $('title').value = item?.title ?? ''
  $('kind').value = item?.kind ?? ($('typeFilter').value || theme.types[0])
  $('age').value = item?.age ?? 0
  $('opens').value = item?.opens.slice(0,5) ?? '10:00'
  $('closes').value = item?.closes.slice(0,5) ?? '20:00'
  $('person').value = item?.person_id ?? $('person').options[0]?.value
  $('status').value = item?.status ?? Number($('repair').checked)
  $('editor').showModal()
}
$('add').onclick = () => openEditor()
$('cancel').onclick = () => $('editor').close()
$('itemForm').onsubmit = async event => {
  event.preventDefault()
  await api('items', {
    id: editing, title: $('title').value,
    kind: $('kind').value, age: Number($('age').value),
    opens: $('opens').value, closes: $('closes').value,
    person: Number($('person').value), status: Number($('status').value)
  })
  $('editor').close()
  $('notice').textContent = editing ? 'Изменения сохранены' : 'Аттракцион добавлен'
  await resetFilters()
}
start()
