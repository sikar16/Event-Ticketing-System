# GatePass

Event ticketing: organizers publish events and sell tickets, attendees buy and get a QR code, door staff check each ticket once.

Go (Gin) · React + TypeScript · PostgreSQL · Docker Compose

![Event catalogue](docs/screenshots/catalogue.png)

| Organizer | Attendee | Door staff |
|---|---|---|
| ![Organizer overview](docs/screenshots/overview.png) | ![Ticket with QR code](docs/screenshots/ticket.png) | ![Ticket accepted at the door](docs/screenshots/verify.png) |

## Run it

You need Docker.

```bash
cp .env.example .env
docker compose up --build
```

Open <http://localhost:3400>. The database is created and filled with sample data on first start. If port 3400 is taken, change `WEB_PORT`, `PUBLIC_WEB_URL` and `PUBLIC_API_URL` in `.env`.

### Test logins

The password is `Password123!` for all of them.

| Role | Email | What to look at |
|---|---|---|
| Organizer | `organizer@gatepass.test` | Five events: on sale, almost full, free, draft, ended |
| Organizer | `organizer2@gatepass.test` | Cannot see the first organizer's events |
| Door staff | `staff@gatepass.test` | Lands on the verify screen |
| Attendee | `attendee@gatepass.test` | One valid ticket, one used ticket, one failed order |
| Attendee | `attendee2@gatepass.test` | A second buyer |

To try the door screen, log in as staff, pick an event and type a ticket code. The first try lets the guest in; the second is refused.

Phone cameras only open on HTTPS or `localhost`. On a phone over plain HTTP, type the code instead.

## Install it as an app

GatePass is a PWA. In Chrome, use the **Install** card or the button in My account; on an iPhone, use Safari's Share menu, then "Add to Home Screen". Saved tickets then open without internet. The tickets stay on the device until you log out.

Browsers allow this only on HTTPS or `localhost`, so a phone needs an HTTPS address (a tunnel is enough).

## Run the tests

You need Go 1.27, Docker, and Node 22 with npm for the client tests.

```bash
cd Server && go test ./...                    # server tests
cd Client && npm install && npm run test       # client tests (if configured)
```

The server tests call the real HTTP API on a real PostgreSQL, because the rules live in the database. The main ones, in [Server/tests](Server/tests):

| Rule | File | Examples |
|---|---|---|
| Never oversold | `oversell_test.go` | Many buyers at once for a few seats; repeated, failed, expired and late payments |
| Admits once | `checkin_test.go` | Many scanners at once with one code: exactly one is let in |
| Only what you are allowed | `access_test.go` | A table of routes against every kind of user |

## How the three rules are kept

**1. Never oversold.** Seats are reserved by one SQL statement that only succeeds if they fit:

```sql
UPDATE events SET reserved_count = reserved_count + $q
WHERE id = $1 AND status = 'published' AND sold_count + reserved_count + $q <= capacity
```

PostgreSQL runs updates to one row one after another, so two buyers cannot both take the last seat. A `CHECK` constraint on the table is a second guard. Every payment result, from any source, goes through one function that locks the order first, so a repeated success never issues tickets twice.

**2. A ticket admits once.** Check-in is `UPDATE tickets SET status = 'used' WHERE id = $1 AND status = 'valid'`. Only one scanner can change the row; the others are told who checked it in and when.

**3. People see and change only what they are allowed to.** The server checks the role on each route and puts the owner in the SQL `WHERE`. Another person's order, ticket or event answers `404`, so its existence is not revealed. The user is read from the database on every request, so a deactivated staff login stops at once. The client also hides pages, but that is only for convenience.

## Decisions and why

| Decision | Why |
|---|---|
| Seats are held for 15 minutes while the buyer pays | Without a hold, someone could pay for a seat that is gone. After 15 minutes the seats return to sale |
| A payment that arrives after the hold ended | Accepted if seats are free; otherwise the order is marked **refund required**. Overselling is never the answer |
| At most 10 tickets per person per event | Stops one buyer from emptying an event |
| Organizers create door staff logins and assign them to events | Staff cannot sign themselves up, and cannot check tickets for other events |
| After the first sale the price is locked, and capacity cannot go below what is sold or held | Protects people who already bought |
| Cancelling an event voids unused tickets and marks paid orders **refund required** | Nobody is admitted to a cancelled event, and the money owed is visible |
| Hand-written SQL, no ORM | The rules depend on exact statements, so they should be easy to read |
| Money is stored as whole cents | No rounding errors |
| Ticket codes are 80 random bits, in letters and digits that are hard to confuse | Cannot be guessed, and can be typed at the door |
| Short access token in memory, refresh token in an `httpOnly` cookie | Scripts on the page cannot read the long-lived token |
| Nginx serves the client and forwards `/api` | One address, so no CORS setup |
| Categories are one shared list. Any organizer can use or add one, but only its creator can rename or delete it, and never while an event uses it (a foreign key) | Visitors can filter events from all organizers with one list, and nobody can change someone else's work |

## Payment

Payment is **simulated** by default and works offline. While payments are not real, a bar at the top says so, and a note at checkout lists the three phone numbers for testing:

| Phone | Result |
|---|---|
| `251999999999` | Success: the tickets are issued |
| `251911111111` | Failed: the seats go back on sale |
| `251922222222` | Canceled: the seats go back on sale |

Type one of them at checkout: the number decides the result. The simulator follows the same numbers, and any other number succeeds. They are shown when payments are simulated, or when `APP_ENV=development`.

There is also an **AfroPay sandbox** provider behind the same interface. To use it, set these in `.env` and restart:

```
PAYMENT_PROVIDER=afropay
AFROPAY_BASE_URL=https://paybridge.sandbox.afropays.co
AFROPAY_API_KEY=your-sandbox-key
PUBLIC_WEB_URL=https://your-tunnel.example
PUBLIC_API_URL=https://your-tunnel.example
```

The key is a **sandbox** key from the AfroPay merchant dashboard. AfroPay must be able to reach the callback address, so a local machine needs a tunnel; without one, payments stay "waiting". The callbacks are not signed by AfroPay, so each order gets its own secret token in its callback URL, and the amount must match the order.

## Structure

```
Server/    cmd/        api and seed programs
           internal/   one package per area: auth, event, order, payment, ticket, checkin, ...
           migrations/ SQL schema
           tests/      tests of the three rules
Client/    src/features/   one folder per area, with its pages, components and API calls
           src/components/ shared UI
           src/store/      Redux state management
           src/lib/        utilities and helpers
```

In each server package, handlers read requests and write responses, services hold the rules, and repositories hold the SQL.

## What is unfinished

- **No full payment has gone through the real AfroPay sandbox yet.** The app reaches it, but that needs a merchant key. The rest of the flow is tested against a simulated payment provider.
- **Refunds are only marked, not paid back.**
- **No email or SMS.** Tickets are only in the app, and there is no email confirmation or password reset.
- **Rate limits are kept in memory,** so they only work with one API instance.
- **Check-in needs a connection,** and a mistaken check-in cannot be undone.
- **The installed app has not been tried on real phones.** Installing, offline use and updates were tested in Chrome at phone size.
- **Camera scanning has not been tried on real phones.** Typing the code was tested in a browser at phone size.
- **No CI.** The tests are run by hand, and there are no automated browser tests in the repository.
- **One ticket type per event,** and events have no pictures.

## What I would build next

### One week to production

1. **Safe payments:** ask the gateway to confirm each payment, find orders that are stuck, and pay refunds. Mistakes with money hurt users most.
2. **HTTPS, managed secrets and security headers.** Logins and payments cannot go live without them.
3. **Backups with a tested restore.** Sold tickets cannot be recreated.
4. **CI** that runs lint and tests on each change, plus browser tests for buying and check-in. Every later change is then safer.
5. **Email:** ticket delivery, address confirmation and password reset. Otherwise a forgotten password means a lost ticket.
6. **Error tracking and alerts** for failed payments and check-ins, so we know before users call.
7. **Undo for check-in,** with a reason and a record of who did it. Door mistakes will happen on the first night.
8. **Load test** of a busy sale and a busy door, and shared rate limits if more than one instance is needed.

### Three months to production

Everything above first, then:

1. **Offline check-in** with signed tickets that sync later. Venue networks fail when the queue is longest.
2. **Ticket types and promo codes** (VIP, early bird), each with its own limit. This is the largest gap for organizers.
3. **Organizer payouts, fees and reports.** Needed to run it as a business.
4. **Self-service refunds and ticket transfer.** These are likely to be the most common support requests.
5. **Teams:** several people per organizer, each with their own permissions. Shared passwords are a risk.
6. **Support and moderation tools** for our own staff, with an audit log. Fraud and disputes grow with volume.
7. **Waiting room and waiting list** for events that sell out in minutes.
8. **Amharic and an accessibility review,** so more people can use it.
9. **More payment methods** through the same interface, so fewer buyers drop out.
10. **Outside security test,** before a wide launch.
