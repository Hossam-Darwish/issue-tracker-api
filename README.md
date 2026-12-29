# Issue Tracker API

A REST API for managing projects and issues, built with Node.js, Express and PostgreSQL.
Includes JWT authentication, role-based permissions and automated tests.

## Features

- Register and login with bcrypt password hashing and JWT
- Issues CRUD with filtering (`status`, `priority`) and pagination, written in SQL
- Authorization: only the creator or a manager can edit an issue; only managers can delete
- Parameterized queries (protection against SQL injection)
- Central error-handling middleware
- Tests with Jest and Supertest
- Small React frontend: issues list with filters and pagination, login, create issue

## Tech stack

Node.js, Express, PostgreSQL (`pg`), bcrypt, jsonwebtoken, Jest, Supertest, React (Vite).

## Getting started

- Requirements: Node.js 20+ and PostgreSQL.
- The API will not start without `.env`. After copying it, set `JWT_SECRET` to any long random string.

```bash
git clone https://github.com/Hossam-Darwish/issue-tracker-api.git
cd issue-tracker-api
npm install
cp .env.example .env        # on Windows: copy .env.example .env
```

## Database setup

Create a PostgreSQL database named `issue_tracker` and run `schema.sql` in it.

- **With pgAdmin:** Create the database, open its Query Tool, paste the contents of `schema.sql`, and execute the script.
- **With the command line:**

```bash
createdb issue_tracker
psql -d issue_tracker -f schema.sql
```

## Environment variables

Edit `.env` with your database URL and a long random `JWT_SECRET`.

## Run the application

```bash
npm run dev     # start with auto-restart
npm test        # run the tests
```

The test suite requires the database created in the setup steps above.

## Frontend

A small React app (Vite) in the `frontend` folder.

```bash
cd frontend
npm install
npm run dev
```

It runs on http://localhost:5173 and expects the API on http://localhost:3000. The API allows this origin with the `cors` middleware.

## Trying it out

There are no project endpoints yet, so a project has to be created directly in the database. The API and the database must be running first.

**1. Register a user**

Send `POST http://localhost:3000/auth/register` (for example with Postman):

```json
{ "name": "Test", "email": "test@example.com", "password": "testtest123" }
```

New users get the role `developer`.

**2. Create a project**

Run this in the database. Use the id of the user you just registered (in a fresh database it is `1`; check with `SELECT id FROM users;`):

```sql
INSERT INTO projects (name, owner_id) VALUES ('Demo Project', 1);
```

**3. Log in and create an issue**

Open the frontend at http://localhost:5173, log in with the user from step 1, and create an issue with project id `1`.
Alternatively, send `POST /auth/login` to get a token, then `POST /issues` with the header `Authorization: Bearer <token>` and `"project_id": 1`.

**4. Try the manager role (optional)**

Only managers can delete issues. To test it, change the role in the database, then log in again to get a new token (the role is stored inside the token):

```sql
UPDATE users SET role = 'manager' WHERE email = 'test@example.com';
```

## API endpoints

| Method | Path             | Auth             | Description                                               |
| ------ | ---------------- | ---------------- | --------------------------------------------------------- |
| POST   | `/auth/register` | no               | Create an account                                         |
| POST   | `/auth/login`    | no               | Returns a JWT                                             |
| GET    | `/issues`        | no               | List issues. Query: `status`, `priority`, `page`, `limit` |
| GET    | `/issues/:id`    | no               | Get one issue                                             |
| POST   | `/issues`        | yes              | Create an issue                                           |
| PUT    | `/issues/:id`    | owner or manager | Update an issue                                           |
| DELETE | `/issues/:id`    | manager          | Delete an issue                                           |

Protected routes need the header `Authorization: Bearer <token>`.

## Design decisions

- Filtering and pagination happen in SQL, so only the needed rows leave the database.
- The owner check reads `created_by` from the database, never from the request body.
- `PUT` is a partial update (strictly PATCH behavior). It cannot set `assigned_to` back to null.
- The JWT is stored in localStorage for simplicity. An httpOnly cookie is safer against XSS, but needs CSRF protection.

## Possible improvements

- Docker setup, TypeScript, split into routes/controllers, a separate test database, comments endpoints.
- frontend: edit and delete, routing, tests.
