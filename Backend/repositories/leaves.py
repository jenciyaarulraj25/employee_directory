import models


def get_by_id(db, leave_id):
    return db.get(models.LeaveRequest, leave_id)


def list_all(db, user_id=None, status=None):
    query = db.query(models.LeaveRequest)
    if user_id:
        query = query.filter(models.LeaveRequest.user_id == user_id)
    if status:
        query = query.filter(models.LeaveRequest.status == status)
    return query.order_by(models.LeaveRequest.id.desc()).all()


def has_overlap(db, user_id, start, end):
    return db.query(models.LeaveRequest).filter(
        models.LeaveRequest.user_id == user_id,
        models.LeaveRequest.status.in_(["PENDING", "APPROVED"]),
        models.LeaveRequest.start_date <= end,
        models.LeaveRequest.end_date >= start,
    ).first() is not None


def save(db, leave):
    db.add(leave)
    db.commit()
    db.refresh(leave)
    return leave