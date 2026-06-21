import json
import os
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List

from backend.database.db import get_db
from backend.database.models import PuzzleState, User
from backend.routers.auth import get_current_user

router = APIRouter(prefix="/api/puzzles", tags=["puzzles"])

PUZZLES_FILE_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "puzzles.json")

class PuzzleSubmit(BaseModel):
    puzzle_id: str
    is_correct: bool

def load_local_puzzles():
    """Loads puzzles list from local JSON file."""
    if not os.path.exists(PUZZLES_FILE_PATH):
        return []
    with open(PUZZLES_FILE_PATH, "r") as f:
        data = json.load(f)
        return data.get("puzzles", [])

@router.get("/list")
def get_puzzles_list(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Returns list of all puzzles, overlayed with the user's completion status.
    """
    puzzles = load_local_puzzles()
    
    # Query user completion states
    user_states = db.query(PuzzleState).filter(PuzzleState.user_id == current_user.id).all()
    solved_map = {state.puzzle_id: (state.completed, state.attempts) for state in user_states}
    
    result = []
    for p in puzzles:
        pid = p["id"]
        solved, attempts = solved_map.get(pid, (False, 0))
        result.append({
            "id": pid,
            "category": p["category"],
            "difficulty": p["difficulty"],
            "rating": p["rating"],
            "fen": p["fen"],
            "solution": p["solution"],
            "description": p["description"],
            "hint": p["hint"],
            "completed": solved,
            "attempts": attempts
        })
        
    return result

@router.post("/submit")
def submit_puzzle_attempt(req: PuzzleSubmit, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Saves a puzzle attempt, updates ratings.
    """
    puzzles = load_local_puzzles()
    puzzle = next((p for p in puzzles if p["id"] == req.puzzle_id), None)
    if not puzzle:
        raise HTTPException(status_code=404, detail="Puzzle not found")
        
    state = db.query(PuzzleState).filter(
        PuzzleState.user_id == current_user.id,
        PuzzleState.puzzle_id == req.puzzle_id
    ).first()
    
    if not state:
        state = PuzzleState(user_id=current_user.id, puzzle_id=req.puzzle_id, completed=False, attempts=0)
        db.add(state)
        
    state.attempts += 1
    
    rating_change = 0
    if req.is_correct:
        if not state.completed:
            state.completed = True
            # Solve bonus based on difference in ratings
            rating_diff = puzzle["rating"] - current_user.puzzle_rating
            rating_change = int(max(5, min(30, 15 + (rating_diff * 0.1))))
            current_user.puzzle_rating += rating_change
    else:
        # Penalty for wrong answer
        rating_diff = current_user.puzzle_rating - puzzle["rating"]
        rating_change = -int(max(5, min(20, 10 + (rating_diff * 0.05))))
        current_user.puzzle_rating += rating_change
        
    # Cap puzzle rating floor
    if current_user.puzzle_rating < 100:
        current_user.puzzle_rating = 100
        
    db.commit()
    db.refresh(state)
    db.refresh(current_user)
    
    return {
        "status": "success",
        "completed": state.completed,
        "attempts": state.attempts,
        "new_rating": current_user.puzzle_rating,
        "rating_change": rating_change
    }
