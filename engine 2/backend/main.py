import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.database.db import engine
from backend.database import models

# Import routers
from backend.routers import auth, game, puzzles, learn, openings, stats

# Create Database tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="GrandMaster AI Chess Studio API",
    description="Backend API for local offline chess playing, analyzing, and study studio",
    version="1.0.0"
)

# Configure CORS
# Since the frontend can be loaded directly from an 'index.html' file on the disk (file://) or a dev port,
# we allow all origins, headers, and methods for robust local offline usage.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files folder if it exists (for piece styles or board sound effects)
# app.mount("/static", StaticFiles(directory="static"), name="static")

# Include Routers
app.include_router(auth.router)
app.include_router(game.router)
app.include_router(puzzles.router)
app.include_router(learn.router)
app.include_router(openings.router)
app.include_router(stats.router)

@app.get("/")
def get_root():
    return {
        "status": "online",
        "message": "Welcome to GrandMaster AI Chess Studio API!",
        "engine": "Custom Python Minimax Engine active"
    }

# To start the server directly using 'python main.py'
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
