function choose(title, labels, index, action) {
  modal(
    title,
    list(
      labels
        .map((l, i) =>
          btn(
            action + ':' + i,
            `<span>${l}</span>${i === index ? icon('check') : ''}`,
            'row ' + (i === index ? 'picked' : '')
          )
        )
        .join('')
    )
  )
}
function changeMode(mode) {
  const q = state.q.mode === mode ? state.q : initial(mode)
  state = { ...defaults(), q, coupon: state.coupon === 'MSRTC10' && mode !== 'bus' ? '' : state.coupon }
  go('book', true)
}
function search() {
  const q = state.q
  if (q.from === q.to && !stay()) return toast('Choose two different cities.')
  if (q.date < today()) return toast('Please pick a current or future date.')
  if ((stay() || q.round) && q.date >= q.end) return toast('Select a later end date.')
  db.recent = [
    { ...q },
    ...db.recent.filter((r) => r.mode !== q.mode || r.to !== q.to || (!stay() && r.from !== q.from)),
  ].slice(0, 3)
  save()
  Object.assign(state, { sort: 'departure', filters: [], service: null, seats: [], board: 0, drop: 0 })
  go('results')
}
const aliases = {
  Mumbai: 'bombay',
  Pune: 'poona',
  'Chhatrapati Sambhajinagar': 'aurangabad',
  Ahilyanagar: 'ahmednagar',
  Bengaluru: 'bangalore',
}
function showCities(key) {
  const q = state.q
  const visible = options(q.mode).filter((c) => stay() || q[key === 'from' ? 'to' : 'from'] !== c)
  modal(
    stay() ? 'Destination' : key === 'from' ? 'Leaving from' : 'Going to',
    `<label class="searchbox">${icon('search')}<input id="cityQuery" placeholder="Search cities" aria-label="Search cities"></label>
    <div id="cities"></div>`,
    '#cityQuery'
  )
  const refresh = () => {
    const term = $('#cityQuery').value.trim().toLowerCase()
    $('#cities').innerHTML = list(
      visible
        .filter((c) =>
          (c + ' ' + (aliases[c] || '') + ' ' + (cities[c][4] || '')).toLowerCase().includes(term)
        )
        .map((c) =>
          btn(
            'chooseCity:' + key + ':' + c,
            icon('map-pin', 18) +
              `<span>${c}</span>${q.mode === 'flight' ? cities[c][4] : ''}${c === q[key] ? icon('check', 18) : ''}`,
            'row'
          )
        )
        .join('') || '<p class="padded">No demo cities found.</p>'
    )
  }
  refresh()
  $('#cityQuery').oninput = refresh
}
function calendar(key, date) {
  const q = state.q
  const first = date.slice(0, 7) + '-01',
    min = key === 'end' ? add(q.date, 1) : today(),
    max = add(today(), 365 + (key === 'end' ? 90 : 0))
  const leading = new Date(first + 'T00:00Z').getUTCDay()
  const last = add(first, 31).slice(0, 7) + '-01'
  let cells = '<span></span>'.repeat(leading)
  for (let i = 0; i < days(first, last); i++) {
    const day = add(first, i)
    cells += btn(
      'setDate:' + key + ':' + day,
      i + 1,
      day === q[key] ? 'picked' : day === today() ? 'today' : '',
      `aria-label="${longDate(day)}" ${day < min || day > max ? 'disabled' : ''}`
    )
  }
  modal(
    key === 'end' ? (stay() ? 'Check-out' : 'Return Date') : stay() ? 'Check-in' : 'Journey Date',
    `<div class="between month">
    ${first > min ? ib('month:' + key + ':' + add(first, -1), 'chevron-left', 'Previous month') : '<span></span>'}
    <h3>${dateText(first, { month: 'long', year: 'numeric' })}</h3>
    ${last <= max ? ib('month:' + key + ':' + last, 'chevron-right', 'Next month') : '<span></span>'}</div>
    <div class="calendar">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => '<b>' + d + '</b>').join('')}${cells}</div>
    ${key === 'date' ? `<div class="grid2">${btn('setDate:date:' + today(), 'Today', 'secondary') + btn('setDate:date:' + add(today(), 1), 'Tomorrow', 'secondary')}</div>` : ''}`
  )
}
let counts = {}
function counters() {
  const counter = (field, label, min, max) => `<div class="counter"><b>${label}</b>
    ${btn('adjust:' + field + ':-1', icon('minus'), 'icon-button', `aria-label="Remove ${label}" ${counts[field] <= min ? 'disabled' : ''}`)}
    <b>${counts[field]}</b>${btn('adjust:' + field + ':1', icon('plus'), 'icon-button', `aria-label="Add ${label}" ${counts[field] >= max ? 'disabled' : ''}`)}</div>`
  modal(
    stay() ? 'Rooms & Guests' : 'Passengers',
    counter('count', stay() ? 'Guests' : 'Passengers', 1, 6) +
      (stay() ? counter('rooms', 'Rooms', 1, Math.min(3, counts.count)) : '') +
      `<p class="note">${stay() ? 'Up to 3 guests per room.' : 'Choose up to 6 seats per booking.'}</p>` +
      btn('saveCount', 'Done')
  )
}
let pending = []
function filters() {
  const choices = {
    bus: ['AC', 'Non-AC', 'Sleeper', 'Seater', 'Electric', 'Charging points'],
    flight: ['Non-stop', '1 stop', 'Meal'],
    hotel: ['3 star', '4 star', '5 star', 'Breakfast', 'Wi-Fi', 'Parking'],
    train: ['Express', 'Fast', 'Mail', 'Catering'],
  }[state.q.mode]
  modal(
    'Filter results',
    `<div class="filter-list">${choices.map((f) => btn('toggleFilter:' + f, icon(pending.includes(f) ? 'check' : 'plus', 16) + f, pending.includes(f) ? 'picked' : '', `aria-pressed="${pending.includes(f)}"`)).join('')}</div>
    <div class="grid2">${btn('resetFilter', 'Reset', 'secondary') + btn('applyFilter', 'Apply Filters')}</div>`
  )
}
const sorts = {
  departure: 'Earliest first',
  cheapest: 'Lowest fare',
  high: 'Highest fare',
  late: 'Latest first',
  fastest: 'Shortest journey',
}
function pickService(id) {
  const s = services(state.q)[id]
  if (!stay() && 24 - occupied(state.q, s, db.bookings).size < state.q.count)
    return toast('Not enough seats available.')
  if (stamp(state.q.date, s.depart) <= Date.now()) {
    closeSheet()
    render()
    return toast('Departure has passed.')
  }
  state.service = s
  state.seats = []
  const removed = !!priceNow().error
  if (removed) state.coupon = ''
  go(stay() ? 'room' : 'seats')
  if (removed) toast('Offer removed. This fare does not qualify.')
}
function stopChoices() {
  const q = state.q
  const pick = (label, city, field) =>
    `<div><h3>${label} · ${city}</h3>${cities[city]
      .slice(2, 4)
      .map(
        (name, i) =>
          `<label class="radio"><input type="radio" name="${field}" value="${i}" ${state[field] === i ? 'checked' : ''}>${name}</label>`
      )
      .join('')}</div>`
  modal(
    'Boarding & Drop',
    `<form id="stops">${pick('Boarding', q.from, 'board')}${pick('Drop', q.to, 'drop')}<button class="primary">Save Stops</button></form>`
  )
}
function couponSheet() {
  modal(
    'Apply coupon',
    `<form id="coupon"><div class="searchbox"><input placeholder="Enter code" name="code" autocomplete="off" aria-label="Coupon code" maxlength="16" value="${esc(state.coupon)}"><button class="text">Apply</button></div></form>
    ${list(
      Object.entries(offers)
        .map(([code, o]) => row('use:' + code, 'badge-percent', `${code}<small>${o.terms}</small>`))
        .join('')
    )}
    ${state.coupon ? btn('removeCoupon', 'Remove coupon', 'secondary') : ''}`
  )
}
function useOffer(code) {
  if (screen === 'review') {
    const p = price(state.q, state.service, code, state.method)
    if (p.error) {
      $('#coupon input').setCustomValidity(p.error)
      $('#coupon input').reportValidity()
      return
    }
    state.coupon = code
    closeSheet()
    render(true)
  } else {
    state.coupon = code
    if (state.q.mode !== 'bus') state.q = initial()
    go('home', true)
  }
  toast(code + ' applied to eligible fares')
}
function resetConfirm(logout = false) {
  modal(
    logout ? 'Log out?' : 'Reset demo data?',
    `<p>${logout ? 'Your demo trips and display name will stay on this device, including in guest mode.' : 'This removes your local bookings, display name and recent searches, then restores the two sample tickets.'}</p>
    ${logout ? btn('signOut', 'Log out') : btn('erase', 'Reset data')}${btn('dismiss', 'Cancel', 'secondary')}`
  )
}
Object.assign(handlers, {
  home,
  back: () => back() || home(),
  dismiss: closeSheet,
  menu: showMenu,
  open: (id) => {
    if (id === 'tracking')
      state.tracking = db.bookings.find((t) => t.q.mode === 'bus' && !t.cancelled)?.pnr || ''
    if (id === 'trips') state.tripTab = 'All'
    if (id === 'refunds') state.refund = ''
    go(id)
  },
  tab: (id) => {
    if (id === 'home') return home()
    if (id === 'trips') state.tripTab = 'All'
    go(id, true)
  },
  mode: changeMode,
  notifications: () => {
    db.unread = false
    save()
    go('notifications')
  },
  recent: (i) => {
    const q = { ...db.recent[i] }
    if (q.date < today()) {
      const duration = days(q.date, q.end)
      q.date = add(today(), 1)
      q.end = add(q.date, Math.max(1, duration))
    }
    state.q = q
    if (screen === 'home' && q.mode !== 'bus') go('book', true)
    else render()
  },
  swap: () => {
    const q = state.q
    ;[q.from, q.to] = [q.to, q.from]
    render(true)
  },
  city: showCities,
  chooseCity: (k, c) => {
    state.q[k] = c
    closeSheet()
    render(true)
  },
  date: (k) => calendar(k, state.q[k]),
  month: calendar,
  setDate: (k, d) => {
    state.q[k] = d
    if (state.q.end <= state.q.date) state.q.end = add(state.q.date, 1)
    closeSheet()
    render(true)
  },
  round: (i) => {
    state.q.round = !!Number(i)
    render(true)
  },
  count: () => {
    counts = { count: state.q.count, rooms: state.q.rooms }
    counters()
  },
  adjust: (field, n) => {
    counts[field] += Number(n)
    counts.rooms = Math.min(counts.rooms, counts.count)
    counters()
  },
  saveCount: () => {
    if (stay() && counts.count > 3 * counts.rooms) {
      counts.rooms = Math.ceil(counts.count / 3)
      counters()
      return
    }
    Object.assign(state.q, counts)
    closeSheet()
    render(true)
  },
  grade: () =>
    choose(stay() ? 'Room Type' : 'Travel Class', classes[state.q.mode], state.q.grade, 'setGrade'),
  setGrade: (i) => {
    state.q.grade = +i
    closeSheet()
    render(true)
  },
  search,
  tomorrow: () => {
    state.q.date = add(today(), 1)
    if (state.q.end <= state.q.date) state.q.end = add(state.q.date, 1)
    search()
  },
  filter: () => {
    pending = state.filters.slice()
    filters()
  },
  toggleFilter: (f) => {
    const group =
      [
        ['AC', 'Non-AC'],
        ['Sleeper', 'Seater'],
        ['1 stop', 'Non-stop'],
        ['3 star', '4 star', '5 star'],
        ['Express', 'Mail'],
      ].find((g) => g.includes(f)) || []
    pending = pending.includes(f)
      ? pending.filter((a) => a !== f)
      : [...pending.filter((a) => !group.includes(a)), f]
    filters()
  },
  resetFilter: () => {
    pending = []
    handlers.applyFilter()
  },
  applyFilter: () => {
    state.filters = pending
    closeSheet()
    render()
  },
  sort: () => {
    const keys = Object.keys(sorts).filter((k) => !stay() || k !== 'fastest')
    choose(
      'Sort by',
      keys.map((k) => sorts[k]),
      keys.indexOf(state.sort),
      'setSort'
    )
  },
  setSort: (i) => {
    state.sort = Object.keys(sorts)[i]
    closeSheet()
    render()
  },
  select: pickService,
  detail: showDetail,
  seat: (id) => {
    const n = +id
    if (occupied(state.q, state.service, db.bookings).has(n)) return
    if (state.seats.includes(n)) state.seats = state.seats.filter((x) => x !== n)
    else if (state.seats.length === state.q.count) {
      if (state.q.count === 1) state.seats = [n]
      else return toast('Deselect a seat to change your selection.')
    } else state.seats.push(n)
    state.seats.sort((a, b) => a - b)
    render(true)
  },
  stops: stopChoices,
  passengers: () => go('passengers'),
  fill: () => {
    state.names = ['Asha Demo', 'Jay Demo', 'Riya Demo', 'Dev Demo', 'Anu Demo', 'Raj Demo']
    state.email = 'traveller@example.com'
    state.phone = '9000000000'
    render(true)
  },
  coupon: couponSheet,
  use: useOffer,
  removeCoupon: () => {
    state.coupon = ''
    closeSheet()
    render(true)
  },
  checkout: () => go('payment'),
  pay: confirmBooking,
  ticket: (pnr) => {
    state.pnr = pnr
    go('ticket')
  },
  tripTab: (i) => {
    state.tripTab = tabs[i]
    render()
  },
  again: () => {
    const t = current()
    const q = { ...t.q, date: add(today(), 1) }
    q.end = add(q.date, Math.max(days(t.q.date, t.q.end), 1))
    state = { ...defaults(), q }
    go(q.mode === 'bus' ? 'home' : 'book', true)
  },
  cancel: cancelDialog,
  confirmCancel: cancelTrip,
  track: (ref) => openRef('tracking', ref),
  refund: (ref) => openRef('refund', ref),
  lookup: (ref) => openRef('lookup', ref),
  share: shareTicket,
  print: () => {
    if (android) location.href = 'msrtcdemo://print'
    else window.print()
  },
  help: (i) => {
    const [, title, body, action, label] = helpTopics[i]
    modal(title, `<p>${body}</p>${btn(action, label)}`)
  },
  about: () =>
    modal(
      'About MSRTC',
      `${media('emblem.png', 'MSRTC emblem', 'about-logo')}<p>Maharashtra State Road Transport Corporation operates public bus services across Maharashtra.</p><p>This independent design demo is unaffiliated with MSRTC and ixigo. It cannot issue real tickets. All fares, schedules, offers, positions and payments are simulated.</p>${btn('dismiss', 'Close', 'secondary')}`
    ),
  profile: () =>
    modal(
      'Local profile',
      `<form id="profile">${input('Display Name', 'display', db.profile, 'user-round', 'maxlength="40" required placeholder="Enter a display name"')}<button class="primary">Save</button></form>`,
      '#profile input'
    ),
  logout: () => resetConfirm(true),
  reset: () => resetConfirm(false),
  erase: () => {
    db = { bookings: Journey.sample(), profile: '', recent: [], unread: false }
    save()
    state = defaults()
    continueAsGuest()
    toast('Local changes cleared')
  },
})

document.addEventListener('click', (e) => {
  const control = e.target.closest('[data-action]')
  if (!control || control.disabled) return
  const [action, ...args] = control.dataset.action.split(':')

  handlers[action](...args)
})
document.addEventListener('input', (e) => e.target.setCustomValidity?.(''))
document.addEventListener('change', (e) => {
  if (e.target.name === 'method') {
    state.method = +e.target.value
    if (priceNow().error) {
      state.coupon = ''
      toast('UPI offer removed. Reapply it on Review to switch back.')
    }
    render(true)
  }
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  const f = e.target,
    data = new FormData(f)
  switch (f.id) {
    case 'loginForm':
      submitLogin(f)
      break
    case 'verifyForm':
      verifyLogin(f)
      break
    case 'passengers':
      review(f)
      break
    case 'fareWatch':
      saveWatch(data.get('target'))
      break
    case 'profile':
      db.profile = data.get('display').trim()
      save()
      closeSheet()
      render()
      break
    case 'stops':
      state.board = +data.get('board')
      state.drop = +data.get('drop')
      closeSheet()
      render(true)
      break
    case 'coupon':
      useOffer(data.get('code').trim().toUpperCase())
      break
    case 'lookupForm':
      openRef('lookup', data.get('ref'))
      break
    case 'tracking':
      openRef('tracking', data.get('ref'))
      break
    case 'refunds':
      openRef('refund', data.get('ref'))
      break
  }
})
sheet.addEventListener('click', (e) => {
  if (e.target === sheet && e.clientY < sheet.getBoundingClientRect().top) closeSheet()
})
page.addEventListener('animationend', () => page.classList.remove('enter'))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !sheet.open) back()
})
window.androidBack = back
if (!android) {
  // A browser can restore the previous document, including its in-memory session.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) signOut()
  })
  // Preserve existing browser history while handling the system back button inside the demo.
  try {
    history.replaceState({ base: true }, '')
    history.pushState({ demo: true }, '')
    window.addEventListener('popstate', () => {
      if (back()) history.pushState({ demo: true }, '')
      else history.back()
    })
  } catch {}
}
// Migrate 1.1 without removing trips, the display name or recent searches.
delete db.loginMethod
save()
let skipSplash = false
try {
  sessionStorage.removeItem('msrtc.guest')
  skipSplash = !!sessionStorage.getItem('msrtc.intro')
  sessionStorage.setItem('msrtc.intro', '1')
} catch {}
if (skipSplash) showLogin()
else {
  screen = 'splash'
  render()
  splashTimer = setTimeout(showLogin, 1750)
}
