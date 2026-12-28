from fastapi import HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from repositories import employees as repo


def list_employees(db: Session, department: str | None):
    return repo.list_all(db, department)


def summary(db: Session):
    return {department: count for department, count in repo.count_by_department(db)}


def get_employee(db: Session, employee_id: int):
    employee = repo.get_by_id(db, employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee


def add_employee(db: Session, data: schemas.EmployeeCreate):
    if repo.get_by_email(db, data.email):
        raise HTTPException(status_code=409, detail="Email already exists")
    return repo.add(db, models.Employee(**data.model_dump()))


def update_employee(db: Session, employee_id: int, data: schemas.EmployeeCreate):
    employee = get_employee(db, employee_id)
    existing = repo.get_by_email(db, data.email)
    if existing and existing.id != employee_id:
        raise HTTPException(status_code=409, detail="Email already exists")
    for key, value in data.model_dump().items():
        setattr(employee, key, value)
    return repo.save(db, employee)


def delete_employee(db: Session, employee_id: int):
    repo.delete(db, get_employee(db, employee_id))
    return {"message": "Employee deleted"}