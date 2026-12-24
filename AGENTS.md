# Repository Guidelines

## Project Structure
ShopLedger is a Node/Express POS with a Khata credit ledger and GST invoicing.

- `server.js`: Express setup, API routers, printable invoice route.
- `config.js`: shop details, GST slabs, coupons, port.
- `routes/`: `products.js`, `orders.js`, `customers.js`, `reports.js`.
- `lib/`: business logic (`inventory.js`, `orders.js`, `pricing.js`, `tax.js`, `ledger.js`, `invoice.js`, `store.js` and others).
- `public/`: browser UI.
- `data/db.json`: the only data store.
- `test/`: tests. `docs/`: architecture diagram.

## Build and Test
- `npm install`: install dependencies.
- `npm start`: run on port 3000, or set `PORT`.
- `node --test`: run tests. `npm test` is a placeholder that fails.

## Coding Style
Use 2-space indentation, `var`, CommonJS `require`/`exports`, single quotes and semicolons. Name files in lower case. No linter is configured.

## Testing
Use `node:test` and `node:assert`. Name files `*.test.js`. Keep data in memory and never write to `data/db.json` from tests. No coverage target is set.

## Commits and Pull Requests
No documented convention. Use short imperative messages, such as `Fix stock restore on cancel`. Describe the bug, the fix and the test output. Add screenshots for UI changes.

## Data and Security
`lib/store.js` rewrites the whole JSON file with no locking. The admin export key must be supplied through the `ADMIN_KEY` environment variable; do not commit secrets. Tests must never write to `data/db.json`.
