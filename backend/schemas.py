from pydantic import BaseModel
from typing import List, Optional
from datetime import date

class TagBase(BaseModel):
    name: str
    color: str

class TagCreate(TagBase):
    pass

class Tag(TagBase):
    id: int
    class Config:
        from_attributes = True

class PhotoBase(BaseModel):
    url: str
    is_local: bool = True
    display_order: int = 0
    loan_id: Optional[int] = None
    photo_type: str = "equipment"

class PhotoCreate(PhotoBase):
    pass

class Photo(PhotoBase):
    id: int
    equipment_id: int
    class Config:
        from_attributes = True

class DocumentBase(BaseModel):
    doc_type: str
    path: str
    original_filename: Optional[str] = None
    display_order: int = 0

class DocumentCreate(DocumentBase):
    pass

class Document(DocumentBase):
    id: int
    equipment_id: int
    class Config:
        from_attributes = True

class LoanBase(BaseModel):
    borrower_name: str
    borrower_phone: Optional[str] = None
    borrower_details: Optional[str] = None
    loan_date: date
    expected_return_date: Optional[date] = None
    initial_condition: str = "Excellent état"
    initial_comments: Optional[str] = None
    quantity: int = 1
    return_date: Optional[date] = None
    return_condition: Optional[str] = None
    return_comments: Optional[str] = None

class LoanCreate(LoanBase):
    equipment_id: int

class Loan(LoanBase):
    id: int
    equipment_id: int
    photos: List[Photo] = []
    class Config:
        from_attributes = True

class LoanReturn(BaseModel):
    return_date: date
    return_condition: str
    return_comments: Optional[str] = None


class EquipmentBase(BaseModel):
    name: str
    brand: Optional[str] = None
    description: Optional[str] = None
    quantity: int = 1

class EquipmentCreate(EquipmentBase):
    tag_ids: List[int] = []

class Equipment(EquipmentBase):
    id: int
    tags: List[Tag] = []
    photos: List[Photo] = []
    documents: List[Document] = []
    loans: List[Loan] = []
    
    class Config:
        from_attributes = True

class SettingBase(BaseModel):
    key: str
    value: str

class Setting(SettingBase):
    class Config:
        from_attributes = True
