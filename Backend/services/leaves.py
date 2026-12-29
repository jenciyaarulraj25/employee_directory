from fastapi import HTTPException

import models
from repositories import audit
from repositories import leaves as repo


def check_pending(leave):
    if leave.status != "PENDING":
        raise HTTPException(409, "Only a pending request can be changed")


def save_and_log(db, leave, user, action):
    leave = repo.save(db, leave)
    audit.add(db, user.id, action, "leave_requests", leave.id)
    return leave


def apply(db, user, data):
    if repo.has_overlap(db, user.id, data.start_date, data.end_date):
        raise HTTPException(409, "Dates overlap with your existing leave")
    leave = models.LeaveRequest(user_id=user.id, **data.model_dump())
    return save_and_log(db, leave, user, "CREATE")


def my_leaves(db, user):
    return repo.list_all(db, user_id=user.id)


def all_leaves(db, status):
    return repo.list_all(db, status=status)


def review(db, admin, leave_id, status):
    leave = repo.get_by_id(db, leave_id)
    if not leave:
        raise HTTPException(404, "Leave request not found")
    if leave.user_id == admin.id:
        raise HTTPException(403, "You cannot review your own request")
    check_pending(leave)
    leave.status = status
    leave.reviewed_by = admin.id
    return save_and_log(db, leave, admin, "UPDATE")


def cancel(db, user, leave_id):
    leave = repo.get_by_id(db, leave_id)
    if not leave or leave.user_id != user.id:
        raise HTTPException(404, "Leave request not found")
    check_pending(leave)
    leave.status = "CANCELLED"
    return save_and_log(db, leave, user, "UPDATE")