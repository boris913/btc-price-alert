# 📈 BTC Price Alert Service

A production-ready NestJS backend service that monitors Bitcoin prices and sends email alerts when significant price movements occur.

## Architecture

```
src/
├── config/
│   ├── configuration.ts        # Typed config factory
│   └── validation.schema.ts    # Joi environment validation
├── common/
│   ├── constants/
│   │   ├── redis-keys.constant.ts
│   │   └── queue.constant.ts
│   └── interfaces/
│       └── price-record.interface.ts
└── modules/
    ├── redis/                  # Global Redis client + service
    ├── mail/                   # Alert email (log-only or SMTP)
    ├── alert/                  # Threshold evaluation + deduplication
    ├── bitcoin/                # CoinGecko fetcher + price storage
    └── queue/                  # Bull repeatable job + processor
```

## Workflow

```
Bull repeatable job (every 1 min)
        ↓
BitcoinService.checkPrice()
        ↓
fetchBTCPrice()  →  CoinGecko API
        ↓
storePrice()     →  Redis (btc:price_history)
        ↓
AlertService.evaluate()
        ↓
checkThreshold()   (3% / 5min  &  5% / 30min)
checkPriceLevelCross()  (if configured)
        ↓
cooldown guard   (btc:last_alert)
        ↓
signature guard  (btc:last_alert_signature)
        ↓
MailService.sendPriceAlert()
```

## Alert Rules

| Condition                   | Threshold | Window    |
|-----------------------------|-----------|-----------|
| Price movement              | ≥ 3%      | 5 minutes |
| Price movement              | ≥ 5%      | 30 minutes|
| Cross configured price level| —         | configurable |

Alerts are deduplicated via:
1. **Cooldown** — maximum 1 alert per 15 minutes
2. **Signature fingerprint** — same movement won't re-trigger (e.g. `+3%-5min`)

## Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose

### 1. Clone & configure

```bash
cp .env.example .env
# Edit .env with your settings
```

### 2. Start with Docker Compose

```bash
docker-compose up -d
```

### 3. Or run locally (requires Redis)

```bash
npm install
npm run start:dev
```

## Configuration

| Variable                              | Default                            | Description                          |
|---------------------------------------|------------------------------------|--------------------------------------|
| `PORT`                                | `3000`                             | HTTP server port                     |
| `REDIS_HOST`                          | `localhost`                        | Redis host                           |
| `REDIS_PORT`                          | `6379`                             | Redis port                           |
| `COINGECKO_API_URL`                   | `https://api.coingecko.com/api/v3` | CoinGecko base URL                   |
| `COINGECKO_API_KEY`                   | —                                  | Optional Pro API key                 |
| `PRICE_CHECK_INTERVAL_MS`             | `60000`                            | Price check interval (ms)            |
| `PRICE_HISTORY_TTL_SECONDS`           | `1800`                             | Redis history retention (30 min)     |
| `ALERT_THRESHOLD_SHORT_PERCENT`       | `3`                                | Short-window threshold (%)           |
| `ALERT_THRESHOLD_SHORT_WINDOW_MINUTES`| `5`                                | Short-window duration (min)          |
| `ALERT_THRESHOLD_LONG_PERCENT`        | `5`                                | Long-window threshold (%)            |
| `ALERT_THRESHOLD_LONG_WINDOW_MINUTES` | `30`                               | Long-window duration (min)           |
| `ALERT_COOLDOWN_MS`                   | `900000`                           | Alert cooldown (15 min)              |
| `ALERT_PRICE_LEVEL`                   | `0`                                | Price-cross level (0 = disabled)     |
| `MAIL_LOG_ONLY`                       | `true`                             | Log emails instead of sending        |
| `MAIL_RECIPIENT`                      | `alerts@example.com`               | Alert recipient                      |

## API Endpoints

| Method | Path                    | Description                      |
|--------|-------------------------|----------------------------------|
| GET    | `/api/bitcoin/health`   | Service health + latest price    |
| GET    | `/api/bitcoin/price`    | On-demand price fetch            |

## Email Format

**Subject:**
```
Bitcoin Price Alert — 🔺 BTC moved +3.20% in 5min
```

**Body:**
```
Bitcoin price moved significantly.

Current Price:   $63,200
Previous Price:  $61,000
Change:          +3.60%
Window:          5 minutes

Time: 2026-03-09 11:20 UTC
```

## Adding Real Email (SMTP / Sendgrid)

1. Set `MAIL_LOG_ONLY=false` in `.env`
2. Install Nodemailer: `npm install nodemailer @types/nodemailer`
3. Uncomment the SMTP block in `src/modules/mail/mail.service.ts`
4. Fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`

## Running Tests

```bash
npm run test          # unit tests
npm run test:cov      # with coverage
```

## Future Improvements

- [ ] User-configurable alerts (REST API + persistence)
- [ ] Telegram / Push notifications
- [ ] Multi-asset alerts (ETH, SOL, …)
- [ ] Price analytics dashboard
- [ ] WebSocket real-time price streaming
- [ ] Bull Board dashboard (`@bull-board/nestjs`)