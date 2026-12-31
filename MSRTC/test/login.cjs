// Run beside tools/preview.mjs with Playwright installed.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  const errors = []
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    page.on('pageerror', (error) => errors.push(error))
    const action = (id) => page.locator('[data-action="' + id + '"]').first()
    const click = async (...ids) => {
      for (const id of ids) await action(id).click()
    }
    const challenge = () => page.textContent('.challenge')
    const submit = () => page.click('#loginForm .primary')
    const enterCode = async () => page.fill('#answer', (await challenge()).toLowerCase())
    const submitOTP = () => page.click('#verifyForm .primary')
    const url = process.env.PREVIEW_URL || 'http://127.0.0.1:3000/'
    function serveOffline(browserPage) {
      return browserPage.route('**/*', (route) => {
        if (route.request().isNavigationRequest())
          return route.fulfill({ contentType: 'text/html', path: process.env.OFFLINE_HTML })
        return route.abort()
      })
    }
    if (process.env.OFFLINE_HTML) await serveOffline(page)
    const expectPrompt = async (target = page) => {
      await target.waitForSelector('#page.login #loginForm')
      assert.equal(await target.locator('nav').count(), 0)
      assert.equal(await target.inputValue('#contact'), '')
      assert.equal(await target.inputValue('#answer'), '')
      assert.equal(await target.evaluate(() => window.androidBack()), false)
    }
    await page.goto(url)
    await expectPrompt()
    // Upgrade an existing 1.1 installation with both legacy skip flags.
    await page.evaluate(() => {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ ...db, loginMethod: 'email', profile: 'Existing Traveller' })
      )
      sessionStorage.setItem('msrtc.guest', '1')
    })
    await page.reload()
    await expectPrompt()
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem(storageKey)).profile),
      'Existing Traveller'
    )
    assert.equal(await page.evaluate(() => sessionStorage.getItem('msrtc.guest')), null)
    assert(!(await page.evaluate(() => 'loginMethod' in JSON.parse(localStorage.getItem(storageKey)))))
    for (const [width, height] of [
      [320, 640],
      [360, 720],
      [412, 915],
      [1366, 768],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      assert(
        await page.evaluate(() =>
          [...document.querySelectorAll('.login-panel,.captcha-line,.login-tabs,.login-entry')].every(
            (el) => el.scrollWidth <= el.clientWidth + 1
          )
        )
      )
    }
    await click('loginHelp', 'dismiss')
    await page.fill('#contact', '12345')
    await submit()
    assert.match(await page.innerText('#loginError'), /10-digit/)
    await page.fill('#contact', '+91 90000 00000')
    await page.fill('#answer', '00000')
    await submit()
    assert.match(await page.innerText('#loginError'), /CAPTCHA/)
    const first = await challenge()
    await click('refreshCaptcha')
    assert.notEqual(await challenge(), first)
    assert.equal(await page.inputValue('#answer'), '')
    await enterCode()
    await submit()
    assert.equal(await page.innerText('.login-target b'), '+91 •••••• 0000')
    await page.keyboard.press('Escape')
    assert.equal(await page.inputValue('#contact'), '9000000000')
    await enterCode()
    await submit()
    await page.fill('#pin', '12')
    await submitOTP()
    assert.match(await page.innerText('#loginError'), /six-digit/)
    assert(await action('resend').isDisabled())
    const otp = await page.innerText('#demoOTP')
    await page.evaluate(() => {
      loginState.sent -= 121000
    })
    await click('fillOTP')
    await submitOTP()
    assert.match(await page.innerText('#loginError'), /expired/)
    await click('resend')
    assert.notEqual(await page.innerText('#demoOTP'), otp)
    await click('fillOTP')
    await submitOTP()
    await page.waitForSelector('#page.home')
    const bar = await page.locator('nav').elementHandle()
    const x = async () => (await page.locator('.nav-slider').boundingBox()).x
    const start = await x()
    await action('tab:book').hover()
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('nav .pointer-over'), '::before').opacity === '1'
    )
    await click('tab:book')
    await page.waitForFunction(() =>
      document
        .querySelector('nav')
        .getAnimations({ subtree: true })
        .every((a) => a.playState !== 'running')
    )
    assert((await x()) > start)
    assert(await bar.evaluate((b) => b === document.querySelector('nav')))
    assert.equal(await page.innerText('nav [aria-current]'), 'Book')
    await click('tab:account')
    assert.match(await page.innerText('.profile'), /via mobile/)
    assert(!(await page.evaluate(() => 'loginMethod' in JSON.parse(localStorage.getItem(storageKey)))))
    await page.reload()
    await expectPrompt()
    await page.fill('#contact', '9000000000')
    await enterCode()
    await submit()
    await click('fillOTP')
    await submitOTP()
    await click('tab:account')
    const bookings = () => page.evaluate(() => JSON.stringify(db.bookings))
    const saved = await bookings()
    await click('logout', 'dismiss', 'logout', 'signOut')
    await page.waitForSelector('#page.login')
    await page.reload()
    await click('guest', 'tab:trips')
    await page.reload()
    await expectPrompt()
    await click('guest', 'tab:account', 'login', 'back')
    assert(await action('login').isVisible())
    await click('login', 'loginBy:email')
    await page.fill('#contact', 'oops@example')
    await submit()
    assert.match(await page.innerText('#loginError'), /valid email/)
    await page.fill('#contact', 'test@example.com')
    await enterCode()
    await submit()
    await click('editLogin')
    assert.equal(await page.inputValue('#contact'), 'test@example.com')
    await enterCode()
    await submit()
    await page.fill('#pin', await page.textContent('#demoOTP'))
    await submitOTP()
    await page.waitForSelector('#page.account')
    assert.match(await page.innerText('.profile'), /via email/)
    assert.equal(await bookings(), saved)
    const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
    assert(!storage.includes('9000000000') && !storage.includes('test@example.com'))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await click('tab:home')
    assert.equal(
      await page.evaluate(() => document.querySelector('nav').getAnimations({ subtree: true }).length),
      0
    )
    // A second window shares the same profile and trips, never the login.
    const reopened = await page.context().newPage()
    if (process.env.OFFLINE_HTML) await serveOffline(reopened)
    await reopened.goto(url)
    await expectPrompt(reopened)
    assert.equal(await reopened.evaluate(() => JSON.stringify(db.bookings)), saved)
    await reopened.close()
    await page.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    )
    await expectPrompt()
    await page.reload()
    await expectPrompt()
    const touch = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 360, height: 740 },
    })
    if (process.env.OFFLINE_HTML) await serveOffline(touch)
    await touch.goto(url)
    await touch.tap('[data-action="guest"]')
    await touch.tap('[data-action="tab:trips"]')
    await touch.waitForSelector('#page.trips')
    assert.equal(await touch.locator('nav .pointer-over').count(), 0)
    assert.deepEqual(errors, [])
    console.log(
      'Passed relaunch, guest reload, 1.1 migration, restored pages, mobile and email, CAPTCHA, OTP expiry/resend/back, guest, logout, privacy, saved trips, hover, tab slide, touch, reduced motion and screen sizes.'
    )
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
