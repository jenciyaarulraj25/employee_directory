# Employee Directory

An app to manage employees, built with React, FastAPI, SQLAlchemy and SQLite.
I added JWT login with two roles: admin and user.

## Run the backend
```
python -m venv venv
venv\Scripts\activate
pip install "fastapi[standard]" sqlalchemy pyjwt "pwdlib[argon2]" python-multipart python-dotenv
cd Backend
```
Copy `.env.example` to `.env` and put your own secret key in `SECRET_KEY`.
```
python create_admin.py
python -m uvicorn main:app --reload
```
API docs: http://127.0.0.1:8000/docs

## Run the frontend
Open a second terminal:
```
cd Frontend
npm install
npm run dev
```
Open http://localhost:5173

## Roles
Everyone who is logged in can see the employees. Only the admin can add, edit and delete.

## Questions

### 1. What happens from clicking Login to seeing the list?
When I click Login, my email and password go to the backend. The backend checks
them and gives a token. React saves the token and sends it with the next request.
The backend checks the token, sends the employee data, and I see the list.

### 2. Why do we hash passwords instead of encrypting them?
An encrypted password can be opened again with a key. A hashed password cannot be
turned back. So even if someone gets the database, they cannot read the passwords.

### 3. Can someone read the data inside a JWT? Can they change it?
Yes, they can read it, so I don't keep secret things in it. They cannot change it,
because the signature will not match and the backend rejects it.

### 4. What is the difference between 401 and 403?
401 means "I don't know who you are. Please log in."
403 means "I know who you are, but you are not allowed to do this."

### 5. After logout, does the old token still work? Why?
Yes, it works until it expires. Logout only deletes the token in my browser.
The server does not remember which tokens were logged out.