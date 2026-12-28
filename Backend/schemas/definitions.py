from typing import Annotated
from pydantic import StringConstraints
from datetime import date
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field

class EmployeeCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1)
    email: EmailStr
    department: Literal["HR", "IT", "Finance", "Sales"]
    joining_date: date

class EmployeeOut(EmployeeCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int

class UserCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
    email: EmailStr
    password: str = Field(min_length=8)

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: str

class Token(BaseModel):
    access_token: str
    token_type: str

class EmployeePage(BaseModel):
    items: list[EmployeeOut]
    total: int
    page: int
    limit: int