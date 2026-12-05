# Virtual Waiting Room (Node.js + Redis)

A runnable reference implementation of a virtual waiting room using Express, ioredis, Redis sorted sets, and Lua scripts.

## Features

- Join a FIFO queue (server-generated sequence number; duplicate join is idempotent)
- Check queue position and status
- Background admission worker with an atomic Redis Lua script
- Short-lived admission JWT
- Atomic claim from `admitted` to `active`
- Active-session lease renewal and release
- Booking endpoint protected by an active-session check
- Redis-backed state shared across Node.js instances

> This is a reference implementation, not a drop-in ticketing/payment platform. Add real authentication, bot protection, observability, durable booking/payment workflows, and load testing before production.

## Requirements

- Node.js 20+
- Docker Compose (or a Redis 7 server)

## Run locally

```bash
cp .env.example .env
# Set JWT_SECRET to a long random value
docker compose up -d redis
npm install
npm run dev
```

Server: `http://localhost:3000`

Health check:

```bash
curl http://localhost:3000/health
```

## Demo API

For demonstration, the API expects an authenticated user identifier in `x-user-id`. **Do not trust this header in production**; replace it with a verified identity from your authentication middleware.

### 1. Join

```bash
curl -X POST http://localhost:3000/api/events/movie-123/queue \
  -H 'x-user-id: user-001'
```

Example response:

```json
{
  "eventId": "movie-123",
  "userId": "user-001",
  "status": "WAITING",
  "position": 1
}
```

### 2. Check status

```bash
curl http://localhost:3000/api/events/movie-123/queue/status \
  -H 'x-user-id: user-001'
```

When admitted, the response includes a short-lived `admissionToken`.

### 3. Claim an active booking slot

```bash
curl -X POST http://localhost:3000/api/events/movie-123/queue/claim \
  -H 'x-user-id: user-001' \
  -H 'Authorization: Bearer YOUR_ADMISSION_TOKEN'
```

### 4. Call a protected booking endpoint

```bash
curl -X POST http://localhost:3000/api/events/movie-123/bookings \
  -H 'x-user-id: user-001' \
  -H 'Authorization: Bearer YOUR_ACTIVE_SESSION_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"seatIds":["A1"]}'
```

The sample booking endpoint returns a simulated booking response. It does not reserve seats or charge payments.

### 5. Release the slot

```bash
curl -X POST http://localhost:3000/api/events/movie-123/queue/release \
  -H 'x-user-id: user-001' \
  -H 'Authorization: Bearer YOUR_ACTIVE_SESSION_TOKEN'
```

## API summary

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/api/events/:eventId/queue` | Join queue |
| GET | `/api/events/:eventId/queue/status` | Queue status |
| POST | `/api/events/:eventId/queue/claim` | Claim active slot |
| POST | `/api/events/:eventId/queue/heartbeat` | Renew active lease |
| POST | `/api/events/:eventId/queue/release` | Release active slot |
| POST | `/api/events/:eventId/bookings` | Example protected booking API |

## Important design notes

1. Queue order is assigned by an atomic Redis `INCR`, not by client timestamps.
2. Admission uses one Lua script to calculate free capacity and move queue entries atomically.
3. Queue, admitted, and active keys use a Redis Cluster hash tag (`{eventId}`) so all keys for one event share a hash slot.
4. Active sessions are leases. A client must heartbeat to retain a slot. The lease duration must exceed normal booking/payment latency and be renewed while work is legitimately in progress.
5. Admission JWTs are short-lived and are bound to the user and event. Claiming requires the same authenticated user.
6. For production, protect endpoints with real authentication, apply per-user/IP rate limits, use bot mitigation, and make booking/payment operations idempotent.
7. Redis Cluster scripts require all keys passed to a script to share a hash slot. The implementation follows that convention.
8. For multiple independent worker processes, the Lua script is atomic and capacity-safe. It does not require a distributed lock.

## Configuration

See `.env.example`. The admission worker periodically admits users up to `ADMISSION_CAPACITY`, counting both admitted and active leases.

## Scaling notes

- Run multiple stateless API instances behind a load balancer.
- Run one or more admission workers; atomic Lua prevents over-admission.
- Use Redis Cluster with a suitable memory policy and persistence/replication configuration.
- Monitor queue length, admission rate, active leases, Redis latency, and booking conversion.
- Estimate waiting time from measured throughput, not a hard-coded queue position formula.
- Do not expire a lease while a payment/booking transaction is in a critical section. Use explicit workflow state and reconciliation.
