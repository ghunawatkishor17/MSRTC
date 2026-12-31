const badge = (t) => `<span class="badge ${tripStatus(t).split(' ')[0]}">${tripStatus(t)}</span>`
const ticketRoute = (t) => (t.q.mode === 'hotel' ? t.s.name + ' · ' + esc(t.q.to) : route(t.q))
const ticketSummary = (t) => `<div class="between"><b class="pnr">${esc(t.pnr)}</b>${badge(t)}</div>
  <h2>${ticketRoute(t)}</h2>
  <p>${journeyDates(t.q)} · ${clock(t.s.depart)}</p>
  <p>${t.q.mode === 'hotel' ? people(t.q) + ' · ' + plural(t.q.rooms, 'room') : t.s.name + ' · Seats ' + seatText(t.seats, t.q)}</p>`
const tabs = ['All', 'Upcoming', 'Past', 'Cancelled']
views.trips = () => {
  const trips = db.bookings.filter(
    (t) =>
      state.tripTab === 'All' ||
      (state.tripTab === 'Past'
        ? tripStatus(t) === 'Completed'
        : state.tripTab === 'Upcoming'
          ? ['Confirmed', 'In progress'].includes(tripStatus(t))
          : t.cancelled)
  )
  return shell(
    'My Trips',
    `${segmented(tabs, tabs.indexOf(state.tripTab), 'tripTab')}
    ${
      trips
        .map(
          (t) => `<article class="card padded trip">${ticketSummary(t)}
      ${btn('ticket:' + t.pnr, 'View Ticket')}</article>`
        )
        .join('') ||
      `<div class="card empty">${icon('luggage', 42)}<h2>No trips here</h2>${btn('tab:book', 'Book Travel')}</div>`
    }
    <p class="note">Demo tickets on this device only.</p>`
  )
}
views.ticket = () => {
  const t = current(),
    { q, s } = t
  return shell(
    'My Ticket',
    `<article class="card padded ticket-card">
    <div class="invalid">DEMO ONLY · NOT VALID FOR TRAVEL</div>
    ${ticketSummary(t)}
    <div class="tear"></div>
    ${q.mode === 'bus' ? pair('Bus No.', busNo(t)) + pair('Boarding', t.board) + pair('Drop', t.drop) : ''}
    ${q.mode === 'train' ? pair('Coach / Platform', coach(s, q) + ' / ' + (s.id + 1)) : ''}
    ${q.mode === 'flight' ? pair('Flight', s.type) + pair('Cabin', s.grade) : ''}
    ${s.inbound ? pair('Return', shortDate(q.end) + ' · ' + clock(s.inbound)) : ''}
    ${pair(q.mode === 'hotel' ? 'Check-out' : 'Arrival', dateText(add(q.date, Math.floor(s.arrive / 1440))) + ' · ' + clock(s.arrive))}
    ${pair('Payment', methods[t.method].split(' (')[0])}
    ${t.price.discount ? pair('Savings', money(t.price.discount)) : ''}
    ${t.price.cashback ? pair('Demo cashback', money(t.price.cashback)) : ''}
    ${moneyTotal(t.cancelled ? 'Refunded' : 'Total Fare', t.price.total)}
    ${t.cancelled ? '' : qr(t)}
    </article>
    <div class="ticket-controls">
      ${!t.cancelled && q.mode === 'bus' ? btn('track:' + t.pnr, icon('navigation', 19) + 'Track Bus') : ''}
      <div class="grid2">${btn('share', icon('share-2', 18) + 'Share', 'secondary') + btn('print', icon('printer', 18) + 'Print / PDF', 'secondary')}</div>
      ${btn('again', icon('rotate-ccw', 17) + 'Book Again', 'secondary')}
      ${tripStatus(t) === 'Confirmed' ? btn('cancel:' + t.pnr, 'Cancel booking', 'text centered') : t.cancelled ? btn('refund:' + t.pnr, 'View refund', 'text centered') : ''}
      ${stack[stack.length - 1] === 'confirmation' ? btn('open:thanks', 'Done', 'text centered') : ''}
    </div>`,
    { action: '' }
  )
}
function cancelDialog(pnr) {
  const t = findTrip(pnr)
  if (!t || tripStatus(t) !== 'Confirmed') return toast('Only upcoming bookings can be cancelled.')
  modal(
    'Cancel booking?',
    `<div class="card padded trip">${ticketSummary(t)}${moneyTotal('Demo refund', t.price.total)}</div>
    <p class="note">This releases all reserved seats or rooms on this device. No money moves.</p>
    ${btn('confirmCancel:' + pnr, 'Yes, cancel booking')}${btn('dismiss', 'Keep my booking', 'secondary')}`
  )
}
function cancelTrip(pnr) {
  const t = findTrip(pnr)
  if (!t || tripStatus(t) !== 'Confirmed') {
    closeSheet()
    render()
    return toast('Cancellation is no longer available.')
  }
  t.cancelled = Date.now()
  db.unread = true
  save()
  state.refund = pnr
  state.tripTab = 'All'
  go('refunds', true)
  toast('Cancelled · Demo refund processed')
}
function lookupBox(kind, label, placeholder, value) {
  return `<form class="card padded lookup" id="${kind}"><label for="lookup">${label}</label>
    <input id="lookup" name="ref" autocapitalize="characters" autocomplete="off" maxlength="24" placeholder="${placeholder}" value="${esc(value)}" required>
    <button type="submit" class="primary">${kind === 'tracking' ? 'Track Bus' : 'Check Status'}</button></form>`
}
function savedRefs(action, filter = () => true) {
  return `<h3>Saved bookings</h3>${list(
    db.bookings
      .filter(filter)
      .map((t) => row(action + ':' + t.pnr, icons[t.q.mode], t.pnr, `<small>${esc(t.q.to)}</small>`))
      .join('') || '<p class="padded">No saved bookings yet.</p>'
  )}`
}
views.lookup = () => {
  const t = findTrip(state.lookup)
  return shell(
    'Booking Status',
    lookupBox('lookupForm', 'Check a demo booking', 'Enter ticket / PNR number', state.lookup) +
      (t
        ? `<article class="card padded trip">${ticketSummary(t)}
    ${t.q.mode === 'train' ? pair('Train / Coach', t.s.type + ' / ' + coach(t.s, t.q)) + pair('Platform', String(t.s.id + 1)) : ''}
    ${t.q.mode === 'flight' ? pair('Flight number', t.s.type) : ''}
    ${btn('ticket:' + t.pnr, 'View Ticket')}</article>`
        : '') +
      savedRefs('lookup')
  )
}
views.refunds = () => {
  const t = findTrip(state.refund)
  return shell(
    'Cancellation & Refunds',
    `<div class="refund-hero">${icon('ticket-x', 64)}<h2>Check your ticket<br>cancellation status</h2></div>
    ${lookupBox('refunds', 'Ticket or PNR number', 'Enter ticket / PNR number', state.refund)}
    ${
      t
        ? `<article class="card padded trip">${ticketSummary(t)}
      ${t.cancelled ? moneyTotal('Demo refund processed', t.price.total) + pair('Refund date', dateText(new Date(t.cancelled + 19800000).toISOString().slice(0, 10))) : tripStatus(t) === 'Confirmed' ? moneyTotal('Eligible refund', t.price.total) + btn('cancel:' + t.pnr, 'Cancel booking') : '<p class="note">Departed trips cannot be refunded.</p>'}
    </article>`
        : '<p class="note">Demo bookings are fully refundable until departure or check-in.</p>'
    }
    ${savedRefs('refund')}`
  )
}
function trackingMap(t) {
  const mapRoads = Array.from(
    { length: 17 },
    (_, i) =>
      `<path d="M${i * 32 - 85} -20l-6 90 24 100 -5 170 M-60 ${i * 24 - 30}h130l52 -15 112 10 100 -16h110"/>`
  ).join('')
  return `<div class="card map-card">
    <svg viewBox="0 0 360 295" role="img" aria-label="Illustrative route from ${esc(t.q.from)} to ${esc(t.q.to)}">
      <rect width="360" height="295" fill="#ede8df"/>
      <path d="M0 98L59 106 110 45 90 0H0ZM300 81L282 130 360 143V64ZM0 272L87 240 102 284 56 320H0" fill="#c8e1b9"/>
      <path d="M-30 182C130 264 151 122 226 210S303 213 387 227" fill="none" stroke="#99d3f8" stroke-width="17"/>
      <g stroke="white" stroke-width="2" fill="none" transform="rotate(-27 160 160)">${mapRoads}</g>
      <g fill="none" stroke-linejoin="round">
        <path d="M-5 163L132 78 198 62 355 -12M-5 216L62 198 211 204 367 174M336 -9L299 80 260 172 195 220 168 302" stroke="#fff" stroke-width="8"/>
        <path d="M-5 163L132 78 198 62 355 -12M-5 216L62 198 211 204 367 174M336 -9L299 80 260 172 195 220 168 302" stroke="#f9cf74" stroke-width="4"/>
        <path id="routeLine" d="M52 51L92 76 107 99 164 112 168 131 215 149 258 200 284 211 304 251" stroke="#2584ee" stroke-width="7"/>
      </g>
      <g fill="#d90922" stroke="white" stroke-width="3"><circle cx="52" cy="51" r="8"/><circle cx="304" cy="251" r="8"/></g>
    </svg>
    <b class="map-from">${esc(t.q.from)}</b><b class="map-to">${esc(t.q.to)}</b>
    ${media('bus.webp', '', 'map-bus')}<small class="map-demo">Simulated route</small>
    </div>`
}
views.tracking = () => {
  const t = findTrip(state.tracking)
  return shell(
    'Live Bus Tracking',
    `${lookupBox('tracking', 'Enter Bus / Ticket No.', 'e.g. MSRTC267890', state.tracking)}
    ${
      t
        ? `<div class="card padded track-info"><div class="between"><h2>${route(t.q)}</h2>${badge(t)}</div>
      <p>${t.s.name} · ${busNo(t)} · ${shortDate(t.q.date)}</p>
      ${pair('Departure', clock(t.s.depart))}${pair('Arrival', clock(t.s.arrive))}</div>
      ${trackingMap(t)}
      <p class="note">Route simulation only. No live GPS data.</p>`
        : '<p class="note">Choose a demo ticket to preview its route.</p>'
    }
    ${savedRefs('track', (trip) => trip.q.mode === 'bus' && !trip.cancelled)}`
  )
}
function startMap() {
  const path = $('#routeLine'),
    marker = $('.map-bus')
  if (!path || !marker) return
  let pct = 0.3
  function update() {
    const pt = path.getPointAtLength(path.getTotalLength() * pct)
    marker.style.left = pt.x / 3.6 + '%'
    marker.style.top = pt.y / 2.95 + '%'
    pct = (pct + 0.004) % 1
  }
  update()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) mapTimer = setInterval(update, 145)
}
function openRef(kind, ref) {
  const clean = ref.trim().toUpperCase()
  const t =
    findTrip(clean) ||
    findTrip('MSRTC' + clean) ||
    (kind === 'tracking' &&
      db.bookings.find(
        (b) => b.q.mode === 'bus' && !b.cancelled && busNo(b) === clean.replace(/\s/g, '')
      ))
  if (!t) return toast('No matching demo ticket on this device.')
  if (kind === 'tracking' && (t.cancelled || t.q.mode !== 'bus'))
    return toast('Choose a non-cancelled bus ticket.')
  const dest = kind === 'refund' ? 'refunds' : kind
  state[kind] = t.pnr
  if (screen === dest) render()
  else go(dest)
}
function offerCard(code, i) {
  const o = offers[code]
  return `<article class="promo promo-${i}">
    <div><h2>${o.title}</h2><p>${o.text}</p><b>Use code · ${code}</b>
    ${btn('use:' + code, state.coupon === code ? 'Applied' : 'Apply Now', 'white-btn')}</div>
    ${i ? icon(i === 1 ? 'wallet' : 'ticket-percent', 74) : media('bus.webp', '', 'promo-bus')}
    </article>`
}
views.offers = () =>
  shell(
    'Offers & Coupons',
    `${offerCard('MSRTC10', 0)}<h2>More Offers</h2>
  ${offerCard('UPI50', 1)}${offerCard('TRAVEL100', 2)}
  <p class="note">Demo discounts only. UPI cashback requires a fare of ₹250 or more. One offer per booking.</p>`
  )
const helpTopics = [
  [
    'ticket',
    'Booking Assistance',
    'Choose your cities, travel date and passenger count. Tap Search Buses, choose a service and select one free seat per passenger. Tap the stop names to change where you board or get off.',
    'home',
    'Search buses',
  ],
  [
    'ticket-x',
    'Ticket Cancellation',
    'Open a confirmed booking and cancel it before departure or hotel check-in. The full demo fare is refunded and your seats are released.',
    'open:refunds',
    'Check refund status',
  ],
  [
    'credit-card',
    'Payment Issues',
    'This app simulates payment. It never collects a card number, UPI PIN or bank login. No money is charged. A completed demo booking appears in My Trips.',
    'open:trips',
    'View My Trips',
  ],
  [
    'luggage',
    'Lost Property',
    'For a real journey, contact the bus depot or operator on your actual ticket. Have the date, route and seat number ready. This demo cannot file a lost property report.',
    'open:trips',
    'Find trip details',
  ],
  [
    'info',
    'Bus Service Information',
    'Times are shown in India Standard Time. Open Details in the results to compare amenities, stops, fares and arrival times. Schedules and map positions are illustrative.',
    'open:tracking',
    'Preview tracking',
  ],
  [
    'lock-keyhole',
    'Privacy & demo data',
    'Saved trips, recent searches and a local display name stay on this device. Passenger forms are temporary. Reset the demo from My Account to erase your local changes.',
    'open:account',
    'My Account',
  ],
]
views.help = () =>
  shell(
    'Help & Support',
    `<h2>How can we help you?</h2>${list(helpTopics.map(([i, l], n) => row('help:' + n, i, l)).join(''))}`
  )
views.account = () =>
  shell(
    'My Account',
    `<div class="profile">
  <span class="medallion blue">${icon('user-round', 47)}</span><h2>Welcome</h2><h3>${esc(db.profile || (loginMethod ? 'MSRTC Traveller' : 'Guest Traveller'))}</h3>
  ${loginMethod ? '<small>Demo login via ' + (loginMethod === 'email' ? 'email' : 'mobile') + '</small>' : btn('login', 'Log in or sign up' + icon('arrow-right', 17), 'primary mini')}
  ${btn('profile', db.profile ? 'Edit profile' : 'Set display name', 'text')}</div>
  ${list(row('open:trips', 'briefcase-business', 'My Bookings') + row('open:refunds', 'undo-2', 'Refunds') + row('open:offers', 'badge-percent', 'Offers & Coupons') + row('open:help', 'headset', 'Help & Support') + row('about', 'info', 'About MSRTC') + row('reset', 'trash-2', 'Reset demo data') + (loginMethod ? row('logout', 'log-out', 'Log out') : ''))}
  <p class="note">Demo trips and profile stay on this device.</p>`
  )
views.notifications = () =>
  shell(
    'Notifications',
    fareNotifications() +
      list(
        db.bookings
          .slice(0, 8)
          .map((t) =>
            row(
              'ticket:' + t.pnr,
              t.cancelled ? 'ticket-x' : 'ticket-check',
              `${tripStatus(t)} · ${route(t.q)}<small>${t.pnr} · ${dateText(t.q.date)}</small>`
            )
          )
          .join('') + row('open:offers', 'gift', 'Save 10% with MSRTC10')
      ),
    { action: '' }
  )
async function shareTicket() {
  const t = current()
  const text = `Demo itinerary — invalid for travel\n${t.pnr} · ${tripStatus(t)}\n${ticketRoute(t)} · ${t.s.name}\n${journeyDates(t.q)} · ${clock(t.s.depart)}`
  if (android) {
    location.href = 'msrtcdemo://share?text=' + encodeURIComponent(text)
    return
  }
  try {
    if (navigator.share) await navigator.share({ text })
    else {
      await navigator.clipboard.writeText(text)
      toast('Demo itinerary copied')
    }
  } catch (e) {
    if (e.name !== 'AbortError') modal('Share itinerary', `<p class="share-text">${esc(text)}</p>`)
  }
}

// Additional travel tools reuse the same offline inventory as checkout.
function busNo(t) {
  return 'MH12ST' + t.pnr.slice(-4)
}
function travelTools(mode) {
  const air = mode === 'flight'
  return list(
    row(
      'schedule',
      air ? 'plane-takeoff' : 'train-front',
      air ? 'Flight tracker' : 'Train timetable & platforms'
    ) +
      row('open:lookup', 'ticket-check', 'Check booking status') +
      (air
        ? row('lowFares', 'calendar-days', 'Compare 7 days of fares') +
          row('watch', 'bell', 'Set a fare alert')
        : '')
  )
}
function departureBoard() {
  const q = state.q,
    rail = q.mode === 'train',
    rows = services(q)
  modal(
    rail ? 'Train timetable' : 'Flight tracker',
    `<div><h3>${route(q)}</h3><p>${longDate(q.date)} · Demo schedule</p></div>
    <label class="searchbox">${icon('search')}<input id="serviceQuery" aria-label="Service number" placeholder="Search by name or number"></label>
    <div id="boardRows"></div>`
  )
  function update() {
    const clean = (s) => s.toLowerCase().replace(/\s/g, '')
    const term = clean($('#serviceQuery').value)
    $('#boardRows').innerHTML =
      rows
        .filter((s) => clean(s.name + s.type).includes(term))
        .map((s) => {
          const status = tripStatus({ q, s })
          return `<div class="card padded"><div class="between"><h3>${s.type}</h3>${badge({ q, s })}</div>
        <p>${s.name} · ${legTime(s)}</p>
        ${rail ? pair('Coach / Platform', coach(s, q) + ' / ' + (s.id + 1)) : pair('Terminal / Gate', 'T' + ((s.id % 2) + 1) + ' / ' + (s.id + 6))}
        ${status === 'Confirmed' ? pair('Available seats', 24 - occupied(q, s, db.bookings).size) + btn('select:' + s.id, 'View Seats', 'secondary') : ''}
        </div>`
        })
        .join('') || '<p>No services match this number.</p>'
  }
  $('#serviceQuery').oninput = update
  update()
}
function lowFares(q) {
  const span = days(q.date, q.end)
  return Array.from({ length: 7 }, (_, i) => {
    const date = add(q.date, i)
    const query = { ...q, date, end: add(date, span) }
    const fares = services(query).filter(
      (s) =>
        stamp(date, s.depart) > Date.now() && 24 - occupied(query, s, db.bookings).size >= query.count
    )
    return { query, fare: Math.min(...fares.map((s) => price(query, s).total)) }
  }).filter((x) => Number.isFinite(x.fare))
}
function compareFares() {
  const q = state.q,
    fares = lowFares(q)
  const lowest = Math.min(...fares.map((x) => x.fare))
  modal(
    'Compare flights',
    `<div><h3>${route(q)}</h3><p>${people(q)} · ${q.round ? 'Round trip' : 'One way'} · ${classes.flight[q.grade]}</p></div>` +
      list(
        fares
          .map(({ query, fare }) =>
            row(
              'compareDate:' + query.date,
              'calendar-days',
              shortDate(query.date) + (fare === lowest ? '<small>Lowest fare</small>' : ''),
              money(fare)
            )
          )
          .join('')
      ) +
      '<p class="note">Sample totals before coupons. Choose a departure date to search.</p>' +
      btn('watch', 'Set a fare alert')
  )
}
function watchDialog() {
  const q = state.q,
    fares = lowFares(q)
  if (!fares.length) return toast('No flights available this week.')
  modal(
    'Flight fare alert',
    `<h3>${route(q)} · ${shortDate(q.date)}</h3><form id="fareWatch">
    ${input('Target total fare (₹)', 'target', fares[0].fare, 'indian-rupee', 'type="number" min="1" max="9999999" step="1" required')}
    <p>This demo checks seven departure dates when you open Notifications. Saving replaces your previous alert.</p>
    <button class="primary">Save Alert</button></form>`
  )
}
function saveWatch(target) {
  db.alert = { q: { ...state.q }, target: Number(target) }
  db.unread = true
  save()
  closeSheet()
  toast('Alert saved in Notifications')
}
function fareNotifications() {
  if (!db.alert) return ''
  const { q, target } = db.alert
  const matches = lowFares(q)
    .filter((x) => x.fare <= target)
    .sort((a, b) => a.fare - b.fare)
  return `<section class="card padded"><h3>${route(q)} · ${money(target)} alert</h3>
    <p>${matches.length ? 'Lowest matching fare · ' + money(matches[0].fare) + ' on ' + shortDate(matches[0].query.date) : 'No matching fares for your selected week.'}</p>
    <div class="between">${btn('clearWatch', 'Remove alert', 'text')}${matches.length ? btn('watchResult:' + matches[0].query.date, 'View flights', 'text') : ''}</div></section>`
}
Object.assign(handlers, {
  schedule: departureBoard,
  lowFares: compareFares,
  watch: watchDialog,
  compareDate: (date) => {
    const q = state.q
    q.end = add(date, days(q.date, q.end))
    q.date = date
    closeSheet()
    search()
    state.sort = 'cheapest'
    render()
  },
  clearWatch: () => {
    delete db.alert
    save()
    render()
  },
  watchResult: (date) => {
    state = { ...defaults(), q: { ...db.alert.q } }
    go('book', true)
    handlers.compareDate(date)
  },
})
