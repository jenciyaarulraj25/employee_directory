from sqlalchemy import func, or_
from sqlalchemy.orm import Session

import models


def list_all(db: Session, department, search, sort_by, order, page, limit):
    query = db.query(models.Employee)
    if department:
        query = query.filter(models.Employee.department == department)
    if search:
        query = query.filter(or_(
            models.Employee.name.icontains(search, autoescape=True),
            models.Employee.email.icontains(search, autoescape=True),
        ))
    total = query.count()

    column = getattr(models.Employee, sort_by)
    column = column.desc() if order == "desc" else column.asc()
    items = (
        query.order_by(column, models.Employee.id)
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )
    return items, total


def count_by_department(db: Session):
    return (
        db.query(models.Employee.department, func.count(models.Employee.id))
        .group_by(models.Employee.department)
        .all()
    )


def get_by_id(db: Session, employee_id: int):
    return db.get(models.Employee, employee_id)

def get_by_email(db, email):
    return db.query(models.Employee).filter(func.lower(models.Employee.email) == email.lower()).first()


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