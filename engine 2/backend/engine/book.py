import chess
import random

# Opening book mapping using UCI move history chains (space-separated)
# Keys are space-separated lists of moves played so far (UCI format)
# Values are lists of acceptable next moves (UCI format)
UCI_OPENING_BOOK = {
    # Starting position
    "": ["e2e4", "d2d4", "c2c4", "g1f3"],
    
    # --- 1. e4 Openings ---
    "e2e4": [
        "c7c5",  # Sicilian Defense
        "e7e5",  # King's Pawn Game
        "e7e6",  # French Defense
        "c7c6",  # Caro-Kann Defense
        "d7d5"   # Scandinavian Defense
    ],
    
    # 1. e4 e5 responses
    "e2e4 e7e5": ["g1f3"],
    "e2e4 e7e5 g1f3": ["b8c6"],
    
    # Ruy Lopez, Italian Game, and others after 1. e4 e5 2. Nf3 Nc6
    "e2e4 e7e5 g1f3 b8c6": [
        "f1b5",  # Ruy Lopez
        "f1c4",  # Italian Game
        "d2d4"   # Scotch Game
    ],
    
    # Ruy Lopez continuation
    "e2e4 e7e5 g1f3 b8c6 f1b5": ["a7a6", "g8f6"],
    "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6": ["b5a4"],
    "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4": ["g8f6"],
    
    # Italian Game continuation
    "e2e4 e7e5 g1f3 b8c6 f1c4": ["f8c5", "g8f6"],
    "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5": ["c2c3", "d2d3", "o-o"],
    
    # Sicilian Defense (1. e4 c5)
    "e2e4 c7c5": ["g1f3", "b1c3", "c2c3"],
    "e2e4 c7c5 g1f3": ["d7d6", "e7e6", "b8c6"],
    "e2e4 c7c5 g1f3 d7d6": ["d2d4"],
    "e2e4 c7c5 g1f3 d7d6 d2d4": ["c5d4"],
    "e2e4 c7c5 g1f3 d7d6 d2d4 c5d4": ["f3d4"],
    "e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4": ["g8f6"],
    "e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6": ["b1c3"],
    "e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3": ["a7a6", "g7g6", "e7e6"],
    
    # French Defense (1. e4 e6)
    "e2e4 e7e6": ["d2d4"],
    "e2e4 e7e6 d2d4": ["d7d5"],
    "e2e4 e7e6 d2d4 d7d5": ["e4e5", "b1c3", "b1d2"],
    
    # Caro-Kann Defense (1. e4 c6)
    "e2e4 c7c6": ["d2d4"],
    "e2e4 c7c6 d2d4": ["d7d5"],
    "e2e4 c7c6 d2d4 d7d5": ["e4e5", "e4d5", "b1c3"],
    
    # Scandinavian Defense (1. e4 d5)
    "e2e4 d7d5": ["e4d5"],
    "e2e4 d7d5 e4d5": ["d8d5", "g8f6"],
    "e2e4 d7d5 e4d5 d8d5": ["b1c3"],
    "e2e4 d7d5 e4d5 d8d5 b1c3": ["d8a5", "d8d8"],
    
    # --- 2. d4 Openings ---
    "d2d4": ["d7d5", "g8f6"],
    
    # 1. d4 d5
    "d2d4 d7d5": [
        "c2c4",  # Queen's Gambit
        "g1f3",  # Queen's Pawn Game
        "c1f4"   # London System
    ],
    
    # Queen's Gambit continuation
    "d2d4 d7d5 c2c4": ["e7e6", "c7c6", "d5c4"],
    "d2d4 d7d5 c2c4 e7e6": ["b1c3", "g1f3"],
    
    # King's Indian Defense after 1. d4 Nf6 2. c4 g6
    "d2d4 g8f6": ["c2c4"],
    "d2d4 g8f6 c2c4": ["g7g6"],
    "d2d4 g8f6 c2c4 g7g6": ["b1c3", "g2g3"],
    "d2d4 g8f6 c2c4 g7g6 b1c3": ["f8g7"],
    "d2d4 g8f6 c2c4 g7g6 b1c3 f8g7": ["e2e4"],
    "d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4": ["d7d6"],
    
    # --- 3. English Opening (1. c4) ---
    "c2c4": ["e7e5", "c7c5", "g8f6"],
    "c2c4 e7e5": ["b1c3"],
    "c2c4 e7e5 b1c3": ["g8f6", "b8c6"]
}

def get_book_move(board: chess.Board) -> chess.Move:
    """
    Looks up the board's current move history in the opening book.
    Returns a chess.Move if a book continuation exists, otherwise None.
    """
    # Build the space-separated UCI move history chain
    move_history = " ".join([m.uci() for m in board.move_stack])
    
    # Check if this state is in our book
    if move_history in UCI_OPENING_BOOK:
        possible_moves = UCI_OPENING_BOOK[move_history]
        if possible_moves:
            selected_uci = random.choice(possible_moves)
            # Verify the book move is actually legal in the current position
            move = chess.Move.from_uci(selected_uci)
            if move in board.legal_moves:
                return move
                
    return None
