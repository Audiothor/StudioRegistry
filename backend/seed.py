from backend.database import SessionLocal, engine
from backend import models

models.Base.metadata.create_all(bind=engine)

def seed():
    db = SessionLocal()
    tags = [
        {"name": "Synthétiseur", "color": "#eab308"},
        {"name": "Guitare", "color": "#ef4444"},
        {"name": "Microphone", "color": "#3b82f6"},
        {"name": "Table de mixage", "color": "#8b5cf6"},
        {"name": "Enceinte active", "color": "#10b981"},
        {"name": "Enceinte passive", "color": "#14b8a6"},
        {"name": "Câble", "color": "#64748b"}
    ]
    
    for tag_data in tags:
        existing = db.query(models.Tag).filter(models.Tag.name == tag_data["name"]).first()
        if not existing:
            new_tag = models.Tag(name=tag_data["name"], color=tag_data["color"])
            db.add(new_tag)
    
    db.commit()
    db.close()
    print("Base de données initialisée avec les tags par défaut.")

if __name__ == "__main__":
    seed()
