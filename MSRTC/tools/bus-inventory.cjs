// Export demo bus data for phones with an unavailable WebView. No Node runtime is needed on Android.
const fs = require('node:fs')
const path = require('node:path')
const M = require('../app/src/main/assets/model.js')
const output = path.join(__dirname, '../app/src/main/res/raw/buses.json')
const cities = M.options('bus')
const stops = Object.fromEntries(cities.map((c) => [c, M.cities[c].slice(2, 4)]))
const routes = {}
for (const [i, from] of cities.entries()) {
  for (const to of cities.slice(i + 1)) {
    routes[from + '|' + to] = M.services({ ...M.initial(), from, to }).map((s) => [s.fare, s.duration])
  }
}
const services = M.services(M.initial()).map((s) => ({
  name: s.name,
  type: s.type,
  minutes: s.depart,
  busy: [...M.occupied(M.initial(), s, [])],
}))
const contents = JSON.stringify({ stops, routes, services, payments: M.methods }) + '\n'
if (process.argv.includes('--check')) {
  if (fs.readFileSync(output, 'utf8') !== contents)
    throw Error('Run node tools/bus-inventory.cjs to refresh buses.json.')
} else {
  fs.mkdirSync(path.dirname(output), { recursive: true })
  fs.writeFileSync(output, contents)
}
