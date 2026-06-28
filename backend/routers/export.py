from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
import os
import uuid
import openpyxl
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib import colors

from .. import models
from ..database import get_db

router = APIRouter()

os.makedirs(os.path.join("data", "exports"), exist_ok=True)

@router.get("/pdf")
def export_pdf(db: Session = Depends(get_db)):
    equipments = db.query(models.Equipment).all()
    filename = f"studioregistry_export_{uuid.uuid4().hex[:6]}.pdf"
    filepath = os.path.join("data", "exports", filename)
    
    c = canvas.Canvas(filepath, pagesize=A4)
    width, height = A4
    
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, height - 50, "Inventaire StudioRegistry")
    
    c.setFont("Helvetica", 12)
    y = height - 80
    
    for eq in equipments:
        if y < 50:
            c.showPage()
            c.setFont("Helvetica", 12)
            y = height - 50
            
        c.setFillColor(colors.black)
        c.drawString(50, y, f"Nom: {eq.name}")
        y -= 20
        c.setFillColor(colors.gray)
        desc = eq.description if eq.description else "Aucune description"
        c.drawString(70, y, f"Description: {desc[:60]}...")
        
        tags_str = ", ".join([t.name for t in eq.tags])
        y -= 20
        if tags_str:
            c.drawString(70, y, f"Tags: {tags_str}")
        
        y -= 30
        
    c.save()
    return FileResponse(path=filepath, filename="inventaire_studio.pdf", media_type="application/pdf")

@router.get("/excel")
def export_excel(db: Session = Depends(get_db)):
    equipments = db.query(models.Equipment).all()
    filename = f"studioregistry_export_{uuid.uuid4().hex[:6]}.xlsx"
    filepath = os.path.join("data", "exports", filename)
    
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Inventaire"
    
    headers = ["ID", "Nom", "Description", "Tags", "Photos", "Notices"]
    ws.append(headers)
    
    for eq in equipments:
        tags_str = ", ".join([t.name for t in eq.tags])
        photos_count = len(eq.photos)
        docs_count = len(eq.documents)
        
        ws.append([
            eq.id,
            eq.name,
            eq.description,
            tags_str,
            photos_count,
            docs_count
        ])
        
    wb.save(filepath)
    return FileResponse(path=filepath, filename="inventaire_studio.xlsx", media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
