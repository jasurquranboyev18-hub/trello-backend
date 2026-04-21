# 🗂️ Trello-like Project Management Backend

A production-ready NestJS backend for a Trello-like project management system, built with Clean Architecture, DDD principles, and SOLID design.

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20+ |
| Framework | NestJS 10 |
| Database | PostgreSQL 15+ |
| ORM | Prisma 5 |
| Auth | JWT (access + refresh tokens) |
| Password | bcrypt |
| Validation | class-validator + class-transformer |
| Security | Helmet + @nestjs/throttler |

---

## 📁 Project Structure

```
src/
├── main.ts                         # Bootstrap (Helmet, ValidationPipe, versioning)
├── app.module.ts                   # Root module
├── config/
│   ├── app.config.ts               # App-level config
│   └── jwt.config.ts               # JWT secrets & expiry
├── database/
│   ├── database.module.ts          # Global Prisma module
│   └── prisma.service.ts           # PrismaClient wrapper
├── common/
│   ├── decorators/
│   │   ├── current-user.decorator.ts
│   │   ├── public.decorator.ts
│   │   └── roles.decorator.ts
│   ├── dto/
│   │   └── pagination.dto.ts       # Reusable pagination + paginate() helper
│   ├── filters/
│   │   └── global-exception.filter.ts
│   ├── guards/
│   │   ├── jwt-auth.guard.ts       # Global JWT guard
│   │   └── roles.guard.ts          # RBAC guard
│   └── interceptors/
│       └── transform.interceptor.ts # Wraps all responses in { success, data }
└── modules/
    ├── auth/
    │   ├── dto/auth.dto.ts
    │   ├── guards/jwt-refresh.guard.ts
    │   ├── interfaces/jwt-payload.interface.ts
    │   ├── strategies/
    │   │   ├── jwt-access.strategy.ts
    │   │   └── jwt-refresh.strategy.ts
    │   ├── auth.controller.ts
    │   ├── auth.service.ts
    │   └── auth.module.ts
    ├── users/
    │   ├── dto/user.dto.ts
    │   ├── users.controller.ts
    │   ├── users.service.ts
    │   └── users.module.ts
    ├── boards/
    │   ├── dto/board.dto.ts
    │   ├── boards.controller.ts
    │   ├── boards.service.ts
    │   └── boards.module.ts
    ├── lists/
    │   ├── dto/list.dto.ts
    │   ├── lists.controller.ts
    │   ├── lists.service.ts
    │   └── lists.module.ts
    ├── cards/
    │   ├── dto/card.dto.ts
    │   ├── cards.controller.ts
    │   ├── cards.service.ts
    │   └── cards.module.ts
    └── activity/
        ├── activity.service.ts
        └── activity.module.ts
```

---

## 🚀 Quick Start

### 1. Prerequisites

- Node.js 20+
- PostgreSQL 15+
- npm or yarn

### 2. Clone & install

```bash
git clone <repo-url>
cd trello-backend
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
NODE_ENV=development
PORT=3000

DATABASE_URL="postgresql://postgres:password@localhost:5432/trello_db?schema=public"

JWT_ACCESS_SECRET=your-super-secret-access-key-min-32-chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_SECRET=your-super-secret-refresh-key-min-32-chars
JWT_REFRESH_EXPIRES_IN=7d

BCRYPT_SALT_ROUNDS=12

THROTTLE_TTL=60
THROTTLE_LIMIT=100
```

### 4. Set up the database

```bash
# Create and apply migrations
npx prisma migrate dev --name init

# Generate Prisma client
npx prisma generate

# (Optional) Seed with sample data
npm run prisma:seed
```

### 5. Run the server

```bash
# Development (hot reload)
npm run start:dev

# Production
npm run build
npm run start:prod
```

The API will be available at: **http://localhost:3000/api/v1**

---

## 🔐 Authentication

All routes are protected by JWT by default. Public routes use the `@Public()` decorator.

### Token flow

```
POST /auth/register  →  { accessToken, refreshToken, expiresIn }
POST /auth/login     →  { accessToken, refreshToken, expiresIn }
POST /auth/refresh   →  { accessToken, refreshToken, expiresIn }  (token rotation)
POST /auth/logout    →  204 No Content  (revokes refresh token)
```

Include the access token in every request:
```
Authorization: Bearer <accessToken>
```

---

## 📡 API Reference

### Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/auth/register` | ❌ | Register (email + password) |
| POST | `/api/v1/auth/login` | ❌ | Login |
| POST | `/api/v1/auth/logout` | ✅ | Revoke refresh token |
| POST | `/api/v1/auth/refresh` | ❌ | Rotate tokens |

### Users

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/users/me` | ✅ | Get own profile |
| PATCH | `/api/v1/users/me` | ✅ | Update own profile |
| GET | `/api/v1/users` | 🔑 ADMIN | List all users |
| GET | `/api/v1/users/:id` | 🔑 ADMIN | Get user by ID |

### Boards

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/boards` | ✅ | Create board |
| GET | `/api/v1/boards` | ✅ | List boards (paginated, filterable) |
| GET | `/api/v1/boards/:id` | ✅ | Get board with lists + cards |
| PATCH | `/api/v1/boards/:id` | ✅ | Update board |
| DELETE | `/api/v1/boards/:id` | ✅ | Delete board |
| GET | `/api/v1/boards/:id/activity` | ✅ | Board activity log |

### Lists

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/lists` | ✅ | Create list |
| GET | `/api/v1/lists?boardId=uuid` | ✅ | Get lists for board |
| PATCH | `/api/v1/lists/:id` | ✅ | Update list |
| PATCH | `/api/v1/lists/:id/move` | ✅ | Reorder (drag-and-drop) |
| DELETE | `/api/v1/lists/:id` | ✅ | Delete list |

### Cards

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/cards` | ✅ | Create card |
| GET | `/api/v1/cards?listId=uuid` | ✅ | Get cards for list (filterable) |
| GET | `/api/v1/cards/:id` | ✅ | Get single card |
| PATCH | `/api/v1/cards/:id` | ✅ | Update card |
| PATCH | `/api/v1/cards/:id/move` | ✅ | Move card to list / reorder |
| DELETE | `/api/v1/cards/:id` | ✅ | Delete card |
| POST | `/api/v1/cards/:id/assign` | ✅ | Assign user to card |
| DELETE | `/api/v1/cards/:id/assign/:userId` | ✅ | Remove assignee |
| GET | `/api/v1/cards/:id/activity` | ✅ | Card activity log |

---

## 🎯 Drag-and-Drop Position Strategy

Positions are **floating-point numbers** stored on lists and cards. This avoids shifting all siblings on every reorder.

**How the client should calculate positions:**

```
Move between item A (pos=1000) and item B (pos=2000):
  newPosition = (1000 + 2000) / 2 = 1500

Move to the top (before first item, pos=1000):
  newPosition = 1000 / 2 = 500

Move to the bottom (after last item, pos=3000):
  newPosition = 3000 + 1000 = 4000
```

The server **automatically rebalances** positions (resetting to 1000, 2000, 3000…) whenever two positions get closer than 1.0.

---

## 📊 Database Schema

```
User ──────┬──< Board ──────┬──< List ──────< Card
           │                │                  │
           │                └──< ActivityLog   └──< CardAssignee
           │                                         │
           └─────────────────────────────────────────┘ (User)
RefreshToken (belongs to User)
```

---

## 🛡️ Security Features

- **JWT access tokens** — short-lived (15m), stateless
- **JWT refresh tokens** — long-lived (7d), stored in DB, rotated on use
- **bcrypt** — configurable salt rounds (default: 12)
- **Helmet** — sets secure HTTP headers
- **Rate limiting** — global (100 req/min), tighter on auth endpoints (5–10 req/min)
- **RBAC** — `@Roles(Role.ADMIN)` decorator + `RolesGuard`
- **Ownership checks** — every board/list/card access validates the requesting user owns the board
- **Input validation** — `class-validator` with `whitelist: true` (strips unknown fields)
- **Prisma error mapping** — P2002 → 409 Conflict, P2025 → 404 Not Found

---

## 📦 Response Format

All responses are wrapped by `TransformInterceptor`:

```json
{
  "success": true,
  "data": { ... },
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

Errors follow a consistent shape from `GlobalExceptionFilter`:

```json
{
  "success": false,
  "statusCode": 404,
  "error": "Not Found",
  "message": "Board not found",
  "path": "/api/v1/boards/unknown-id",
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

---

## 🔧 Environment Variables

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | Environment |
| `PORT` | `3000` | HTTP port |
| `DATABASE_URL` | — | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | — | Access token signing key |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access token TTL |
| `JWT_REFRESH_SECRET` | — | Refresh token signing key |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token TTL |
| `BCRYPT_SALT_ROUNDS` | `12` | bcrypt cost factor |

---

## 🧪 Sample Requests (cURL)

```bash
# Register
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"jane@example.com","password":"Secret@123","firstName":"Jane"}'

# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"jane@example.com","password":"Secret@123"}'

# Create board (replace TOKEN)
curl -X POST http://localhost:3000/api/v1/boards \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"My Sprint Board","color":"#0079BF"}'

# Create list
curl -X POST http://localhost:3000/api/v1/lists \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"To Do","boardId":"BOARD_ID"}'

# Create card
curl -X POST http://localhost:3000/api/v1/cards \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Build login page","listId":"LIST_ID","dueDate":"2025-12-31T00:00:00Z"}'

# Move card to another list
curl -X PATCH http://localhost:3000/api/v1/cards/CARD_ID/move \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"listId":"TARGET_LIST_ID","position":1500}'

# Get board activity log
curl http://localhost:3000/api/v1/boards/BOARD_ID/activity?page=1&limit=10 \
  -H "Authorization: Bearer TOKEN"
```

---

## 📈 Scaling Considerations

- Add Redis for refresh token blacklisting (instead of DB lookups)
- Add WebSocket gateway for real-time board updates
- Extract activity logging into a queue (Bull + Redis) for async processing
- Add board membership/sharing model for multi-user boards
- Add file upload support (card attachments) via S3
