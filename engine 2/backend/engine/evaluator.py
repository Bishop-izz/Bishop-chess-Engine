import chess

# Static evaluation weights for pieces
PIECE_VALUES = {
    chess.PAWN: 100,
    chess.KNIGHT: 320,
    chess.BISHOP: 330,
    chess.ROOK: 500,
    chess.QUEEN: 900,
    chess.KING: 20000
}

# Piece-Square Tables (PSTs) from White's perspective
# A positive value means White has an advantage on that square
# A negative value means White is penalized on that square
# The tables are stored from rank 8 (index 0) to rank 1 (index 7), and file a (col 0) to file h (col 7)
# For Black, we flip the row index (8 - rank).

PAWN_PST = [
    [0,   0,   0,   0,   0,   0,   0,   0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,   5, 10, 25, 25, 10,  5,  5],
    [0,   0,  0, 20, 20,  0,  0,  0],
    [5,  -5,-10,  0,  0,-10, -5,  5],
    [5,  10, 10,-20,-20, 10, 10,  5],
    [0,   0,   0,   0,   0,   0,   0,   0]
]

KNIGHT_PST = [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
]

BISHOP_PST = [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20]
]

ROOK_PST = [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [5, 10, 10, 10, 10, 10, 10,  5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [0,  0,  0,  5,  5,  0,  0,  0]
]

QUEEN_PST = [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [-5,  0,  5,  5,  5,  5,  0, -5],
    [0,  0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  5,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20]
]

# King tables for middle game (safety first) and end game (active king)
KING_MIDDLE_PST = [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [20, 20,  0,  0,  0,  0, 20, 20],
    [20, 30, 10,  0,  0, 10, 30, 20]
]

KING_END_PST = [
    [-50,-40,-30,-20,-20,-30,-40,-50],
    [-30,-20,-10,  0,  0,-10,-20,-30],
    [-30,-10, 20, 30, 30, 20,-10,-30],
    [-30,-10, 30, 40, 40, 30,-10,-30],
    [-30,-10, 30, 40, 40, 30,-10,-30],
    [-30,-10, 20, 30, 30, 20,-10,-30],
    [-30,-30,  0,  0,  0,  0,-30,-30],
    [-50,-30,-30,-30,-30,-30,-30,-50]
]

def is_endgame(board: chess.Board) -> bool:
    """
    Determines if the position is an endgame.
    Endgame is defined as:
    1. Both sides have no queens.
    2. Each side with a queen has at most one other major/minor piece.
    """
    w_queen = len(board.pieces(chess.QUEEN, chess.WHITE))
    b_queen = len(board.pieces(chess.QUEEN, chess.BLACK))
    
    if w_queen == 0 and b_queen == 0:
        return True
        
    w_minor_major = (
        len(board.pieces(chess.ROOK, chess.WHITE)) +
        len(board.pieces(chess.KNIGHT, chess.WHITE)) +
        len(board.pieces(chess.BISHOP, chess.WHITE))
    )
    b_minor_major = (
        len(board.pieces(chess.ROOK, chess.BLACK)) +
        len(board.pieces(chess.KNIGHT, chess.BLACK)) +
        len(board.pieces(chess.BISHOP, chess.BLACK))
    )
    
    if w_queen > 0 and w_minor_major <= 1:
        if b_queen > 0 and b_minor_major <= 1:
            return True
            
    return False

def evaluate_board(board: chess.Board) -> int:
    """
    Returns a static evaluation of the board in centipawns from White's perspective.
    Positive score -> White advantage.
    Negative score -> Black advantage.
    """
    if board.is_checkmate():
        # If it's White's turn, then White is mated (negative score)
        return -30000 if board.turn == chess.WHITE else 30000
    if board.is_stalemate() or board.is_insufficient_material() or board.is_fifty_moves():
        return 0

    score = 0
    endgame = is_endgame(board)

    # Sum material and positional values
    for square in chess.SQUARES:
        piece = board.piece_at(square)
        if not piece:
            continue

        piece_type = piece.piece_type
        color = piece.color
        
        # Determine row and col (0-7). 
        # python-chess coordinates start from a1 (index 0, row 7, col 0) to h8 (index 63, row 0, col 7)
        # So rank is square // 8 (0 to 7 representing rank 1 to 8). We invert the rank for White perspective: row = 7 - rank
        rank = square // 8
        col = square % 8
        row = 7 - rank
        
        # Position table lookups
        pst_value = 0
        if color == chess.WHITE:
            w_row, w_col = row, col
            if piece_type == chess.PAWN:
                pst_value = PAWN_PST[w_row][w_col]
            elif piece_type == chess.KNIGHT:
                pst_value = KNIGHT_PST[w_row][w_col]
            elif piece_type == chess.BISHOP:
                pst_value = BISHOP_PST[w_row][w_col]
            elif piece_type == chess.ROOK:
                pst_value = ROOK_PST[w_row][w_col]
            elif piece_type == chess.QUEEN:
                pst_value = QUEEN_PST[w_row][w_col]
            elif piece_type == chess.KING:
                pst_value = KING_END_PST[w_row][w_col] if endgame else KING_MIDDLE_PST[w_row][w_col]
            
            score += PIECE_VALUES[piece_type] + pst_value
        else:
            # Black's perspective: horizontal flip of columns is optional, but vertical flip is required (row is flipped)
            # Black pieces on rank 8 (row 0) map to White pieces on rank 1 (row 7)
            b_row, b_col = 7 - row, col
            if piece_type == chess.PAWN:
                pst_value = PAWN_PST[b_row][b_col]
            elif piece_type == chess.KNIGHT:
                pst_value = KNIGHT_PST[b_row][b_col]
            elif piece_type == chess.BISHOP:
                pst_value = BISHOP_PST[b_row][b_col]
            elif piece_type == chess.ROOK:
                pst_value = ROOK_PST[b_row][b_col]
            elif piece_type == chess.QUEEN:
                pst_value = QUEEN_PST[b_row][b_col]
            elif piece_type == chess.KING:
                pst_value = KING_END_PST[b_row][b_col] if endgame else KING_MIDDLE_PST[b_row][b_col]
                
            score -= PIECE_VALUES[piece_type] + pst_value

    # Positional evaluation adjustments:
    # Bishop pair bonus (+30 centipawns)
    if len(board.pieces(chess.BISHOP, chess.WHITE)) >= 2:
        score += 30
    if len(board.pieces(chess.BISHOP, chess.BLACK)) >= 2:
        score -= 30
        
    return score
