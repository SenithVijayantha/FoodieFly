# FoodieFly

FoodieFly is a full-stack food ordering application. Customers browse a menu, manage a cart, pay through Stripe Checkout, and view their orders. An admin interface lets operators publish and remove menu items, review orders, and update their status. Both interfaces use the same Express API.

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Database](#database)
- [Usage](#usage)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)

## Features

- **Menu and cart.** Browse dishes by category and add or remove quantities. Signed-in customers have a cart stored with their account.
- **Accounts and order history.** Create an account, sign in and out, and view orders associated with the signed-in account.
- **Checkout.** Submit delivery details and pay through a hosted Stripe Checkout session in USD. The API adds a USD 2 delivery line item.
- **Menu and order administration.** Upload products with images, list or remove products, and update orders to Processing, Shipped, or Delivered in the admin UI.

## Technology stack

| Area | Technologies |
| --- | --- |
| Customer and admin interfaces | React 19, React Router, TypeScript, Vite, Tailwind CSS 4, shadcn/ui components, Axios |
| API | Node.js, Express 5, TypeScript with native ESM, Multer for multipart uploads |
| Database | PostgreSQL 16, Drizzle ORM and node-postgres |
| Authentication and security | JWT in an HTTP-only cookie, bcrypt password hashing, credentialed CORS, validator.js and request parsers |
| Infrastructure | Docker Compose for PostgreSQL and Adminer, with a named PostgreSQL volume |
| External integration | Stripe Checkout via the Stripe Node SDK |
| Development and testing | npm lockfiles, concurrently, tsx, TypeScript compiler, ESLint, Node.js test runner |

## Architecture

```mermaid
flowchart LR
    Customer["Customer app"] -->|"Menu, session, cart, orders"| API["Express API"]
    Admin["Admin app"] -->|"Products and order status"| API
    API -->|"Drizzle ORM"| DB[("PostgreSQL 16")]
    API -->|"Product images"| Uploads[("Local uploads directory")]
    API -->|"Create Checkout session"| Stripe["Stripe Checkout"]
    Customer -->|"Open hosted session"| Stripe
    Stripe -->|"Redirect to /verify"| Customer
```

Within the API, routes apply authentication and validation before controllers call feature services. Controllers handle HTTP responses, services coordinate business operations, and Drizzle tables and migrations define persistence. Shared middleware formats API errors. The Express app lives in `app.ts`; `server.ts` connects to PostgreSQL before opening the HTTP listener and closes it during shutdown.

Checkout locks the customer’s cart, writes the order and its items, and clears the cart in a transaction. A Stripe session creation failure rolls back those writes. Stripe runs outside PostgreSQL, so a successful session can outlive a failed database commit. The browser forwards the return parameters from `/verify` to the API, which marks the order paid or deletes it after cancellation.

## Project structure

```text
FoodieFly/
├── frontend/                  Customer React app
│   └── src/                   Pages, components, assets, and store context
├── admin/                     Admin React app
│   └── src/                   Product and order pages, components, and types
├── backend/
│   ├── src/
│   │   ├── app.ts             Express app and route registration
│   │   ├── server.ts          Database connection and server lifecycle
│   │   ├── config/            Database and environment configuration
│   │   ├── common/            Shared errors, HTTP types, and validation helpers
│   │   ├── middleware/        Authentication, validation, and error handling
│   │   └── modules/           Users, cart, food, and orders
│   ├── test/                  HTTP and PostgreSQL integration tests
│   └── docker-compose.yml     Local PostgreSQL and Adminer services
└── package.json               Root development launcher
```

## Getting started

You need Git, npm, Node.js 22.12 or later in the 22.x line (or a newer compatible release), PostgreSQL 16, and a Stripe test-mode secret key. Docker with the Compose plugin can provide PostgreSQL locally. The commands below use a POSIX shell.

1. Clone the repository and install each package from its lockfile.

   ```bash
   git clone https://github.com/SenithVijayantha/FoodieFly.git
   cd FoodieFly
   npm ci
   npm --prefix backend ci
   npm --prefix frontend ci
   npm --prefix admin ci
   ```

2. Copy the environment templates. On PowerShell, use `Copy-Item` in place of `cp`.

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   cp admin/.env.example admin/.env
   ```

   Set the values from the table below. To generate a local JWT signing secret, run `node -p "require('node:crypto').randomBytes(32).toString('hex')"` and put the result in `backend/.env`. Use your own Stripe test-mode secret key.

3. Start PostgreSQL and Adminer, then apply the versioned SQL migration.

   ```bash
   cd backend
   docker compose up -d --wait
   npm run db:migrate
   cd ..
   ```

   Open Adminer at `http://localhost:8080`. Select PostgreSQL, enter server `postgres` (the Compose service name), and use the database, user and password from the environment template. Both services bind to loopback. Create the first menu item through the admin UI or import an existing catalog as described below.

4. Start each app in its own terminal from the repository root. These commands fix both browser ports so they match the CORS configuration.

   ```bash
   npm --prefix backend run dev
   npm --prefix frontend run dev -- --port 5173 --strictPort
   npm --prefix admin run dev -- --port 5174 --strictPort
   ```

| App | Local URL |
| --- | --- |
| Customer storefront | `http://localhost:5173` |
| Admin panel | `http://localhost:5174` |
| API status | `http://localhost:5000/api/status` |

The root `npm start` also launches all three development processes with concurrently. The two Vite apps use automatic port selection in that mode, so check their printed URLs against `FRONTEND_URL` and `ADMIN_URL`.

## Environment variables

Use exact browser origins, including the scheme and port, for the two CORS settings. Use the API origin without a trailing slash for both Vite apps.

| Variable | Description | Required | Example |
| --- | --- | --- | --- |
| `DATABASE_URL` | Backend and Drizzle PostgreSQL connection URL. | Yes | `postgresql://ecommerce:development_password@localhost:5432/ecommerce` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Local Compose initialization settings. Match these in the URL. | Local defaults supplied | `ecommerce`, `development_password`, `ecommerce` |
| `POSTGRES_PORT`, `ADMINER_PORT` | Host ports. Match the database host port in the URL. | No | `5432`, `8080` |
| `PORT` | Backend HTTP port. Defaults to `5000`. | No | `5000` |
| `JWT_SECRET` | Backend key for signing and verifying session cookies. | For account and protected routes | `<generated-signing-secret>` |
| `NODE_ENV` | The backend uses `production` to set `Secure` and `SameSite=None` on session cookies. Other values use `SameSite=Lax`. | For production cookie settings | `development` |
| `FRONTEND_URL` | Customer app origin for CORS and Stripe return URLs. | For storefront and checkout | `http://localhost:5173` |
| `ADMIN_URL` | Admin app origin allowed by CORS. | For the admin app | `http://localhost:5174` |
| `STRIPE_SECRET_KEY` | Server-side Stripe key. The API requires a value at startup. | Yes | `<stripe-test-secret-key>` |
| `VITE_BACKEND_URL` | API origin. Set it in both `frontend/.env` and `admin/.env`. | For both browser apps | `http://localhost:5000` |
| `TEST_DATABASE_URL` | PostgreSQL connection for integration tests, with permission to create databases. | For integration tests | Same as local `DATABASE_URL` |

Keep signing and Stripe keys on the server. Vite embeds `VITE_*` values in client bundles.

## API reference

The examples use `http://localhost:5000`. Send JSON for body fields unless the table specifies multipart. **Cookie** means the route requires the `token` cookie issued by sign-in or sign-up. Both set an HTTP-only JWT cookie with a seven-day lifetime. Browser requests to protected endpoints use credentials, and sign-out expires the cookie.

### Status and accounts

| Method | Path | Auth | Input and response |
| --- | --- | --- | --- |
| GET | `/api/status` | Public | Returns HTTP 200 with the text `Server is listening`. |
| POST | `/api/user/signup` | Public | `name`, `email`, `password`. Requires a valid email and a password of at least eight characters. Returns HTTP 201 with user data excluding the password. |
| POST | `/api/user/signin` | Public | `email`, `password`. Returns HTTP 200 and sets the session cookie. |
| POST | `/api/user/signout` | Public | No body. Returns `{"success":true}` and expires the session cookie. |
| GET | `/api/user/auth/status` | Cookie | Returns session status in `success` and `message`. |

### Menu and images

| Method | Path | Auth | Input and response |
| --- | --- | --- | --- |
| GET | `/api/food/list` | Public | Returns menu items in `data`. |
| POST | `/api/food/add` | Public | Multipart fields `name`, `description`, `price`, `category`, and one `image` file. Accepts lowercase `.jpg`, `.jpeg`, and `.png` extensions, up to 5 MiB. Returns HTTP 201. |
| DELETE | `/api/food/remove` | Public | Body with a food `id`. Accepts JSON or multipart fields without files. Returns HTTP 200 on removal or 404 if absent. |
| GET | `/images/:filename` | Public | Serves a product image by the filename returned in the food item's `image` field. |

### Cart

| Method | Path | Auth | Input and response |
| --- | --- | --- | --- |
| GET | `/api/cart/get` | Cookie | Returns a map of item IDs to quantities in `data`. |
| POST | `/api/cart/add` | Cookie | `itemId`. Adds one unit and returns HTTP 201. |
| POST | `/api/cart/remove` | Cookie | `itemId`. Removes one unit and drops the cart entry when the quantity reaches zero. |

### Orders

| Method | Path | Auth | Input and response |
| --- | --- | --- | --- |
| POST | `/api/order/place` | Cookie | `items`, `amount`, and `address`. Each item supplies `name`, a nonnegative USD `price` in whole cents (for example, 4.50 dollars), and positive integer `quantity`. Sub-cent prices return 400. Additional item fields are stored with the order. Supply delivery details as string-valued fields in `address`. Returns `session_url` for Stripe Checkout. |
| POST | `/api/order/verify` | Cookie | `orderId` and `success` as the string `"true"` or `"false"`. Returns `Paid` or `Not paid` in `message`, with the corresponding boolean `success`. |
| POST | `/api/order/myorders` | Cookie | No body. Returns the signed-in customer's orders in `data`. |
| GET | `/api/order/list` | Public | Returns all orders in `data`. |
| POST | `/api/order/update-status` | Public | `orderId` and a nonempty `status` string, such as `"Shipped"`. |

### Responses and errors

List and cart reads return `success` with `data`. Most mutations return `success` with `message`. Checkout returns the session URL at the top level. For example, a cart read might return:

```json
{
  "success": true,
  "data": { "507f1f77bcf86cd799439011": 2 }
}
```

A protected request without a session returns HTTP 401:

```json
{
  "success": false,
  "message": "Not Authorized"
}
```

Common client errors include 400 for invalid input, 409 for an existing account, and 413 for an oversized upload. Internal failures on `/api/order/list` and `/api/order/verify` can return HTTP 200 with `success: false`. Check both the HTTP status and the response body.

## Database

| Table | Data and relationships |
| --- | --- |
| `users` | Unique email, bcrypt hash and name. Public user responses omit the hash. |
| `foods` | Menu fields, decimal price and uploaded filename. Image bytes live in `backend/uploads/`. |
| `cart_items` | One positive quantity per user and food. Deleting a food removes its cart entries. Adding a missing food returns 404. |
| `orders` | Customer foreign key, decimal amount, timestamp with time zone, payment flag, status and flexible address snapshot. |
| `order_items` | Ordered purchase snapshots with name, decimal price, quantity and additional submitted fields. Removing a product preserves its historical order lines. |

The original Mongoose collections embedded carts in users and items in orders. The services now use SQL upserts for cart increments, account row locks to serialize checkout and cart changes, and a relational query to return orders with all their items. The catalog has no inventory counter. Category filtering runs in the storefront. The API continues to return string `_id` fields, `__v`, numeric prices and the cart map. New records use UUIDs. Text primary keys also retain legacy ObjectIds in cookies, callbacks and imported records. Order verification now scopes updates and cancellations to the signed-in owner.

After editing `backend/src/db/schema.ts`, run `npm run db:generate` from `backend`, review the SQL and commit the generated files in `drizzle/`. Run `npm run db:migrate` before starting each deployment. To inspect data with Drizzle Studio, run `npm run db:studio`.

### Import existing MongoDB data

Pause writes to the old application for a consistent export. Keep its database, named volumes, uploaded images and JWT signing secret until you verify the cutover. For a small catalog, export relaxed Extended JSON arrays using MongoDB Database Tools. From `backend`, point `MONGO_URI` at the original application database and use a private directory outside the repository.

```bash
export_dir="$(mktemp -d)"
for collection in users foods orders; do
  mongoexport --uri="$MONGO_URI" --collection="$collection" --jsonArray --out="$export_dir/$collection.json" || exit 1
done
npm run db:migrate
npm run db:import -- "$export_dir"
```

Use a freshly migrated target. The importer preserves IDs, bcrypt hashes, order dates, item fields and cart relationships. It validates the three exports and compares all five target tables to the expected rows before committing. Repeating an identical import verifies the same data. Conflicting rows, dangling references or mismatched counts abort the transaction. Resolve discrepancies in an export copy and rerun. Keep the upload directory with the matching filenames. For a new installation, add dishes through the admin UI.

## Usage

1. Open the admin panel at `http://localhost:5174/add`. Add a dish with a category, USD price, description, and image. Check the catalog at `/list`.
2. Open the storefront at `http://localhost:5173`, create a customer account, choose a dish, and open the cart.
3. Enter delivery details and complete Stripe Checkout using your test-mode setup. The browser returns through `/verify` and opens `/myorders` after a successful result.
4. Open `/orders` in the admin panel to review the order and update its status.

## Testing

From the repository root, run the API tests and type checks:

```bash
npm --prefix backend test
npm --prefix backend run typecheck
npm --prefix admin run typecheck
npm --prefix frontend run lint
npm --prefix admin run lint
```

The backend test script compiles TypeScript, then runs Node's built-in test runner. The first group covers status, authentication requirements, validation, and error responses. To include PostgreSQL integration coverage, start the local database and set `TEST_DATABASE_URL` in the test environment.

```bash
TEST_DATABASE_URL=postgresql://ecommerce:development_password@localhost:5432/ecommerce npm --prefix backend test
```

In PowerShell, set `$env:TEST_DATABASE_URL` before running `npm --prefix backend test`. The suite creates, migrates and drops its own uniquely named database. It stubs Stripe and checks checkout rollback, concurrent cart increments and order ownership. Database tests skip when the test URL is unset.

## Deployment

Build each package from the repository root. Set the production `VITE_BACKEND_URL` in both browser apps before building.

```bash
npm --prefix backend run build
npm --prefix frontend run build
npm --prefix admin run build
npm --prefix backend start
```

Provide backend secrets and connection settings through the runtime environment or `backend/.env`. Run the backend with `NODE_ENV=production` behind HTTPS. Serve `frontend/dist/` and `admin/dist/` on their configured origins with SPA fallbacks to each app's own `index.html`, including storefront `/verify` requests. Keep `backend/uploads/` writable and persistent across deployments. The backend serves these images, and Compose runs PostgreSQL and Adminer. Use `npm --prefix backend run docker:down` to stop the local database service and retain its named volumes.

**Public deployment limitations.** The admin UI and its product and order operations lack role-based access controls. Order verification trusts the authenticated client's result and performs no Stripe webhook or session verification. Keep this implementation in a trusted development or demo environment until admin access and payment verification are enforced server-side.

## Contributing

1. Fork the repository and create a branch with `git switch -c feature/short-description`.
2. Make and review your changes. Update the tests or documentation for affected behavior.
3. Run the relevant [tests, type checks, and lint commands](#testing), then [build the affected apps](#deployment).
4. Push the branch and open a pull request that describes the change and the checks you ran.
