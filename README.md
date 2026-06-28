# StudioRegistry 🎸

StudioRegistry est une application web moderne et élégante conçue pour gérer le matériel de musique de votre studio.

## ✨ Fonctionnalités
1. **Gestion Complète du Matériel** : Ajoutez, modifiez et supprimez vos équipements (synthétiseurs, guitares, câbles, etc.) avec leurs descriptions détaillées.
2. **Gestion de Tags Colorés** : Catégorisez votre matériel avec des tags personnalisables avec codes couleurs (ex: *Table de mixage*, *Enceinte active*, *Câble*).
3. **Recherche de Médias (En développement)** : 
   - Recherche intelligente et ajout de photos depuis des sites web spécifiques (paramétrable).
   - Recherche automatique de notices et documentations techniques (PDF).
4. **Gestion des Prêts (En développement)** : Suivez précisément quel matériel a été prêté, à qui, et les dates d'emprunt et de retour.
5. **Exportation de Données (En développement)** : Exportez la liste complète de l'inventaire de votre studio au format imprimable PDF ou sous forme de feuille de calcul Excel.

## 🛠️ Détails Techniques
- **Backend** : Développé en Python 3.11 avec le framework asynchrone [FastAPI](https://fastapi.tiangolo.com/) pour une API REST performante.
- **Base de Données** : SQLite locale (`data/studioregistry.db`), gérée par SQLAlchemy (ORM) avec Pydantic pour la validation stricte des données.
- **Frontend** : Single Page Application (SPA) en Vanilla HTML5, Vanilla JavaScript, et Vanilla CSS. L'interface bénéficie d'un design moderne "Premium" (Dark Mode, effets Glassmorphism, police Google *Inter*). Le frontend est servi directement par FastAPI.
- **Conteneurisation** : Un `Dockerfile` est inclus pour un déploiement isolé et portable.

## 📋 Prérequis
Pour exécuter le projet, vous aurez besoin de :
- [Python 3.11+](https://www.python.org/downloads/) (pour un usage en local)
- [Docker](https://www.docker.com/) (pour un déploiement conteneurisé)
- Git (pour la gestion du code)

---

## 🚀 Installation & Lancement

### Option 1 : Via Docker (Recommandé)
Le moyen le plus simple de faire tourner l'application dans n'importe quel environnement.

#### A. Avec Docker CLI
```bash
# 1. Depuis la racine du projet, construisez l'image Docker
docker build -t studioregistry .

# 2. Lancez le conteneur en montant les volumes pour conserver la base de données et les fichiers médias
docker run -d -p 8000:8000 \
  -v ${PWD}/data:/app/data \
  -v ${PWD}/frontend/assets/photos:/app/frontend/assets/photos \
  -v ${PWD}/frontend/assets/documents:/app/frontend/assets/documents \
  studioregistry
```

#### B. Avec Docker Compose (Recommandé pour la persistance)
Un fichier `docker-compose.yml` est configuré à la racine pour automatiser la construction et la persistance des fichiers importés (photos, manuels, brochures) :

```bash
# Lance l'application en arrière-plan et construit l'image si nécessaire
docker compose up -d --build
```

Les volumes locaux suivants seront créés à la racine du projet pour conserver vos données :
* `./data` : Base de données SQLite.
* `./frontend/assets/photos` : Photos importées.
* `./frontend/assets/documents` : Notices et brochures PDF importées.

> L'application sera accessible sur **http://localhost:8000/**.

### Option 2 : Installation Locale (Pour le développement)
Idéal si vous souhaitez modifier le code ou exécuter l'application sans Docker.

```powershell
# 1. Placez-vous dans le dossier du projet
cd StudioRegistry

# 2. Créez un environnement virtuel Python
python -m venv venv

# 3. Activez l'environnement virtuel (Sous Windows PowerShell)
.\venv\Scripts\Activate.ps1
# (Sous Linux/Mac, utilisez: source venv/bin/activate)

# 4. Installez les dépendances du backend
pip install -r backend/requirements.txt

# 5. Initialisez la base de données avec les tags par défaut
python -m backend.seed

# 6. Lancez le serveur
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```
> Ouvrez ensuite votre navigateur sur **http://127.0.0.1:8000/**.
