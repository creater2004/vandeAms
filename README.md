# Vande Digital Work Management

A lightweight internal client-work tracker with monthly plans, quantity-based daily updates, reports, and JWT sign-in.

## Requirements

- Node.js 20.19+ (Vite 8 requires a recent Node.js release)
- MongoDB, local or hosted

## Start locally

1. Copy `server/.env.example` to `server/.env`. Set a unique `JWT_SECRET` and your `INITIAL_USER_NAME`, `INITIAL_USER_EMAIL`, and `INITIAL_USER_PASSWORD` (at least 8 characters; prefer a longer unique password).
2. Set `MONGODB_URI` if MongoDB is not running at `mongodb://127.0.0.1:27017/vande_work_management`.
3. From the project root, run `npm install` once, then `npm run dev`.
4. On startup, if the users collection is empty, the API creates the initial account from those environment variables. Open the Vite URL and sign in with that email and password.

The initial user password is hashed before it is stored. On startup, the configured initial account is synchronized by email; unrelated users are not changed. Updating the initial user's password in the environment will reset that account's password on the next API start.

The API runs on port 5001 and the frontend on port 5173 by default. Quotation files (PDF/DOCX, up to 10 MB) are kept in `server/uploads/`, not MongoDB.

## Available commands

- `npm run dev` — frontend and API
- `npm run build` — production frontend build
- `npm run lint` — frontend lint
- `npm test -w server` — backend validation tests

## Data behavior

Client service quantities are defaults for future monthly plans. Client-specific custom services use stable IDs and are tracked in monthly plans, daily updates, the worksheet, dashboards, and reports. A client gets an independent plan the first time a month is opened; later default edits do not rewrite that plan or prior months. Custom service names and targets are snapshotted per month, so renaming or removing a service does not change historical records. Completed totals are aggregated from daily update records. Moving a client to inactive preserves its plans and history.
