# Student Database Management System (EduPulse)

A full-stack web app for managing student records with login, built with Node.js, Express and MongoDB.

**Live demo:** https://student-database-management-system-crkf.onrender.com/

| Demo email | Demo password |
|---|---|
| `demo@edupulse.app` | `ViewOnly@2026` |

The demo account is view-only and shows made-up students. The free server sleeps when idle, so the first visit can take about a minute.

![Dashboard](docs/dashboard.png)

![Login page](docs/login.png)

## Features

- Email/password registration and login (bcrypt + JWT), optional Google sign-in
- Role-based access: **admins** manage records, the demo account only views sample records, other accounts see nothing
- Add, view, edit and delete students (full CRUD)
- 8 subject marks per student; total, average and ranking are calculated on the server
- Plain HTML/CSS/JavaScript frontend served by Express

## Setup

```bash
npm install
cp .env.example .env     # then fill in the values (see below)
npm start                # or: npm run dev   (auto-restarts on changes)
```

Open http://localhost:5000 - you land on the login page.

### `.env` values

| Variable | Required | Purpose |
|---|---|---|
| `MONGO_URI` | yes | MongoDB connection string (local or Atlas) |
| `JWT_SECRET` | yes | 32+ random characters; the server won't start without it |
| `PORT` | no | Defaults to 5000 |
| `ADMIN_EMAILS` | no | Comma-separated emails that are always admins |
| `GOOGLE_CLIENT_ID` | no | Turns on the Google sign-in button |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | no | Creates a view-only demo account with made-up students |

### Who is an admin?

The first account ever registered becomes an admin automatically, as does any email listed in `ADMIN_EMAILS`.
The demo account can view sample records only. Everyone else can sign in but sees a "not authorised" message.

## Grading

Average = total of entered marks / number of marks entered. Ranking by average:
70+ First Class, 60+ Second Class Upper, 50+ Second Class Lower, 40+ Third Class, otherwise Fail.
Change the thresholds in `utils/grading.js` (and the matching `rankingFor` in `public/script.js`).

## API

All `/api/students` routes need `Authorization: Bearer <token>`. Changes require an admin; the demo account can only list sample records.

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/google` | Google sign-in |
| GET | `/api/auth/me` | Current user |
| GET | `/api/students` | List students |
| POST | `/api/students` | Add a student |
| PUT | `/api/students/:id` | Update a student |
| DELETE | `/api/students/:id` | Delete a student |

## Project structure

```text
middleware/   authMiddleware.js (JWT + roles), rateLimit.js
models/       User.js, Student.js
public/       login.html, index.html, script.js, style.css
routes/       authRoutes.js, studentRoutes.js
utils/        grading.js, demo.js
docs/         screenshots
server.js     app entry point
```

## Author

Shamini S
