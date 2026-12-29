import models


def add(db, user_id, action, table_name, record_id):
    db.add(models.AuditLog(user_id=user_id, action=action,
                           table_name=table_name, record_id=record_id))
    db.commit()