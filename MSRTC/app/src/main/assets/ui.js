const {
  initial,
  modes,
  icons,
  classes,
  options,
  cities,
  services,
  occupied,
  price,
  offers,
  methods,
  status: tripStatus,
  clock,
  dateText,
  money,
  today,
  add,
  days,
  stamp,
} = Journey
const $ = (query) => document.querySelector(query)
const page = $('#page'),
  sheet = $('#sheet')
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )
const icon = (name, size = 21) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name] || ''}</svg>`
const btn = (id, text, style = 'primary', attrs = '') =>
  `<button type="button" data-action="${esc(id)}" class="${style}" ${attrs}>${text}</button>`
const ib = (id, i, title, extra = '') =>
  btn(id, icon(i, 24), 'icon-button ' + extra, `aria-label="${esc(title)}"`)
const row = (id, i, label, end = '') =>
  btn(id, icon(i) + `<span>${label}</span>${end}` + icon('chevron-right', 18), 'row')
const list = (content) => `<div class="card list">${content}</div>`
const pair = (a, b) => `<div class="pair"><span>${a}</span><strong>${b}</strong></div>`
const plural = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's')
const longDate = (d) =>
  dateText(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const shortDate = (d) => dateText(d, { day: 'numeric', month: 'short' })
const people = (q) => plural(q.count, q.mode === 'hotel' ? 'Guest' : 'Passenger')
const route = (q) => (q.mode === 'hotel' ? esc(q.to) : esc(q.from) + ' → ' + esc(q.to))
const journeyDates = (q) =>
  longDate(q.date) + (q.round || q.mode === 'hotel' ? ' – ' + shortDate(q.end) : '')
const detailInfo = (i, text) => `<div class="line">${icon(i, 17)}<span>${text}</span></div>`
const moneyTotal = (label, n) => `<div class="between total"><b>${label}</b><b>${money(n)}</b></div>`
const numberSeats = (seats) => (seats.length ? seats.join(', ') : 'None')
const media = (file, alt = '', cls = '') => `<img src="media/${file}" alt="${esc(alt)}" class="${cls}">`
const storageKey = 'msrtc.demo.v1'
function readData() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey))
    if (data && Array.isArray(data.bookings)) return data
  } catch {}
  return { bookings: Journey.sample(), profile: '', recent: [], unread: true }
}
let db = readData()
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(db))
  } catch {
    toast('Storage unavailable. Changes will last for this session only.')
  }
}
const defaults = () => ({
  q: initial(),
  seats: [],
  names: [],
  phone: '',
  email: '',
  method: 0,
  coupon: '',
  board: 0,
  drop: 0,
  filters: [],
  sort: 'departure',
  service: null,
  pnr: '',
  tracking: '',
  refund: '',
  tripTab: 'All',
  lookup: '',
})
let state = defaults()
let screen = 'home',
  stack = [],
  toastTimer,
  splashTimer,
  mapTimer,
  lastFocus
const handlers = {}
const views = {}
const findTrip = (pnr) => db.bookings.find((t) => t.pnr === pnr)
const current = () => findTrip(state.pnr)
const android = location.hostname === 'appassets.androidplatform.net'

function toast(message) {
  clearTimeout(toastTimer)
  $('#toast').textContent = message
  $('#toast').classList.add('show')
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3100)
}
function modal(title, body, focus = '') {
  if (!sheet.open) lastFocus = document.activeElement
  sheet.innerHTML = `<header><h2 id="sheetTitle">${title}</h2>${ib('dismiss', 'x', 'Close')}</header><div class="sheetBody">${body}</div>`
  if (!sheet.open) sheet.showModal()
  $('.sheetBody').scrollTop = 0
  if (focus) $(focus)?.focus()
}
function closeSheet() {
  if (sheet.open) {
    sheet.close()
    lastFocus?.focus({ preventScroll: true })
  }
}
function render(keepPosition = false) {
  if (!keepPosition) $('#toast').classList.remove('show')
  const y = page.scrollTop
  clearInterval(mapTimer)
  page.className = screen
  if (!keepPosition) page.classList.add('enter')
  page.innerHTML = views[screen]()
  updateNavigation()
  page.scrollTop = keepPosition ? y : 0
  if (screen === 'tracking' && state.tracking) startMap()
  document.title = (page.querySelector('h1')?.textContent || 'MSRTC') + ' · Travel demo'
  if (!keepPosition) page.querySelector('h1')?.focus({ preventScroll: true })
}
function go(next, reset = false) {
  closeSheet()
  clearTimeout(splashTimer)
  if (reset) stack = next === 'home' ? [] : ['home']
  else if (next !== screen) stack.push(screen)
  screen = next
  render()
}
function back() {
  if (sheet.open) {
    closeSheet()
    return true
  }
  if (screen === 'login' && loginState.otp) {
    editLogin()
    return true
  }
  if (!stack.length) return false
  if (screen === 'login') clearLogin()
  if (screen === 'passengers') readPassengerForm($('#passengers'))
  goBackTo(stack.pop())
  return true
}
function goBackTo(target) {
  if (target === 'home') return home()
  screen = target
  render()
}
function home() {
  const q = state.q.mode === 'bus' ? state.q : initial()
  state = { ...defaults(), q }
  if (q.date < today()) q.date = add(today(), 1)
  go('home', true)
}
const navItems = [
  ['home', 'house', 'Home'],
  ['book', 'ticket-check', 'Book'],
  ['trips', 'briefcase-business', 'My Trips'],
  ['account', 'user-round', 'Account'],
]
// Keep the same buttons across tab changes for pointer, focus and slide transitions.
function updateNavigation() {
  const activeIndex = navItems.findIndex(([id]) => id === screen)
  let bar = $('#phone > nav')
  if (activeIndex === -1) {
    bar?.remove()
    return
  }
  if (!bar) {
    bar = document.createElement('nav')
    bar.setAttribute('aria-label', 'Main')
    bar.innerHTML =
      '<span class="nav-slider" aria-hidden="true"></span>' +
      navItems
        .map(([id, i, l]) => btn('tab:' + id, icon(i, 23) + '<span>' + l + '</span>', 'nav-item'))
        .join('')
    // Touch uses :active instead, so a synthetic hover cannot stick after a tap.
    bar.querySelectorAll('button').forEach((button) => {
      button.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch') button.classList.add('pointer-over')
      })
      button.addEventListener('pointerleave', () => button.classList.remove('pointer-over'))
    })
    page.after(bar)
  }
  bar.style.setProperty('--position', activeIndex)
  bar.querySelectorAll('button').forEach((button, index) => {
    const active = index === activeIndex
    button.classList.toggle('active', active)
    if (active) button.setAttribute('aria-current', 'page')
    else button.removeAttribute('aria-current')
  })
}
const bell = () => ib('notifications', 'bell', 'Notifications', db.unread ? 'unread' : '')
function shell(title, body, opts = {}) {
  const tab = navItems.some(([id]) => id === screen)
  const isHome = screen === 'home'
  return `<header class="topbar ${isHome ? 'brand' : ''}">
    ${isHome ? ib('menu', 'menu', 'Open menu') : ib('back', 'arrow-left', 'Back')}
    <h1 tabindex="-1">${title}</h1>${opts.action ?? bell()}
  </header><main class="${opts.cls || ''} ${tab ? 'hasnav' : ''}">${body}</main>`
}

const fields = (action, label, value, ico = '') =>
  btn(action, `<small>${ico ? icon(ico, 15) : ''}${label}</small><strong>${value}</strong>`, 'field')
const shortcuts = [
  ['trips', 'briefcase-business', 'My Trips', 'orange'],
  ['tracking', 'navigation', 'Track Bus', 'blue'],
  ['offers', 'badge-percent', 'Offers', 'green'],
  ['help', 'headset', 'Help', 'red'],
]
function quickServices() {
  return `<section class="quick"><div class="between"><h2>Quick Services</h2>${btn('menu', 'View All' + icon('chevron-right', 16), 'text')}</div>
  <div class="quick-grid">${shortcuts.map(([id, i, l, c]) => btn('open:' + id, `<span class="medallion ${c}">${icon(i, 23)}</span>${l}`, 'card quick-item')).join('')}</div></section>`
}
function searchBox() {
  const q = state.q,
    stay = q.mode === 'hotel',
    flight = q.mode === 'flight'
  return `<section class="planner">
    ${flight ? segmented(['One way', 'Round trip'], q.round ? 1 : 0, 'round') : ''}
    <div class="places">
      ${stay ? '' : fields('city:from', 'From', esc(q.from)) + ib('swap', 'arrow-right-left', 'Swap cities', 'swap')}
      ${fields('city:to', stay ? 'Destination' : 'To', esc(q.to))}
    </div>
    <div class="grid2">
      ${fields('date:date', stay ? 'Check-in' : 'Journey Date', dateText(q.date), 'calendar-days')}
      ${stay || q.round ? fields('date:end', stay ? 'Check-out' : 'Return', dateText(q.end), 'calendar-days') : fields('count', stay ? 'Guests' : 'Passengers', people(q), 'users-round')}
    </div>
    ${q.mode === 'bus' ? '' : `<div class="grid2 ${stay || q.round ? '' : 'full'}">${stay || q.round ? fields('count', stay ? 'Rooms & Guests' : 'Passengers', stay ? q.rooms + ' rm · ' + people(q) : people(q), 'users-round') : ''}${fields('grade', stay ? 'Room Type' : 'Travel Class', classes[q.mode][q.grade], stay ? 'bed' : 'armchair')}</div>`}
    ${btn('search', 'Search ' + modes[q.mode] + icon('arrow-right', 22))}
  </section>`
}
function segmented(labels, index, action) {
  return `<div class="segments">${labels.map((l, i) => btn(action + ':' + i, l, i === index ? 'chosen' : '', `aria-pressed="${i === index}"`)).join('')}</div>`
}
function welcome(thanks = false) {
  return `<section class="welcome ${thanks ? 'done' : ''}">
    <div class="welcome-text">${media('emblem.png', 'MSRTC emblem', 'emblem')}
    ${thanks ? '<h1 tabindex="-1">Thank You!</h1><p>For travelling with MSRTC</p>' : '<p lang="mr">महाराष्ट्र राज्य<br>मार्ग परिवहन महामंडळ</p><h1 tabindex="-1">MSRTC</h1>'}
    </div>
    ${thanks ? btn('home', icon('house') + 'Back to Home', 'primary glass') : `<div class="tagline" lang="mr">सुरक्षित आणि विश्वासार्ह</div><div class="loader" aria-hidden="true"><i></i><i></i><i></i></div>${btn('start', 'Continue', 'splash-skip')}`}
  </section>`
}
views.splash = () => welcome()
views.thanks = () => welcome(true)
views.home = () =>
  shell(
    'MSRTC',
    `<div class="hero"><h2>Maharashtra<br>Moves with MSRTC</h2></div>
  <div class="home-in">${searchBox()}${quickServices()}
    ${db.recent.length ? recent() : '<p class="demo-caption">Offline demo · No real tickets or payments</p>'}
  </div>`,
    { cls: 'home-main' }
  )
const modeTabs = () =>
  `<div class="mode-tabs">${Object.keys(modes)
    .map((m) => btn('mode:' + m, icon(icons[m], 23) + modes[m], state.q.mode === m ? 'chosen' : ''))
    .join('')}</div>`
function recent() {
  return `<section class="recent"><h3>Recent searches</h3>${list(db.recent.map((q, i) => row('recent:' + i, icons[q.mode], route(q))).join(''))}</section>`
}
views.book = () =>
  shell(
    'Book Travel',
    `${modeTabs()}${searchBox()}
  ${state.q.mode === 'bus' ? list(row('open:tracking', 'map-pinned', 'Track a bus') + row('open:offers', 'ticket-percent', 'Offers & coupons')) : state.q.mode === 'hotel' ? list(row('open:trips', 'bed-double', 'My stays & bookings')) : travelTools(state.q.mode)}
  ${db.recent.length ? recent() : ''}<p class="note">Sample inventory. All times are in IST.</p>`
  )
function showMenu() {
  modal(
    'All Services',
    list(
      row('mode:bus', 'bus-front', 'Book a bus') +
        row('mode:train', 'train-front', 'Trains') +
        row('mode:flight', 'plane', 'Flights') +
        row('mode:hotel', 'hotel', 'Hotels')
    ) +
      list(
        row('open:trips', 'ticket', 'My Trips') +
          row('open:tracking', 'map-pinned', 'Track Bus') +
          row('open:lookup', 'search', 'Check PNR status') +
          row('open:offers', 'badge-percent', 'Offers & Coupons') +
          row('open:refunds', 'undo-2', 'Cancellation & Refunds') +
          row('open:help', 'headset', 'Help & Support') +
          row('open:account', 'user-round', 'My Account')
      )
  )
}
