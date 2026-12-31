package `in`.msrtc.demo

import android.app.Activity
import android.app.AlertDialog
import android.app.DatePickerDialog
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject

/**
 * Native bus-only mode for a device with a missing or crashed System WebView. Uses the exported
 * demo inventory. It never depends on the failed renderer.
 */
internal class BusMode(
    private val activity: Activity,
    private val root: FrameLayout,
    private val retry: () -> Unit,
) {
    private val data =
        JSONObject(
            activity.resources.openRawResource(R.raw.buses).bufferedReader().use { it.readText() }
        )
    private val cities = data.getJSONObject("stops").keys().asSequence().toList()
    private val services = data.getJSONArray("services")
    private val store = activity.getSharedPreferences("nativeBusDemo", Activity.MODE_PRIVATE)
    private val trips = JSONArray(store.getString("trips", "[]") ?: "[]")
    private val india = ZoneId.of("Asia/Kolkata")
    private val dates = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)
    private val times = DateTimeFormatter.ofPattern("hh:mm a", Locale.ENGLISH)
    private var from = "Pune"
    private var to = "Mumbai"
    private var date = LocalDate.now(india).plusDays(1)
    private var count = 1
    private var serviceId = 0
    private var filter = "All buses"
    private var cheapFirst = false
    private var coupon = false
    private var boarding = 0
    private var drop = 0
    private var passenger = ""
    private var mobile = ""
    private var email = ""
    private var method = 0
    private val selected = sortedSetOf<Int>()
    private var previous: (() -> Unit)? = null
    private val white = Color.WHITE
    private val ink = Color.rgb(36, 23, 30)
    private val red = Color.rgb(191, 0, 14)
    private val pink = Color.rgb(255, 223, 227)
    private val cream = Color.rgb(255, 248, 249)
    private val hero =
        activity.assets.open("media/hero.webp").use { BitmapFactory.decodeStream(it) }
    private val dpScale = activity.resources.displayMetrics.density
    private val route
        get() = "$from → $to"

    private val service
        get() = services.getJSONObject(serviceId)

    private val serviceName
        get() = service.getString("name")

    private val total
        get() = fare(serviceId) * selected.size

    private val amount
        get() = total - if (coupon) (total + 5) / 10 else 0

    private val key
        get() = "$from|$to|$date|$serviceId"

    private val stops
        get() = stop(from, boarding) + " → " + stop(to, drop)

    private fun stop(city: String, index: Int) =
        data.getJSONObject("stops").getJSONArray(city).getString(index)

    private fun routeData(id: Int): JSONArray {
        val routes = data.getJSONObject("routes")
        return (routes.optJSONArray("$from|$to") ?: routes.getJSONArray("$to|$from")).getJSONArray(
            id
        )
    }

    private fun fare(id: Int) = routeData(id).getInt(0)

    private fun minutes(id: Int) = services.getJSONObject(id).getInt("minutes")

    private fun departure(id: Int) = date.atStartOfDay(india).plusMinutes(minutes(id).toLong())

    private fun hours(id: Int): String {
        val start = departure(id)
        val end = start.plusMinutes(routeData(id).getLong(1))
        return start.format(times) +
            " – " +
            end.format(times) +
            (if (end.toLocalDate() != date) " +1" else "")
    }

    private var currentTab: Int? = null

    private var loginMethod: String? = null

    init {
        // Drop the old 1.1 auto-login flag without clearing any saved trips.
        if (store.contains("loginMethod")) store.edit().remove("loginMethod").apply()
        login()
    }

    fun back(): Boolean {
        val action = previous ?: return false
        action()
        return true
    }

    private fun px(n: Int) = (n * dpScale + .5f).toInt()

    private fun box(color: Int, radius: Int = 17) =
        GradientDrawable().apply {
            cornerRadius = px(radius).toFloat()
            if (color == red) colors = intArrayOf(Color.rgb(248, 30, 40), red, Color.rgb(172, 0, 7))
            else setColor(color)
            if (color == cream) setStroke(px(1), white)
        }

    private fun column() = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }

    private fun label(value: String, size: Int = 16, tint: Int = ink, bold: Boolean = true) =
        TextView(activity).apply {
            text = value
            textSize = size.toFloat()
            setTextColor(tint)
            typeface =
                Typeface.create(
                    "sans-serif-condensed",
                    if (bold) Typeface.BOLD else Typeface.NORMAL,
                )
            gravity = Gravity.CENTER_VERTICAL
            setPadding(px(7), px(5), px(7), px(5))
        }

    private fun button(
        text: String,
        accent: Boolean = false,
        size: Int = 17,
        action: () -> Unit,
    ): TextView =
        label(text, size, if (accent) white else ink).apply {
            gravity = Gravity.CENTER
            setPadding(px(6), px(8), px(6), px(8))
            minHeight = px(49)
            background = box(if (accent) red else cream, if (accent) 28 else 15)
            elevation = px(2).toFloat()
            setOnClickListener { action() }
            isFocusable = true
        }

    private fun LinearLayout.add(v: View, gap: Int = 10) {
        addView(v, LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(gap) })
    }

    private fun LinearLayout.row(vararg items: View) {
        val line = LinearLayout(activity)
        items.forEachIndexed { i, item ->
            line.addView(
                item,
                LinearLayout.LayoutParams(0, -1, 1f).apply { if (i > 0) marginStart = px(8) },
            )
        }
        add(line)
    }

    private fun LinearLayout.card(text: String, size: Int = 18) {
        add(
            label(text, size).apply {
                background = box(cream)
                setPadding(px(16), px(13), px(16), px(13))
                setLineSpacing(px(4).toFloat(), 1f)
            }
        )
    }

    private fun LinearLayout.photo() {
        add(
            ImageView(activity).apply {
                setImageBitmap(hero)
                adjustViewBounds = true
                scaleType = ImageView.ScaleType.FIT_XY
                background = box(white)
                clipToOutline = true
            },
            2,
        )
    }

    private fun screen(
        title: String,
        prev: (() -> Unit)?,
        tab: Int? = null,
        signingIn: Boolean = false,
        content: LinearLayout.() -> Unit,
    ) {
        previous = prev
        val surface = column().apply { setBackgroundColor(pink) }
        val top =
            LinearLayout(activity).apply {
                setBackgroundColor(red)
                gravity = Gravity.CENTER_VERTICAL
            }
        fun headerButton(caption: String, description: String, action: () -> Unit) =
            label(caption, 27, white).apply {
                gravity = Gravity.CENTER
                contentDescription = description
                setOnClickListener { action() }
                isFocusable = true
            }
        top.addView(
            if (prev != null) headerButton("←", "Back", prev)
            else if (signingIn) View(activity) else headerButton("☰", "Menu", ::menu),
            px(52),
            px(58),
        )
        top.addView(
            label(title, if (prev == null) 27 else 22, white).apply {
                gravity = if (prev == null) Gravity.CENTER else Gravity.CENTER_VERTICAL
            },
            LinearLayout.LayoutParams(0, px(58), 1f),
        )
        top.addView(
            if (signingIn)
                headerButton("?", "Login help") {
                    AlertDialog.Builder(activity)
                        .setTitle("Demo login")
                        .setMessage(
                            "Try 9000000000 or traveller@example.com. Enter the five CAPTCHA characters. The next screen shows a six-digit demo OTP. No message is sent."
                        )
                        .setPositiveButton("OK", null)
                        .show()
                }
            else headerButton("⋮", "Options", ::menu),
            px(52),
            px(58),
        )
        surface.addView(top)
        val body =
            column().apply {
                setPadding(px(15), px(12), px(15), px(24))
                content()
            }
        surface.addView(
            ScrollView(activity).apply { addView(body, ViewGroup.LayoutParams(-1, -2)) },
            LinearLayout.LayoutParams(-1, 0, 1f),
        )
        if (tab != null) surface.addView(navigation(tab), -1, px(68)) else currentTab = null
        root.removeAllViews()
        root.addView(surface)
    }

    private fun entry(title: String, value: String, kind: Int) =
        EditText(activity).apply {
            hint = title
            inputType = kind
            isSingleLine = true
            setText(value)
            setTextColor(ink)
            setHintTextColor(Color.DKGRAY)
            setPadding(px(17), px(17), px(17), px(17))
            background = box(cream)
            importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO
        }

    // Offline demonstration only. Contact details never go into shared preferences.
    private fun login(
        fromAccount: Boolean = false,
        byEmail: Boolean = false,
        value: String = "",
    ): Unit =
        screen("MSRTC", if (fromAccount) ::account else null, signingIn = true) {
            photo()
            add(label("Log in or sign up", 27))
            row(
                button("Mobile", !byEmail) { if (byEmail) login(fromAccount) },
                button("Email ID", byEmail) { if (!byEmail) login(fromAccount, true) },
            )
            val contact =
                if (byEmail)
                    entry(
                        "Email address",
                        value,
                        InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS,
                    )
                else entry("+91   Mobile number", value, InputType.TYPE_CLASS_PHONE)
            add(contact)
            fun newCode() = List(5) { "23456789ABCDEFGHJKLMNPQRSTUVWXYZ".random() }.joinToString("")
            val challenge =
                label(newCode(), 23, red).apply {
                    gravity = Gravity.CENTER
                    letterSpacing = 0.15f
                    setTypeface(typeface, Typeface.BOLD_ITALIC)
                    background = box(cream)
                }
            val answer =
                entry(
                    "Enter CAPTCHA",
                    "",
                    InputType.TYPE_CLASS_TEXT or
                        InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS or
                        InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS,
                )
            answer.filters = arrayOf(android.text.InputFilter.LengthFilter(5))
            row(
                challenge,
                button("↻   Refresh") {
                    challenge.text = newCode()
                    answer.setText("")
                    answer.requestFocus()
                },
            )
            add(answer)
            add(
                button("Get OTP  →", true, 19) {
                    val text = contact.text.toString().trim()
                    val normalized =
                        if (byEmail) text
                        else text.replace(Regex("""[\s()-]"""), "").removePrefix("+91")
                    when {
                        byEmail &&
                            (!android.util.Patterns.EMAIL_ADDRESS.matcher(text).matches() ||
                                ".." in text) -> {
                            contact.error = "Enter a valid email address."
                            contact.requestFocus()
                        }
                        !byEmail && !normalized.matches(Regex("[6-9][0-9]{9}")) -> {
                            contact.error = "Enter a 10-digit Indian mobile number."
                            contact.requestFocus()
                        }
                        !answer.text
                            .toString()
                            .trim()
                            .equals(challenge.text.toString(), ignoreCase = true) -> {
                            answer.error = "Check the CAPTCHA or refresh it."
                            answer.requestFocus()
                            answer.selectAll()
                        }
                        else -> verifyOTP(fromAccount, byEmail, normalized)
                    }
                }
            )
            add(button("Continue as guest") { home() })
            add(
                label("Demo only · No SMS or email is sent", 14, ink, false).apply {
                    gravity = Gravity.CENTER
                }
            )
        }

    private fun verifyOTP(fromAccount: Boolean, byEmail: Boolean, value: String) {
        val change = { login(fromAccount, byEmail, value) }
        screen("Verify your OTP", change, signingIn = true) {
            val display =
                if (byEmail) value.substringBefore('@').take(2) + "•••@" + value.substringAfter('@')
                else "+91 •••••• " + value.takeLast(4)
            val sent = android.os.SystemClock.elapsedRealtime()
            val otp = (0..999999).random().toString().padStart(6, '0')
            card(display)
            add(
                label(
                    "No SMS or email is sent. This demo code expires in two minutes.",
                    16,
                    ink,
                    false,
                )
            )
            val pin = entry("6-digit OTP", "", InputType.TYPE_CLASS_NUMBER)
            pin.filters = arrayOf(android.text.InputFilter.LengthFilter(6))
            row(
                label("Demo OTP\n$otp", 20, red),
                button("Use code") {
                    pin.setText(otp)
                    pin.setSelection(6)
                },
            )
            add(pin)
            add(
                button("Verify & log in  →", true, 19) {
                    when {
                        android.os.SystemClock.elapsedRealtime() - sent >= 120000 ->
                            pin.error = "Code expired. Tap Resend OTP."
                        pin.text.toString() != otp -> {
                            pin.error = "Enter the demo code above."
                            pin.requestFocus()
                            pin.selectAll()
                        }
                        else -> {
                            loginMethod = if (byEmail) "email" else "mobile"
                            if (fromAccount) account() else home()
                        }
                    }
                }
            )
            val resend = button("Resend OTP") { verifyOTP(fromAccount, byEmail, value) }
            fun tick() {
                val remaining = 30 - (android.os.SystemClock.elapsedRealtime() - sent) / 1000
                resend.isEnabled = remaining <= 0
                resend.alpha = if (remaining <= 0) 1f else .65f
                resend.text = if (remaining <= 0) "Resend OTP" else "Resend OTP in ${remaining}s"
                if (remaining > 0)
                    resend.postDelayed({ if (resend.isAttachedToWindow) tick() }, 1000)
            }
            tick()
            add(resend)
            add(button("Change " + if (byEmail) "email" else "number") { change() })
        }
    }

    private fun account(): Unit =
        screen("My Account", ::home, tab = 3) {
            val method = loginMethod
            card(if (method == null) "Guest Traveller" else "Demo login via $method", 22)
            if (method == null) add(button("Log in or sign up", true) { login(true) })
            add(button("My bookings") { bookings() })
            add(button("Offers") { offers() })
            add(button("Help & Support") { help() })
            if (method != null)
                add(
                    button("Log out") {
                        AlertDialog.Builder(activity)
                            .setTitle("Log out?")
                            .setMessage("Trips will stay on this device, including in guest mode.")
                            .setNegativeButton("Cancel", null)
                            .setPositiveButton("Log out") { _, _ ->
                                loginMethod = null
                                passenger = ""
                                mobile = ""
                                email = ""
                                login()
                            }
                            .show()
                    }
                )
            add(button("Retry full app") { retry() })
        }

    private fun navigation(tab: Int): View {
        val frame =
            FrameLayout(activity).apply {
                setBackgroundColor(cream)
                elevation = px(8).toFloat()
            }
        val line = LinearLayout(activity)
        val labels = listOf("Home", "Book", "My Trips", "Account")
        val icons =
            listOf(
                R.drawable.nav_home,
                R.drawable.nav_book,
                R.drawable.nav_trips,
                R.drawable.nav_account,
            )
        val previousTab = currentTab
        currentTab = tab
        val indicator = View(activity).apply { background = box(red, 2) }
        labels.forEachIndexed { index, title ->
            val active = index == tab
            val tint = if (active) red else ink
            val icon = activity.getDrawable(icons[index])!!.mutate().apply { setTint(tint) }
            val item =
                label(title, 14, tint).apply {
                    setCompoundDrawablesWithIntrinsicBounds(null, icon, null, null)
                    compoundDrawablePadding = px(3)
                    gravity = Gravity.CENTER
                    isSelected = active
                    isFocusable = true
                    background =
                        android.graphics.drawable.StateListDrawable().apply {
                            val glow =
                                intArrayOf(
                                    android.R.attr.state_hovered,
                                    android.R.attr.state_pressed,
                                    android.R.attr.state_focused,
                                )
                            glow.forEach {
                                addState(
                                    intArrayOf(it),
                                    GradientDrawable().apply {
                                        gradientType = GradientDrawable.RADIAL_GRADIENT
                                        gradientRadius = px(53).toFloat()
                                        colors = intArrayOf(white, Color.rgb(255, 195, 205), cream)
                                        cornerRadius = px(20).toFloat()
                                    },
                                )
                            }
                            addState(intArrayOf(), box(if (active) pink else cream, 19))
                        }
                    setOnClickListener {
                        if (active) return@setOnClickListener
                        when (index) {
                            0 -> home()
                            1 -> {
                                boarding = 0
                                drop = 0
                                results()
                            }
                            2 -> bookings()
                            3 -> account()
                        }
                    }
                    if (
                        active &&
                            tab != previousTab &&
                            android.animation.ValueAnimator.areAnimatorsEnabled()
                    ) {
                        scaleX = .9f
                        scaleY = .9f
                        animate()
                            .scaleX(1f)
                            .scaleY(1f)
                            .setDuration(360)
                            .setInterpolator(android.view.animation.OvershootInterpolator(3f))
                            .start()
                    }
                }
            line.addView(
                item,
                LinearLayout.LayoutParams(0, -1, 1f).apply {
                    setMargins(px(5), px(6), px(5), px(6))
                },
            )
        }
        frame.addView(line, -1, -1)
        frame.addView(indicator, px(32), px(3))
        frame.addOnLayoutChangeListener { _, left, _, right, _, _, _, _, _ ->
            fun position(index: Int) = (right - left) * (index + .5f) / 4 - px(16)
            if (
                previousTab != null &&
                    previousTab != tab &&
                    android.animation.ValueAnimator.areAnimatorsEnabled()
            ) {
                indicator.translationX = position(previousTab)
                indicator.animate().translationX(position(tab)).setDuration(320).start()
            } else indicator.translationX = position(tab)
        }
        return frame
    }

    private fun pick(title: String, options: List<String>, choose: (Int) -> Unit) {
        AlertDialog.Builder(activity)
            .setTitle(title)
            .setItems(options.toTypedArray()) { _, index -> choose(index) }
            .show()
    }

    private fun message(s: String) = Toast.makeText(activity, s, Toast.LENGTH_SHORT).show()

    private fun menu() {
        pick(
            "MSRTC · Native bus mode",
            listOf("Home", "My Trips", "Offers", "Help", "Retry full app"),
        ) {
            when (it) {
                0 -> home()
                1 -> bookings()
                2 -> offers()
                3 -> help()
                else -> retry()
            }
        }
    }

    private fun city(origin: Boolean) {
        val choices = cities.filter { it != if (origin) to else from }
        pick(if (origin) "Leaving from" else "Going to", choices) {
            if (origin) from = choices[it] else to = choices[it]
            home()
        }
    }

    private fun home(): Unit =
        screen("MSRTC", null, tab = 0) {
            photo()
            row(
                button("From\n$from", size = 19) { city(true) },
                button("⇄  Swap") {
                    val old = from
                    from = to
                    to = old
                    home()
                },
                button("To\n$to", size = 19) { city(false) },
            )
            row(
                button("Journey Date\n${date.format(dates)}") {
                    DatePickerDialog(
                            activity,
                            { _, y, m, d ->
                                date = LocalDate.of(y, m + 1, d)
                                home()
                            },
                            date.year,
                            date.monthValue - 1,
                            date.dayOfMonth,
                        )
                        .apply {
                            datePicker.minDate = System.currentTimeMillis() - 60000
                            show()
                        }
                },
                button("Passengers\n$count") {
                    pick("Passengers", (1..6).map { it.toString() }) {
                        count = it + 1
                        home()
                    }
                },
            )
            add(
                button("Search Buses  →", true, 20) {
                    boarding = 0
                    drop = 0
                    results()
                },
                16,
            )
            add(label("Quick Services", 20), 15)
            row(
                button("My Trips") { bookings() },
                button("Offers") { offers() },
                button("Help") { help() },
            )
            add(label("Offline bus demo · No real tickets or payments", 14, red, false), 16)
            add(
                label(
                    "Android WebView is unavailable. This mode keeps a separate trip list on this device.",
                    14,
                    ink,
                    false,
                ),
                0,
            )
            add(button("Retry full app") { retry() })
        }

    private fun help(): Unit =
        screen("Help & Support", ::home) {
            card(
                "Booking assistance\nChoose a route, date and seat for each traveller. Use example details for this demo."
            )
            card(
                "Cancellations\nOpen My Trips before departure to release seats and simulate a full refund."
            )
            card(
                "Bus mode\nUpdate Android System WebView and retry the full app for tracking, other travel modes and your original bookings."
            )
            add(button("My Trips", true) { bookings() })
        }

    private fun offers(): Unit =
        screen("Offers & Coupons", ::home) {
            photo()
            card("Flat 10% OFF\nUse MSRTC10 on your demo bus tickets.", 22)
            add(
                button("Apply Now", true) {
                    coupon = true
                    home()
                    message("MSRTC10 applied")
                }
            )
        }

    private fun results(): Unit =
        screen("Search Buses", ::home, tab = 1) {
            add(label(route, 24))
            add(
                label(
                    "${date.format(dates)}  ·  $count passenger${if (count == 1) "" else "s"}",
                    16,
                    ink,
                    false,
                ),
                0,
            )
            row(
                button("Filter · $filter") {
                    val options = listOf("All buses", "AC", "Non-AC", "Sleeper")
                    pick("Filter", options) {
                        filter = options[it]
                        results()
                    }
                },
                button(if (cheapFirst) "Sort · Lowest fare" else "Sort · Departure") {
                    cheapFirst = !cheapFirst
                    results()
                },
            )
            val rows =
                (0 until services.length())
                    .filter {
                        val type = services.getJSONObject(it).getString("type")
                        departure(it).toInstant().toEpochMilli() > System.currentTimeMillis() &&
                            (filter == "All buses" ||
                                type.startsWith(filter) ||
                                type.contains(" $filter"))
                    }
                    .sortedBy { if (cheapFirst) fare(it) else minutes(it) }
            if (rows.isEmpty()) card("No matching departures. Try a later date or another filter.")
            for (id in rows) {
                val bus = services.getJSONObject(id)
                val card =
                    column().apply {
                        background = box(cream)
                        setPadding(px(10), px(9), px(10), px(12))
                        add(label("${bus.getString("name")}     ₹${fare(id)}", 20), 0)
                        add(label("${bus.getString("type")}  ·  ${hours(id)}", 15, ink, false), 0)
                        add(
                            button("View Seats", true) {
                                serviceId = id
                                selected.clear()
                                seats()
                            },
                            5,
                        )
                    }
                add(card, 13)
            }
        }

    private fun reserved(): Set<Int> = buildSet {
        fun collect(values: JSONArray) {
            for (i in 0 until values.length()) add(values.getInt(i))
        }
        collect(service.getJSONArray("busy"))
        for (i in 0 until trips.length()) {
            val trip = trips.getJSONObject(i)
            if (!trip.optBoolean("cancelled") && trip.getString("key") == key)
                collect(trip.getJSONArray("seats"))
        }
    }

    private fun seats(): Unit =
        screen("Select Seats", ::results) {
            add(label("$serviceName   ·   ₹${fare(serviceId)}", 21), 0)
            val unavailable = reserved()
            for (r in 0..5) {
                row(
                    *Array<View>(4) { c ->
                        val n = r * 4 + c + 1
                        val taken = unavailable.contains(n)
                        button(if (taken) "×" else n.toString(), n in selected, 19) {
                                if (!selected.remove(n)) {
                                    if (selected.size >= count)
                                        return@button message("Deselect a seat to change it.")
                                    selected.add(n)
                                }
                                seats()
                            }
                            .apply {
                                if (taken) {
                                    isEnabled = false
                                    background = box(Color.rgb(213, 192, 198))
                                }
                                contentDescription = "Seat $n" + if (taken) " occupied" else ""
                                isSelected = n in selected
                            }
                    }
                )
            }
            row(
                button(stop(from, boarding), size = 15) {
                    pick("Boarding", (0..1).map { stop(from, it) }) {
                        boarding = it
                        seats()
                    }
                },
                button(stop(to, drop), size = 15) {
                    pick("Drop", (0..1).map { stop(to, it) }) {
                        drop = it
                        seats()
                    }
                },
            )
            add(label("Seats ${selected.joinToString()}    ·    Total ₹$amount", 18))
            add(
                button("Continue  →", true) {
                    if (selected.size != count)
                        message(if (count == 1) "Choose one seat" else "Choose $count seats")
                    else passengers()
                }
            )
        }

    private fun passengers(): Unit =
        screen("Passenger Details", ::seats) {
            val name = entry("Lead passenger name", passenger, InputType.TYPE_CLASS_TEXT)
            val phone = entry("Mobile number", mobile, InputType.TYPE_CLASS_PHONE)
            val mail =
                entry(
                    "Email address",
                    email,
                    InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS,
                )
            add(name)
            add(phone)
            add(mail)
            add(label("Use fictional details for this demo.", 15, ink, false))
            add(
                button("Fill example") {
                    name.setText("Asha Demo")
                    phone.setText("9000000000")
                    mail.setText("traveller@example.com")
                }
            )
            card("Seats  ${selected.joinToString()}\nTotal  ₹$amount")
            add(
                button("Review Booking  →", true) {
                    passenger = name.text.toString().trim()
                    mobile = phone.text.toString().trim()
                    email = mail.text.toString().trim()
                    when {
                        passenger.length < 2 -> name.error = "Enter a full name"
                        !mobile.matches(Regex("[6-9][0-9]{9}")) ->
                            phone.error = "Enter a 10-digit mobile number"
                        !android.util.Patterns.EMAIL_ADDRESS.matcher(email).matches() ->
                            mail.error = "Enter a valid email"
                        else -> review()
                    }
                }
            )
        }

    private fun review(): Unit =
        screen("Review Your Journey", ::passengers) {
            photo()
            card("$route\n$serviceName · ${date.format(dates)}\n${hours(serviceId)}\n$stops")
            card("$passenger · $mobile\nSeats  ${selected.joinToString()}")
            add(
                button(if (coupon) "Remove MSRTC10" else "Apply MSRTC10 · 10% off") {
                    coupon = !coupon
                    review()
                }
            )
            add(label("Total Fare     ₹$amount", 22))
            add(button("Confirm Booking", true) { payment() })
        }

    private fun payment(): Unit =
        screen("Payment", ::review) {
            add(label("Select Payment Method", 21))
            val methods = data.getJSONArray("payments")
            for (i in 0 until methods.length()) {
                add(
                    button((if (method == i) "●  " else "○  ") + methods.getString(i), false, 17) {
                        method = i
                        payment()
                    }
                )
            }
            card(
                "Demo checkout only. No money will be charged. This ticket is invalid for travel.",
                16,
            )
            add(button("Pay ₹$amount", true) { confirm() })
        }

    private fun persist() = store.edit().putString("trips", trips.toString()).apply()

    private fun confirm() {
        if (
            selected.size != count ||
                selected.any { it in reserved() } ||
                departure(serviceId).toInstant().toEpochMilli() <= System.currentTimeMillis()
        ) {
            results()
            message("Choose an available departure and seats.")
            return
        }
        val trip =
            JSONObject()
                .put("key", key)
                .put("route", route)
                .put("service", serviceName)
                .put("date", date.format(dates))
                .put("time", hours(serviceId))
                .put("stops", stops)
                .put("departure", departure(serviceId).toInstant().toEpochMilli())
                .put("pnr", "BUS" + System.currentTimeMillis().toString().takeLast(8))
                .put("total", amount)
                .put("seats", JSONArray(selected))
        trips.put(trip)
        persist()
        passenger = ""
        mobile = ""
        email = ""
        coupon = false
        selected.clear()
        ticket(trip, true)
    }

    private fun ticketSummary(t: JSONObject): String {
        val status =
            when {
                t.optBoolean("cancelled") -> "Refunded"
                t.getLong("departure") <= System.currentTimeMillis() -> "Departed"
                else -> "Confirmed"
            }
        return "${t.getString("route")}  ·  ${t.getString("pnr")}\n${t.getString("service")} · ${t.getString("date")}\n${t.getString("time")}\n${t.getString("stops")}\nSeats ${t.getJSONArray("seats").join(", ")}  ·  $status ₹${t.getInt("total")}"
    }

    private fun bookings(): Unit =
        screen("My Trips", ::home, tab = 2) {
            if (trips.length() == 0) card("Your native bus mode trips will appear here.")
            for (i in trips.length() - 1 downTo 0) {
                val t = trips.getJSONObject(i)
                card(ticketSummary(t))
                add(button("View Ticket", true) { ticket(t, false) })
            }
            add(button("Home") { home() })
        }

    private fun ticket(t: JSONObject, fresh: Boolean): Unit =
        screen("Demo Ticket", if (fresh) ::home else ::bookings) {
            val cancelled = t.optBoolean("cancelled")
            if (fresh) add(label("✓  Booking Confirmed!", 27, Color.rgb(10, 116, 45)))
            card(ticketSummary(t))
            if (!cancelled) {
                val matrix =
                    QRCodeWriter()
                        .encode(
                            "DEMO ONLY | ${t.getString("pnr")} | NOT VALID FOR TRAVEL",
                            BarcodeFormat.QR_CODE,
                            300,
                            300,
                        )
                val pixels =
                    IntArray(300 * 300) { if (matrix[it % 300, it / 300]) Color.BLACK else white }
                add(
                    ImageView(activity).apply {
                        setImageBitmap(
                            Bitmap.createBitmap(pixels, 300, 300, Bitmap.Config.ARGB_8888)
                        )
                        adjustViewBounds = true
                        maxHeight = px(170)
                        contentDescription = "Demo QR code"
                    }
                )
            }
            add(
                label("DEMO ONLY · NOT VALID FOR TRAVEL", 16, red).apply {
                    gravity = Gravity.CENTER
                }
            )
            add(button("My Trips", true) { bookings() })
            if (!cancelled && t.getLong("departure") > System.currentTimeMillis()) {
                add(
                    button("Cancel & refund ₹${t.getInt("total")}") {
                        AlertDialog.Builder(activity)
                            .setTitle("Cancel this demo ticket?")
                            .setMessage("This releases all seats and simulates a full refund.")
                            .setNegativeButton("Keep ticket", null)
                            .setPositiveButton("Cancel booking") { _, _ ->
                                if (t.getLong("departure") > System.currentTimeMillis()) {
                                    t.put("cancelled", true)
                                    persist()
                                }
                                bookings()
                            }
                            .show()
                    }
                )
            }
            add(button("Back to Home") { home() })
        }
}
