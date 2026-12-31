// Start the preview first. Requires Playwright with Chromium.
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')
const out = process.env.SCREENSHOTS
if (out) fs.mkdirSync(out, { recursive: true })
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e)
      console.error(e)
    })
    const elem = (id) => page.locator('[data-action="' + id + '"]').first()
    const click = async (...ids) => {
      for (const id of ids) await elem(id).click()
    }
    const shot = async (name) => {
      if (out) {
        await page.evaluate(() =>
          Promise.all([
            document.fonts.ready,
            ...Array.from(document.images).map((image) => image.decode()),
          ])
        )
        await page.screenshot({ path: path.join(out, name + '.png') })
      }
    }
    const check = async (sel, text) => assert.match(await page.locator(sel).first().innerText(), text)
    const submit = async (id) =>
      page
        .locator('#' + id + ' button[type="submit"], #' + id + ' button:not([type])')
        .first()
        .click()
    await page.goto('http://127.0.0.1:3000/')
    await shot('01-splash')
    await click('guest')
    await page.waitForSelector('#page.home')
    await shot('02-home')
    await click('swap')
    await check('[data-action="city:from"]', /Mumbai/)
    await click('swap', 'city:to')
    await page.fill('#cityQuery', 'bombay')
    await click('chooseCity:to:Mumbai', 'date:date')
    await page.getByRole('button', { name: 'Tomorrow', exact: true }).click()
    await click('count', 'adjust:count:1', 'saveCount', 'search')
    await shot('03-results')
    await click('filter', 'toggleFilter:Sleeper', 'applyFilter')
    assert.equal(await page.locator('.result').count(), 2)
    await click('filter', 'resetFilter', 'sort', 'setSort:1')
    await check('.cost', /₹210/)
    await click('detail:1')
    await page.locator('dialog [data-action="select:1"]').click()
    assert(await elem('seat:4').isDisabled())
    await click('seat:6')
    assert(await elem('passengers').isDisabled())
    await click('seat:12')
    await check('.seat-summary', /₹760/)
    await shot('04-seats')
    await click('stops')
    await page.locator('[name=board][value="1"]').check()
    await submit('stops')
    await click('passengers')
    await submit('passengers')
    assert(await page.locator('#page.passengers').count())
    await click('fill')
    await page.waitForFunction(() => !document.querySelector('#toast.show'))
    await shot('05-passengers')
    await submit('passengers')
    await check('.journey', /Shivajinagar/)
    await shot('06-review')
    await click('coupon', 'use:MSRTC10')
    await check('.total', /₹684/)
    await click('coupon', 'removeCoupon', 'checkout')
    await page.locator('[name=method][value="1"]').check()
    await shot('14-payment')
    await click('pay')
    await shot('07-confirmation')
    const ref = await page.innerText('.ref b')
    assert.match(ref, /^MSRTC\d{6}$/)
    assert.equal(await page.locator('.qr svg').count(), 1)
    await click('ticket:' + ref)
    await shot('16-ticket')
    await click('open:thanks')
    await shot('15-thanks')
    await click('home', 'open:trips')
    await check('.trip', new RegExp(ref))
    await shot('08-trips')
    await click('ticket:' + ref, 'track:' + ref)
    await shot('09-tracking')
    await page.reload()
    await page.waitForSelector('#page.login')
    await click('guest', 'tab:account')
    await shot('10-account')
    await click('open:offers')
    await shot('11-offers')
    await click('back', 'open:help')
    await shot('13-help')
    await click('back', 'open:refunds')
    await shot('12-refunds')
    await page.fill('#lookup', ref.toLowerCase())
    await submit('refunds')
    await click('cancel:' + ref, 'dismiss', 'back', 'tab:home', 'search', 'select:1')
    assert(await elem('seat:6').isDisabled())
    await click('back', 'back', 'open:trips', 'ticket:' + ref, 'cancel:' + ref, 'confirmCancel:' + ref)
    await check('.trip', /Demo refund processed/)
    await check('.total', /₹760/)
    await click('back', 'search', 'select:1')
    assert(await elem('seat:6').isEnabled())
    await click('back', 'back')
    for (const mode of ['train', 'hotel', 'flight']) {
      await click('tab:book', 'mode:' + mode)
      if (mode === 'flight') await click('round:1')
      await click('grade', 'setGrade:1', 'search', 'select:0')
      if (mode !== 'hotel') await click('seat:1')
      await click('passengers', 'fill')
      await submit('passengers')
      await click('checkout', 'pay')
      await check('.success', /Confirmed/)
      await click('tab:trips', 'tab:home')
    }
    await click('tab:book', 'mode:train', 'schedule')
    await page.fill('#serviceQuery', '11008')
    await check('#boardRows', /Coach \/ Platform/)
    await click('dismiss', 'mode:flight', 'lowFares')
    await check('dialog', /Lowest fare/)
    await page.locator('dialog [data-action="watch"]').click()
    await submit('fareWatch')
    await click('notifications')
    await check('.card', /Lowest matching fare/)
    await click('clearWatch', 'back')
    await click('tab:home', 'open:tracking')
    const busNo = await page.locator('.track-info p').innerText()
    await page.fill('#lookup', busNo.match(/MH12ST[0-9]+/)[0])
    await submit('tracking')
    await check('.track-info', /MH12ST/)
    const saved = await page.evaluate(() => JSON.stringify(localStorage))
    assert(
      !saved.includes('@example.com') && !saved.includes('9000000000') && !saved.includes('Asha Demo')
    )
    assert.equal(errors.length, 0)
    console.log(
      'Passed bus search, filter, sort, seats, stops, validation, coupon, QR, persistence, cancellation and rebooking. Passed train, hotel and round trip flight checkout.'
    )
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
