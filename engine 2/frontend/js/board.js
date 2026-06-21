/* ==========================================================================
   GrandMaster AI Chess Studio - Chess Board Module
   ========================================================================== */

const PIECE_IMAGES = {
    'P': 'https://upload.wikimedia.org/wikipedia/commons/4/45/Chess_plt45.svg',
    'N': 'https://upload.wikimedia.org/wikipedia/commons/7/70/Chess_nlt45.svg',
    'B': 'https://upload.wikimedia.org/wikipedia/commons/b/b1/Chess_blt45.svg',
    'R': 'https://upload.wikimedia.org/wikipedia/commons/7/72/Chess_rlt45.svg',
    'Q': 'https://upload.wikimedia.org/wikipedia/commons/3/3b/Chess_qlt45.svg',
    'K': 'https://upload.wikimedia.org/wikipedia/commons/4/42/Chess_klt45.svg',
    'p': 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Chess_pdt45.svg',
    'n': 'https://upload.wikimedia.org/wikipedia/commons/e/ef/Chess_ndt45.svg',
    'b': 'https://upload.wikimedia.org/wikipedia/commons/9/98/Chess_bdt45.svg',
    'r': 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Chess_rdt45.svg',
    'q': 'https://upload.wikimedia.org/wikipedia/commons/4/47/Chess_qdt45.svg',
    'k': 'https://upload.wikimedia.org/wikipedia/commons/f/f0/Chess_kdt45.svg'
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

// Sound Player using browser Web Audio API (100% code-generated, offline capable)
class ChessAudio {
    constructor() {
        this.ctx = null;
        this.enabled = true;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    playMove() {
        if (!this.enabled) return;
        this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.1);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
    }

    playCapture() {
        if (!this.enabled) return;
        this.init();
        
        // Low drum-like impact sound
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.12);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.12);
    }

    playCheck() {
        if (!this.enabled) return;
        this.init();
        
        // Twin high-pitched alert chime
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(650, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.18);
    }

    playGameOver() {
        if (!this.enabled) return;
        this.init();
        
        // Descending victory/defeat notes
        const now = this.ctx.currentTime;
        const notes = [400, 320, 260];
        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + i * 0.15);
            gain.gain.setValueAtTime(0.08, now + i * 0.15);
            gain.gain.linearRampToValueAtTime(0, now + i * 0.15 + 0.15);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + i * 0.15);
            osc.stop(now + i * 0.15 + 0.15);
        });
    }
}

const CHESS_AUDIO = new ChessAudio();

class ChessBoard {
    constructor(containerId, fen, options = {}) {
        this.container = document.getElementById(containerId);
        this.fen = fen || "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
        this.interactive = options.interactive !== undefined ? options.interactive : true;
        this.onMoveCallback = options.onMove || (() => {});
        this.flipped = options.flipped || false;
        
        // State vars
        this.boardTheme = options.boardTheme || 'classic';
        this.pieceTheme = options.pieceTheme || 'standard';
        this.selectedSquare = null;
        this.legalMovesList = [];  // Current legal moves from API
        this.lastMove = null;      // {from: "e2", to: "e4"}
        this.kingInCheckSquare = null;
        
        // Drawings
        this.highlightedSquares = new Set();
        this.arrows = [];          // list of {from: "e2", to: "e4", color: "green"}
        this.dragStartSquare = null;
        this.rightClickStartSquare = null;
        
        this.init();
    }
    
    init() {
        this.render();
        this.setupKeyboardTouch();
    }
    
    setFen(fen, lastMove = null, checkSquare = null) {
        this.fen = fen;
        this.lastMove = lastMove;
        this.kingInCheckSquare = checkSquare;
        this.selectedSquare = null;
        this.highlightedSquares.clear();
        this.arrows = [];
        this.render();
    }
    
    flip() {
        this.flipped = !this.flipped;
        this.render();
    }
    
    parseFen() {
        const grid = Array(64).fill(null);
        const parts = this.fen.split(" ");
        const position = parts[0];
        
        let row = 0;
        let col = 0;
        
        for (let char of position) {
            if (char === '/') {
                row++;
                col = 0;
            } else if (char >= '1' && char <= '8') {
                col += parseInt(char);
            } else {
                // Determine 64-index square
                // FEN rows start at rank 8 (row 0), col 0 (file a)
                // So index is row * 8 + col
                grid[row * 8 + col] = char;
                col++;
            }
        }
        return grid;
    }
    
    render() {
        this.container.innerHTML = "";
        this.container.className = `chess-board theme-${this.boardTheme}`;
        
        const grid = this.parseFen();
        
        // Generate squares in grid order
        // Ranks 8 to 1 (rows 0 to 7)
        // Files a to h (cols 0 to 7)
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const displayRow = this.flipped ? 7 - r : r;
                const displayCol = this.flipped ? 7 - c : c;
                
                const sqIndex = displayRow * 8 + displayCol;
                const squareName = FILES[displayCol] + RANKS[7 - displayRow];
                
                const sqEl = document.createElement("div");
                const isLight = (displayRow + displayCol) % 2 === 0;
                
                sqEl.className = `square ${isLight ? 'square-light' : 'square-dark'}`;
                sqEl.dataset.square = squareName;
                sqEl.dataset.index = sqIndex;
                
                // Last Move Highlight
                if (this.lastMove && (squareName === this.lastMove.from || squareName === this.lastMove.to)) {
                    sqEl.classList.add("last-move");
                }
                
                // Active selection Highlight
                if (this.selectedSquare === squareName) {
                    sqEl.classList.add("selected");
                }
                
                // Check Highlight
                if (this.kingInCheckSquare === squareName) {
                    sqEl.classList.add("in-check");
                }
                
                // Right click manual highlights
                if (this.highlightedSquares.has(squareName)) {
                    sqEl.style.backgroundColor = "rgba(16, 185, 129, 0.4)";
                }
                
                // Draw piece
                const piece = grid[sqIndex];
                if (piece) {
                    const img = document.createElement("img");
                    img.src = PIECE_IMAGES[piece];
                    img.className = "chess-piece";
                    img.dataset.piece = piece;
                    img.dataset.square = squareName;
                    
                    if (this.interactive) {
                        img.draggable = true;
                    }
                    sqEl.appendChild(img);
                }
                
                // Draw Dot indicators for legal moves
                const isLegalDestination = this.legalMovesList.some(m => {
                    const from = m.substring(0, 2);
                    const to = m.substring(2, 4);
                    return from === this.selectedSquare && to === squareName;
                });
                
                if (isLegalDestination) {
                    const dot = document.createElement("div");
                    dot.className = piece ? "legal-ring" : "legal-dot";
                    sqEl.appendChild(dot);
                }
                
                this.container.appendChild(sqEl);
            }
        }
        
        // Render Arrow Canvas
        this.renderArrowsCanvas();
    }
    
    renderArrowsCanvas() {
        // Remove existing overlay
        const existing = this.container.querySelector(".board-arrows-svg");
        if (existing) existing.remove();
        
        if (this.arrows.length === 0) return;
        
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("class", "board-arrows-svg");
        svg.setAttribute("viewBox", "0 0 520 520");
        
        // Define arrow head markers
        const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
        const marker = document.createElementNS("http://www.w3.org/2000/svg", "marker");
        marker.setAttribute("id", "arrowhead");
        marker.setAttribute("viewBox", "0 0 10 10");
        marker.setAttribute("refX", "6");
        marker.setAttribute("refY", "5");
        marker.setAttribute("markerWidth", "6");
        marker.setAttribute("markerHeight", "6");
        marker.setAttribute("orient", "auto-start-reverse");
        
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", "M 0 0 L 10 5 L 0 10 z");
        path.setAttribute("fill", "rgba(16, 185, 129, 0.85)");
        marker.appendChild(path);
        defs.appendChild(marker);
        svg.appendChild(defs);
        
        const rect = this.container.getBoundingClientRect();
        const width = 520;
        const sqSize = width / 8;
        
        const getSquareCoords = (sqName) => {
            const fileIdx = FILES.indexOf(sqName[0]);
            const rankIdx = RANKS.indexOf(sqName[1]);
            
            const col = this.flipped ? 7 - fileIdx : fileIdx;
            const row = this.flipped ? rankIdx : 7 - rankIdx;
            
            return {
                x: col * sqSize + sqSize / 2,
                y: row * sqSize + sqSize / 2
            };
        };
        
        for (let arrow of this.arrows) {
            const start = getSquareCoords(arrow.from);
            const end = getSquareCoords(arrow.to);
            
            const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line.setAttribute("x1", start.x);
            line.setAttribute("y1", start.y);
            line.setAttribute("x2", end.x);
            line.setAttribute("y2", end.y);
            line.setAttribute("stroke", "rgba(16, 185, 129, 0.7)");
            line.setAttribute("stroke-width", "10");
            line.setAttribute("marker-end", "url(#arrowhead)");
            svg.appendChild(line);
        }
        
        this.container.appendChild(svg);
    }
    
    setupKeyboardTouch() {
        // Prevent default browser context menu on chessboard (for drawing)
        this.container.addEventListener("contextmenu", (e) => {
            e.preventDefault();
        });
        
        // 1. Click Listener
        this.container.addEventListener("mousedown", (e) => {
            if (!this.interactive) return;
            
            const squareEl = e.target.closest(".square");
            if (!squareEl) return;
            
            const squareName = squareEl.dataset.square;
            
            // Right-click drawing start
            if (e.button === 2) {
                this.rightClickStartSquare = squareName;
                return;
            }
            
            // Left click operations
            if (e.button === 0) {
                // Reset manual highlighted drawings
                this.highlightedSquares.clear();
                this.arrows = [];
                this.renderArrowsCanvas();
                
                const isLegalTarget = this.legalMovesList.some(m => {
                    const from = m.substring(0, 2);
                    const to = m.substring(2, 4);
                    return from === this.selectedSquare && to === squareName;
                });
                
                if (isLegalTarget) {
                    // Execute move
                    const moveObj = {
                        from: this.selectedSquare,
                        to: squareName,
                        promotion: this.checkPromotion(this.selectedSquare, squareName)
                    };
                    this.onMoveCallback(moveObj);
                    this.selectedSquare = null;
                    this.legalMovesList = [];
                } else {
                    const pieceImg = squareEl.querySelector(".chess-piece");
                    if (pieceImg) {
                        // User selects piece
                        this.selectedSquare = squareName;
                        this.fetchLegalMoves(squareName);
                    } else {
                        this.selectedSquare = null;
                        this.legalMovesList = [];
                        this.render();
                    }
                }
            }
        });
        
        this.container.addEventListener("mouseup", (e) => {
            if (e.button === 2 && this.rightClickStartSquare) {
                const squareEl = e.target.closest(".square");
                if (!squareEl) return;
                const endSquare = squareEl.dataset.square;
                
                if (this.rightClickStartSquare === endSquare) {
                    // Toggle square highlight
                    if (this.highlightedSquares.has(endSquare)) {
                        this.highlightedSquares.delete(endSquare);
                    } else {
                        this.highlightedSquares.add(endSquare);
                    }
                } else {
                    // Check if arrow already exists, if so delete, else draw
                    const arrowIdx = this.arrows.findIndex(a => a.from === this.rightClickStartSquare && a.to === endSquare);
                    if (arrowIdx !== -1) {
                        this.arrows.splice(arrowIdx, 1);
                    } else {
                        this.arrows.push({
                            from: this.rightClickStartSquare,
                            to: endSquare,
                            color: "green"
                        });
                    }
                }
                this.rightClickStartSquare = null;
                this.render();
            }
        });
        
        // 2. Drag & Drop Listeners
        this.container.addEventListener("dragstart", (e) => {
            if (!this.interactive) return;
            const pieceImg = e.target.closest(".chess-piece");
            if (!pieceImg) return;
            
            const fromSq = pieceImg.dataset.square;
            this.dragStartSquare = fromSq;
            this.selectedSquare = fromSq;
            
            e.dataTransfer.setData("text/plain", fromSq);
            // Instantly load legal dots
            this.fetchLegalMoves(fromSq);
        });
        
        this.container.addEventListener("dragover", (e) => {
            e.preventDefault();
        });
        
        this.container.addEventListener("drop", (e) => {
            e.preventDefault();
            if (!this.interactive || !this.dragStartSquare) return;
            
            const targetSqEl = e.target.closest(".square");
            if (!targetSqEl) return;
            
            const toSq = targetSqEl.dataset.square;
            
            const isLegalTarget = this.legalMovesList.some(m => {
                const from = m.substring(0, 2);
                const to = m.substring(2, 4);
                return from === this.dragStartSquare && to === toSq;
            });
            
            if (isLegalTarget) {
                const moveObj = {
                    from: this.dragStartSquare,
                    to: toSq,
                    promotion: this.checkPromotion(this.dragStartSquare, toSq)
                };
                this.onMoveCallback(moveObj);
            }
            
            this.dragStartSquare = null;
            this.selectedSquare = null;
            this.legalMovesList = [];
            this.render();
        });
    }
    
    checkPromotion(from, to) {
        // Detects if a pawn move is a promotion
        // We look at the FEN grid to see if the moving piece is a pawn and is moving to rank 8 or 1
        const grid = this.parseFen();
        const fileIdx = FILES.indexOf(from[0]);
        const rankIdx = RANKS.indexOf(from[1]);
        const sqIndex = (7 - rankIdx) * 8 + fileIdx;
        const piece = grid[sqIndex];
        
        if (piece === 'P' && to[1] === '8') return 'q';
        if (piece === 'p' && to[1] === '1') return 'q';
        return null;
    }
    
    async fetchLegalMoves(squareName) {
        // Query backend for legal moves if online
        try {
            const res = await fetch(`http://localhost:8000/api/game/legal-moves?fen=${encodeURIComponent(this.fen)}`);
            if (res.ok) {
                const data = await res.json();
                // Filter legal moves starting from the selected square
                this.legalMovesList = data.legal_moves.filter(m => m.substring(0, 2) === squareName);
                this.render();
            }
        } catch (err) {
            console.error("Error fetching legal moves:", err);
        }
    }
}
