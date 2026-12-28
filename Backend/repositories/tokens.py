from datetime import datetime

from sqlalchemy.orm import Session

import models


def add(db: Session, jti: str, user_id: int, expires_at: datetime):
    db.add(models.UserToken(jti=jti, user_id=user_id, expires_at=expires_at))
    db.commit()


def get_by_jti(db: Session, jti: str):
    return db.query(models.UserToken).filter(models.UserToken.jti == jti).first()


def revoke(db: Session, token: models.UserToken):
    token.is_revoked = True
    db.commit()