const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  services,
  initial,
  occupied,
  price,
  sample,
  stamp,
  status,
  clock,
  add,
  days,
} = require('../app/src/main/assets/model.js')

test('Reference route fares and seat totals agree', () => {
  const q = { ...initial(), count: 2 }
  const routes = services(q)
  assert.deepEqual(
    routes.slice(0, 4).map((s) => s.fare),
    [450, 380, 290, 210]
  )
  assert.equal(price(q, routes[1]).total, 760)
  assert.equal(price(q, routes[0]).total, 900)
  assert.equal(clock(routes[1].arrive), '01:30 PM')
})
test('Reservations are isolated by route, service and date, then released on cancellation', () => {
  const t = sample()[0],
    q = t.q,
    s = t.s
  const has = (q, s) => occupied(q, s, [t]).has(6)
  assert(has(q, s))
  assert(!has({ ...q, to: 'Thane' }, s))
  assert(!has({ ...q, date: add(q.date, 1) }, s))
  assert(!has(q, services(q)[0]))
  t.cancelled = Date.now()
  assert(!has(q, s))
  assert(occupied(q, s, [t]).has(9))
  assert.equal(status(t), 'Cancelled')
})
test('Offers respect eligibility and cashback never reduces the charge', () => {
  const q = { ...initial(), count: 2 },
    s = services(q)[1]
  assert.equal(price(q, s, 'MSRTC10').total, 684)
  assert.equal(price(q, s, 'UPI50', 0).cashback, 50)
  assert.equal(price(q, s, 'UPI50', 0).total, 760)
  assert(price(q, s, 'UPI50', 2).error)
  assert(price(q, s, 'TRAVEL100').error)
  assert.equal(price({ ...q, count: 3 }, s, 'TRAVEL100').total, 1040)
  assert(price(q, s, 'UNKNOWN').error)
})
test('India date boundaries, departure cutoff and overnight trips', () => {
  assert.equal(stamp('2027-01-01', 0), Date.parse('2026-12-31T18:30Z'))
  assert.equal(add('2026-12-31', 1), '2027-01-01')
  assert.equal(days('2028-02-28', '2028-03-01'), 2)
  const q = initial(),
    s = services(q)[5],
    t = { q, s }
  const depart = stamp(q.date, s.depart)
  assert.equal(status(t, depart - 1), 'Confirmed')
  assert.equal(status(t, depart), 'In progress')
  assert.equal(status(t, stamp(q.date, s.arrive)), 'Completed')
  assert.equal(clock(s.arrive), '01:45 AM')
})
test('Hotel nights, room count, return fares and train classes', () => {
  const q = initial('hotel')
  q.end = add(q.date, 3)
  q.rooms = 2
  q.count = 4
  assert.equal(price(q, services(q)[0]).total, 3200 * 6)
  const f = { ...initial('flight'), round: true, count: 2 },
    s = services(f)[0]
  assert.equal(price(f, s).total, 4 * s.fare)
  assert(price(f, s, 'MSRTC10').error)
  const r = initial('train')
  assert(services(r)[0].fare < services({ ...r, grade: 1 })[0].fare)
})
test('Flights sharing an inbound service cannot reserve the same seat', () => {
  const q = { ...initial('flight'), round: true }
  q.end = add(q.date, 5)
  const s = services(q)[0]
  const another = { ...q, date: add(q.date, 1) }
  const t = { q, s, seats: [12] }
  assert(occupied(another, services(another)[0], [t]).has(12))
  assert(!occupied({ ...another, round: false }, services({ ...another, round: false })[0], [t]).has(12))
})
