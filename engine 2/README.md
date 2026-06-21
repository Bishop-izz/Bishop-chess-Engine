# GrandMaster AI Chess Studio

GrandMaster AI Chess Studio is a production-ready, highly aesthetic, full-stack chess platform similar to Chess.com and Lichess. It runs entirely offline without relying on OpenAI, Gemini, Stockfish binaries, or any paid APIs. It utilizes a custom-built, pure-Python search engine on the backend and is paired with a highly responsive, custom glassmorphic HTML/CSS/JS frontend.

---

## Key Features

1. **Custom Python Chess Engine**:
   - Built from scratch in Python on top of the `python-chess` board representation.
   - Core search features: **Minimax Search**, **Alpha-Beta Pruning**, **Quiescence Search** (to mitigate the horizon effect), **Iterative Deepening**, and **Transposition Tables** cached via incremental **Zobrist Hashing**.
   - Features **Move Ordering** (evaluating TT moves, MVV-LVA captures, pawn promotions, and checks first) to maximize alpha-beta search cut-offs.
   - Includes **Opening Book support** for 9 classic openings and **Difficulty levels (1 to 6)** ranging from 400 ELO (Beginner) to 2200+ ELO (Grandmaster).

2. **Full-Scope Move Analysis Engine**:
   - Automatically analyzes every played game and classifies all moves as: *Brilliant (!!)*, *Great Move (!)*, *Best Move*, *Excellent*, *Good*, *Inaccuracy*, *Mistake*, *Blunder*, *Forced Move*, or *Book Move*.
   - Evaluates sacrifice safety to identify Brilliant moves.
   - Generates interactive centipawn evaluation charts, overall accuracy percentages, missed tactics, and coach summaries.

3. **Interactive Chess Board**:
   - Completely built using HTML5 drag-and-drop and mouse/touch selection.
   - Features legal move indicators, check alerts, selection indicators, board flip, and arrow/square drawing (using right-click drag).
   - Dynamic **Evaluation Bar** showing real-time White/Black advantage.
   - Includes **100% offline code-generated sound effects** (moves, captures, checks, game-overs) synthesized on-the-fly using the browser's native **Web Audio API** (no audio assets to download!).

4. **Interactive Learning Center**:
   - Step-by-step chess lessons categorized into *Beginner*, *Intermediate*, *Advanced*, and *Master*.
   - Dynamically loads and validates player moves against coordinate step solutions on the chessboard.

5. **Opening Explorer**:
   - Complete theory dictionary detailing Sicilian Defense, Ruy Lopez, Italian Game, French Defense, Caro-Kann, Queen's Gambit, King's Indian Defense, English Opening, and Scandinavian Defense.
   - Integrated move trees showing win/loss rates, counts, typical plans, and common traps.

6. **Puzzle Trainer**:
   - Practice tactical categories (Mate in 1, Mate in 2, Mate in 3, Forks, Pins, Skewers, Endgames, etc.).
   - Interactive solver validating player moves and responding with AI counter-moves.
   - Tracks ELO progress and adjusts puzzle ratings dynamically.

7. **SaaS Dashboard**:
   - Tracks games played, win rates, and average accuracy.
   - Live ELO progress chart generated on HTML5 canvas via Chart.js.

---

## Folder Structure

```text
E:\engine 2\
├── backend/
│   ├── data/
│   │   ├── lessons.json          # Lesson catalog definitions
│   │   └── puzzles.json          # Tactical puzzle training set
│   ├── database/
│   │   ├── db.py                 # SQLAlchemy engine & SQLite configuration
│   │   └── models.py             # DB Schema (User, Game, Analysis, Study, Puzzles)
│   ├── engine/
│   │   ├── __init__.py
│   │   ├── book.py               # Opening book sequences
│   │   ├── chess_engine.py       # Custom Minimax & Alpha-Beta Search engine
│   │   └── evaluator.py          # Static evaluation & Piece-Square Tables (PST)
│   ├── routers/
│   │   ├── __init__.py
│   │   ├── auth.py               # JWT login, registration & profiles
│   │   ├── game.py               # Game sessions, AI moves & move classifications
│   │   ├── learn.py              # Catalog lessons retriever
│   │   ├── openings.py           # Encyclopedia & Opening Explorer move trees
│   │   ├── puzzles.py            # Tactical trainer queries & grading
│   │   └── stats.py              # Aggregate metrics & rating histories
│   ├── main.py                   # FastAPI server entry point
│   └── requirements.txt          # Python dependencies list
│
├── frontend/
│   ├── css/
│   │   └── styles.css            # Glassmorphism theme, layouts & board styles
│   ├── js/
│   │   ├── app.js                # Auth modals, profiles & chart renderers
│   │   ├── board.js              # Chessboard DOM, drag/drop & audio synth
│   │   ├── game.js               # AI play turns, undos & game saves
│   │   ├── learn.js              # Interactive lesson walkthroughs
│   │   ├── openings.js           # Opening mainlines & explorer tree
│   │   └── puzzles.js            # Puzzle solve loops & AI replies
│   └── index.html                # App layout & SASS dashboard panels
│
└── README.md                     # This file
```

---

## Installation & Setup

### Prerequisites
- Python 3.10 or higher.
- A modern web browser.

### Step 1: Install Dependencies
Open your terminal in the `backend/` directory and install the required Python packages:
```bash
pip install -r requirements.txt
```

### Step 2: Start the Backend Server
Run the FastAPI backend. It will automatically initialize the database file `chess_studio.db` in the `backend/` directory on startup:
```bash
python main.py
```
The server will start running at `http://localhost:8000`.

### Step 3: Open the Frontend
Simply open `frontend/index.html` in any modern web browser. 

*No Node.js, npm, or dev-server compiles are required!*

---

## Database Architecture

The system uses SQLite for lightweight local development via SQLAlchemy ORM. The connection string can be swapped out to PostgreSQL in `backend/database/db.py` without modifying any route logic.

### Core Tables
1. **users**: Stores usernames, hashed passwords (bcrypt), and ratings.
2. **games**: Records full-game history details, final results, ELO ratings, FENs, and PGNs.
3. **analyses**: Stores move-by-move classifications and score changes for post-game reviews.
4. **studies**: Captures user notes and coordinate drawings (colored arrows/square highlights).
5. **puzzle_states**: Tracks user completed/attempted state for tactical training.
