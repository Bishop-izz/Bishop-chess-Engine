import sys
import os
import chess

# Add backend folder to path
sys.path.append(os.path.join(os.path.dirname(__file__), "..", ".."))

from backend.engine.chess_engine import ChessEngine
from backend.engine.evaluator import evaluate_board

def test_engine_mate_in_1():
    print("Initializing custom chess engine test...")
    engine = ChessEngine()
    
    # Scholar's mate position - Mate in 1 for White: Qxf7# (f3f7)
    scholars_mate_fen = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4"
    board = chess.Board(scholars_mate_fen)
    
    print("Board starting position:")
    print(board)
    print("\nStarting search at depth 3...")
    
    best_move, score = engine.get_best_move(board, depth_limit=3, time_limit=1.0)
    
    print(f"Search complete.")
    print(f"Best Move found: {best_move.uci()} ({board.san(best_move)})")
    print(f"Engine evaluation score: {score}")
    
    # Verify the move is correct (f3f7 is checkmate)
    assert best_move.uci() == "f3f7", f"Failed! Expected f3f7, but got {best_move.uci()}"
    print("Success! Custom Chess Engine successfully solved Mate-in-1.")

if __name__ == "__main__":
    test_engine_mate_in_1()
