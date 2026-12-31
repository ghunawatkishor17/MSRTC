/* Offline demonstration inventory. Dates and times are always India Standard Time. */
const Journey = (() => {
  const dayMS = 86400000
  const iso = (ms) => new Date(ms + 19800000).toISOString().slice(0, 10)
  const today = () => iso(Date.now())
  const start = (date) => Date.parse(date + 'T00:00:00+05:30')
  const add = (date, n) => iso(start(date) + n * dayMS)
  const days = (a, b) => Math.round((start(b) - start(a)) / dayMS)
  const stamp = (date, minutes) => start(date) + minutes * 60000
  const dateText = (date, options = { day: 'numeric', month: 'short', year: 'numeric' }) =>
    new Date(start(date)).toLocaleDateString('en-IN', { ...options, timeZone: 'Asia/Kolkata' })
  const clock = (m) =>
    String(Math.floor(m / 60) % 12 || 12).padStart(2, '0') +
    ':' +
    String(m % 60).padStart(2, '0') +
    (m % 1440 < 720 ? ' AM' : ' PM')
  const money = (n) => '₹' + n.toLocaleString('en-IN')
  const modes = { bus: 'Buses', train: 'Trains', flight: 'Flights', hotel: 'Hotels' }
  const icons = { bus: 'bus-front', train: 'train-front', flight: 'plane', hotel: 'hotel' }
  const classes = {
    train: ['Second Sitting', 'AC Chair Car', 'AC 3 Tier'],
    flight: ['Economy', 'Premium Economy', 'Business'],
    hotel: ['Standard', 'Deluxe', 'Suite'],
  }
  // Coordinates are used only to make the example fares vary by distance.
  const cities = {
    Pune: [18.52, 73.85, 'Swargate', 'Shivajinagar', 'PNQ'],
    Mumbai: [19.07, 72.88, 'Dadar', 'Mumbai Central', 'BOM'],
    Nashik: [19.99, 73.79, 'Thakkar Bazar', 'Mahamarg', 'ISK'],
    Nagpur: [21.15, 79.09, 'Ganeshpeth', 'Ravi Nagar', 'NAG'],
    Kolhapur: [16.7, 74.24, 'Central Bus Stand', 'Tawade Hotel', 'KLH'],
    Shirdi: [19.76, 74.48, 'Shirdi Bus Stand', 'Sai Nagar', 'SAG'],
    Satara: [17.68, 74.01, 'Satara Bus Stand', 'Powai Naka'],
    Thane: [19.22, 72.98, 'Vandana', 'Khopat'],
    'Chhatrapati Sambhajinagar': [19.88, 75.34, 'Central Bus Stand', 'CIDCO', 'IXU'],
    Solapur: [17.66, 75.91, 'Central Bus Stand', 'Shivaji Chowk'],
    'Navi Mumbai': [19.03, 73.02, 'Vashi', 'Panvel'],
    Lonavala: [18.75, 73.41, 'Lonavala Bus Stand', 'Khandala'],
    Mahabaleshwar: [17.93, 73.66, 'Bus Station', 'Market Road'],
    Ratnagiri: [16.99, 73.31, 'Central Bus Stand', 'Maruti Mandir'],
    Sangli: [16.85, 74.58, 'Sangli Bus Stand', 'Vishrambag'],
    Ahilyanagar: [19.09, 74.75, 'Maliwada', 'Tarakpur'],
    Amravati: [20.93, 77.75, 'Central Bus Stand', 'Rajapeth'],
    Jalgaon: [21.01, 75.56, 'New Bus Stand', 'Ajanta Chowk', 'JLG'],
    Dhule: [20.9, 74.77, 'Central Bus Stand', 'Deopur'],
    Akola: [20.71, 77.01, 'New Bus Stand', 'Civil Lines'],
    Nanded: [19.14, 77.32, 'Central Bus Stand', 'Vazirabad', 'NDC'],
    Latur: [18.4, 76.56, 'Main Bus Stand', 'Ausa Road'],
    Goa: [15.49, 73.82, 'Panaji', 'Mapusa', 'GOI'],
    Hyderabad: [17.39, 78.49, 'MGBS', 'Lakdikapul', 'HYD'],
    Bengaluru: [12.97, 77.59, 'Majestic', 'Anand Rao Circle', 'BLR'],
    Delhi: [28.61, 77.2, 'Kashmere Gate', 'Sarai Kale Khan', 'DEL'],
    Jaipur: [26.91, 75.79, 'Sindhi Camp', 'Narayan Singh Circle', 'JAI'],
    Chennai: [13.08, 80.27, 'Koyambedu', 'Kilambakkam', 'MAA'],
    Kolkata: [22.57, 88.36, 'Esplanade', 'Karunamoyee', 'CCU'],
  }
  const options = (mode) =>
    Object.keys(cities).filter((c) =>
      mode === 'flight'
        ? cities[c][4]
        : mode !== 'bus' || !['Delhi', 'Jaipur', 'Chennai', 'Kolkata'].includes(c)
    )
  function initial(mode = 'bus') {
    const date = add(today(), 1)
    return {
      mode,
      from: 'Pune',
      to: mode === 'flight' ? 'Delhi' : 'Mumbai',
      date,
      end: add(date, 1),
      count: 1,
      rooms: 1,
      round: false,
      grade: 0,
    }
  }
  function services(q) {
    const [x, y] = cities[q.from],
      [u, v] = cities[q.to]
    const distance = Math.hypot((x - u) * 111, (y - v) * 105)
    const factor = distance / 118.8
    const grade = classes[q.mode]?.[q.grade]
    const multiplier = [1, 1.65, 2.5][q.grade]
    const rows = {
      bus: [
        ['Shivneri AC', 'AC Seater', 450, 420, 210, 'AC', 'Seater', 'Wi-Fi', 'Charging points'],
        ['Shivshahi', 'AC Sleeper', 380, 570, 240, 'AC', 'Sleeper', 'Blanket', 'Charging points'],
        ['Hirkani Express', 'Non-AC Seater', 290, 660, 240, 'Non-AC', 'Seater', 'Water bottle'],
        ['Ordinary Express', 'Non-AC', 210, 840, 270, 'Non-AC', 'Seater'],
        ['Shivai Electric', 'AC Seater', 410, 1080, 210, 'AC', 'Seater', 'Electric', 'Charging points'],
        ['Shivshahi Night', 'AC Sleeper', 495, 1320, 225, 'AC', 'Sleeper', 'Blanket'],
      ],
      train: [
        ['Deccan Express', '11008', 155, 405, 195, 'Express', 'Catering'],
        ['Intercity Express', '12128', 175, 480, 190, 'Express', 'Fast'],
        ['Sahyadri Mail', '11010', 135, 940, 245, 'Mail'],
        ['Pragati Express', '12126', 195, 1120, 185, 'Express', 'Fast'],
      ],
      flight: [
        ['Skyway India', 'SW 211', 3250, 375, 125, 'Non-stop', 'Cabin bag'],
        ['Deccan Air', 'DA 488', 2690, 595, 250, '1 stop', 'Meal'],
        ['Indigo Sky', 'IS 307', 4390, 850, 120, 'Non-stop', 'Meal'],
        ['Skyway India', 'SW 120', 3790, 1130, 135, 'Non-stop', 'Cabin bag'],
      ],
      hotel: [
        ['Sahyadri Grand', '4.6 ★ · City centre', 3200, 840, 0, '4 star', 'Breakfast', 'Wi-Fi'],
        ['Lotus Inn', '4.2 ★ · Station Road', 1600, 720, 0, '3 star', 'Wi-Fi'],
        ['The Marigold', '4.8 ★ · Riverside', 5250, 840, 0, '5 star', 'Pool', 'Breakfast'],
        ['Heritage House', '4.4 ★ · Old Town', 2200, 780, 0, '3 star', 'Breakfast', 'Parking'],
      ],
    }
    return rows[q.mode].map(([name, type, base, depart, duration, ...tags], id) => {
      const rate =
        q.mode === 'hotel'
          ? 1
          : q.mode === 'flight'
            ? Math.max(0.6, distance / 1160)
            : Math.max(0.48, factor ** 0.72)
      const dayIndex = new Date(q.date + 'T00:00Z').getUTCDay()
      const demand = q.mode === 'flight' ? [1.12, 1.05, 0.93, 0.9, 1, 1.18, 1.1][dayIndex] : 1
      const fare = Math.round((base * rate * multiplier * demand) / 5) * 5
      const mins =
        q.mode === 'hotel'
          ? days(q.date, q.end) * 1440 + 660 - depart
          : q.mode === 'flight'
            ? Math.round((duration - 70 + distance / 17) / 5) * 5
            : Math.max(40, Math.round((duration * factor) / 5) * 5)
      const arrive = depart + mins
      const inbound = q.round && q.mode === 'flight' ? depart + 60 : null
      return { id, name, type, grade, tags, depart, arrive, inbound, fare, duration: mins }
    })
  }
  // A round trip reserves the same seat in both directions.
  function legKeys(q, s) {
    const key = (from, to, date, depart) => [q.mode, from, to, date, depart, s.id, q.grade].join('|')
    const keys = [key(q.from, q.to, q.date, s.depart)]
    if (s.inbound) keys.push(key(q.to, q.from, q.end, s.inbound))
    return keys
  }
  function occupied(q, s, bookings) {
    const seats = new Set(
      [
        [3, 8, 13, 19],
        [4, 9, 15, 22],
        [2, 10, 13, 17],
        [4, 7, 11, 18, 22],
        [8, 16, 19],
        [3, 11, 16, 18],
      ][s.id]
    )
    const requested = legKeys(q, s)
    for (const t of bookings) {
      if (!t.cancelled && legKeys(t.q, t.s).some((k) => requested.includes(k)))
        t.seats.forEach((x) => seats.add(x))
    }
    return seats
  }
  const offers = {
    MSRTC10: {
      title: 'Flat 10% OFF',
      text: 'on MSRTC bus tickets',
      terms: 'Save 10% on your demo bus fare.',
    },
    UPI50: {
      title: 'Get ₹50 cashback',
      text: 'with UPI payments',
      terms: 'Pay by UPI in the demo for ₹50 cashback on fares of ₹250 or more.',
    },
    TRAVEL100: {
      title: 'Save ₹100',
      text: 'on bookings over ₹1,000',
      terms: 'Available on all demo bookings above ₹1,000.',
    },
  }
  const methods = [
    'UPI (Google Pay, PhonePe)',
    'Debit / Credit Card',
    'Net Banking',
    'Wallet (Paytm, Amazon Pay)',
  ]
  function price(q, s, coupon = '', method = 0) {
    const units = q.mode === 'hotel' ? q.rooms * days(q.date, q.end) : q.count * (s.inbound ? 2 : 1)
    const base = s.fare * units
    let discount = 0,
      cashback = 0,
      error = ''
    switch (coupon) {
      case 'MSRTC10':
        if (q.mode === 'bus') discount = Math.round(base / 10)
        else error = 'This offer applies to bus journeys only.'
        break
      case 'UPI50':
        if (base < 250) error = 'Minimum fare for this offer is ₹250.'
        else if (method !== 0) error = 'Choose UPI to use this offer.'
        else cashback = 50
        break
      case 'TRAVEL100':
        if (base > 1000) discount = 100
        else error = 'This offer needs a fare above ₹1,000.'
        break
      case '':
        break
      default:
        error = 'Enter a listed offer code.'
    }
    return { base, units, discount, cashback, total: base - discount, error }
  }
  function status(t, now = Date.now()) {
    if (t.cancelled) return 'Cancelled'
    if (stamp(t.q.date, t.s.depart) > now) return 'Confirmed'
    const finish = t.s.inbound ? stamp(t.q.end, t.s.inbound + t.s.duration) : stamp(t.q.date, t.s.arrive)
    return finish > now ? 'In progress' : 'Completed'
  }
  function sample() {
    return [3, -3].map((offset, i) => {
      const q = { ...initial(), date: add(today(), offset), count: 2 }
      if (i) [q.from, q.to] = [q.to, q.from]
      const s = services(q)[i ? 4 : 1]
      return {
        q,
        s,
        pnr: i ? 'MSRTC267545' : 'MSRTC267890',
        seats: i ? [14, 15] : [6, 12],
        board: cities[q.from][2],
        drop: cities[q.to][2],
        lead: 'Demo Traveller',
        method: 0,
        price: price(q, s),
        sample: true,
      }
    })
  }
  return {
    modes,
    icons,
    classes,
    options,
    cities,
    initial,
    services,
    occupied,
    price,
    offers,
    methods,
    sample,
    status,
    clock,
    dateText,
    money,
    today,
    add,
    days,
    stamp,
  }
})()
if (typeof module !== 'undefined') module.exports = Journey
