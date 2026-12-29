from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import auth
import schemas
from database import get_db
from services import leaves as service

router = APIRouter(prefix="/leaves")


@router.post("", response_model=schemas.LeaveOut, status_code=201)
def apply(data: schemas.LeaveCreate, user=Depends(auth.get_current_user), db: Session = Depends(get_db)):
    return service.apply(db, user, data)


@router.get("/my", response_model=list[schemas.LeaveOut])
def my_leaves(user=Depends(auth.get_current_user), db: Session = Depends(get_db)):
    return service.my_leaves(db, user)


@router.get("", response_model=list[schemas.LeaveOut], dependencies=[Depends(auth.require_admin)])
def all_leaves(status: Literal["PENDING", "APPROVED", "REJECTED", "CANCELLED"] | None = None,
               db: Session = Depends(get_db)):
    return service.all_leaves(db, status)


@router.put("/{leave_id}/approve", response_model=schemas.LeaveOut)
def approve(leave_id: int, admin=Depends(auth.require_admin), db: Session = Depends(get_db)):
    return service.review(db, admin, leave_id, "APPROVED")


@router.put("/{leave_id}/reject", response_model=schemas.LeaveOut)
def reject(leave_id: int, admin=Depends(auth.require_admin), db: Session = Depends(get_db)):
    return service.review(db, admin, leave_id, "REJECTED")


@router.put("/{leave_id}/cancel", response_model=schemas.LeaveOut)
def cancel(leave_id: int, user=Depends(auth.get_current_user), db: Session = Depends(get_db)):
    return service.cancel(db, user, leave_id)