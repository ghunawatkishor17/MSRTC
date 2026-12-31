// Login lasts only for this open app. Trips and profiles are stored separately.
// Neither the CAPTCHA nor the displayed code authenticates a real identity.
let loginMethod = null
let loginState = {}
function clearLogin() {
  clearInterval(loginState.timer)
  loginState = { method: 'mobile', mobile: '', email: '', captcha: '', otp: '' }
}
function showLogin(fromAccount = false) {
  clearLogin()
  if (fromAccount) return go('login')
  closeSheet()
  clearTimeout(splashTimer)
  stack = []
  screen = 'login'
  render()
}
function continueAsGuest() {
  loginMethod = null
  clearLogin()
  home()
}
function signOut() {
  loginMethod = null
  state = defaults()
  showLogin()
}
function demoCode(size, alphabet) {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(size)),
    (n) => alphabet[n % alphabet.length]
  ).join('')
}
function nextCaptcha() {
  const old = loginState.captcha
  do {
    loginState.captcha = demoCode(5, '23456789ABCDEFGHJKLMNPQRSTUVWXYZ')
  } while (old === loginState.captcha)
  const code = loginState.captcha
  return `<span class="challenge" role="img" aria-label="CAPTCHA: ${code.split('').join(' ')}">${Array.from(code, (c, i) => `<i aria-hidden="true" style="transform:translateY(${[2, -2, 1, -1, 2][i]}px) rotate(${[11, -9, 6, 11, -8][i]}deg)">${c}</i>`).join('')}</span>`
}
function loginForm() {
  const email = loginState.method === 'email'
  return `<form id="loginForm" novalidate autocomplete="off">
    <div class="login-tabs" role="group" aria-label="Login method">
      ${btn('loginBy:mobile', icon('smartphone', 18) + 'Mobile', '', 'aria-pressed="' + !email + '"')}
      ${btn('loginBy:email', icon('mail', 18) + 'Email ID', '', 'aria-pressed="' + email + '"')}
    </div>
    <label class="login-label">${email ? 'Email address' : 'Mobile number'}
      <span class="login-entry">
        ${email ? icon('mail', 20) : '<b>+91</b>'}
        <input id="contact" type="${email ? 'email' : 'tel'}" value="${esc(loginState[loginState.method])}"
         maxlength="${email ? 254 : 18}" placeholder="${email ? 'traveller@example.com' : '10-digit mobile number'}"
         inputmode="${email ? 'email' : 'tel'}" autocapitalize="none" spellcheck="false" required aria-describedby="loginError">
      </span>
    </label>
    <div class="login-label">
      <label for="answer">CAPTCHA</label>
      <div class="captcha-line">
        <div class="captcha-box"><span id="challenge" aria-live="polite">${nextCaptcha()}</span>${ib('refreshCaptcha', 'refresh-cw', 'Refresh CAPTCHA')}</div>
        <span class="login-entry"><input id="answer" type="text" placeholder="Enter code" maxlength="5" autocapitalize="characters" spellcheck="false" autocomplete="off" required aria-describedby="loginError"></span>
      </div>
    </div>
    <p id="loginError" role="alert"></p>
    <button class="primary" type="submit">Get OTP ${icon('arrow-right', 21)}</button>
  </form>`
}
function maskedContact() {
  if (loginState.method === 'mobile') return '+91 •••••• ' + loginState.mobile.slice(-4)
  const [name, domain] = loginState.email.split('@')
  return name.slice(0, 2) + '•••@' + domain
}
function verifyForm() {
  return `<form id="verifyForm" novalidate autocomplete="off">
    <div class="between login-target"><b>${esc(maskedContact())}</b>${btn('editLogin', 'Change', 'text')}</div>
    <div class="code-hint">${icon('shield-check', 24)}<span>Demo OTP <b id="demoOTP">${loginState.otp}</b></span>
      ${btn('fillOTP', 'Use code', 'text')}</div>
    <label class="login-label">Enter 6-digit OTP
      <span class="login-entry"><input id="pin" inputmode="numeric" type="text" maxlength="6" pattern="[0-9]{6}" autocomplete="off" placeholder="– – – – – –" required aria-describedby="loginError"></span>
    </label>
    <p id="loginError" role="alert"></p>
    <button class="primary" type="submit">Verify &amp; log in ${icon('arrow-right', 21)}</button>
    ${btn('resend', 'Resend OTP', 'text', 'disabled')}
  </form>`
}
views.login = () => {
  const verify = !!loginState.otp
  const canBack = verify || stack.length
  return `<main class="login-main">
    <div class="login-scene">
      <div class="login-header">
        ${canBack ? ib('back', 'arrow-left', 'Back') : ''}
        <div class="login-brand">${media('emblem.png')}MSRTC</div>
        ${btn('loginHelp', icon('headset', 17) + 'Help', 'login-help')}
      </div>
    </div>
    <section class="login-panel">
      <div>
        <h1 tabindex="-1">${verify ? 'Verify your OTP' : 'Log in or sign up'}</h1>
        <p>${verify ? 'Use the demo code below to continue.' : 'Manage your bookings, tickets and refunds.'}</p>
      </div>
      ${verify ? verifyForm() : loginForm()}
      ${verify ? '' : '<div class="login-divider">or</div>' + btn('guest', 'Continue as guest' + icon('chevron-right', 17), 'guest-link')}
      <p class="login-privacy">${icon('lock-keyhole', 15)}Demo only · No SMS or email is sent</p>
    </section>
  </main>`
}
function loginError(field, text) {
  $('#loginError').textContent = text
  field.setAttribute('aria-invalid', 'true')
  field.focus()
  field.select()
}
function clearLoginError() {
  $('#loginError').textContent = ''
  page.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'))
}
function submitLogin(form) {
  const input = form.querySelector('#contact')
  const answer = form.querySelector('#answer')
  const email = loginState.method === 'email'
  const value = email ? input.value.trim() : input.value.replace(/[\s()-]/g, '').replace(/^\+91/, '')
  clearLoginError()
  if (
    email &&
    (!input.validity.valid || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value) || value.includes('..'))
  )
    return loginError(input, 'Enter a valid email address.')
  if (!email && !/^[6-9]\d{9}$/.test(value))
    return loginError(input, 'Enter a valid 10-digit Indian mobile number.')
  if (answer.value.trim().toUpperCase() !== loginState.captcha)
    return loginError(answer, 'The CAPTCHA doesn’t match. Try again or refresh the code.')
  loginState[loginState.method] = value
  issueOTP()
}
function issueOTP() {
  clearInterval(loginState.timer)
  const old = loginState.otp
  do {
    loginState.otp = demoCode(6, '0123456789')
  } while (old === loginState.otp)
  loginState.sent = Date.now()
  render()
  const resend = $('[data-action="resend"]')
  function tick() {
    const seconds = Math.ceil((loginState.sent + 30000 - Date.now()) / 1000)
    resend.disabled = seconds > 0
    resend.textContent = seconds > 0 ? 'Resend OTP in ' + seconds + 's' : 'Resend OTP'
    if (seconds <= 0) clearInterval(loginState.timer)
  }
  loginState.timer = setInterval(tick, 1000)
  tick()
}
function editLogin() {
  clearInterval(loginState.timer)
  loginState.otp = ''
  render()
  $('#contact').focus()
}
function verifyLogin(form) {
  const pin = form.querySelector('#pin')
  if (Date.now() >= loginState.sent + 120000)
    return loginError(pin, 'Code expired. Tap Resend OTP for a new code.')
  if (pin.value !== loginState.otp) return loginError(pin, 'Enter the six-digit demo code shown above.')
  loginMethod = loginState.method
  clearLogin()
  if (stack[stack.length - 1] === 'account') back()
  else home()
}
Object.assign(handlers, {
  start: () => showLogin(),
  login: () => showLogin(true),
  guest: continueAsGuest,
  signOut,
  loginBy: (method) => {
    if (method === loginState.method) return
    loginState[loginState.method] = $('#contact').value
    loginState.method = method
    render(true)
    $('#contact').focus()
  },
  refreshCaptcha: () => {
    $('#challenge').innerHTML = nextCaptcha()
    $('#answer').value = ''
    clearLoginError()
    $('#answer').focus()
  },
  loginHelp: () =>
    modal(
      'How to log in',
      '<p>Use a sample number like 9000000000 or traveller@example.com. Enter the five CAPTCHA characters, then tap Get OTP.</p><p>The next screen shows a temporary demo code. It expires in two minutes. No message is sent, and your contact details are not saved.</p>' +
        btn('dismiss', 'Got it')
    ),
  editLogin,
  fillOTP: () => {
    clearLoginError()
    $('#pin').value = loginState.otp
    $('#pin').focus()
  },
  resend: () => {
    if (Date.now() >= loginState.sent + 30000) issueOTP()
  },
})
page.addEventListener('input', () => {
  if (screen === 'login') clearLoginError()
})
