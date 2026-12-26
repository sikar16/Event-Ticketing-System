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
cd Client && npm install && npm test          # client tests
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
