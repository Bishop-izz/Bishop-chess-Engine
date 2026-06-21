import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.database.db import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    rating = Column(Integer, default=1200)  # Play ELO
    puzzle_rating = Column(Integer, default=1000)  # Puzzle ELO
    wins = Column(Integer, default=0)
    losses = Column(Integer, default=0)
    draws = Column(Integer, default=0)
    avatar = Column(String, default="default_avatar.png")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    # Relationships
    games = relationship("Game", back_populates="user", cascade="all, delete-orphan")
    studies = relationship("Study", back_populates="user", cascade="all, delete-orphan")
    puzzles = relationship("PuzzleState", back_populates="user", cascade="all, delete-orphan")

class Game(Base):
    __tablename__ = "games"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    opponent_name = Column(String, default="AI Engine")
    opponent_level = Column(Integer, default=1)  # Level 1-6
    player_color = Column(String, default="white")  # white or black
    pgn = Column(Text, nullable=True)
    fen = Column(String, nullable=False)
    result = Column(String, nullable=False)  # "1-0", "0-1", or "1/2-1/2"
    accuracy = Column(Integer, default=0)  # Player's accuracy percentage
    played_at = Column(DateTime, default=datetime.datetime.utcnow)
    moves_json = Column(Text, nullable=True)  # JSON string of move details: [ {move: "e4", eval: 30, classification: "Best"} ]

    # Relationships
    user = relationship("User", back_populates="games")
    analysis = relationship("Analysis", uselist=False, back_populates="game", cascade="all, delete-orphan")

class Analysis(Base):
    __tablename__ = "analyses"

    id = Column(Integer, primary_key=True, index=True)
    game_id = Column(Integer, ForeignKey("games.id", ondelete="CASCADE"), nullable=False, unique=True)
    accuracy = Column(Integer, default=0)
    eval_history = Column(Text, nullable=True)  # JSON string representing evaluation graph data
    move_classifications = Column(Text, nullable=True)  # JSON string of classified moves

    # Relationships
    game = relationship("Game", back_populates="analysis")

class Study(Base):
    __tablename__ = "studies"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=True)
    fen = Column(String, default="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    pgn = Column(Text, nullable=True)
    drawings_json = Column(Text, nullable=True)  # Store arrows & square highlights: [ {type: "arrow", from: "e2", to: "e4", color: "green"} ]
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="studies")

class PuzzleState(Base):
    __tablename__ = "puzzle_states"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    puzzle_id = Column(String, nullable=False)  # ID in puzzles.json
    completed = Column(Boolean, default=False)
    attempts = Column(Integer, default=0)
    solved_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="puzzles")
