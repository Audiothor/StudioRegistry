from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from .. import models, schemas
from ..database import get_db

router = APIRouter()

@router.get("/", response_model=List[schemas.Equipment])
def read_equipments(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    equipments = db.query(models.Equipment).offset(skip).limit(limit).all()
    return equipments

@router.post("/", response_model=schemas.Equipment)
def create_equipment(equipment: schemas.EquipmentCreate, db: Session = Depends(get_db)):
    db_equipment = models.Equipment(
        name=equipment.name, 
        brand=equipment.brand, 
        description=equipment.description,
        quantity=equipment.quantity
    )
    
    if equipment.tag_ids:
        tags = db.query(models.Tag).filter(models.Tag.id.in_(equipment.tag_ids)).all()
        db_equipment.tags = tags

    db.add(db_equipment)
    db.commit()
    db.refresh(db_equipment)
    return db_equipment

@router.put("/{equipment_id}", response_model=schemas.Equipment)
def update_equipment(equipment_id: int, equipment: schemas.EquipmentCreate, db: Session = Depends(get_db)):
    db_equipment = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if db_equipment is None:
        raise HTTPException(status_code=404, detail="Equipment not found")
        
    db_equipment.name = equipment.name
    db_equipment.brand = equipment.brand
    db_equipment.description = equipment.description
    db_equipment.quantity = equipment.quantity
    
    # Update tags
    db_equipment.tags = []
    if equipment.tag_ids:
        tags = db.query(models.Tag).filter(models.Tag.id.in_(equipment.tag_ids)).all()
        db_equipment.tags = tags

    db.commit()
    db.refresh(db_equipment)
    return db_equipment

@router.get("/{equipment_id}", response_model=schemas.Equipment)
def read_equipment(equipment_id: int, db: Session = Depends(get_db)):
    db_equipment = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if db_equipment is None:
        raise HTTPException(status_code=404, detail="Equipment not found")
    return db_equipment

@router.delete("/{equipment_id}")
def delete_equipment(equipment_id: int, db: Session = Depends(get_db)):
    db_equipment = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if db_equipment is None:
        raise HTTPException(status_code=404, detail="Equipment not found")
    db.delete(db_equipment)
    db.commit()
    return {"ok": True}
