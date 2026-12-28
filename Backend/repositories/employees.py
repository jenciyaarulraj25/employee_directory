from sqlalchemy import func
from sqlalchemy.orm import Session

import models


def list_all(db: Session, department: str | None = None):
    query = db.query(models.Employee)
    if department:
        query = query.filter(models.Employee.department == department)
    return query.all()


def count_by_department(db: Session):
    return (
        db.query(models.Employee.department, func.count(models.Employee.id))
        .group_by(models.Employee.department)
        .all()
    )


def get_by_id(db: Session, employee_id: int):
    return db.get(models.Employee, employee_id)


def get_by_email(db: Session, email: str):
    return db.query(models.Employee).filter(models.Employee.email == email).first()


def add(db: Session, employee: models.Employee):
    db.add(employee)
    db.commit()
    db.refresh(employee)
    return employee


def save(db: Session, employee: models.Employee):
    db.commit()
    db.refresh(employee)
    return employee


def delete(db: Session, employee: models.Employee):
    db.delete(employee)
    db.commit()