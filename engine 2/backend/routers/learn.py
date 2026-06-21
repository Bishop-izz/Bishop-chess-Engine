import json
import os
from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api/lessons", tags=["lessons"])

LESSONS_FILE_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "lessons.json")

def load_local_lessons():
    if not os.path.exists(LESSONS_FILE_PATH):
        return []
    with open(LESSONS_FILE_PATH, "r") as f:
        data = json.load(f)
        return data.get("lessons", [])

@router.get("/list")
def get_lessons_list():
    """Returns the list of interactive training lessons."""
    return load_local_lessons()

@router.get("/{lesson_id}")
def get_lesson(lesson_id: str):
    """Returns a specific lesson's details."""
    lessons = load_local_lessons()
    lesson = next((l for l in lessons if l["id"] == lesson_id), None)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return lesson
