/* ==========================================================================
   GrandMaster AI Chess Studio - Opening Theory & Explorer
   ========================================================================== */

const OPENINGS_CONTROLLER = {
    openingsList: [],
    selectedOpening: null,
    previewBoard: null,
    previewFenStack: [],
    previewIndex: 0,
    
    explorerBoard: null,
    explorerFenStack: [],
    explorerMovesHistory: [],
    
    init() {
        this.fetchOpenings();
        this.initExplorer();
    },
    
    async fetchOpenings() {
        try {
            const res = await fetch("http://localhost:8000/api/openings/list");
            if (res.ok) {
                this.openingsList = await res.json();
                this.renderOpeningsMenu();
            }
        } catch (err) {
            console.error("Error fetching openings:", err);
        }
    },
    
    renderOpeningsMenu() {
        const menu = document.getElementById("openings-list-menu");
        menu.innerHTML = "";
        
        this.openingsList.forEach(op => {
            const item = document.createElement("div");
            item.className = "opening-menu-item";
            item.textContent = op.name;
            item.addEventListener("click", () => this.selectOpening(op));
            menu.appendChild(item);
        });
    },
    
    selectOpening(opening) {
        // Highlight active menu item
        const items = document.querySelectorAll(".opening-menu-item");
        items.forEach(el => {
            if (el.textContent === opening.name) {
                el.classList.add("active");
            } else {
                el.classList.remove("active");
            }
        });
        
        this.selectedOpening = opening;
        
        // Show panel
        document.getElementById("opening-details-empty").style.display = "none";
        document.getElementById("opening-details-view").style.display = "block";
        
        // Populate text details
        document.getElementById("opening-title-display").textContent = opening.name;
        document.getElementById("opening-eco-badge").textContent = `ECO: ${opening.eco}`;
        document.getElementById("opening-desc-display").textContent = opening.description;
        document.getElementById("opening-ideas-display").textContent = opening.ideas;
        
        // Populate common traps
        const trapsList = document.getElementById("opening-traps-list");
        trapsList.innerHTML = "";
        
        if (opening.traps && opening.traps.length > 0) {
            opening.traps.forEach(t => {
                const trapCard = document.createElement("div");
                trapCard.className = "trap-card";
                trapCard.style.padding = "14px";
                trapCard.style.borderRadius = "8px";
                trapCard.style.background = "rgba(255,255,255,0.01)";
                trapCard.style.border = "1px solid var(--glass-border)";
                trapCard.style.marginTop = "8px";
                
                const title = document.createElement("h4");
                title.textContent = t.name;
                title.style.color = "var(--accent-warning)";
                title.style.fontSize = "0.85rem";
                title.style.marginBottom = "4px";
                
                const line = document.createElement("p");
                line.innerHTML = `<strong>Moves:</strong> <code style="color:var(--text-primary); font-family:monospace;">${t.moves}</code>`;
                line.style.fontSize = "0.8rem";
                line.style.marginBottom = "6px";
                
                const desc = document.createElement("p");
                desc.textContent = t.explanation;
                desc.style.fontSize = "0.78rem";
                desc.style.color = "var(--text-secondary)";
                desc.style.lineHeight = "1.4";
                
                trapCard.appendChild(title);
                trapCard.appendChild(line);
                trapCard.appendChild(desc);
                trapsList.appendChild(trapCard);
            });
        } else {
            trapsList.innerHTML = "<p class='placeholder-text'>No major traps indexed for this opening.</p>";
        }
        
        // Setup interactive preview play-through
        this.setupMainlinePlaythrough(opening.moves);
    },
    
    async setupMainlinePlaythrough(movesUciList) {
        this.previewFenStack = ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"];
        this.previewIndex = 0;
        
        // Generate FEN strings for all steps in advance on the backend
        let currentFen = this.previewFenStack[0];
        
        for (let uci of movesUciList) {
            try {
                const res = await fetch("http://localhost:8000/api/game/apply-move", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ fen: currentFen, move_uci: uci })
                });
                if (res.ok) {
                    const data = await res.json();
                    this.previewFenStack.push(data.new_fen);
                    currentFen = data.new_fen;
                }
            } catch (err) {
                console.error("Error generating mainline positions:", err);
            }
        }
        
        // Initialize board
        this.previewBoard = new ChessBoard("opening-preview-board", this.previewFenStack[0], {
            interactive: false
        });
        
        // Controls click events
        document.getElementById("btn-opening-reset").onclick = () => {
            this.previewIndex = 0;
            this.previewBoard.setFen(this.previewFenStack[0]);
        };
        
        document.getElementById("btn-opening-prev").onclick = () => {
            if (this.previewIndex > 0) {
                this.previewIndex--;
                this.previewBoard.setFen(this.previewFenStack[this.previewIndex]);
            }
        };
        
        document.getElementById("btn-opening-play").onclick = () => {
            if (this.previewIndex < this.previewFenStack.length - 1) {
                this.previewIndex++;
                this.previewBoard.setFen(this.previewFenStack[this.previewIndex]);
                CHESS_AUDIO.playMove();
            }
        };
    },
    
    // --- OPENING EXPLORER SUBTAB ---
    initExplorer() {
        const startFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
        this.explorerFenStack = [startFen];
        this.explorerMovesHistory = [];
        
        // Setup Explorer interactive board
        this.explorerBoard = new ChessBoard("analysis-board", startFen, {
            interactive: true,
            onMove: (move) => this.onExplorerMove(move)
        });
        
        // Buttons
        document.getElementById("btn-analysis-clear").onclick = () => {
            this.explorerFenStack = [startFen];
            this.explorerMovesHistory = [];
            this.explorerBoard.setFen(startFen);
            this.queryExplorerContinuations();
        };
        
        document.getElementById("btn-analysis-undo").onclick = () => {
            if (this.explorerFenStack.length > 1) {
                this.explorerFenStack.pop();
                this.explorerMovesHistory.pop();
                this.explorerBoard.setFen(this.explorerFenStack[this.explorerFenStack.length - 1]);
                this.queryExplorerContinuations();
            }
        };
        
        document.getElementById("btn-analysis-flip").onclick = () => {
            this.explorerBoard.flip();
        };
        
        // Seed first explorer queries
        this.queryExplorerContinuations();
    },
    
    async onExplorerMove(move) {
        const currentFen = this.explorerFenStack[this.explorerFenStack.length - 1];
        const moveUci = move.from + move.to + (move.promotion || "");
        
        try {
            const res = await fetch("http://localhost:8000/api/game/apply-move", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ fen: currentFen, move_uci: moveUci })
            });
            
            if (res.ok) {
                const data = await res.json();
                this.explorerFenStack.push(data.new_fen);
                this.explorerMovesHistory.push(moveUci);
                
                // Sound
                if (data.is_check) {
                    CHESS_AUDIO.playCheck();
                } else if (data.is_capture) {
                    CHESS_AUDIO.playCapture();
                } else {
                    CHESS_AUDIO.playMove();
                }
                
                // Update board
                this.explorerBoard.setFen(data.new_fen, { from: move.from, to: move.to }, data.check_square);
                
                // Query popular continuations
                this.queryExplorerContinuations();
            }
        } catch (err) {
            console.error("Error applying explorer move:", err);
        }
    },
    
    async queryExplorerContinuations() {
        try {
            const currentFen = this.explorerFenStack[this.explorerFenStack.length - 1];
            
            const res = await fetch("http://localhost:8000/api/openings/explore", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    fen: currentFen,
                    moves_history: this.explorerMovesHistory
                })
            });
            
            if (res.ok) {
                const data = await res.json();
                this.renderContinuations(data.continuations);
            }
        } catch (err) {
            console.error("Error querying explorer continuations:", err);
        }
    },
    
    renderContinuations(list) {
        const container = document.getElementById("explorer-continuations");
        container.innerHTML = "";
        
        if (!list || list.length === 0) {
            container.innerHTML = "<p class='placeholder-text'>End of recorded theory database branches. Make custom moves to analyze.</p>";
            return;
        }
        
        list.forEach(c => {
            const row = document.createElement("div");
            row.className = "continuation-item";
            row.style.cursor = "pointer";
            row.style.display = "flex";
            row.style.justifyContent = "space-between";
            row.style.padding = "8px 12px";
            row.style.borderRadius = "6px";
            row.style.background = "rgba(255,255,255,0.01)";
            row.style.borderBottom = "1px solid var(--glass-border)";
            
            const moveName = document.createElement("strong");
            moveName.textContent = c.san;
            moveName.style.color = "var(--accent-secondary)";
            
            const stats = document.createElement("div");
            stats.className = "cont-win-rate";
            stats.innerHTML = `<span style="color:var(--accent-success);">${c.white_win}% W</span> / <span style="color:var(--text-muted);">${c.draw}% D</span> / <span style="color:var(--accent-danger);">${c.black_win}% B</span> <span style="margin-left: 8px; font-size: 0.7rem; color:var(--text-muted);">(${c.count.toLocaleString()} games)</span>`;
            
            row.appendChild(moveName);
            row.appendChild(stats);
            
            // Allow clicking to automatically make the move in explorer!
            row.addEventListener("click", () => this.playExplorerContinutedMove(c.move));
            
            container.appendChild(row);
        });
    },
    
    async playExplorerContinutedMove(moveUci) {
        // Simulates a move trigger coming from coordinates
        const from = moveUci.substring(0, 2);
        const to = moveUci.substring(2, 4);
        const promotion = moveUci.length > 4 ? moveUci[4] : null;
        
        await this.onExplorerMove({ from, to, promotion });
    }
};
