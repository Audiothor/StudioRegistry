from fastapi import APIRouter, Depends, HTTPException, File, UploadFile, Form
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy.orm import Session
import requests
import os
import uuid
import shutil

from .. import models, schemas
from ..database import get_db
from ..services.scraper import ScraperService

class DocumentOrderUpdate(BaseModel):
    id: int
    display_order: int

class PhotoOrderUpdate(BaseModel):
    id: int
    display_order: int

router = APIRouter()

# DTOs
class SearchQuery(BaseModel):
    query: str
    max_results: int = 10

class SavePhotoRequest(BaseModel):
    equipment_id: int
    image_url: str

class SaveManualRequest(BaseModel):
    equipment_id: int
    pdf_url: str
    doc_type: str = "manual"

@router.get("/search/photo")
def search_photos(q: str, limit: int = 10):
    return ScraperService.search_photos(q, limit)

@router.get("/search/manual")
def search_manuals(q: str, limit: int = 5):
    return ScraperService.search_manuals(q, limit)

@router.post("/photo/save", response_model=schemas.Photo)
def save_photo(req: SavePhotoRequest, db: Session = Depends(get_db)):
    equipment = db.query(models.Equipment).filter(models.Equipment.id == req.equipment_id).first()
    if not equipment:
        raise HTTPException(status_code=404, detail="Equipment not found")

    try:
        response = requests.get(req.image_url, stream=True, timeout=10)
        response.raise_for_status()
        
        # Generate a unique filename
        ext = req.image_url.split('.')[-1]
        if len(ext) > 4 or not ext.isalnum():
            ext = "jpg" # fallback
        filename = f"{req.equipment_id}_{uuid.uuid4().hex[:8]}.{ext}"
        filepath = os.path.join("frontend", "assets", "photos", filename)
        
        with open(filepath, 'wb') as f:
            for chunk in response.iter_content(1024):
                f.write(chunk)
                
        # Save to DB
        db_photo = models.Photo(
            equipment_id=req.equipment_id,
            url=f"/assets/photos/{filename}",
            is_local=True
        )
        db.add(db_photo)
        db.commit()
        db.refresh(db_photo)
        return db_photo

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to download image: {str(e)}")

@router.post("/manual/save", response_model=schemas.Document)
def save_manual(req: SaveManualRequest, db: Session = Depends(get_db)):
    equipment = db.query(models.Equipment).filter(models.Equipment.id == req.equipment_id).first()
    if not equipment:
        raise HTTPException(status_code=404, detail="Equipment not found")

    try:
        # Note: Some websites block bots or require headers. 
        headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        response = requests.get(req.pdf_url, stream=True, timeout=15, headers=headers)
        response.raise_for_status()
        
        filename = f"{req.equipment_id}_{uuid.uuid4().hex[:8]}.pdf"
        filepath = os.path.join("frontend", "assets", "documents", filename)
        
        with open(filepath, 'wb') as f:
            for chunk in response.iter_content(1024):
                f.write(chunk)
                
        db_doc = models.Document(
            equipment_id=req.equipment_id,
            doc_type=req.doc_type,
            path=f"/assets/documents/{filename}",
            original_filename=req.pdf_url.split('/')[-1] if '/' in req.pdf_url else req.pdf_url
        )
        db.add(db_doc)
        db.commit()
        db.refresh(db_doc)
        return db_doc

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to download PDF: {str(e)}")

@router.post("/photo/upload", response_model=schemas.Photo)
def upload_photo(
    equipment_id: int = Form(...), 
    file: UploadFile = File(...), 
    loan_id: Optional[int] = Form(None),
    photo_type: Optional[str] = Form("equipment"),
    db: Session = Depends(get_db)
):
    equipment = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if not equipment:
        raise HTTPException(status_code=404, detail="Equipment not found")
        
    try:
        ext = file.filename.split('.')[-1]
        if len(ext) > 4 or not ext.isalnum():
            ext = "jpg"
        prefix = f"loan_{loan_id}" if loan_id else f"{equipment_id}"
        filename = f"{prefix}_{uuid.uuid4().hex[:8]}.{ext}"
        filepath = os.path.join("frontend", "assets", "photos", filename)
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        db_photo = models.Photo(
            equipment_id=equipment_id,
            url=f"/assets/photos/{filename}",
            is_local=True,
            loan_id=loan_id,
            photo_type=photo_type
        )
        db.add(db_photo)
        db.commit()
        db.refresh(db_photo)
        return db_photo
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload photo: {str(e)}")

@router.post("/document/upload", response_model=schemas.Document)
def upload_document(
    equipment_id: int = Form(...),
    doc_type: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    equipment = db.query(models.Equipment).filter(models.Equipment.id == equipment_id).first()
    if not equipment:
        raise HTTPException(status_code=404, detail="Equipment not found")
        
    try:
        ext = file.filename.split('.')[-1]
        if len(ext) > 4 or not ext.isalnum():
            ext = "pdf"
        filename = f"{equipment_id}_{uuid.uuid4().hex[:8]}.{ext}"
        filepath = os.path.join("frontend", "assets", "documents", filename)
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        db_doc = models.Document(
            equipment_id=equipment_id,
            doc_type=doc_type,
            path=f"/assets/documents/{filename}",
            original_filename=file.filename
        )
        db.add(db_doc)
        db.commit()
        db.refresh(db_doc)
        return db_doc
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload document: {str(e)}")

@router.patch("/photo/reorder")
def reorder_photos(updates: List[PhotoOrderUpdate], db: Session = Depends(get_db)):
    for update in updates:
        db_photo = db.query(models.Photo).filter(models.Photo.id == update.id).first()
        if db_photo:
            db_photo.display_order = update.display_order
    db.commit()
    return {"ok": True}

@router.delete("/photo/{photo_id}")
def delete_photo(photo_id: int, db: Session = Depends(get_db)):
    db_photo = db.query(models.Photo).filter(models.Photo.id == photo_id).first()
    if not db_photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    
    # Try to delete the local file
    if db_photo.is_local and db_photo.url.startswith("/assets/"):
        filepath = os.path.join("frontend", db_photo.url.lstrip("/"))
        if os.path.exists(filepath):
            try:
                os.remove(filepath)
            except:
                pass
                
    db.delete(db_photo)
    db.commit()
    return {"ok": True}

@router.patch("/document/reorder")
def reorder_documents(updates: List[DocumentOrderUpdate], db: Session = Depends(get_db)):
    for update in updates:
        db_doc = db.query(models.Document).filter(models.Document.id == update.id).first()
        if db_doc:
            db_doc.display_order = update.display_order
    db.commit()
    return {"ok": True}

@router.delete("/document/{doc_id}")
def delete_document(doc_id: int, db: Session = Depends(get_db)):
    db_doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
    if not db_doc:
        raise HTTPException(status_code=404, detail="Document not found")
        
    if db_doc.path.startswith("/assets/"):
        filepath = os.path.join("frontend", db_doc.path.lstrip("/"))
        if os.path.exists(filepath):
            try:
                os.remove(filepath)
            except:
                pass
                
    db.delete(db_doc)
    db.commit()
    return {"ok": True}


