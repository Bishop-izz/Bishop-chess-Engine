from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# Database URL
# SQLite database file will be created in the local folder
SQLALCHEMY_DATABASE_URL = "sqlite:///./chess_studio.db"

# Create Engine
# connect_args={"check_same_thread": False} is required only for SQLite to allow multiple threads to access it
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)

# Create SessionLocal class
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Create Base class for models
Base = declarative_base()

def get_db():
    """Dependency generator that yields database sessions and closes them after use."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
