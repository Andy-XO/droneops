# DroneOps

A flight log and maintenance tracker for small drone fleets.

Drones need a service after a set number of flying hours, and a spreadsheet will not stop
anyone from flying one that is overdue. DroneOps adds up the hours from each logged flight,
grounds a drone when it reaches its service interval, and releases it only when the service
is recorded.

![The dashboard: 7 of 10 drones can fly, two need a service soon](docs/screenshots/dashboard.jpg)

## Features and functionality

- **Accounts.** Each account has a private fleet that no other account can see.
- **Drones.** Register, edit, retire and delete them. A drone with flights can be retired but
  not deleted, so its history is kept.
- **Automatic grounding.** The flight that reaches the interval grounds the drone and raises
  a service. The only way back into the air is to complete that service.
- **Fleet as a list or a board.** Search, filter and sort the list, or drag drones between
  Airworthy, Maintenance due and Inactive. Buttons do the same for keyboard and touch.
- **Flight log.** Filter by drone and dates. Flights cannot be changed afterwards.
- **Maintenance.** Services to do, and a history of who did what and when.
- **Dashboard.** Fleet availability, drones due for a service soon, and recent activity.

## Technologies used

| Part | Built with |
|---|---|
| Website | React 19, React Router 8, Vite 8, plain CSS |
| API | Node 24, Express 4, zod 4 for checking input |
| Database | MongoDB with Mongoose 9 |
| Accounts | JSON Web Token in an httpOnly cookie, bcrypt, helmet, express-rate-limit |
| Tests | Jest and Supertest (API), Vitest and React Testing Library (website) |
| Code quality | ESLint, Prettier |

## Application architecture

```mermaid
flowchart LR
  Browser["React website"] -- "/api, with session cookie" --> Routes
  subgraph API["Express API"]
    Routes["Routes<br/>session and input checks"] --> Controllers["Controllers<br/>HTTP only"]
    Controllers --> Services["Services<br/>business rules"]
    Services --> Models["Mongoose models"]
  end
  Models --> DB[("MongoDB")]
```

The website and the API share one address. In development Vite passes `/api` on to Express,
and in production Express serves the built website too.

Logging a flight changes up to three records: the flight, the drone's hours and the service
it raises. They are saved in one transaction, so a failure halfway cannot leave an overdue
drone flying. This is why MongoDB must be a replica set, as Atlas is.

```
├── client/              the website
│   ├── src/
│   │   ├── api/         the only place that calls fetch
│   │   ├── pages/       one component for each address
│   │   ├── components/  shared pieces, such as the board and forms
│   │   ├── hooks/       loading data, forms, filters
│   │   ├── context/     the logged-in user, and notices
│   │   ├── utils/       formatting, dates and form rules
│   │   └── styles/
│   └── tests/
├── server/              the API
│   ├── src/
│   │   ├── config/      settings from .env, database connection
│   │   ├── routes/  controllers/  services/  models/
│   │   ├── schemas/     what each request may contain
│   │   ├── middleware/  session, input, origin and error handling
│   │   └── utils/
│   ├── scripts/         seed and temporary database
│   └── tests/
└── docs/screenshots/
```

## Setup and installation

You need [Node.js 24](https://nodejs.org) or newer. You do not need a database to try it.

**1. Download and install.**

```bash
git clone https://github.com/Andy-XO/droneops.git
cd droneops/server
npm install
cd ../client
npm install
```

**2. Create the settings file.** In `server`:

```bash
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Open `server/.env` and paste the printed text after `JWT_SECRET=`. Leave the rest as it is.

## Running the application

Use two terminals.

| In `server` | In `client` |
|---|---|
| `npm run dev:demo` | `npm run dev` |

Open http://localhost:5173 and log in with `demo@droneops.example` and `demo-password`.

`dev:demo` uses a temporary database with 11 sample drones and 40 flights. Everything in it
is lost when it stops. The first start downloads MongoDB (about 85 MB).

### With your own database

1. Put your MongoDB Atlas address in `MONGO_URI` in `server/.env`, with `/droneops` before the
   `?`. Special characters in the password must be URL-encoded, so `@` becomes `%40`.
2. In Atlas, under **Network Access**, allow your current IP address.
3. Run `npm run dev` in `server` instead of `npm run dev:demo`.

| Message at startup | Meaning |
|---|---|
| `Invalid environment` | A value in `.env` is missing or wrong. The message names it |
| `bad auth : Authentication failed` | The database username or password is wrong |
| `querySrv ECONNREFUSED` | Node cannot look up `mongodb+srv://`. Use the long `mongodb://` address |

To add the same sample data there, run `npm run seed`. It adds one demo account and does not
touch any other.

### The production version

Run `npm run build` in `client`. In `server/.env`, set `NODE_ENV=production` and
`CLIENT_ORIGIN` to the address people will open, such as `http://localhost:5000`. Then
`npm start` in `server` serves the website and the API together.

### All commands

| Command | Where | Does |
|---|---|---|
| `npm run dev` | both | Starts with automatic reloading |
| `npm run dev:demo` | server | Starts with a temporary database and sample data |
| `npm run dev:memory` | server | The same, but empty |
| `npm run seed` | server | Adds the demo account to your database |
| `npm run seed:reset` | server | Deletes the demo account and adds it again |
| `npm test` | both | Runs the tests |
| `npm run test:coverage` | both | Runs the tests and measures coverage |
| `npm run lint` | both | Checks for code problems |
| `npm run format` | both | Formats the code |
| `npm run build` | client | Builds the website for production |
| `npm start` | server | Runs the API, and the built website in production |

### Settings in `server/.env`

| Name | Needed | Meaning |
|---|---|---|
| `MONGO_URI` | With your own database | The database address |
| `JWT_SECRET` | Always | At least 32 random characters, used to sign sessions |
| `CLIENT_ORIGIN` | In production | The address people open. Defaults to `http://localhost:5173` |
| `PORT` | No | Defaults to 5000 |
| `NODE_ENV` | In production | Set to `production` |
| `TRUST_PROXY` | Behind a proxy | How many reverse proxies are in front. Defaults to 0 |

`.env` is ignored by Git. Never commit it.

## Screenshots

**The board.** Overdue drones wait in the middle column until their service is done.

![The fleet board with three columns](docs/screenshots/board.jpg)

**A drone.** The gauge shows hours flown since the last service. The striped end is the last
tenth of the interval.

![A drone's page with its service gauge and flights](docs/screenshots/drone.jpg)

**The flight log.**

![The flight log with filters for drone and dates](docs/screenshots/flights.jpg)

## API

Every route except register, login, logout and health needs to be logged in.

| Method | Path | Does |
|---|---|---|
| POST | `/api/auth/register` | Creates an account and logs in |
| POST | `/api/auth/login` | Logs in |
| POST | `/api/auth/logout` | Logs out |
| GET | `/api/auth/me` | The logged-in user |
| GET | `/api/drones` | Lists drones. Takes `search`, `status`, `sort`, `page`, `limit` |
| POST | `/api/drones` | Registers a drone |
| GET | `/api/drones/:id` | A drone with its recent flights and services |
| PATCH | `/api/drones/:id` | Changes details, or marks it inactive or airworthy |
| DELETE | `/api/drones/:id` | Deletes a drone that has no flights |
| GET | `/api/flights` | Lists flights. Takes `drone`, `from`, `to`, `sort`, `page`, `limit` |
| POST | `/api/flights` | Logs a flight and grounds the drone if service is due. Accepts `submissionId` for retries |
| GET | `/api/maintenance` | Lists services. Takes `status`, `page`, `limit` |
| PATCH | `/api/maintenance/:id/complete` | Completes a service |
| GET | `/api/stats` | Dashboard figures |
| GET | `/api/health` | Whether the API and database are working |

Success returns `{ "data": … }`, with `meta` for page numbers on lists. Every error has the
same shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [{ "field": "durationHours", "message": "Must be 24 hours or less" }]
  }
}
```

Asking for another account's record returns 404 rather than 403, so the API never confirms
that it exists. [server/requests.http](server/requests.http) has requests to try, including
ones that should fail.

| Status | Codes |
|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_ID`, `INVALID_JSON`, `BAD_REQUEST` |
| 401 | `UNAUTHENTICATED`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN_ORIGIN` |
| 404 | `DRONE_NOT_FOUND`, `TASK_NOT_FOUND`, `ROUTE_NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `DUPLICATE_KEY`, `DRONE_NOT_AIRWORTHY`, `FLIGHT_SUBMISSION_CONFLICT`, `SERVICE_REQUIRED`, `DRONE_HAS_FLIGHTS`, `TASK_ALREADY_COMPLETED` |
| 413 | `PAYLOAD_TOO_LARGE` |
| 429 | `RATE_LIMITED` |
| 500, 503 | `INTERNAL_ERROR`, `DATABASE_UNAVAILABLE` |

### Retrying a flight

If the connection drops, submit the same open form again. To log a separate flight with
identical details, open a new form.

For `POST /api/flights`, generate a fresh `submissionId` (UUID) per flight and reuse it on
every retry from that account. Include the same `flightDate` with a time zone, such as
`2026-01-05T04:30:00Z`. An invalid UUID or a missing date with an ID returns
`400 VALIDATION_ERROR`. Without an ID, each request logs a separate flight and the date
defaults to the current time if omitted.

- **201 Created** records the flight, adds its hours and returns any new maintenance task.
- **200 OK** confirms a matching retry without adding hours or raising another task.
  `data` contains the original `flight`, the current `drone` and `maintenanceTask: null`.
  The message is “Flight already recorded” or, only while the drone is `maintenance_due`,
  “Flight already recorded. The drone is currently grounded.”
- **409 FLIGHT_SUBMISSION_CONFLICT** means the same ID was used with different details.
  The API compares the drone, rounded hours, date as an instant and trimmed text. Check
  the flight log before starting another submission.

## Testing

| | Tests | Lines covered |
|---|---|---|
| API | 145 | 97% |
| Website | 134 | 99% |

- The API tests send real requests to a temporary MongoDB, including several at once, to
  check that hours never go missing. They never use the database in `.env`.
- The website tests use the pages as a person would, against a stand-in for the API.
- Coverage below 90% fails `npm run test:coverage`.

### Bugs found and fixed

Some of the bugs found by testing the running app. Each now has an automated test.

| What happened | Cause | Fix |
|---|---|---|
| Moving a second drone on the board did nothing while the first was being saved | Only one move could be in progress in the whole fleet | Moves are tracked for each drone |
| Completing the only service on the last page showed an empty "Page 2 of 1" | Nothing changed the page when the list got shorter | The list moves to its new last page |
| A date could not be typed into the flight filters | Browsers report the years 0002, 0020 and 0202 on the way to 2026, and each was rejected | A date is applied once its year is complete |
| A search containing a null character returned a 500 error | MongoDB cannot search for that character | It is refused with a 400 and a clear message |
| Sorting put "Unit 10" before "Unit 2" | MongoDB compares text one character at a time | Names are sorted with numbers in order |

## Known limitations

- One account is one fleet. There are no teams or roles.
- A flight logged by mistake cannot be corrected.
- Closing the flight form or reloading the page ends retry protection for that form.
  If the save was uncertain, check the flight log before opening a new form. Reload the page
  first, because closing the form does not refresh the list.
- Logging out clears the cookie, but a copied session stays valid for up to a day.
- There is no password reset or email confirmation.
- Two open tabs do not update each other until one reloads.

**Possible next steps:** shared fleets with pilot and engineer roles, correcting entries for
flights, email reminders before a service is due, CSV import and export, and automatic tests
on every push.

## AI development experience – Code0

The first version of this project was built with Claude Code, which I also used to check Code0's
work. I then used the Code0 VS Code extension for the tasks below.

### 1. Understanding how a flight grounds a drone

- **Code0 feature:** Chat
- **How it helped:** It traced a flight from the request to the grounded drone and named the files
  and functions involved.
- **What I checked:** Code0 said `roundHours` keeps the hours right when flights arrive together. I
  opened `hours.js`, and it only rounds a number. The database transaction does that job.
- **Outcome:** A clear picture of the main workflow. No code changed.

### 2. Security review

- **Code0 feature:** Security Reviewer
- **How it helped:** It reviewed login, sessions and the separation between accounts, and reported
  five findings.
- **What I checked:** One finding said a session still works after its account is deleted. I read
  `getSessionUser`, which looks up the user on every request and answers 401 if they are gone.
- **Outcome:** I rejected that finding, and the others needed no change.

### 3. Stopping a retried flight from counting twice

- **Code0 feature:** Planned mode
- **How it helped:** If the connection dropped just after a flight was saved, sending it again added
  the hours twice. Code0 planned and built a fix: each open form has its own ID, so the API
  recognises a retry. I sent its first plan back, because it stored two details the fix did not need.
- **What I checked:** I ran the API tests, which include the same flight sent six times at once.
- **Outcome:** A retry adds the hours once. Two separate flights with the same details both count.

### 4. Testing the database rule behind that fix

- **Code0 feature:** Chat in Normal mode
- **How it helped:** No test noticed when the unique index on submission IDs was removed. Code0
  wrote one that sends the same ID for two drones at the same moment.
- **What I checked:** I removed the index and ran the tests. Only the new test failed, because both
  flights were saved. I put the index back, and all 145 API tests passed.
- **Outcome:** Removing the index by mistake now fails a test.
