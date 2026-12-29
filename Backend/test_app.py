import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import auth
import models
from database import Base, get_db
from main import app

# separate database only for tests
engine = create_engine("sqlite:///./test.db", connect_args={"check_same_thread": False})
TestSession = sessionmaker(bind=engine)


def override_get_db():
    db = TestSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    users = [("admin1", "admin"), ("admin2", "admin"), ("user1", "user"), ("user2", "user")]
    with TestSession() as db:
        for name, role in users:
            db.add(models.User(name=name, email=f"{name}@test.com", role=role,
                               hashed_password=auth.hash_password("password123")))
        db.commit()


def login(name, password="password123"):
    return client.post("/auth/login", data={"username": f"{name}@test.com", "password": password})


def headers(name):
    return {"Authorization": f"Bearer {login(name).json()['access_token']}"}


def apply(h, start="2027-01-10", end="2027-01-12"):
    body = {"start_date": start, "end_date": end, "reason": "Trip"}
    return client.post("/leaves", headers=h, json=body)


def test_login_success():
    assert login("user1").status_code == 200


def test_login_wrong_password():
    assert login("user1", "wrongpass1").status_code == 401


def test_no_token():
    assert client.get("/employees").status_code == 401


def test_logout_revokes_token():
    h = headers("user1")
    assert client.post("/auth/logout", headers=h).status_code == 200
    assert client.get("/auth/me", headers=h).status_code == 401


def test_user_cannot_add_employee():
    body = {"name": "A", "email": "a@test.com", "department": "IT", "joining_date": "2027-01-01"}
    assert client.post("/employees", headers=headers("user1"), json=body).status_code == 403


def test_end_before_start():
    assert apply(headers("user1"), "2027-01-12", "2027-01-10").status_code == 422


def test_overlap():
    h = headers("user1")
    assert apply(h).status_code == 201
    assert apply(h, "2027-01-12", "2027-01-15").status_code == 409


def test_admin_review_rules():
    own = headers("admin1")
    url = f"/leaves/{apply(own).json()['id']}/approve"
    assert client.put(url, headers=own).status_code == 403
    other = headers("admin2")
    assert client.put(url, headers=other).status_code == 200
    assert client.put(url, headers=other).status_code == 409


def test_cancel_other_users_leave():
    leave_id = apply(headers("user1")).json()["id"]
    response = client.put(f"/leaves/{leave_id}/cancel", headers=headers("user2"))
    assert response.status_code == 404

def test_audit_log():
    h = headers("admin1")
    body = {"name": "A", "email": "a@test.com", "department": "IT", "joining_date": "2027-01-01"}
    emp_id = client.post("/employees", headers=h, json=body).json()["id"]
    client.put(f"/employees/{emp_id}", headers=h, json=body)
    client.delete(f"/employees/{emp_id}", headers=h)
    with TestSession() as db:
        actions = [row.action for row in db.query(models.AuditLog).order_by(models.AuditLog.id)]
    assert actions == ["CREATE", "UPDATE", "DELETE"]