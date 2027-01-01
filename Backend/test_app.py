import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import auth
import cache
import models
from database import Base, get_db
from main import app
from services import leaves as leave_service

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


class FakeRedis:
    def __init__(self):
        self.data = {}

    def get(self, key):
        return self.data.get(key)

    def setex(self, key, ttl, value):
        self.data[key] = value

    def scan_iter(self, pattern):
        return [k for k in self.data if k.startswith(pattern[:-1])]

    def delete(self, key):
        self.data.pop(key, None)


class FakeTask:
    def __init__(self):
        self.sent = []

    def apply_async(self, args, **options):
        self.sent.append(args)


@pytest.fixture(autouse=True)
def email_task(monkeypatch):
    task = FakeTask()
    monkeypatch.setattr(cache, "client", FakeRedis())
    monkeypatch.setattr(leave_service, "send_leave_email", task)
    return task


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
    return client.post("/leaves", headers=h, json={"start_date": start, "end_date": end, "reason": "Trip"})


def employee(name):
    return {"name": name, "email": f"{name.lower()}@test.com", "department": "IT", "joining_date": "2027-01-01"}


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
    assert client.post("/employees", headers=headers("user1"), json=employee("A")).status_code == 403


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
    assert client.put(f"/leaves/{leave_id}/cancel", headers=headers("user2")).status_code == 404


def test_audit_log():
    h = headers("admin1")
    emp_id = client.post("/employees", headers=h, json=employee("A")).json()["id"]
    client.put(f"/employees/{emp_id}", headers=h, json=employee("B"))
    client.delete(f"/employees/{emp_id}", headers=h)
    with TestSession() as db:
        actions = [row.action for row in db.query(models.AuditLog).order_by(models.AuditLog.id)]
    assert actions == ["CREATE", "UPDATE", "DELETE"]



def names(h, query=""):
    return [e["name"] for e in client.get(f"/employees{query}", headers=h).json()["items"]]


def test_search_sort_pagination():
    h = headers("admin1")
    for name in ["Anu", "Bala", "Charan"]:
        client.post("/employees", headers=h, json=employee(name))
    assert names(h, "?search=cha") == ["Charan"]
    assert names(h, "?sort_by=name&order=desc&limit=2") == ["Charan", "Bala"]
    assert names(h, "?sort_by=name&order=desc&limit=2&page=2") == ["Anu"]


def test_cache_hit_and_clear_after_edit():
    h = headers("admin1")
    emp_id = client.post("/employees", headers=h, json=employee("Anu")).json()["id"]
    assert names(h) == ["Anu"]
    with TestSession() as db:  # change the database behind the cache
        db.get(models.Employee, emp_id).name = "Hidden"
        db.commit()
    assert names(h) == ["Anu"]  # cache hit
    client.put(f"/employees/{emp_id}", headers=h, json=employee("Bala"))
    assert names(h) == ["Bala"]  # cache was cleared


def test_email_queued_on_approve_and_reject(email_task):
    user = headers("user1")
    first = apply(user).json()["id"]
    second = apply(user, "2027-02-10", "2027-02-12").json()["id"]
    admin = headers("admin1")
    client.put(f"/leaves/{first}/approve", headers=admin)
    client.put(f"/leaves/{second}/reject", headers=admin)
    assert [args[4] for args in email_task.sent] == ["APPROVED", "REJECTED"]


def test_email_ignores_case():
    body = {"name": "New", "email": "New@test.com", "password": "password123"}
    assert client.post("/auth/register", json=body).status_code == 201
    body["email"] = "new@test.com"
    assert client.post("/auth/register", json=body).status_code == 409
    assert login("NEW").status_code == 200


def test_change_is_undone_if_audit_fails(monkeypatch):
    def broken(*args):
        raise RuntimeError("audit failed")

    h = headers("admin1")
    monkeypatch.setattr("repositories.audit.add", broken)
    with pytest.raises(RuntimeError):
        client.post("/employees", headers=h, json=employee("A"))
    with TestSession() as db:
        assert db.query(models.Employee).count() == 0