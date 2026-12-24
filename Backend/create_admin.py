from getpass import getpass

from database import SessionLocal, engine, Base
import models
import auth

Base.metadata.create_all(bind=engine)

name = input("Name: ").strip()
email = input("Email: ").strip()
password = getpass("Password: ")

db = SessionLocal()
if not name or "@" not in email or len(password) < 8:
    print("Name, valid email and 8+ character password needed")
elif db.query(models.User).filter(models.User.email == email).first():
    print("Email already exists")
else:
    db.add(models.User(name=name, email=email,
                       hashed_password=auth.hash_password(password), role="admin"))
    db.commit()
    print("Admin created")
db.close()