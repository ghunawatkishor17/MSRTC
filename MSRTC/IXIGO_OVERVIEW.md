# ixigo feature overview and MSRTC demo coverage

The MSRTC home screen follows the supplied red bus design. The **Book** tab and **View All** menu host the other travel modes. The user can complete a sample booking without registering, and review the saved itinerary offline.

This comparison uses ixigo’s public product pages. It does not cover every signed-in screen or a device-by-device audit of ixigo's mobile app.

| Journey | What ixigo describes | What works in this demo | What would need external services or additional work |
| --- | --- | --- | --- |
| [Buses](https://www.ixigo.com/buses) | Search by route and date, compare operators, timings, classes, stops and seats, then pay and track the bus | Sample services across 25 cities, date and group selection, filters, sorting, boarding and drop points, fares, coupons, QR receipts and route animation | Operator schedules and licensed inventory, atomic seat holds, real PNRs, signed tickets and onboard GPS |
| [Trains](https://www.ixigo.com/trains) | Rail search by class, availability, PNR, platform, coach and train running status | Three classes, train lookup, timetable, seat choice, example coach and platform, local PNR search | Authorised rail reservation and status feeds. Tatkal, wait-list predictions, station services and food ordering are outside this demo |
| [Flights](https://www.ixigo.com/flights) | One-way and round-trip fares, traveller classes, flight status, fare alerts and special fares | Flight results, cabin class, round trips, filters, seats, seven-day fare comparison, in-app price target and sample flight status | Airline distribution and live status feeds, independent return-leg selection, repricing, special fares, push alerts and ticketing |
| [Hotels](https://www.ixigo.com/hotels) | Destination, dates, room counts, guests, price ranges and property offers | Check-in and check-out dates, rooms, guests, three room grades, amenities, price ordering, nightly totals and demo reservations | Real properties, photos, availability, occupancy policies, cancellation rules, taxes and hotel settlement |
| [After booking](https://www.ixigo.com/) | Account, help, offers, trip management and refunds | Demo email or phone login, local CAPTCHA and OTP, guest access, display name, recent searches, notifications, illustrated tracking, printable/shareable itinerary, cancellation and simulated refund status | Verified accounts, multi-device sync, email/SMS, staffed support, payment gateway, real refund reconciliation and disputes |

## What the demo simulates

- Schedules, operators, hotel names, prices, availability, train numbers, coach assignments and route maps are illustrative. Do not use them for travel decisions.
- The QR contains the demo reference, date and a clear warning. It cannot be redeemed. The app does not take card details, passwords or UPI PINs.
- A ticket can be cancelled before the displayed departure or check-in. The demo always shows a full simulated refund. Real operator policies vary.
- Fare alerts check the sample inventory when Notifications opens. The app does not send background alerts.
- Menu items such as visas, airport transfers, international add-ons, insurance, loyalty products and group travel would be separate product features. This build focuses on the supplied 15 screens and core transport and accommodation journeys.
- Public sites were used for feature research. The app does not call ixigo or MSRTC servers. It is an independent prototype, with no affiliation or approval implied.
