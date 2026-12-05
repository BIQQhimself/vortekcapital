# Open demo deployment

This is a demo environment. Do not enable mainnet funds, real payouts, production email or
live trading. Nothing in this document is a launch runbook.

## 1. Prepare the host

- Linux VM or container with Node 24 and a persistent disk.
- A TLS-terminating reverse proxy (Caddy, nginx or the platform edge) in front of the app.
- A DNS name that is not indexed (`noindex, nofollow` is set in `index.html`).

```sh
git clone https://github.com/BIQQhimself/vortekcapital.git
cd vortekcapital
git checkout main
npm ci
cp .env.example .env      # then set strong ADMIN_*/TESTER_* values
npm run db:reset
npm run build
```

## 2. Run the server

```sh
PORT=12001 DATABASE_FILE=/var/lib/vortek/vortek.sqlite npm start
```

Keep the process supervised (systemd, Docker restart policy, or the platform's process manager).
Only the Node port needs to be reachable from the proxy; do not expose SQLite or the filesystem.

Example systemd unit:

```ini
[Unit]
Description=Vortek Capital demo
After=network.target

[Service]
WorkingDirectory=/srv/vortekcapital
EnvironmentFile=/srv/vortekcapital/.env
ExecStart=/usr/bin/node server/index.ts
Restart=always
User=vortek

[Install]
WantedBy=multi-user.target
```

Example Caddy site:

```
demo.example.com {
  reverse_proxy 127.0.0.1:12001
  header {
    X-Robots-Tag "noindex, nofollow"
  }
}
```

## 3. Share the demo

1. Sign in as the Super Admin and complete the security check.
2. Anyone can create an account at `/auth`; no invite code is required.
3. Ask each person to use their own account. Never share the admin account.
4. Keep the admin password private and set a strong `ADMIN_PASSWORD` before starting in production.

Before members start, tell them plainly: balances, settlements and results are simulated, no real
money moves, and no payout will be made.

## 4. Demo settings to confirm

- **Super Admin → Market data**: CoinGecko shows OK; non-crypto providers stay disabled unless a key
  is configured. Check feed health before enabling any provider.
- **Super Admin → Market data → Deposit coins**: three coins enabled, address pools have spare
  addresses. Add addresses if a pool runs low.
- **Super Admin → Vouchers**: create one single-use code per member if you want a funding shortcut.
- **Demo clock**: `+1 day` / `+30 days` advances daily plan postings and maturity. Reset it after
  checks so dates look normal.
- **Email outbox**: confirmations are captured here. Nothing is sent externally.
- **PWA install**: Settings shows install instructions; the manifest is static and no offline shell is
  cached. Confirm the browser offers installation before sharing with mobile members.

## 5. Operations and safety

- Back up the SQLite file and its `-wal`/`-shm` companions together, or use SQLite's online backup.
- Rotate seeded credentials before inviting anyone; seeded values are for local use only.
- Keep `COINGECKO_API_KEY` and any non-crypto keys server-side. Do not paste them into chat.
- Do not enable a payment adapter, payout integration or email provider in this build.
- You can share the demo URL, but keep the admin account private and do not send customer emails.
- Sign-in limits count failed attempts only; successful sign-ins reset the counter. PIN attempts are
  separately limited to five before a temporary lock.
- To reset demo data: stop the server, move the database aside, run `npm run db:reset`, restart.

## 6. Known limitations

- Deposit detection is simulated: the "create demo payment" control and the demo ingestion adapter
  stand in for chain watchers. No real chain listener is connected.
- Withdrawal payouts are manual and recorded, not broadcast on-chain.
- Non-crypto market feeds are disabled and unverified in this build.
- The demo clock affects plan postings, maturities and trade settlement only.
