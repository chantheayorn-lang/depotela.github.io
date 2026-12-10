# Depot Telachetuch Veang Krong

ប្រព័ន្ធគ្រប់គ្រងឥន្ធនៈ ដេប៉ូតេលាចែទូច វាងក្រុង — Fuel depot management system (Khmer UI).

- Node.js **22.13+**, SQLite (built-in `node:sqlite`), no `npm install` needed
- All data in one file: `data/depot.db` (not committed to Git)
- Multi-user with owner/staff accounts and per-user permissions

## Run

```
node server.js
```

Open http://localhost:3000. On Windows, double-click `start.bat` (or `open-app.bat`).
On first run, create the owner account.

## Test

```
npm test
```

## Deploy

This is a Node.js server with a database, so it **cannot run on GitHub Pages**.
Host it on a VPS (or your own PC) with Node.js, behind HTTPS (Cloudflare Tunnel, Caddy or Nginx).
See the security section of [README.txt](README.txt) first.

## Docs

- [README.txt](README.txt) — full user guide (Khmer)
- [CODING.md](CODING.md) — coding rules (Khmer)

> Never commit `data/`, `*.db` or backups: they contain accounts and business data.
