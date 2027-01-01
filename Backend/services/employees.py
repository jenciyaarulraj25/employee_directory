
from fastapi import HTTPException

import cache
import models
import schemas
from repositories import audit
from repositories import employees as repo


def list_employees(db, department, search, sort_by, order, page, limit):
    key = cache.make_key({"department": department, "search": search, "sort_by": sort_by,
                          "order": order, "page": page, "limit": limit})
    cached = cache.get(key)
    if cached:
        return cached
    items, total = repo.list_all(db, department, search, sort_by, order, page, limit)
    result = {
        "items": [schemas.EmployeeOut.model_validate(e).model_dump(mode="json") for e in items],
        "total": total, "page": page, "limit": limit,
    }
    cache.save(key, result)
    return result


def summary(db):
    return {department: count for department, count in repo.count_by_department(db)}


def get_employee(db, employee_id):
    employee = repo.get_by_id(db, employee_id)
    if not employee:
        raise HTTPException(404, "Employee not found")
    return employee


def add_employee(db, user, data):
    if repo.get_by_email(db, data.email):
        raise HTTPException(409, "Email already exists")
    employee = repo.add(db, models.Employee(**data.model_dump()))
    audit.add(db, user.id, "CREATE", "employees", employee.id)
    cache.clear()
    return employee


def update_employee(db, user, employee_id, data):
    employee = get_employee(db, employee_id)
    existing = repo.get_by_email(db, data.email)
    if existing and existing.id != employee_id:
        raise HTTPException(409, "Email already exists")
    for key, value in data.model_dump().items():
        setattr(employee, key, value)
    repo.save(db, employee)
    audit.add(db, user.id, "UPDATE", "employees", employee_id)
    cache.clear()
    return employee


def delete_employee(db, user, employee_id):
    repo.delete(db, get_employee(db, employee_id))
    audit.add(db, user.id, "DELETE", "employees", employee_id)
    cache.clear()
    return {"message": "Employee deleted"}
