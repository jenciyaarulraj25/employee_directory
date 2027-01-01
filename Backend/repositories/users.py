from sqlalchemy import func

import models


def get_by_id(db, user_id):
    return db.get(models.User, user_id)


def get_by_email(db, email):
    return db.query(models.User).filter(func.lower(models.User.email) == email.lower()).first()


def add(db, user):
    db.add(user)
    db.commit()
    db.refresh(user)
    return user