import json
import math
import chess
import chess.pgn
import io
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional

from backend.database.db import get_db
from backend.database.models import Game, Analysis, User
from backend.routers.auth import get_current_user
from backend.engine.chess_engine import ChessEngine
from backend.engine.evaluator import evaluate_board
from backend.engine.book import get_book_move

router = APIRouter(prefix="/api/game", tags=["game"])
engine_instance = ChessEngine()

class MoveRequest(BaseModel):
    fen: str
    level: int = 1
    thinking_time: float = 3.0
    depth_limit: Optional[int] = None

class SaveGameRequest(BaseModel):
    opponent_name: str
    opponent_level: int
    player_color: str
    pgn: str
    fen: str
    result: str
    accuracy: int
    moves_list: List[dict]  # list of moves: [ { "move": "e2e4", "eval": 30, "classification": "Book" } ]

class AnalyzeRequest(BaseModel):
    pgn: str

def score_to_readable(score: int, turn: chess.Color) -> str:
    """Converts internal score to white-relative readable evaluation (e.g. +1.20, -0.40, #M2)."""
    # Engine score is relative to side to move. Convert to White-relative:
    white_score = score if turn == chess.WHITE else -score
    
    # Check for mate
    if abs(white_score) > 20000:
        mate_moves = 25000 - abs(white_score)
        if mate_moves < 0:
            mate_moves = 0
        sign = "#+" if white_score > 0 else "#-"
        return f"{sign}{mate_moves}"
    
    # Format centipawns to pawn unit
    val = white_score / 100.0
    return f"{'+' if val >= 0 else ''}{val:.2f}"

def get_centipawn_loss(before_score: int, after_score: int, turn: chess.Color) -> int:
    """Calculates the centipawn loss of a move from the perspective of the player who made it."""
    # Convert scores to active-player-relative (positive is good, negative is bad)
    p_before = before_score if turn == chess.WHITE else -before_score
    p_after = after_score if turn == chess.WHITE else -after_score
    
    # Loss is before_score - after_score (from active player's view)
    loss = p_before - p_after
    return max(0, loss)

def calculate_move_accuracy(cp_loss: int) -> float:
    """Calculates a move's accuracy percentage based on centipawn loss using an exponential decay curve."""
    # Chess.com-like accuracy scaling
    return math.exp(-0.005 * cp_loss) * 100.0

def detect_sacrifice(board: chess.Board, move: chess.Move) -> bool:
    """
    Detects if a move is a piece sacrifice.
    A sacrifice is when a player moves a piece to a square where it can be captured
    by a piece of lower value, or exchanges a higher value piece for a lower value one.
    """
    if not board.is_legal(move):
        return False
        
    attacker = board.piece_at(move.from_square)
    if not attacker:
        return False
        
    victim = board.piece_at(move.to_square)
    attacker_val = get_piece_static_value(attacker.piece_type)
    victim_val = get_piece_static_value(victim.piece_type) if victim else 0
    
    # Case 1: Capture of a lower-value piece (e.g. Rook captures Knight, net loss if retaken)
    # If the capture square is defended by the opponent, we are offering a material net loss
    net_exchange = victim_val - attacker_val
    
    # Is the square defended?
    board.push(move)
    is_defended = board.is_attacked_by(board.turn, move.to_square)
    board.pop()
    
    if is_defended and net_exchange < 0:
        return True
        
    # Case 2: Moving a piece to a square where it can be captured by a lower value piece
    # We check if after the move, the piece is attacked by a lower value piece
    board.push(move)
    opponent = board.turn
    for attacker_sq in board.attackers(opponent, move.to_square):
        opp_piece = board.piece_at(attacker_sq)
        if opp_piece and get_piece_static_value(opp_piece.piece_type) < attacker_val:
            board.pop()
            return True
    board.pop()
    
    return False

def get_piece_static_value(piece_type: chess.PieceType) -> int:
    if piece_type == chess.PAWN: return 1
    if piece_type == chess.KNIGHT: return 3
    if piece_type == chess.BISHOP: return 3
    if piece_type == chess.ROOK: return 5
    if piece_type == chess.QUEEN: return 9
    if piece_type == chess.KING: return 100
    return 0

@router.get("/legal-moves")
def get_legal_moves(fen: str):
    """
    Returns list of all legal moves for a given FEN in UCI format.
    """
    try:
        board = chess.Board(fen)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid FEN string")
    return {"legal_moves": [m.uci() for m in board.legal_moves]}

class ApplyMoveRequest(BaseModel):
    fen: str
    move_uci: str

@router.post("/apply-move")
def apply_move(req: ApplyMoveRequest):
    """
    Executes a move on a given FEN position, returning the new position metadata.
    """
    try:
        board = chess.Board(req.fen)
        move = chess.Move.from_uci(req.move_uci)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid FEN or Move")
        
    if move not in board.legal_moves:
        # Auto-promote to Queen if pawn move is illegal but promotion is legal
        promo_move = chess.Move.from_uci(req.move_uci + "q")
        if promo_move in board.legal_moves:
            move = promo_move
        else:
            raise HTTPException(status_code=400, detail="Illegal move")
            
    san = board.san(move)
    is_capture = board.is_capture(move)
    board.push(move)
    
    # Check if opponent king square is in check
    check_sq = None
    if board.is_check():
        # Find king of active side (whose turn it is now)
        king_sq = board.king(board.turn)
        if king_sq is not None:
            check_sq = chess.square_name(king_sq)
            
    return {
        "new_fen": board.fen(),
        "san": san,
        "is_capture": is_capture,
        "is_check": board.is_check(),
        "check_square": check_sq,
        "is_game_over": board.is_game_over(),
        "result": board.result() if board.is_game_over() else "*"
    }


@router.post("/move")
def get_move(req: MoveRequest):
    """
    Computes the best move for the AI engine based on Level and FEN.
    """
    try:
        board = chess.Board(req.fen)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid FEN string")
        
    if board.is_game_over():
        return {"error": "Game is already over", "game_over": True}
        
    # 1. Check opening book
    book_move = get_book_move(board)
    if book_move:
        move_uci = book_move.uci()
        san_move = board.san(book_move)
        board.push(book_move)
        score = evaluate_board(board)
        return {
            "best_move": move_uci,
            "san_move": san_move,
            "new_fen": board.fen(),
            "eval": score_to_readable(score, board.turn),
            "is_book_move": True,
            "nodes": 0
        }
        
    # 2. Level depth configuration
    # Level 1 (400 ELO): Depth 1, random moves 25% of the time
    # Level 2 (800 ELO): Depth 2, random moves 10% of the time
    # Level 3 (1200 ELO): Depth 2, full evaluation
    # Level 4 (1600 ELO): Depth 3, transposition table, move ordering
    # Level 5 (2000 ELO): Depth 4, full search
    # Level 6 (Master): Depth 5/6, full Search with time limit
    depth = req.depth_limit or {
        1: 1,
        2: 2,
        3: 2,
        4: 3,
        5: 4,
        6: 5
    }.get(req.level, 2)
    
    # Blunder injection for low levels
    if req.level == 1 and random_chance(0.25):
        # Pick random move
        best_move = random.choice(list(board.legal_moves))
        score = evaluate_board(board)
    elif req.level == 2 and random_chance(0.10):
        best_move = random.choice(list(board.legal_moves))
        score = evaluate_board(board)
    else:
        # Run ChessEngine search
        best_move, score = engine_instance.get_best_move(board, depth_limit=depth, time_limit=req.thinking_time)
        
    # Apply move
    if best_move:
        san_move = board.san(best_move)
        move_uci = best_move.uci()
        board.push(best_move)
        new_fen = board.fen()
        eval_str = score_to_readable(score, board.turn)
    else:
        raise HTTPException(status_code=500, detail="Engine search failed to return a move")
        
    return {
        "best_move": move_uci,
        "san_move": san_move,
        "new_fen": new_fen,
        "eval": eval_str,
        "is_book_move": False,
        "nodes": engine_instance.nodes_visited
    }

def random_chance(prob: float) -> bool:
    import random
    return random.random() < prob

@router.post("/save")
def save_game(req: SaveGameRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Saves a completed chess game, updates user stats and ratings.
    """
    new_game = Game(
        user_id=current_user.id,
        opponent_name=req.opponent_name,
        opponent_level=req.opponent_level,
        player_color=req.player_color,
        pgn=req.pgn,
        fen=req.fen,
        result=req.result,
        accuracy=req.accuracy,
        moves_json=json.dumps(req.moves_list)
    )
    db.add(new_game)
    
    # Update user statistics
    if req.result == "1-0":
        if req.player_color == "white":
            current_user.wins += 1
            current_user.rating += 15
        else:
            current_user.losses += 1
            current_user.rating -= 12
    elif req.result == "0-1":
        if req.player_color == "black":
            current_user.wins += 1
            current_user.rating += 15
        else:
            current_user.losses += 1
            current_user.rating -= 12
    elif req.result == "1/2-1/2":
        current_user.draws += 1
        current_user.rating += 2
        
    # Cap ELO floor
    if current_user.rating < 100:
        current_user.rating = 100
        
    db.commit()
    db.refresh(new_game)
    db.refresh(current_user)
    
    return {"status": "success", "game_id": new_game.id, "new_rating": current_user.rating}

@router.get("/recent")
def get_recent_games(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Returns the logged-in user's recent games."""
    games = db.query(Game).filter(Game.user_id == current_user.id).order_by(Game.played_at.desc()).limit(10).all()
    result = []
    for g in games:
        result.append({
            "id": g.id,
            "opponent_name": g.opponent_name,
            "opponent_level": g.opponent_level,
            "player_color": g.player_color,
            "result": g.result,
            "accuracy": g.accuracy,
            "played_at": g.played_at.strftime("%Y-%m-%d %H:%M:%S")
        })
    return result

@router.post("/analyze")
def analyze_game(req: AnalyzeRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Performs full post-game analysis on a PGN.
    Analyzes and classifies every move (Brilliant, Blunder, Best, Book, etc.),
    generates evaluation points for the chart, and provides accuracy rates.
    """
    pgn_io = io.StringIO(req.pgn)
    game = chess.pgn.read_game(pgn_io)
    
    if not game:
        raise HTTPException(status_code=400, detail="Invalid PGN string")
        
    board = game.board()
    moves = list(game.mainline_moves())
    
    eval_history = []
    move_details = []
    
    # Initial board state evaluation
    current_eval = evaluate_board(board)
    eval_history.append(current_eval)
    
    engine = ChessEngine()
    total_accuracy_sum = 0
    analyzed_moves_count = 0
    
    for i, move in enumerate(moves):
        turn = board.turn
        san_move = board.san(move)
        uci_move = move.uci()
        
        # 1. Search for engine's best alternative before move (depth 4)
        best_engine_move, best_score = engine.get_best_move(board, depth_limit=4, time_limit=0.5)
        
        # 2. Check if move matches opening book
        is_book = get_book_move(board)
        
        # 3. Check if move is forced (only 1 legal move)
        legal_moves = list(board.legal_moves)
        is_forced = len(legal_moves) == 1
        
        # 4. Check if piece sacrifice exists
        is_sacrifice = detect_sacrifice(board, move)
        
        # Make user move
        board.push(move)
        
        # 5. Evaluate board state after move
        after_score = evaluate_board(board)
        eval_history.append(after_score)
        
        # Compute loss
        cp_loss = get_centipawn_loss(best_score, after_score, turn)
        move_acc = calculate_move_accuracy(cp_loss)
        
        # Move classification rules
        classification = "Good"
        explanation = "A solid, playable move."
        
        # Check Book Move
        if is_book and uci_move == is_book.uci():
            classification = "Book Move"
            explanation = "Opening theory. You are following established paths."
            move_acc = 100.0
        # Check Best Move
        elif uci_move == best_engine_move.uci() or cp_loss <= 5:
            classification = "Best Move"
            explanation = "The best possible move in this position."
            move_acc = 100.0
        # Check Brilliant
        elif is_sacrifice and cp_loss <= 20 and after_score * (1 if turn == chess.WHITE else -1) >= -100:
            classification = "Brilliant"
            explanation = "A spectacular piece sacrifice that works!"
            move_acc = 100.0
        # Check Forced
        elif is_forced:
            classification = "Forced Move"
            explanation = "The only legal move available."
            move_acc = 100.0
        # Check Blunder
        elif cp_loss > 200:
            classification = "Blunder"
            explanation = "A major mistake that severely damages your position."
        # Check Mistake
        elif cp_loss > 100:
            classification = "Mistake"
            explanation = "A notable error giving your opponent an advantage."
        # Check Inaccuracy
        elif cp_loss > 50:
            classification = "Inaccuracy"
            explanation = "A sub-optimal move. You had better options."
        # Check Excellent
        elif cp_loss <= 20:
            classification = "Excellent"
            explanation = "A strong move close to the engine's top choice."
            
        total_accuracy_sum += move_acc
        analyzed_moves_count += 1
        
        move_details.append({
            "ply": i + 1,
            "san": san_move,
            "uci": uci_move,
            "color": "white" if turn == chess.WHITE else "black",
            "eval": score_to_readable(after_score, board.turn),
            "score": after_score,
            "classification": classification,
            "explanation": explanation,
            "best_continuation": best_engine_move.uci() if best_engine_move else None
        })
        
    # Calculate overall game accuracy
    game_accuracy = int(total_accuracy_sum / max(1, analyzed_moves_count))
    
    # Store or just return analysis
    analysis_report = {
        "accuracy": game_accuracy,
        "eval_graph": eval_history,
        "moves_analysis": move_details
    }
    
    return analysis_report
