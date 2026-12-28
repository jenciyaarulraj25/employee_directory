from fastapi import HTTPException
from sqlalchemy.orm import Session

import auth
import models
import schemas
from repositories import tokens as token_repo
from repositories import users as repo


def register(db: Session, data: schemas.UserCreate):
    if repo.get_by_email(db, data.email):
        raise HTTPException(status_code=409, detail="Email already exists")
    user = models.User(
        name=data.name,
        email=data.email,
        hashed_password=auth.hash_password(data.password),
    )
    return repo.add(db, user)


def login(db: Session, email: str, password: str):
    user = repo.get_by_email(db, email)
    if not user or not auth.verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=401,
            detail="Wrong email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return {"access_token": auth.create_access_token(db, user.id), "token_type": "bearer"}


def logout(db: Session, token: models.UserToken):
    token_repo.revoke(db, token)
    return {"message": "Logged out"}