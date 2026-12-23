# Employee Directory

A small app to add, view, edit and delete employees.
Built with React, FastAPI, SQLAlchemy and SQLite.

## Run the backend
From the project folder:
```
python -m venv venv
venv\Scripts\activate
pip install "fastapi[standard]" sqlalchemy
cd Backend
python -m uvicorn main:app --reload
```
API docs: http://127.0.0.1:8000/docs

## Run the frontend
Open a second terminal in the project folder:
```
cd Frontend
npm install
npm run dev
```
Open http://localhost:5173

## Questions

### a) What happens from clicking Save to the row being stored in SQLite?
1. React takes the values from the form and sends them as JSON to FastAPI using fetch (POST /employees).
2. Pydantic checks the data. If something is wrong, it returns a 422 error.
3. FastAPI checks if the email already exists. If it does, it returns 409.
4. SQLAlchemy creates an Employee object, and commit() saves it as a row in app.db.
5. The backend returns 201, and React reloads the table.

### b) What is CORS and why was it needed?
CORS is a browser security rule. My frontend runs on port 5173 and my backend
runs on port 8000, so the browser treats them as different origins and blocks
the response. I added CORSMiddleware in FastAPI to allow http://localhost:5173.

### c) What is the difference between the Pydantic model and the SQLAlchemy model?
The Pydantic model (schemas.py) checks the data coming into and going out of
the API. The SQLAlchemy model (models.py) describes the table in the database
and is used to save and read rows.