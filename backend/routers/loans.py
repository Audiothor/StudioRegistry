from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import date

from .. import models, schemas
from ..database import get_db

router = APIRouter()

@router.get("/", response_model=List[schemas.Loan])
def read_loans(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return db.query(models.Loan).offset(skip).limit(limit).all()

@router.post("/", response_model=schemas.Loan)
def create_loan(loan: schemas.LoanCreate, db: Session = Depends(get_db)):
    # Check if equipment exists
    equipment = db.query(models.Equipment).filter(models.Equipment.id == loan.equipment_id).first()
    if not equipment:
        raise HTTPException(status_code=404, detail="Equipment not found")
        
    active_loans = db.query(models.Loan).filter(
        models.Loan.equipment_id == loan.equipment_id,
        models.Loan.return_date == None
    ).all()
    
    active_loans_qty = sum(l.quantity for l in active_loans)
    available_qty = equipment.quantity - active_loans_qty
    
    if available_qty <= 0:
        raise HTTPException(status_code=400, detail="Tous les exemplaires de ce matériel sont déjà prêtés.")
        
    if loan.quantity > available_qty:
        raise HTTPException(status_code=400, detail=f"Quantité demandée non disponible. Stock disponible : {available_qty}")
        
    db_loan = models.Loan(
        equipment_id=loan.equipment_id,
        borrower_name=loan.borrower_name,
        borrower_phone=loan.borrower_phone,
        borrower_details=loan.borrower_details,
        loan_date=loan.loan_date,
        expected_return_date=loan.expected_return_date,
        initial_condition=loan.initial_condition,
        initial_comments=loan.initial_comments,
        quantity=loan.quantity
    )
    db.add(db_loan)
    db.commit()
    db.refresh(db_loan)
    return db_loan

@router.put("/{loan_id}/return", response_model=schemas.Loan)
def return_loan(loan_id: int, loan_return: schemas.LoanReturn, db: Session = Depends(get_db)):
    db_loan = db.query(models.Loan).filter(models.Loan.id == loan_id).first()
    if not db_loan:
        raise HTTPException(status_code=404, detail="Loan not found")
        
    if db_loan.return_date:
        raise HTTPException(status_code=400, detail="Loan already returned")
        
    db_loan.return_date = loan_return.return_date
    db_loan.return_condition = loan_return.return_condition
    db_loan.return_comments = loan_return.return_comments
    db.commit()
    db.refresh(db_loan)
    return db_loan

@router.delete("/{loan_id}")
def delete_loan(loan_id: int, db: Session = Depends(get_db)):
    db_loan = db.query(models.Loan).filter(models.Loan.id == loan_id).first()
    if not db_loan:
        raise HTTPException(status_code=404, detail="Loan not found")
        
    if not db_loan.return_date:
        raise HTTPException(status_code=400, detail="Cannot purge an active loan")
        
    db.delete(db_loan)
    db.commit()
    return {"ok": True}
