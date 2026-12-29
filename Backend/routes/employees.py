from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

import auth
import schemas
from database import get_db
from services import employees as service

router = APIRouter(prefix="/employees")
logged_in = [Depends(auth.get_current_user)]


@router.post("", response_model=schemas.EmployeeOut, status_code=201)
def add_employee(data: schemas.EmployeeCreate, user=Depends(auth.require_admin), db: Session = Depends(get_db)):
    return service.add_employee(db, user, data)


@router.get("", response_model=schemas.EmployeePage, dependencies=logged_in)
def list_employees(
    department: str | None = None,
    search: str | None = None,
    sort_by: Literal["id", "name", "email", "department", "joining_date"] = "id",
    order: Literal["asc", "desc"] = "asc",
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
):
    return service.list_employees(db, department, search, sort_by, order, page, limit)


@router.get("/summary", dependencies=logged_in)
def summary(db: Session = Depends(get_db)):
    return service.summary(db)


@router.get("/{employee_id}", response_model=schemas.EmployeeOut, dependencies=logged_in)
def get_employee(employee_id: int, db: Session = Depends(get_db)):
    return service.get_employee(db, employee_id)


@router.put("/{employee_id}", response_model=schemas.EmployeeOut)
def update_employee(employee_id: int, data: schemas.EmployeeCreate,
                    user=Depends(auth.require_admin), db: Session = Depends(get_db)):
    return service.update_employee(db, user, employee_id, data)


@router.delete("/{employee_id}")
def delete_employee(employee_id: int, user=Depends(auth.require_admin), db: Session = Depends(get_db)):
    return service.delete_employee(db, user, employee_id)