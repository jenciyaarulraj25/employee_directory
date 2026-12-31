import logging

from fastapi import HTTPException

import models
from repositories import audit
from repositories import leaves as repo
from tasks import send_leave_email

logger = logging.getLogger("uvicorn.error")


def check_pending(leave):
    if leave.status != "PENDING":
        raise HTTPException(409, "Only a pending request can be changed")


def save_and_log(db, leave, user, action):
    leave = repo.save(db, leave)
    audit.add(db, user.id, action, "leave_requests", leave.id)
    return leave


def queue_email(leave):
    args = [leave.user.email, leave.user.name, str(leave.start_date), str(leave.end_date), leave.status]
    try:
        send_leave_email.apply_async(args=args, retry=False)
    except Exception:
        logger.warning("Could not queue the email")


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
    leave = save_and_log(db, leave, admin, "UPDATE")
    queue_email(leave)  # only after the database change is saved
    return leave


def cancel(db, user, leave_id):
    leave = repo.get_by_id(db, leave_id)
    if not leave or leave.user_id != user.id:
        raise HTTPException(404, "Leave request not found")
    check_pending(leave)
    leave.status = "CANCELLED"
    return save_and_log(db, leave, user, "UPDATE")