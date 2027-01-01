# Employee Directory (PeopleHub)

React + FastAPI + SQLAlchemy + SQLite. JWT login with admin and user roles.

## Backend
```
python -m venv venv
venv\Scripts\activate
pip install "fastapi[standard]" sqlalchemy pyjwt "pwdlib[argon2]" python-multipart python-dotenv pytest
cd Backend
```
Copy `.env.example` to `.env` and set your own `SECRET_KEY`.
```
python create_admin.py
python -m uvicorn main:app --reload
```
API docs: http://127.0.0.1:8000/docs

Run tests (inside `Backend`): `python -m pytest`

## Frontend
```
cd Frontend
npm install
npm run dev
```
Open http://localhost:5173

## Features
- Add, edit, delete employees (admin)
- Search, sorting and pagination
- Server logout
- Leave apply, cancel, approve and reject

## Structure
`routes` (requests), `services` (rules), `repositories` (queries),
`models` (tables), `schemas` (request and response shapes).

## Questions

### 1. Why do we separate routes, services and repositories?
Routes handle the request, services hold the rules and repositories run the
queries. It is easier to find, test and fix each part.

### 2. Why is pagination done in the database and not in React?
Only the rows for one page are read and sent, so it stays fast with many records.

### 3. How does the server know that a token was logged out?
Each token has a unique jti saved in the user_tokens table. Logout marks it as
revoked, and every request checks it.

### 4. Which rule was the hardest to implement, and how did you solve it?
Overlapping leave dates. A new request is blocked if a PENDING or APPROVED leave
starts on or before the new end date and ends on or after the new start date.
## Task 5: Redis cache and email job

Install: `python -m pip install celery redis aiosmtpd`

Add to `Backend/.env`:
```
REDIS_URL=redis://default:password@host:port
SMTP_HOST=localhost
SMTP_PORT=8025
MAIL_FROM=noreply@peoplehub.test
```
Get the Redis URL from a free Redis Cloud database.

Start the worker (inside `Backend`):
```
python -m celery -A tasks worker --pool=solo --loglevel=info
```
Start the mail server:
```
python -m aiosmtpd -n -l localhost:8025
```
Install all packages: `pip install -r requirements.txt`
