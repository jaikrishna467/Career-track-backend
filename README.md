# CareerTrack — Job Portal Backend API

Complete RESTful backend for **CareerTrack**, a MERN stack Job Portal application that connects **organisations** (employers/recruiters) with **jobseekers** (candidates).

Built with **Node.js**, **Express.js**, **MongoDB Atlas (Mongoose)**, **JWT**, **bcryptjs**, **express-validator**, **dotenv**, and **cors** using a clean **MVC architecture**.

---

## Table of Contents

- [Project Description & Features](#project-description--features)
- [Technologies Used](#technologies-used)
- [Application Architecture](#application-architecture)
- [Installation & Execution Instructions](#installation--execution-instructions)
- [Environment Variables](#environment-variables)
- [Screenshots & Demonstration](#screenshots--demonstration)
- [Testing](#testing)
- [Known Limitations & Future Improvements](#known-limitations--future-improvements)
- [Code0 Usage Experience](#code0-usage-experience)
- [Database Models](#database-models)
- [API Documentation](#api-documentation)
- [Error Response Format](#error-response-format)
- [Security Features](#security-features)
- [Technical Interview Guide](#technical-interview-guide)

---

## Project Description & Features

**CareerTrack** is a role-based backend API powering a recruitment platform where organisations publish and manage job vacancies and jobseekers discover, filter, apply for, and track applications.

### Authentication & Authorization
- Separate registration and login flows for **`organisation`** and **`jobseeker`** roles.
- Secure password hashing with `bcryptjs` (never stored or returned in plain text).
- Stateless JWT authentication via `Authorization: Bearer <token>`.
- Role-based access control (RBAC) preventing jobseekers from calling organisation endpoints and vice versa.
- Resource ownership enforcement so organisations can only manage their own jobs/applicants and jobseekers can only view their own applications.

### Organisation Features
- Create job vacancies with full metadata (title, company, description, requirements, skills, location, salary, employment type, experience, deadline).
- View all own posted jobs with live `applicantCount` computed in one MongoDB aggregation query.
- Update own job postings (including toggling `isActive`).
- Delete own job postings (with cascading cleanup of associated applications).
- View applicants per job or across all posted jobs (filterable by `?status=`).
- Update application statuses: `Applied` → `Shortlisted` → `Interview` → `Selected` / `Rejected`.

### Jobseeker Features
- Browse all active job postings with pagination (`page`, `limit`).
- Search jobs by title or company name (case-insensitive partial match).
- Filter jobs by `location` and `employmentType`.
- View full details of any active job.
- Apply for jobs with optional `resumeUrl` and `coverLetter`.
- Duplicate application prevention enforced both in the controller and at the database level via a unique compound index.
- View and track status of submitted applications.

---

## Technologies Used

| Category | Technology | Purpose |
|---|---|---|
| Runtime | **Node.js** (v18+, tested on v26.13.0) | Server-side JavaScript runtime |
| Framework | **Express.js** (v4) | REST API routing & middleware pipeline |
| Database | **MongoDB Atlas** | Cloud NoSQL document database |
| ODM | **Mongoose** (v9) | Schema definitions, hooks, validation & population |
| Authentication | **jsonwebtoken (JWT)** | Signed Bearer tokens carrying `id` & `role` |
| Password Security | **bcryptjs** | Salted password hashing (10 rounds) |
| Input Validation | **express-validator** | Request body, param, and query validation |
| Config & Security | **dotenv**, **cors** | Environment variables & React frontend CORS allowlist |
| Testing | **node:test**, **node:assert**, **mongodb-memory-server** | End-to-end HTTP + real MongoDB integration tests |
| Dev Tooling | **nodemon** | Auto-restart during local development |

---

## Application Architecture

The backend follows a clean **MVC (Model–View–Controller)** pattern (with JSON responses serving as the View layer for the React frontend):

```mermaid
flowchart LR
  Client["React Frontend / Postman"] --> Express["Express App (server.js)"]
  Express --> CORS["CORS & Body Parser (10kb limit)"]
  CORS --> Routes["Routes (/api/auth, /api/jobs, /api/applications)"]
  Routes --> AuthMW["Auth Middleware (protect & authorize)"]
  AuthMW --> ValMW["Validation Middleware (express-validator)"]
  ValMW --> Controllers["Controllers (Business Logic)"]
  Controllers --> Models["Mongoose Models (User, Job, Application)"]
  Models --> DB["MongoDB Atlas"]
  Controllers --> ErrMW["Centralized Error Handler"]
```

### Folder Structure

```text
Career-track-backend/
├── config/
│   └── db.js                   # MongoDB Atlas connection via MONGODB_URI
├── models/
│   ├── User.js                 # User schema (organisation & jobseeker) + bcrypt hooks
│   ├── Job.js                  # Job posting schema + indexes
│   └── Application.js          # Application schema + unique duplicate-prevention index
├── controllers/
│   ├── authController.js       # Register, login, getMe logic
│   ├── jobController.js        # Org CRUD + Jobseeker browse/search/filter/details
│   └── applicationController.js# Apply, track, view applicants, update status
├── routes/
│   ├── authRoutes.js           # /api/auth endpoints
│   ├── jobRoutes.js            # /api/jobs endpoints
│   └── applicationRoutes.js    # /api/applications endpoints
├── middleware/
│   ├── authMiddleware.js       # JWT verification (`protect`) & RBAC (`authorize`)
│   ├── validateMiddleware.js   # Formats express-validator errors into 400 JSON
│   └── errorMiddleware.js      # 404 handler & centralized error handler
├── utils/
│   ├── appError.js             # Custom AppError class with HTTP status codes
│   ├── asyncHandler.js         # Catches async errors and forwards to Express
│   ├── escapeRegex.js          # Prevents regex injection in search queries
│   ├── generateToken.js        # Signs JWT with user id and role
│   └── validators.js           # express-validator rules & shared enums
├── tests/
│   └── api.test.js             # End-to-end integration tests (real HTTP + MongoDB)
├── .env.example                # Template for environment variables
├── .gitignore                  # Excludes .env and node_modules/
├── package.json
├── README.md
└── server.js                   # Express app setup, CORS, routes, startup
```

---

## Installation & Execution Instructions

### Prerequisites
- **Node.js** v18+ and **npm** v9+
- A **MongoDB Atlas** cluster (or a running local MongoDB server)

### 1. Clone the Repository & Install Dependencies
```bash
git clone https://github.com/jaikrishna467/Career-track-backend.git
cd Career-track-backend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Generate a strong `JWT_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Edit `.env` and fill in your real **MongoDB Atlas** connection string (from **Atlas → Connect → Drivers → Node.js**):
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/careertrack?retryWrites=true&w=majority
JWT_SECRET=<your-generated-64-char-hex-secret>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173,http://localhost:3000
```

> **Note:** URL-encode special characters in your Atlas password (e.g., `@` → `%40`, `#` → `%23`) and whitelist your IP address under **Network Access** in MongoDB Atlas.

### 3. Run the Server
```bash
# Development mode (auto-restarts on JS/JSON changes via nodemon)
npm run dev

# Production mode
npm start
```

Verify the server is live by opening `http://localhost:5000/api/health`.

---

## Environment Variables

| Variable | Description | Example |
|---|---|---|
| `NODE_ENV` | Runtime mode (`development` or `production`) | `development` |
| `PORT` | Port the HTTP server listens on | `5000` |
| `MONGODB_URI` | MongoDB Atlas connection string | `mongodb+srv://user:pass@cluster.mongodb.net/careertrack?retryWrites=true&w=majority` |
| `JWT_SECRET` | Secret key used to sign/verify JWT tokens | 64-char hex string |
| `JWT_EXPIRES_IN` | Token expiration window | `7d` |
| `CLIENT_URL` | Allowed React frontend origin(s), comma-separated | `http://localhost:5173,http://localhost:3000` |

---

## Screenshots & Demonstration

> **TODO (before final submission):** Add screenshots of your working app / Postman API calls and a short screen recording or live demo link below.

- **Live Backend URL (if deployed):** `[TODO: Add link or remove]`
- **Live Frontend URL (if deployed):** `[TODO: Add link or remove]`
- **Demo Video / Loom Link:** `[TODO: Add short walkthrough link]`

| Screen / Flow | Preview |
|---|---|
| Health Check (`GET /api/health`) | `[TODO: Add screenshot]` |
| Organisation Registration & Job Creation | `[TODO: Add screenshot]` |
| Jobseeker Browse, Search & Apply | `[TODO: Add screenshot]` |
| Applicant Status Update & Tracking | `[TODO: Add screenshot]` |

---

## Testing

The integration test suite in [tests/api.test.js](tests/api.test.js) uses Node's built-in test runner (`node:test`) and executes **19 real HTTP requests against a real MongoDB instance** (no mocked database or fake responses):

```bash
npm test
```

- Uses `mongodb-memory-server` by default so your Atlas database is never polluted.
- To run against a real MongoDB test database instead, set `TEST_MONGODB_URI` before running `npm test`.

### Test Coverage (19/19 Passing)
- Health check & DB connection status
- Organisation registration & verification that password is stored as a bcrypt hash
- Jobseeker registration with `phone` and `skills`
- Conditional registration validation (`400`) & duplicate email rejection (`409`)
- Organisation & jobseeker login (`200`) and invalid login generic error (`401`)
- Missing/invalid JWT handling (`401`)
- Job creation (`201`) & invalid deadline / employment type rejection (`400`)
- RBAC (`403`) blocking jobseekers from org APIs and vice versa
- Cross-organisation ownership protection (`403`) on update, delete, applicants, and status updates
- Search by title & company, filter by location & employment type, and job details
- Job application (`201`) and duplicate application prevention (`409`)
- Applicant count aggregation and applicant listing with `?status=` filter
- Application status updates (`Shortlisted`, `Interview`, `Selected`, invalid status `400`, wrong org `403`)
- Job update, deactivation, and deletion with cascading application cleanup
- Invalid MongoDB ObjectId (`400`) and unknown route (`404`)

---

## Known Limitations & Future Improvements

- **Resume storage:** Resumes are currently stored as external `http`/`https` URLs (`resumeUrl`) rather than direct file uploads (future: add `multer` + Cloudinary/S3 upload).
- **Unauthenticated browsing:** `GET /api/jobs` and `GET /api/jobs/:id` require a `jobseeker` JWT to strictly enforce role separation; a public read-only landing feed can be added as a separate route if needed.
- **No email notifications or password reset:** Adding email verification, forgot-password tokens, and status-change emails (e.g., Nodemailer) is a planned next step.
- **No rate limiting or refresh tokens:** Adding `express-rate-limit` on `/api/auth/*`, `helmet` security headers, and short-lived access tokens with refresh token rotation would harden production deployment.
- **Non-atomic cascade delete:** `deleteJob` runs `Application.deleteMany` and `job.deleteOne` sequentially; wrapping both in a MongoDB multi-document transaction would guarantee strict atomicity on Atlas replica sets.
- **No application status transition state machine:** Organisations can currently move an application directly between any of the 5 allowed statuses (e.g., `Rejected` → `Shortlisted`).
- **Automated CI pipeline:** Running `npm test` on GitHub Actions on every push/PR has not been configured yet.

---

## Code0 Usage Experience

I used the **CodeZero (Code0)** VS Code extension (connected via GitHub Copilot CLI) across both `career-track-backend` and `career-track-frontend` for the following development activities:

1. **Code Graph Visualization** — Connected both repositories in CodeZero's **Graph** view to inspect cross-repo architecture (19 nodes and 50 edges), verifying the inferred service call linking frontend `services` to backend `routes`, `middleware`, `controllers`, `models`, and `config`.
2. **Functions Flow Tracing** — Used the **Functions** tab to trace frontend page-to-component and service dependencies (`OrgDashboardPage.jsx`, `SeekerDashboardPage.jsx`, `SeekerJobDetailsPage.jsx`, `SignupPage.jsx`, `AuthContext.jsx`, and `endpoints.js`) and confirm Express feature boundaries.
3. **Tasks & Planning Mode** — Generated and reviewed a structured Stage 2 implementation plan (*Harden MongoDB startup and readiness*) in **Tasks** before approving code edits, keeping `.env` protection and existing setup intact.
4. **Chat Agent Implementation** — Used the **Code-Zero Chat** agent to harden MongoDB connection failure handling (avoiding credential leaks), tie HTTP startup to DB readiness, and ensure `GET /api/health` returns `503 Service Unavailable` when the database is disconnected.
5. **Git Tree Workflow** — Used **Git Tree** to inspect commit history, branches, staged/unstaged changes, and plan branches (`code0/...`) before committing and pushing updates to GitHub.

I reviewed the generated plans and diffs before approval, verified the backend with `npm test` and health-check requests, and ensured `.env` and `node_modules/` remained excluded from Git.

---

## Database Models

### User (`models/User.js`)
| Field | Type | Notes |
|---|---|---|
| `name` | String | Required, 2–100 chars |
| `email` | String | Required, unique, lowercase |
| `password` | String | Required, min 6 chars, hashed with bcryptjs, `select: false` |
| `role` | String | Required, `'organisation'` or `'jobseeker'` |
| `organisationName` | String | Required when `role === 'organisation'` |
| `industry` | String | Required when `role === 'organisation'` |
| `phone` | String | Required when `role === 'jobseeker'` |
| `skills` | `[String]` | Required (via validator) when `role === 'jobseeker'` |
| `createdAt` / `updatedAt` | Date | Automatic Mongoose timestamps |

### Job (`models/Job.js`)
| Field | Type | Notes |
|---|---|---|
| `organisation` | ObjectId | Ref `User`, required (always set from `req.user._id`) |
| `title` | String | Required, max 120 chars |
| `companyName` | String | Required, max 120 chars |
| `description` | String | Required, 10–5000 chars |
| `requirements` | `[String]` | Required, non-empty array |
| `skills` | `[String]` | Required, non-empty array |
| `location` | String | Required |
| `salary` | String | Required (e.g., `"8-12 LPA"`, `"$90,000"`) |
| `employmentType` | String | Enum: `Full-time`, `Part-time`, `Contract`, `Internship`, `Remote`, `Hybrid` |
| `experience` | String | Required (e.g., `"1-3 years"`) |
| `deadline` | Date | Required (must be in the future on create/update) |
| `isActive` | Boolean | Default `true` |
| `createdAt` / `updatedAt` | Date | Automatic Mongoose timestamps |

### Application (`models/Application.js`)
| Field | Type | Notes |
|---|---|---|
| `job` | ObjectId | Ref `Job`, required |
| `jobseeker` | ObjectId | Ref `User`, required |
| `organisation` | ObjectId | Ref `User`, required (derived from job document) |
| `resumeUrl` | String | Optional, valid `http`/`https` URL |
| `coverLetter` | String | Optional, max 2000 chars |
| `status` | String | Enum: `Applied`, `Shortlisted`, `Interview`, `Selected`, `Rejected` (default `Applied`) |
| `createdAt` / `updatedAt` | Date | Automatic Mongoose timestamps |

Unique compound index: `{ job: 1, jobseeker: 1 }` with `{ unique: true }` prevents duplicate applications even under concurrent requests.

---

## API Documentation

Base URL: `http://localhost:5000`

Protected routes require header:
```http
Authorization: Bearer <your_jwt_token>
```

### Health Check

#### `GET /api/health`
- **Auth:** Public
- **Response (`200`):**
```json
{
  "success": true,
  "message": "CareerTrack API is running",
  "environment": "development",
  "database": "connected",
  "timestamp": "2026-12-21T08:45:00.000Z"
}
```

### Authentication (`/api/auth`)

#### `POST /api/auth/register`
- **Auth:** Public
- **Request Body (Organisation):**
```json
{
  "name": "Alice HR",
  "email": "alice@techcorp.com",
  "password": "Password123!",
  "role": "organisation",
  "organisationName": "TechCorp Solutions",
  "industry": "Software"
}
```
- **Request Body (Jobseeker):**
```json
{
  "name": "Ravi Kumar",
  "email": "ravi.dev@example.com",
  "password": "StrongPassword1!",
  "role": "jobseeker",
  "phone": "+91 9876543210",
  "skills": ["Node.js", "Express", "MongoDB", "React"]
}
```
- **Success (`201`):** `{ "success": true, "message": "User registered successfully", "token": "<jwt>", "user": { ... } }`
- **Errors:** `400` validation error, `409` duplicate email

#### `POST /api/auth/login`
- **Auth:** Public
- **Request Body:** `{ "email": "alice@techcorp.com", "password": "Password123!" }`
- **Success (`200`):** `{ "success": true, "message": "Login successful", "token": "<jwt>", "user": { ... } }`
- **Errors:** `400` validation error, `401` `"Invalid email or password."`

#### `GET /api/auth/me`
- **Auth:** Required (`organisation` or `jobseeker`)
- **Success (`200`):** `{ "success": true, "user": { ... } }`
- **Errors:** `401` missing/invalid/expired token

### Jobs (`/api/jobs`)

#### `POST /api/jobs`
- **Auth:** Required | **Role:** `organisation`
- **Request Body:**
```json
{
  "title": "Backend Developer (Node.js)",
  "companyName": "TechCorp Solutions",
  "description": "Build and maintain scalable REST APIs using Node.js, Express, and MongoDB.",
  "requirements": ["Strong understanding of REST APIs", "Experience with MongoDB"],
  "skills": ["Node.js", "Express", "MongoDB", "JWT"],
  "location": "Bengaluru, India",
  "salary": "8-12 LPA",
  "employmentType": "Full-time",
  "experience": "1-3 years",
  "deadline": "2027-06-30"
}
```
- **Success (`201`):** `{ "success": true, "message": "Job posting created successfully", "data": { ...job } }`
- **Errors:** `400`, `401`, `403`

#### `GET /api/jobs/organisation/me`
- **Auth:** Required | **Role:** `organisation`
- **Success (`200`):** `{ "success": true, "count": 1, "data": [ { ...job, "applicantCount": 3 } ] }`
- **Errors:** `401`, `403`

#### `PUT /api/jobs/:id`
- **Auth:** Required | **Role:** `organisation` (owner)
- **Request Body:** Any subset of job fields plus optional `isActive` (boolean).
- **Success (`200`):** `{ "success": true, "message": "Job posting updated successfully", "data": { ...job } }`
- **Errors:** `400`, `401`, `403`, `404`

#### `DELETE /api/jobs/:id`
- **Auth:** Required | **Role:** `organisation` (owner)
- **Success (`200`):** `{ "success": true, "message": "Job posting and associated applications deleted successfully" }`
- **Errors:** `400`, `401`, `403`, `404`

#### `GET /api/jobs`
- **Auth:** Required | **Role:** `jobseeker`
- **Query Params (optional):** `search`, `location`, `employmentType`, `page` (default `1`), `limit` (default `10`, max `50`)
- **Success (`200`):** `{ "success": true, "count": 1, "total": 1, "page": 1, "totalPages": 1, "data": [ ...jobs ] }`
- **Errors:** `400`, `401`, `403`

#### `GET /api/jobs/:id`
- **Auth:** Required | **Role:** `jobseeker`
- **Success (`200`):** `{ "success": true, "data": { ...job } }`
- **Errors:** `400`, `401`, `403`, `404`

### Applications (`/api/applications`)

#### `POST /api/applications/:jobId`
- **Auth:** Required | **Role:** `jobseeker`
- **Request Body (both optional):** `{ "resumeUrl": "https://example.com/resume.pdf", "coverLetter": "..." }`
- **Success (`201`):** `{ "success": true, "message": "Application submitted successfully", "data": { ...application } }`
- **Errors:** `400`, `401`, `403`, `404`, `409` duplicate application

#### `GET /api/applications/me`
- **Auth:** Required | **Role:** `jobseeker`
- **Success (`200`):** `{ "success": true, "count": 1, "data": [ ...applications ] }`

#### `GET /api/applications/me/:id`
- **Auth:** Required | **Role:** `jobseeker` (owner)
- **Success (`200`):** `{ "success": true, "data": { ...application } }`
- **Errors:** `400`, `401`, `403`, `404`

#### `GET /api/applications/job/:jobId`
- **Auth:** Required | **Role:** `organisation` (owner)
- **Success (`200`):** `{ "success": true, "job": { ... }, "count": 1, "data": [ ...applications ] }`

#### `GET /api/applications/organisation`
- **Auth:** Required | **Role:** `organisation`
- **Query Params (optional):** `status` (`Applied`, `Shortlisted`, `Interview`, `Selected`, `Rejected`)
- **Success (`200`):** `{ "success": true, "count": 1, "data": [ ...applications ] }`

#### `PATCH /api/applications/:applicationId/status`
- **Auth:** Required | **Role:** `organisation` (owner)
- **Request Body:** `{ "status": "Shortlisted" }`
- **Success (`200`):** `{ "success": true, "message": "Application status updated to \"Shortlisted\"", "data": { ...application } }`
- **Errors:** `400`, `401`, `403`, `404`

---

## Error Response Format

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "message": "Please provide a valid email address" }
  ]
}
```

| Status | Meaning |
|---|---|
| `400` | Validation error, invalid ObjectId, inactive/expired job, or malformed JSON |
| `401` | Missing/invalid/expired JWT or invalid login credentials |
| `403` | Wrong role or attempting to access another user's resource |
| `404` | Resource or route does not exist |
| `409` | Conflict — duplicate email or duplicate job application |
| `500` | Unexpected server error (stack trace hidden outside `development`) |

---

## Security Features

- **Password hashing:** `bcryptjs` (10 salt rounds) inside Mongoose `pre('save')` hook.
- **Password hiding:** `select: false` plus `toJSON` transform removing `password` and `__v`.
- **User enumeration protection:** Login returns `"Invalid email or password."` for both unknown email and wrong password.
- **JWT auth + DB check:** `protect` verifies token signature/expiry and confirms the user still exists in MongoDB.
- **RBAC + ownership checks:** Role middleware blocks cross-role calls (`403`) and controllers verify resource ownership (`403`).
- **Mass-assignment protection:** Controllers whitelist allowed fields instead of spreading `req.body`.
- **Regex injection protection:** Search input is escaped via `escapeRegex` before constructing `RegExp`.
- **CORS allowlist & payload limits:** Configured via `CLIENT_URL`, `express.json({ limit: '10kb' })`, and `app.disable('x-powered-by')`.

---

## Technical Interview Guide

1. **Why MVC?** Separating `routes`, `controllers`, `models`, and `middleware` keeps each file focused, testable, and easy to explain.
2. **Why both app-level duplicate check AND a unique index on `{ job: 1, jobseeker: 1 }`?** `findOne()` gives a friendly error message, while the unique compound index stops race conditions under concurrent requests (error code `11000` → `409 Conflict`).
3. **Authentication vs. Authorization vs. Ownership?** `protect` verifies identity (`401`), `authorize()` checks role (`403`), and controller checks ensure Organisation A cannot access Organisation B's resources (`403`).
4. **Why `select: false` on `password`?** Prevents accidental leakage in queries or `.populate()`; only `login` explicitly opts in with `.select('+password')`.
5. **Why `asyncHandler` + centralized `errorHandler`?** Eliminates repeated `try/catch` blocks and keeps error responses uniform.
6. **Why `$group` aggregation for `applicantCount`?** Avoids the N+1 query problem by fetching counts for all jobs in one database query.
7. **Why escaped regex search instead of `$text`?** Supports intuitive partial matching (e.g., `"dev"` matching `"Developer"`) while preventing regex injection/ReDoS.
