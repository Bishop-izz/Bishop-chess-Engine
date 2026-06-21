from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any

router = APIRouter(prefix="/api/openings", tags=["openings"])

class ExploreRequest(BaseModel):
    fen: str
    moves_history: List[str]

# Static database of the 9 requested openings
OPENINGS_DATABASE = {
    "sicilian": {
        "name": "Sicilian Defense",
        "eco": "B20",
        "moves": ["e2e4", "c7c5"],
        "moves_san": "1. e4 c5",
        "description": "The Sicilian Defense is the most popular and best-scoring response to White's 1.e4. By playing 1...c5, Black fights for the center dynamically by using a flank pawn rather than the e-pawn, creating an asymmetrical position.",
        "ideas": "Black controls the critical d4 square and secures a queen-side pawn majority in the center. White typically opens the center with d4, leading to sharp tactical play.",
        "variations": [
            {"name": "Najdorf Variation", "moves": "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6"},
            {"name": "Dragon Variation", "moves": "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6"},
            {"name": "Classical Variation", "moves": "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 Nc6"}
        ],
        "traps": [
            {
                "name": "Siberian Trap",
                "moves": "1. e4 c5 2. d4 cxd4 3. c3 dxc3 4. Nxc3 Nc6 5. Nf3 e6 6. Bc4 Qc7 7. O-O Nf6 8. Qe2 Ng4 9. h3 Nd4!",
                "explanation": "White is hit by a tactical overload. The Knight on d4 attacks the Queen and exposes the h2 checkmate threat by the Knight on g4 if White captures."
            }
        ]
    },
    "ruy_lopez": {
        "name": "Ruy Lopez",
        "eco": "C60",
        "moves": ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5"],
        "moves_san": "1. e4 e5 2. Nf3 Nc6 3. Bb5",
        "description": "Also known as the Spanish Game, the Ruy Lopez is one of the oldest and most thoroughly analyzed openings in chess history. Named after 16th-century priest Ruy Lopez de Segura.",
        "ideas": "White attacks the Knight on c6, which defends Black's e5 pawn. White hopes to build central pressure and castling safety.",
        "variations": [
            {"name": "Morphy Defense", "moves": "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6"},
            {"name": "Berlin Defense", "moves": "1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6"},
            {"name": "Marshall Attack", "moves": "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 O-O 8. c3 d5!"}
        ],
        "traps": [
            {
                "name": "Noah's Ark Trap",
                "moves": "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 d6 5. d4 b5 6. Bb3 Nxd4 7. Nxd4 exd4 8. Qxd4?? c5 9. Qd5 Be6 10. Qc6+ Bd7 11. Qd5 c4",
                "explanation": "White's light-squared bishop gets trapped on b3 by Black's advancing queenside pawns."
            }
        ]
    },
    "italian": {
        "name": "Italian Game",
        "eco": "C50",
        "moves": ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"],
        "moves_san": "1. e4 e5 2. Nf3 Nc6 3. Bc4",
        "description": "The Italian Game is a classical chess opening beginning with White placing their bishop on c4, targeting Black's vulnerable f7 pawn and contesting the center.",
        "ideas": "White aims to castle quickly and push d4 to establish a powerful pawn duo in the center.",
        "variations": [
            {"name": "Giuoco Piano", "moves": "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5"},
            {"name": "Two Knights Defense", "moves": "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6"},
            {"name": "Evans Gambit", "moves": "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4!"}
        ],
        "traps": [
            {
                "name": "Blackburne Shilling Gambit Trap",
                "moves": "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4? 4. Nxe5? Qg5! 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#",
                "explanation": "White fell for greedy capturing. The Knight on f3 delivers a beautiful smothered mate because White's bishop cannot block it."
            }
        ]
    },
    "french": {
        "name": "French Defense",
        "eco": "C00",
        "moves": ["e2e4", "e7e6"],
        "moves_san": "1. e4 e6",
        "description": "The French Defense is a solid, positional defense where Black challenges White's center with a quick d7-d5. It leads to closed, strategic pawn structures.",
        "ideas": "Black creates a secure defense wall but temporarily locks in their light-squared bishop on c8. Black attacks White's pawn chain with c5.",
        "variations": [
            {"name": "Advance Variation", "moves": "1. e4 e6 2. d4 d5 3. e5"},
            {"name": "Exchange Variation", "moves": "1. e4 e6 2. d4 d5 3. exd5 exd5"},
            {"name": "Tarrasch Variation", "moves": "1. e4 e6 2. d4 d5 3. Nd2"}
        ],
        "traps": [
            {
                "name": "Légal Trap variant",
                "moves": "1. e4 e6 2. d4 d5 3. Nc3 Bb4 4. Nge2 dxe4 5. a3 Be7 6. Nxe4 Nf6 7. N2g3 O-O 8. Bd3 Qxd4?? 9. Bh6! gxh6?? 10. Nxf6+ Qxf6 11. Nh5",
                "explanation": "Black captures a poisoned pawn, allowing White's pieces to swarm the exposed king."
            }
        ]
    },
    "caro_kann": {
        "name": "Caro-Kann Defense",
        "eco": "B12",
        "moves": ["e2e4", "c7c6"],
        "moves_san": "1. e4 c6",
        "description": "The Caro-Kann is a highly resilient defense similar to the French, but with the key advantage that Black keeps their light-squared bishop free to develop.",
        "ideas": "Black supports the d5 push with c6. Position is extremely solid and avoids early mating traps.",
        "variations": [
            {"name": "Classical Variation", "moves": "1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5"},
            {"name": "Advance Variation", "moves": "1. e4 c6 2. d4 d5 3. e5 Bf5"},
            {"name": "Fantasy Variation", "moves": "1. e4 c6 2. d4 d5 3. f3"}
        ],
        "traps": [
            {
                "name": "Smothered Mate Trap",
                "moves": "1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Qe2 Ngf6?? 6. Nd6#",
                "explanation": "Black fails to protect the e6 square from the knight. The d-pawn cannot capture the knight because it is pinned by White's Queen."
            }
        ]
    },
    "queens_gambit": {
        "name": "Queen's Gambit",
        "eco": "D06",
        "moves": ["d2d4", "d7d5", "c2c4"],
        "moves_san": "1. d4 d5 2. c4",
        "description": "The Queen's Gambit is one of the oldest and most popular openings, where White offers a flank pawn to gain control of the center and open lines.",
        "ideas": "White wants to exchange their c-pawn for Black's d-pawn to secure central superiority.",
        "variations": [
            {"name": "Accepted (QGA)", "moves": "1. d4 d5 2. c4 dxc4"},
            {"name": "Declined (QGD)", "moves": "1. d4 d5 2. c4 e6"},
            {"name": "Slav Defense", "moves": "1. d4 d5 2. c4 c6"}
        ],
        "traps": [
            {
                "name": "Albin Countergambit Trap",
                "moves": "1. d4 d5 2. c4 e5 3. dxe5 d4 4. e3? Bb4+ 5. Bd2 dxe3! 6. Bxb4?? exf2+ 7. Ke2 fxg1=N+!",
                "explanation": "Black promotes to a Knight with check, dismantling White's defense and winning the game."
            }
        ]
    },
    "kings_indian": {
        "name": "King's Indian Defense",
        "eco": "E61",
        "moves": ["d2d4", "g8f6", "c2c4", "g7g6"],
        "moves_san": "1. d4 Nf6 2. c4 g6",
        "description": "The King's Indian is a hypermodern opening where Black allows White to occupy the center with pawns, planning to attack and undermine it later.",
        "ideas": "Black structures around a kingside fianchetto (Bg7) and strikes back with e5 or c5.",
        "variations": [
            {"name": "Classical Variation", "moves": "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5"},
            {"name": "Sämisch Variation", "moves": "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. f3"},
            {"name": "Four Pawns Attack", "moves": "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. f4"}
        ],
        "traps": [
            {
                "name": "Center Pawn Blunder",
                "moves": "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. h3 e5 7. dxe5 dxe5 8. Qxd8 Rxd8 9. Nxe5?? Nxe4!",
                "explanation": "White takes the pawn but is hit by a discovery. Black regains the pawn with better position."
            }
        ]
    },
    "english": {
        "name": "English Opening",
        "eco": "A10",
        "moves": ["c2c4"],
        "moves_san": "1. c4",
        "description": "The English Opening is a flank opening where White fights for the central d5 square using the c-pawn, keeping options open for the other pawns.",
        "ideas": "White develops a flexible structure, often fianchettoing the king's bishop (g3-Bg2).",
        "variations": [
            {"name": "Symmetrical Variation", "moves": "1. c4 c5"},
            {"name": "Reversed Sicilian", "moves": "1. c4 e5"},
            {"name": "Anglo-Indian Defense", "moves": "1. c4 Nf6"}
        ],
        "traps": [
            {
                "name": "Keres Defense Trap",
                "moves": "1. c4 e5 2. Nc3 Nf6 3. g3 c6 4. d4 exd4 5. Qxd4 d5 6. Bg2 c5 7. Qe5+ Be7 8. Nxd5 O-O?? 9. Nxe7+",
                "explanation": "Black overlooks White's simple knight capture, dropping a bishop and ruining their king safety."
            }
        ]
    },
    "scandinavian": {
        "name": "Scandinavian Defense",
        "eco": "B01",
        "moves": ["e2e4", "d7d5"],
        "moves_san": "1. e4 d5",
        "description": "The Scandinavian Defense immediately challenges White's center. It forces an open position on move one, often resulting in queen development.",
        "ideas": "Black aims to simplify the game early and create active piece play on the semi-open files.",
        "variations": [
            {"name": "Main Line", "moves": "1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5"},
            {"name": "Modern Variation", "moves": "1. e4 d5 2. exd5 Nf6"},
            {"name": "Gubinsky-Melts Defense", "moves": "1. e4 d5 2. exd5 Qxd5 3. Nc3 Qd6"}
        ],
        "traps": [
            {
                "name": "Tennison Gambit Trap",
                "moves": "1. e4 d5 2. Nf3 dxe4 3. Ng5 Nf6 4. d3 exd3 5. Bxd3 h6?? 6. Nxf7! Kxf7 7. Bg6+ Kxg6 8. Qxd8",
                "explanation": "White lures the king out with a sacrifice, leaving the black Queen unguarded on d8."
            }
        ]
    }
}

# Move trees representing opening explorer statistics
# Keys are moves lists represented as space-separated string
EXPLORER_MOVE_TREE = {
    "": [
        {"move": "e4", "san": "e4", "white_win": 38, "black_win": 32, "draw": 30, "count": 1205342},
        {"move": "d4", "san": "d4", "white_win": 40, "black_win": 30, "draw": 30, "count": 984534},
        {"move": "c4", "san": "c4", "white_win": 37, "black_win": 28, "draw": 35, "count": 450123},
        {"move": "Nf3", "san": "Nf3", "white_win": 36, "black_win": 27, "draw": 37, "count": 412563}
    ],
    "e4": [
        {"move": "c5", "san": "c5", "white_win": 36, "black_win": 34, "draw": 30, "count": 521402},
        {"move": "e5", "san": "e5", "white_win": 38, "black_win": 32, "draw": 30, "count": 410293},
        {"move": "e6", "san": "e6", "white_win": 39, "black_win": 30, "draw": 31, "count": 185432},
        {"move": "c6", "san": "c6", "white_win": 37, "black_win": 29, "draw": 34, "count": 150243},
        {"move": "d5", "san": "d5", "white_win": 42, "black_win": 36, "draw": 22, "count": 95401}
    ],
    "e4 e5": [
        {"move": "Nf3", "san": "Nf3", "white_win": 39, "black_win": 31, "draw": 30, "count": 350293},
        {"move": "Bc4", "san": "Bc4", "white_win": 37, "black_win": 33, "draw": 30, "count": 21024}
    ],
    "e4 e5 Nf3": [
        {"move": "Nc6", "san": "Nc6", "white_win": 39, "black_win": 31, "draw": 30, "count": 310243},
        {"move": "Nf6", "san": "Nf6", "white_win": 35, "black_win": 30, "draw": 35, "count": 42103}
    ],
    "e4 e5 Nf3 Nc6": [
        {"move": "Bb5", "san": "Bb5", "white_win": 40, "black_win": 28, "draw": 32, "count": 182432},
        {"move": "Bc4", "san": "Bc4", "white_win": 38, "black_win": 32, "draw": 30, "count": 95403},
        {"move": "d4", "san": "d4", "white_win": 39, "black_win": 33, "draw": 28, "count": 35402}
    ],
    "d4": [
        {"move": "d5", "san": "d5", "white_win": 39, "black_win": 29, "draw": 32, "count": 521094},
        {"move": "Nf6", "san": "Nf6", "white_win": 38, "black_win": 30, "draw": 32, "count": 384021}
    ],
    "d4 d5": [
        {"move": "c4", "san": "c4", "white_win": 41, "black_win": 27, "draw": 32, "count": 410293},
        {"move": "Nf3", "san": "Nf3", "white_win": 37, "black_win": 28, "draw": 35, "count": 45432}
    ]
}

@router.get("/list")
def get_openings_list():
    """Returns the encyclopedia details of the 9 primary openings."""
    return list(OPENINGS_DATABASE.values())

@router.post("/explore")
def explore_position(req: ExploreRequest):
    """
    Lookup typical continuations, popular moves, and win statistics
    for a given board position based on the move history list.
    """
    # Join moves by space
    # Clean the moves list (ensure lowercase and filter out numbers)
    cleaned_moves = []
    for m in req.moves_history:
        # If the move is like '1. e4' or 'e4', we clean it
        # The frontend will send the list of UCI moves (e.g. ['e2e4', 'c7c5'])
        cleaned_moves.append(m.lower())
        
    moves_key = " ".join(cleaned_moves)
    
    # Check if we have statistics in our explorer tree
    continuations = EXPLORER_MOVE_TREE.get(moves_key, [])
    
    # If no exact match, return empty continuations list
    return {
        "history": req.moves_history,
        "continuations": continuations
    }
