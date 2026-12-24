# ShopLedger

Point-of-sale billing, inventory, customer credit (Khata) and GST invoicing for a retail and wholesale kirana shop. Built with Node.js and Express, with a plain HTML, CSS and JavaScript front end.

## Features

- **New order (POS):** product search, category filters, coupons, live bill preview, and cash, UPI or Khata payment.
- **Stock control:** orders cannot exceed sellable stock (physical stock minus reserved units). Cancelling an order restores its stock.
- **Order history:** search and filter by status and date, complete pending orders, cancel orders.
- **GST invoices:** printable, with separate CGST and SGST and the customer's GSTIN where one is on file. Cancelled orders are clearly marked as not valid.
- **Khata:** credit limits, balances and settlements.
- **Audit:** stock and reservation view, GST reconciliation and a log of recent actions.

## Tickets and bug fixes

Tickets 1, 2 and 3 are on the [`main`](https://github.com/sakshik2023/codex-workshop/tree/main) branch. The [`extra-fixes`](https://github.com/sakshik2023/codex-workshop/tree/extra-fixes) branch has those plus 55 more fixes, 64 in total.

| Work | Bugs fixed | Commit |
|---|---|---|
| Ticket 3: stock check and stock restore on cancel | 9 (Tickets 1 to 3 together) | [`d4f1e0b`](https://github.com/sakshik2023/codex-workshop/commit/d4f1e0bcd97ae2b26d46c96003ca4dfe01a2998a) |
| Tickets 1 and 2: invoice GST, order history, Khata settlement | Counted in the row above | [`e3d77c5`](https://github.com/sakshik2023/codex-workshop/commit/e3d77c5689f6ee873fcafd0b0d8228fa5d340a5c) |
| Unsafe text on the Khata screen | 1 | [`1e54362`](https://github.com/sakshik2023/codex-workshop/commit/1e54362075af1ba4fc5171a1f59c1f277efcc0b1) |
| Admin export key | 1 | [`006f61e`](https://github.com/sakshik2023/codex-workshop/commit/006f61efb50d7fb5e7b997a8166be7321d67751e) |
| Input checks, screen and data bugs | 23 | [`fb9d1f8`](https://github.com/sakshik2023/codex-workshop/commit/fb9d1f848eb081037ec57f2f1e45ec9db0df2201) |
| Request hardening and screen bugs | 24 | [`5d74efe`](https://github.com/sakshik2023/codex-workshop/commit/5d74efed0178231f562aec8aadb2f8d987633589) |
| Invoice, order completion, coupons and categories | 6 | [`b5b0f46`](https://github.com/sakshik2023/codex-workshop/commit/b5b0f461d1b3bb66ac6096216e1f5ec2d847aa3e) |

[Compare `main` with `extra-fixes`](https://github.com/sakshik2023/codex-workshop/compare/main...extra-fixes) to see the extra fixes in one place.

## Requirements

- Node.js 18 or later (the tests use the built-in `node:test` runner)
- npm

## Getting started

```bash
git clone https://github.com/sakshik2023/codex-workshop.git
cd codex-workshop
git checkout extra-fixes
npm install
npm start
```

Open <http://localhost:3000>.

## Configuration

| Setting | Where |
|---|---|
| Shop name, address, phone, GSTIN | `config.js`, `shop` |
| GST rate by HSN code | `config.js`, `tax.hsnSlabs` |
| Coupons | `config.js`, `coupons` |
| Default reorder level | `config.js`, `inventory.defaultReorderLevel` |
| Port (default 3000) | `PORT` environment variable |
| Admin export key | `ADMIN_KEY` environment variable |

Restart the server after changing `config.js`.

To use another port or enable the admin export in PowerShell:

```powershell
$env:PORT = "4000"
$env:ADMIN_KEY = "choose-a-long-random-value"
npm start
```

## API

Requests that change data must use `Content-Type: application/json`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/products` | List products (`category`, `search`) |
| GET | `/api/coupons` | List active coupons |
| POST | `/api/pricing/preview` | Calculate bill totals without saving |
| GET | `/api/orders` | List orders (`status`, `search`, `from`, `to`) |
| GET | `/api/orders/:id` | Get one order |
| POST | `/api/orders` | Place an order |
| POST | `/api/orders/:id/complete` | Complete a pending order |
| POST | `/api/orders/:id/cancel` | Cancel an order (optional `reason`) |
| GET | `/api/customers` | Customers and recent settlements |
| POST | `/api/customers/:id/settle` | Record a Khata payment (`amount`, `mode`, `note`) |
| GET | `/api/reports/dashboard` | Summary figures and recent activity |
| GET | `/api/reports/gst-reconciliation` | Compare order and invoice totals |
| GET | `/api/admin/export` | Full data export (`x-admin-key` header) |
| GET | `/orders/:id/invoice` | Printable invoice |

Example order body:

```json
{
  "customerId": 4,
  "paymentMode": "khata",
  "status": "pending",
  "coupon": "SAVE10",
  "items": [{ "id": 1, "qty": 2 }]
}
```

`paymentMode` is `cash`, `upi` or `khata`. Khata orders need a `customerId`. `status` is `completed` (default) or `pending`.

## Project structure

```
server.js      Express setup and invoice route
config.js      Shop details, GST slabs, coupons, port
routes/        API endpoints
lib/           Business logic and data access
public/        Browser interface
data/db.json   Data store
test/          Automated tests
docs/          Architecture diagram
```

![Architecture](docs/architecture.svg)

## Tests

```bash
npm test
```

Tests must not write to `data/db.json`.

## Known limitations

- There is no login, so anyone who can reach the server can use it. Do not expose it to the internet.
- Data is stored in one JSON file with no locking. Run only one server process against it.
- A Khata settlement can exceed the amount owed.
- Only the latest 100 audit entries are kept.
- GST is always split into CGST and SGST (sales within Maharashtra). IGST is not supported.
- The GST reconciliation cannot detect a wrong discount.
