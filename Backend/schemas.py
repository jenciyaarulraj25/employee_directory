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