const stay = () => state.q.mode === 'hotel'
const seatLabel = (num, q = state.q) =>
  q.mode === 'flight' ? Math.ceil(num / 4) + 'ABCD'[(num - 1) % 4] : String(num)
const seatText = (seats, q) => numberSeats(seats.map((n) => seatLabel(n, q)))
const legTime = (s) =>
  clock(s.depart) +
  ' – ' +
  clock(s.arrive) +
  (s.arrive >= 1440 ? ' +' + Math.floor(s.arrive / 1440) : '')
const boardPoint = () => cities[state.q.from][2 + state.board]
const dropPoint = () => cities[state.q.to][2 + state.drop]
function busImage(cls = 'bus-thumb') {
  return `<div role="img" aria-label="Red MSRTC bus" class="${cls}"></div>`
}
function serviceInfo(q, s) {
  const hotel = q.mode === 'hotel'
  return `<div class="service-info"><h3>${s.name}</h3>
    <p>${s.type}${s.grade && !hotel ? ' · ' + s.grade : ''}</p>
    <b>${hotel ? s.tags.slice(0, 2).join(' · ') : legTime(s)}</b>
    ${s.inbound ? `<p>Return · ${clock(s.inbound)}</p>` : ''}</div>`
}
function serviceCard(s) {
  const q = state.q
  const left = stay() ? 10 : 24 - occupied(q, s, db.bookings).size
  const full = left < q.count
  return `<article class="card result">
    <div class="result-main">
      ${q.mode === 'bus' ? busImage() : `<span class="mode-pic">${icon(icons[q.mode], 30)}</span>`}
      ${serviceInfo(q, s)}
      <div class="cost"><b>${money(s.fare)}</b>${stay() ? '<small>/ night</small>' : s.inbound ? '<small>/ leg</small>' : ''}
      ${btn('select:' + s.id, full ? 'Sold out' : stay() ? 'View Room' : 'View Seats', 'primary mini', full ? 'disabled' : '')}</div>
    </div>
    <div class="subrow"><small>${stay() ? s.grade : plural(left, 'seat') + ' left'}</small>
      ${btn('detail:' + s.id, 'Details ' + icon('chevron-down', 14), 'text')}</div>
    </article>`
}
function showDetail(id) {
  const q = state.q,
    s = services(q)[id]
  modal(
    s.name,
    `<div class="card padded">${serviceInfo(q, s)}
    <div class="tags">${s.tags.map((x) => `<span>${x}</span>`).join('')}</div>
    ${pair(stay() ? 'Check-in' : 'Departure', shortDate(q.date) + ' · ' + clock(s.depart))}
    ${pair(stay() ? 'Check-out' : 'Arrival', shortDate(add(q.date, Math.floor(s.arrive / 1440))) + ' · ' + clock(s.arrive))}
    ${s.inbound ? pair('Return flight', shortDate(q.end) + ' · ' + clock(s.inbound)) : ''}
    ${q.mode === 'bus' ? pair('Boarding options', cities[q.from].slice(2, 4).join(' / ')) + pair('Drop options', cities[q.to].slice(2, 4).join(' / ')) : ''}
    ${q.mode === 'train' ? pair('Coach', coach(s, q)) + pair('Platform', String(s.id + 1)) : ''}
    ${moneyTotal('Total for ' + people(q), price(q, s).total)}
    </div><p class="note">Demo only. Cancel before ${stay() ? 'check-in' : 'departure'} for a full simulated refund.</p>${btn('select:' + id, stay() ? 'Choose Room' : 'View Seats')}`
  )
}
const coach = (s, q) => ['D', 'C', 'B'][q.grade] + (s.id + 1)
function available() {
  const q = state.q
  let results = services(q).filter(
    (s) => stamp(q.date, s.depart) > Date.now() && state.filters.every((f) => s.tags.includes(f))
  )
  const sorters = {
    departure: (a, b) => a.depart - b.depart,
    cheapest: (a, b) => a.fare - b.fare,
    fastest: (a, b) => a.duration - b.duration,
    late: (a, b) => b.depart - a.depart,
    high: (a, b) => b.fare - a.fare,
  }
  return results.sort(sorters[state.sort])
}
views.results = () => {
  const q = state.q
  const results = available()
  return shell(
    'Search ' + modes[q.mode],
    `<div class="results-heading">
    <div class="between"><h2>${route(q)}</h2>${ib('back', 'pen-line', 'Edit search')}</div>
    <p>${journeyDates(q)} · ${people(q)}</p>
    <div class="grid2 tools">${btn('filter', icon('list-filter', 18) + 'Filter' + (state.filters.length ? ' (' + state.filters.length + ')' : ''), 'secondary') + btn('sort', icon('arrow-up-down', 17) + (state.sort === 'cheapest' ? 'Lowest Fare' : 'Sort'), 'secondary')}</div>
    </div>
    <div class="results">${results.length ? results.map(serviceCard).join('') : `<section class="card empty">${icon('search', 34)}<h2>No matches</h2><p>${state.filters.length ? 'Try clearing a filter.' : 'Try another day. Today’s departures may have passed.'}</p>${state.filters.length ? btn('resetFilter', 'Reset filters') : btn('tomorrow', 'Search tomorrow')}</section>`}</div>
    <p class="note">Sample ${stay() ? 'rooms' : 'timetable'} and fares · IST</p>`,
    { action: ib('filter', 'sliders-horizontal', 'Filter results') }
  )
}
const serviceBanner = (
  s
) => `<div class="banner"><div><h2>${s.name}</h2><p>${s.grade || s.type}</p></div>
  ${state.q.mode === 'bus' ? media('bus.webp', '', 'bus-cutout') : icon(icons[state.q.mode], 44)}</div>`
views.seats = () => {
  const s = state.service,
    q = state.q
  const busy = occupied(q, s, db.bookings)
  const done = state.seats.length === q.count
  const seatButtons = Array.from({ length: 24 }, (_, idx) => {
    const n = idx + 1,
      active = state.seats.includes(n),
      taken = busy.has(n)
    return btn(
      'seat:' + n,
      seatLabel(n),
      'seat ' + (active ? 'selected' : ''),
      `aria-label="Seat ${seatLabel(n)}${taken ? ', occupied' : ''}" aria-pressed="${active}" ${taken ? 'disabled' : ''}`
    )
  }).join('')
  return shell(
    'Select Seats',
    `${serviceBanner(s)}
    <div class="cabin card"><div class="front">${q.mode === 'train' ? 'Coach ' + coach(s, q) : 'Front'}</div>
      <div class="seat-grid">${seatButtons}</div>
      <div class="key"><span>Available</span><span>Selected</span><span>Occupied</span></div>
    </div>
    ${q.mode === 'bus' ? btn('stops', icon('map-pin', 18) + `<span>${boardPoint()} → ${dropPoint()}</span>` + icon('chevron-right', 17), 'stop-edit') : ''}
    ${s.inbound ? '<p class="note">Same seats on the return flight.</p>' : ''}
    <div class="bottom-action"><div class="between seat-summary"><div>Selected Seats (${state.seats.length}/${q.count})<b>${seatText(state.seats, q)}</b></div><div>Total<b>${money(s.fare * state.seats.length * (s.inbound ? 2 : 1))}</b></div></div>
    ${btn('passengers', 'Continue' + icon('arrow-right'), 'primary', done ? '' : 'disabled')}</div>`,
    { cls: 'seat-main', action: '' }
  )
}
views.room = () => {
  const s = state.service,
    q = state.q
  return shell(
    'Room Details',
    `${serviceBanner(s)}<div class="card padded">
    <h2>${q.to}</h2><p>${s.type}</p><div class="tags">${s.tags.map((x) => `<span>${x}</span>`).join('')}</div>
    ${pair('Check-in', dateText(q.date) + ' · ' + clock(s.depart))}${pair('Check-out', dateText(q.end) + ' · 11:00 AM')}
    ${pair(people(q), plural(q.rooms, 'room') + ' · ' + plural(days(q.date, q.end), 'night'))}
    ${moneyTotal('Total', price(q, s).base)}</div>
    <p class="note">Free cancellation until check-in in this demo.</p>${btn('passengers', 'Guest Details' + icon('arrow-right'))}`
  )
}
function input(label, name, value, ico, attrs = '') {
  return `<label class="card input">${icon(ico, 22)}<span>${label}<input name="${name}" value="${esc(value)}" ${attrs}></span></label>`
}
views.passengers = () => {
  const { q, service: s } = state
  const names = Array.from({ length: stay() ? 1 : q.count }, (_, i) =>
    input(
      stay()
        ? 'Lead Guest Name'
        : 'Passenger Name' + (q.count > 1 ? ' · Seat ' + seatLabel(state.seats[i]) : ''),
      'name' + i,
      state.names[i] ?? (i === 0 ? db.profile : ''),
      'user-round',
      'autocomplete="off" required maxlength="60" placeholder="Full name"'
    )
  ).join('')
  return shell(
    stay() ? 'Guest Details' : 'Passenger Details',
    `<form id="passengers" autocomplete="off" novalidate>
    ${names}
    ${input('Mobile Number', 'phone', state.phone, 'smartphone', 'type="tel" inputmode="numeric" maxlength="10" required placeholder="10-digit mobile number"')}
    ${input('Email Address', 'email', state.email, 'mail', 'type="email" maxlength="120" required placeholder="name@example.com"')}
    <div class="between demo-fill"><small>Use fictional details for this demo.</small>${btn('fill', 'Fill example', 'text')}</div>
    <div class="card padded summary">${pair(stay() ? 'Stay' : 'Seats', stay() ? plural(q.rooms, 'room') + ' · ' + plural(days(q.date, q.end), 'night') : seatText(state.seats, q))}
      ${moneyTotal('Total', price(q, s, state.coupon, state.method).total)}</div>
    <button class="primary" type="submit">Review Booking ${icon('arrow-right')}</button>
  </form>`,
    { action: '' }
  )
}
function readPassengerForm(form) {
  const data = new FormData(form)
  const count = stay() ? 1 : state.q.count
  state.names = Array.from({ length: count }, (_, i) => String(data.get('name' + i)).trim())
  state.phone = data.get('phone').trim()
  state.email = data.get('email').trim()
}
function review(form) {
  readPassengerForm(form)
  let invalid = state.names.findIndex((name) => !/\p{L}.*\p{L}/u.test(name))
  if (invalid >= 0) {
    form.elements['name' + invalid].focus()
    return toast('Enter a name for each traveller.')
  }
  if (!/^[6-9][0-9]{9}$/.test(state.phone)) {
    form.elements.phone.focus()
    return toast('Use a 10-digit Indian mobile number.')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email)) {
    form.elements.email.focus()
    return toast('Enter a valid email address.')
  }
  go('review')
}
function journeyCard(q, s) {
  return `<div class="card journey">
    ${q.mode === 'bus' ? busImage('scenic') : serviceBanner(s)}
    <div class="padded"><h2>${route(q)}</h2>
    <p>${q.mode === 'bus' ? s.name + ' · ' : ''}${s.grade ? s.grade + ' · ' : ''}${clock(s.depart)}</p>
    ${detailInfo('calendar-days', journeyDates(q))}
    ${q.mode === 'bus' ? detailInfo('map-pin', boardPoint() + ' → ' + dropPoint()) : ''}
    ${s.inbound ? detailInfo('plane-landing', 'Return · ' + clock(s.inbound)) : ''}</div></div>`
}
const priceNow = () => price(state.q, state.service, state.coupon, state.method)
function fareSummary(p) {
  return `<div class="card padded fare">
    ${pair(stay() ? plural(p.units, 'room night') : plural(p.units, 'fare'), money(p.base))}
    ${p.discount ? pair('Discount · ' + state.coupon, '− ' + money(p.discount)) : ''}
    ${p.cashback ? pair('UPI cashback after payment', money(p.cashback)) : ''}
    ${moneyTotal('Total Fare', p.total)}
  </div>`
}
views.review = () => {
  const { q, service: s } = state
  return shell(
    'Review Your Journey',
    `${journeyCard(q, s)}
    <section class="card padded">
      ${pair(stay() ? 'Lead guest' : 'Passenger' + (q.count > 1 ? 's' : ''), state.names.map(esc).join(', '))}
      ${pair('Phone', '+91 ' + esc(state.phone))}${pair('Email', esc(state.email))}
      ${pair(stay() ? 'Guests' : 'Seats', stay() ? q.count : seatText(state.seats, q))}
    </section>
    ${list(row('coupon', 'badge-percent', state.coupon || 'Apply coupon', state.coupon ? '<small>Change</small>' : ''))}
    ${fareSummary(priceNow())}
    <p class="note">Demo checkout. No actual payment.</p>
    ${btn('checkout', 'Confirm Booking' + icon('arrow-right'))}`
  )
}
views.payment = () => {
  const p = priceNow()
  return shell(
    'Payment',
    `<div class="card padded"><h2>Select Payment Method</h2>
    <div class="payment-options">${methods.map((m, i) => `<label class="radio"><input type="radio" name="method" value="${i}" ${i === state.method ? 'checked' : ''}><span>${m}</span>${icon(['smartphone', 'credit-card', 'landmark', 'wallet'][i])}</label>`).join('')}</div></div>
    ${fareSummary(p)}
    <div class="demo-safe">${icon('shield-check', 22)}<p>Demo payment only. No money will be charged and no ticket valid for travel will be issued.</p></div>
    ${btn('pay', 'Pay ' + money(p.total))}`,
    { action: '' }
  )
}
function confirmBooking() {
  if (screen !== 'payment') return
  const { q, service: s, coupon, method, seats, names } = state
  const p = priceNow()
  if (stamp(q.date, s.depart) <= Date.now()) {
    home()
    return toast('Departure has passed. Please search again.')
  }
  if (!stay() && (q.count !== seats.length || seats.some((n) => occupied(q, s, db.bookings).has(n)))) {
    state.seats = []
    stack = ['home', 'results']
    goBackTo('seats')
    return toast('Seats changed. Please select again.')
  }
  if (p.error) return toast(p.error)
  let pnr
  do {
    pnr = 'MSRTC' + Math.floor(100000 + Math.random() * 900000)
  } while (findTrip(pnr))
  // Do not persist passenger names, phone numbers, e-mail addresses or payment credentials.
  db.bookings.unshift({
    q: { ...q },
    s,
    seats: [...seats],
    pnr,
    lead: plural(names.length, 'traveller'),
    board: boardPoint(),
    drop: dropPoint(),
    price: p,
    method,
    coupon,
    created: Date.now(),
  })
  db.unread = true
  save()
  state = { ...defaults(), pnr }
  go('confirmation', true)
}
function qr(t) {
  const code = qrcode(0, 'M')
  code.addData('DEMO ONLY | ' + t.pnr + ' | ' + t.q.date + ' | NOT VALID FOR TRAVEL')
  code.make()
  return `<div class="qr" role="img" aria-label="Demo QR code for ${esc(t.pnr)}">${code.createSvgTag({ cellSize: 4, margin: 12, scalable: true })}</div>`
}
views.confirmation = () => {
  const t = current()
  return shell(
    '',
    `<div class="success"><div class="big-check">${icon('check', 62)}</div>
    <h2>Booking Confirmed!</h2><p>Your demo journey is all set.</p>
    <div class="ref">PNR No.<b>${t.pnr}</b></div>${qr(t)}
    <small>Demo only · Invalid for travel</small></div>
    ${btn('ticket:' + t.pnr, 'View Ticket')}${btn('tab:trips', 'My Trips', 'secondary')}${btn('open:thanks', 'Done', 'text centered')}`,
    { action: '' }
  )
}
