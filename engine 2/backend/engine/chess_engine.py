import chess
import time
import random
from backend.engine.evaluator import evaluate_board

# Constants for Transposition Table flags
EXACT = 0
LOWERBOUND = 1  # Beta cut-off
UPPERBOUND = 2  # Alpha cut-off

# Score boundaries
MATE_VALUE = 25000
INFINITE = 300000

class ZobristHash:
    """
    Implements Zobrist hashing for unique board state representation.
    """
    def __init__(self):
        # Seed the random number generator for reproducible hashes
        random.seed(42)
        
        # 64 squares, 6 piece types, 2 colors
        self.pieces = {}
        for pt in [chess.PAWN, chess.KNIGHT, chess.BISHOP, chess.ROOK, chess.QUEEN, chess.KING]:
            self.pieces[pt] = {
                chess.WHITE: [random.getrandbits(64) for _ in range(64)],
                chess.BLACK: [random.getrandbits(64) for _ in range(64)]
            }
            
        self.black_to_move = random.getrandbits(64)
        
        # 16 possible castling right combinations
        self.castling = [random.getrandbits(64) for _ in range(16)]
        
        # En passant file (8 files)
        self.ep_files = [random.getrandbits(64) for _ in range(8)]
        
    def compute_hash(self, board: chess.Board) -> int:
        h = 0
        for sq in chess.SQUARES:
            piece = board.piece_at(sq)
            if piece:
                h ^= self.pieces[piece.piece_type][piece.color][sq]
                
        if board.turn == chess.BLACK:
            h ^= self.black_to_move
            
        # Castling rights combination (0 to 15)
        # White Kingside = 1, Queenside = 2, Black Kingside = 4, Queenside = 8
        castling_idx = 0
        if board.has_kingside_castling_rights(chess.WHITE):
            castling_idx |= 1
        if board.has_queenside_castling_rights(chess.WHITE):
            castling_idx |= 2
        if board.has_kingside_castling_rights(chess.BLACK):
            castling_idx |= 4
        if board.has_queenside_castling_rights(chess.BLACK):
            castling_idx |= 8
        h ^= self.castling[castling_idx]
        
        # En passant
        if board.has_legal_en_passant():
            ep_file = chess.square_file(board.ep_square)
            h ^= self.ep_files[ep_file]
            
        return h

# Initialize a global Zobrist instance
ZOBRIST = ZobristHash()

class ChessEngine:
    """
    Custom Chess Engine implementing Minimax Search, Alpha-Beta Pruning,
    Move Ordering, Transposition Tables, Quiescence Search, and Iterative Deepening.
    """
    def __init__(self):
        self.transposition_table = {}  # key: hash -> val: (depth, flag, score, best_move)
        self.nodes_visited = 0
        self.time_limit = 3.0  # Default time limit in seconds
        self.start_time = 0
        self.search_cancelled = False
        
    def clear_transposition_table(self):
        self.transposition_table.clear()
        
    def check_time(self):
        """Checks if the search time limit has been exceeded."""
        if self.start_time > 0 and (time.time() - self.start_time) >= self.time_limit:
            self.search_cancelled = True
            
    def get_best_move(self, board: chess.Board, depth_limit: int = 4, time_limit: float = 3.0) -> tuple:
        """
        Runs Iterative Deepening to search for the best move within depth and time limits.
        Returns (best_move, score).
        """
        self.time_limit = time_limit
        self.start_time = time.time()
        self.search_cancelled = False
        self.nodes_visited = 0
        
        # Clear TT if it gets too large (> 500,000 entries) to prevent OOM
        if len(self.transposition_table) > 500000:
            self.clear_transposition_table()
            
        best_move = None
        best_score = 0
        
        # Iterative Deepening
        for current_depth in range(1, depth_limit + 1):
            if self.search_cancelled:
                break
                
            # Perform alpha-beta search
            # We search with full alpha-beta bounds
            score, move = self.search(board, current_depth, 0, -INFINITE, INFINITE)
            
            # If the search completed without being interrupted, save the results
            if not self.search_cancelled:
                best_move = move
                best_score = score
                
            # Stop if we found a mate in our favor or if time is running out
            if abs(best_score) > MATE_VALUE - 100:
                break
                
        # Fallback if no move is found (e.g. timeout on depth 1)
        if best_move is None:
            # Pick the first legal move or a random legal move
            legal_moves = list(board.legal_moves)
            if legal_moves:
                best_move = legal_moves[0]
                best_score = evaluate_board(board)
                
        return best_move, best_score

    def order_moves(self, board: chess.Board, moves: list, tt_move: chess.Move = None) -> list:
        """
        Orders moves to improve Alpha-Beta pruning efficiency.
        """
        move_scores = []
        for move in moves:
            score = 0
            
            # 1. Transposition table recommendation gets highest priority
            if tt_move and move == tt_move:
                score += 10000
                
            # 2. Captures sorted by MVV-LVA (Most Valuable Victim - Least Valuable Aggressor)
            if board.is_capture(move):
                victim = board.piece_at(move.to_square)
                attacker = board.piece_at(move.from_square)
                
                victim_val = evaluate_board_piece_value(victim) if victim else 100  # Default to Pawn for en passant
                attacker_val = evaluate_board_piece_value(attacker) if attacker else 100
                
                score += 1000 + (victim_val * 10 - attacker_val)
                
            # 3. Promotions
            if move.promotion:
                score += 900
                
            # 4. Castling
            if board.is_castling(move):
                score += 50
                
            # 5. Check-giving moves
            if board.gives_check(move):
                score += 80
                
            move_scores.append((score, move))
            
        # Sort in descending order of scores
        move_scores.sort(key=lambda x: x[0], reverse=True)
        return [move for _, move in move_scores]

    def search(self, board: chess.Board, depth: int, ply: int, alpha: int, beta: int) -> tuple:
        """
        Alpha-Beta Minimax search with Transposition Table lookup.
        Returns (score, best_move).
        """
        self.check_time()
        if self.search_cancelled:
            return 0, None
            
        self.nodes_visited += 1
        
        # Check mate / draw
        if board.is_checkmate():
            return -MATE_VALUE + ply, None
        if board.is_game_over():
            return 0, None
            
        # Zobrist hash lookup
        pos_hash = ZOBRIST.compute_hash(board)
        tt_entry = self.transposition_table.get(pos_hash)
        
        tt_move = None
        if tt_entry:
            tt_depth, tt_flag, tt_score, tt_best_move = tt_entry
            
            # Correct mate score relative to current ply
            if abs(tt_score) > MATE_VALUE - 100:
                if tt_score > 0:
                    tt_score -= ply
                else:
                    tt_score += ply
                    
            if tt_depth >= depth:
                if tt_flag == EXACT:
                    return tt_score, tt_best_move
                elif tt_flag == LOWERBOUND and tt_score >= beta:
                    return tt_score, tt_best_move
                elif tt_flag == UPPERBOUND and tt_score <= alpha:
                    return tt_score, tt_best_move
                    
            tt_move = tt_best_move
            
        # Leaf node: enter Quiescence Search
        if depth <= 0:
            return self.quiescence_search(board, alpha, beta), None
            
        # Move generation & ordering
        legal_moves = list(board.legal_moves)
        ordered_moves = self.order_moves(board, legal_moves, tt_move)
        
        best_move = None
        best_score = -INFINITE
        flag = UPPERBOUND
        
        for move in ordered_moves:
            board.push(move)
            # Search opponent's perspective (negamax-like structure)
            score, _ = self.search(board, depth - 1, ply + 1, -beta, -alpha)
            score = -score
            board.pop()
            
            if self.search_cancelled:
                return 0, None
                
            if score > best_score:
                best_score = score
                best_move = move
                
            if score > alpha:
                alpha = score
                flag = EXACT
                
            if score >= beta:
                # Store beta cutoff in Transposition Table
                tt_score_save = score
                if abs(score) > MATE_VALUE - 100:
                    tt_score_save = score + ply if score > 0 else score - ply
                self.transposition_table[pos_hash] = (depth, LOWERBOUND, tt_score_save, best_move)
                return score, best_move
                
        # Store exact or alpha cutoff in Transposition Table
        tt_score_save = best_score
        if abs(best_score) > MATE_VALUE - 100:
            tt_score_save = best_score + ply if best_score > 0 else best_score - ply
        self.transposition_table[pos_hash] = (depth, flag, tt_score_save, best_move)
        
        return best_score, best_move

    def quiescence_search(self, board: chess.Board, alpha: int, beta: int) -> int:
        """
        Quiescence Search to evaluate noisy positions (captures/checks) at leaf nodes.
        """
        self.check_time()
        if self.search_cancelled:
            return 0
            
        self.nodes_visited += 1
        
        # Static evaluation bound (Stand Pat)
        stand_pat = evaluate_board(board)
        
        # From White's perspective in negamax, evaluate_board is white-oriented.
        # But we need it relative to the side to move:
        side_mult = 1 if board.turn == chess.WHITE else -1
        score = stand_pat * side_mult
        
        if score >= beta:
            return beta
        if score > alpha:
            alpha = score
            
        # Generate capture moves only
        # We search legal moves that capture opponent pieces
        capture_moves = [move for move in board.legal_moves if board.is_capture(move)]
        ordered_captures = self.order_moves(board, capture_moves)
        
        for move in ordered_captures:
            board.push(move)
            score = -self.quiescence_search(board, -beta, -alpha)
            board.pop()
            
            if self.search_cancelled:
                return 0
                
            if score >= beta:
                return beta
            if score > alpha:
                alpha = score
                
        return alpha

def evaluate_board_piece_value(piece: chess.Piece) -> int:
    """Helper to get static integer value of a piece type."""
    if piece.piece_type == chess.PAWN:
        return 100
    elif piece.piece_type == chess.KNIGHT:
        return 320
    elif piece.piece_type == chess.BISHOP:
        return 330
    elif piece.piece_type == chess.ROOK:
        return 500
    elif piece.piece_type == chess.QUEEN:
        return 900
    elif piece.piece_type == chess.KING:
        return 20000
    return 0
