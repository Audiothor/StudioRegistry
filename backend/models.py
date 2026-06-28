from sqlalchemy import Column, Integer, String, Date, ForeignKey, Table, Boolean
from sqlalchemy.orm import relationship
from .database import Base

equipment_tag_association = Table(
    'equipment_tag',
    Base.metadata,
    Column('equipment_id', Integer, ForeignKey('equipments.id', ondelete="CASCADE")),
    Column('tag_id', Integer, ForeignKey('tags.id', ondelete="CASCADE"))
)

class Equipment(Base):
    __tablename__ = "equipments"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    brand = Column(String, index=True, nullable=True)
    description = Column(String, nullable=True)
    quantity = Column(Integer, default=1, nullable=False)
    
    tags = relationship("Tag", secondary=equipment_tag_association, back_populates="equipments")
    photos = relationship("Photo", back_populates="equipment", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="equipment", cascade="all, delete-orphan")
    loans = relationship("Loan", back_populates="equipment", cascade="all, delete-orphan")

class Tag(Base):
    __tablename__ = "tags"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    color = Column(String) # e.g. #FF0000

    equipments = relationship("Equipment", secondary=equipment_tag_association, back_populates="tags")

class Photo(Base):
    __tablename__ = "photos"

    id = Column(Integer, primary_key=True, index=True)
    equipment_id = Column(Integer, ForeignKey("equipments.id", ondelete="CASCADE"))
    url = Column(String) # Can be a web url or local path
    is_local = Column(Boolean, default=True)
    display_order = Column(Integer, default=0)
    loan_id = Column(Integer, ForeignKey("loans.id", ondelete="CASCADE"), nullable=True)
    photo_type = Column(String, default="equipment") # 'equipment', 'loan_start', 'loan_end'

    equipment = relationship("Equipment", back_populates="photos")
    loan = relationship("Loan", back_populates="photos")

class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    equipment_id = Column(Integer, ForeignKey("equipments.id", ondelete="CASCADE"))
    doc_type = Column(String) # 'manual' or 'technical'
    path = Column(String)
    original_filename = Column(String, nullable=True)
    display_order = Column(Integer, default=0)
    
    equipment = relationship("Equipment", back_populates="documents")

class Loan(Base):
    __tablename__ = "loans"

    id = Column(Integer, primary_key=True, index=True)
    equipment_id = Column(Integer, ForeignKey("equipments.id", ondelete="CASCADE"))
    borrower_name = Column(String, index=True)
    borrower_phone = Column(String)
    borrower_details = Column(String, nullable=True)
    loan_date = Column(Date)
    expected_return_date = Column(Date)
    initial_condition = Column(String, default="Excellent état")
    initial_comments = Column(String, nullable=True)
    quantity = Column(Integer, default=1, nullable=False)
    return_date = Column(Date, nullable=True)
    return_condition = Column(String, nullable=True)
    return_comments = Column(String, nullable=True)
    
    equipment = relationship("Equipment", back_populates="loans")
    photos = relationship("Photo", back_populates="loan", cascade="all, delete-orphan")

class Setting(Base):
    __tablename__ = "settings"

    key = Column(String, primary_key=True, index=True)
    value = Column(String)
