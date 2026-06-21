/* ==========================================================================
   GrandMaster AI Chess Studio - Puzzle Trainer Module
   ========================================================================= */

const PUZZLES_CONTROLLER = {
    puzzlesCatalog: [],
    activePuzzle: null,
    activeBoard: null,
    currentMoveIndex: 0,
    currentFen: "",
    isFailed: false,
    
    init() {
        document.getElementById("btn-back-to-puzzles").onclick = () => {
            document.getElementById("active-puzzle-view").style.display = "none";
            document.getElementById("puzzles-catalog-view").style.display = "block";
            this.activePuzzle = null;
            this.activeBoard = null;
            this.fetchPuzzles(); // Refresh list to update checkmarks
        };
        
        document.getElementById("btn-puzzle-hint").onclick = () => {
            const hintText = document.getElementById("puzzle-hint-text");
            hintText.textContent = this.activePuzzle.hint;
            hintText.style.display = "block";
        };
    },
    
    async fetchPuzzles() {
        const token = localStorage.getItem("access_token");
        if (!token) {
            // guest warning
            const container = document.getElementById("puzzles-list-container");
            container.innerHTML = "<p class='placeholder-text'>Please Login / Register to load puzzle trainer and track your progress!</p>";
            return;
        }
        
        try {
            const res = await fetch("http://localhost:8000/api/puzzles/list", {
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (res.ok) {
                this.puzzlesCatalog = await res.json();
                this.renderPuzzlesCatalog();
            }
        } catch (err) {
            console.error("Error loading puzzles:", err);
        }
    },
    
    renderPuzzlesCatalog() {
        const container = document.getElementById("puzzles-list-container");
        container.innerHTML = "";
        
        this.puzzlesCatalog.forEach(p => {
            const card = document.createElement("div");
            card.className = "puzzle-catalog-card glass-card";
            card.style.cursor = "pointer";
            card.style.display = "flex";
            card.style.alignItems = "center";
            card.style.justifyContent = "space-between";
            card.style.padding = "16px";
            card.style.borderRadius = "12px";
            card.style.border = "1px solid var(--glass-border)";
            card.style.background = "rgba(255, 255, 255, 0.01)";
            card.style.marginTop = "12px";
            
            const left = document.createElement("div");
            const title = document.createElement("h3");
            title.innerHTML = `${p.category} <span style="font-size:0.75rem; font-weight:400; color:var(--text-muted);">(${p.rating} ELO)</span>`;
            title.style.fontSize = "0.95rem";
            
            const diff = document.createElement("span");
            diff.className = `badge badge-${p.difficulty.toLowerCase()}`;
            diff.textContent = p.difficulty;
            diff.style.marginRight = "8px";
            diff.style.marginTop = "6px";
            
            left.appendChild(title);
            left.appendChild(diff);
            
            const right = document.createElement("div");
            if (p.completed) {
                right.innerHTML = "<span style='color:var(--accent-success); font-size:1.25rem;'>✓</span>";
            } else {
                right.innerHTML = "<span style='color:var(--text-muted); font-size:0.75rem;'>Unsolved</span>";
            }
            
            card.appendChild(left);
            card.appendChild(right);
            
            card.addEventListener("click", () => this.startPuzzle(p));
            container.appendChild(card);
        });
    },
    
    startPuzzle(puzzle) {
        this.activePuzzle = puzzle;
        this.currentMoveIndex = 0;
        this.currentFen = puzzle.fen;
        this.isFailed = false;
        
        // Hide Catalog, Show solve screen
        document.getElementById("puzzles-catalog-view").style.display = "none";
        document.getElementById("active-puzzle-view").style.display = "grid";
        
        // Populate info
        document.getElementById("puzzle-title-display").textContent = `${puzzle.category} Training`;
        document.getElementById("puzzle-badge-cat").textContent = puzzle.category;
        document.getElementById("puzzle-badge-diff").textContent = puzzle.difficulty;
        document.getElementById("puzzle-badge-rating").textContent = `Rating: ${puzzle.rating}`;
        document.getElementById("puzzle-desc-text").textContent = puzzle.description;
        
        // Hide hint
        document.getElementById("puzzle-hint-text").style.display = "none";
        
        // Reset feedback
        const fb = document.getElementById("puzzle-feedback-panel");
        fb.style.display = "none";
        fb.className = "puzzle-status-feedback";
        
        // Initialize board
        this.activeBoard = new ChessBoard("puzzle-solve-board", puzzle.fen, {
            interactive: true,
            onMove: (move) => this.onPuzzleMove(move)
        });
    },
    
    async onPuzzleMove(move) {
        const expectedUci = this.activePuzzle.solution[this.currentMoveIndex];
        const moveUci = move.from + move.to + (move.promotion || "");
        
        const fb = document.getElementById("puzzle-feedback-panel");
        
        if (moveUci === expectedUci) {
            try {
                // Apply player move
                const res = await fetch("http://localhost:8000/api/game/apply-move", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ fen: this.currentFen, move_uci: moveUci })
                });
                
                if (res.ok) {
                    const data = await res.json();
                    
                    this.currentMoveIndex++;
                    this.currentFen = data.new_fen;
                    
                    // Sound
                    if (data.is_check) {
                        CHESS_AUDIO.playCheck();
                    } else if (data.is_capture) {
                        CHESS_AUDIO.playCapture();
                    } else {
                        CHESS_AUDIO.playMove();
                    }
                    
                    // Update board
                    this.activeBoard.setFen(data.new_fen, { from: move.from, to: move.to }, data.check_square);
                    
                    // Check if puzzle solved
                    if (this.currentMoveIndex >= this.activePuzzle.solution.length) {
                        this.finishPuzzleSolve();
                        return;
                    }
                    
                    // Play opponent counter-move automatically if any exist
                    this.playOpponentCountermove();
                }
            } catch (err) {
                console.error("Error applying puzzle move:", err);
            }
        } else {
            // Wrong Move
            this.isFailed = true;
            fb.style.display = "block";
            fb.className = "puzzle-status-feedback feedback-error";
            fb.textContent = "Incorrect move! Try again.";
            
            setTimeout(() => {
                fb.style.display = "none";
                this.activeBoard.setFen(this.currentFen);
            }, 1500);
        }
    },
    
    async playOpponentCountermove() {
        const counterUci = this.activePuzzle.solution[this.currentMoveIndex];
        const from = counterUci.substring(0, 2);
        const to = counterUci.substring(2, 4);
        
        try {
            // Apply counter move
            const res = await fetch("http://localhost:8000/api/game/apply-move", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ fen: this.currentFen, move_uci: counterUci })
            });
            
            if (res.ok) {
                const data = await res.json();
                
                this.currentMoveIndex++;
                this.currentFen = data.new_fen;
                
                // Sound
                setTimeout(() => {
                    if (data.is_check) {
                        CHESS_AUDIO.playCheck();
                    } else if (data.is_capture) {
                        CHESS_AUDIO.playCapture();
                    } else {
                        CHESS_AUDIO.playMove();
                    }
                    this.activeBoard.setFen(data.new_fen, { from, to }, data.check_square);
                }, 500);
            }
        } catch (err) {
            console.error("Error executing opponent countermove:", err);
        }
    },
    
    async finishPuzzleSolve() {
        this.activeBoard.interactive = false;
        CHESS_AUDIO.playGameOver();
        
        const fb = document.getElementById("puzzle-feedback-panel");
        fb.style.display = "block";
        fb.className = "puzzle-status-feedback feedback-success";
        fb.textContent = "🎉 Correct! Puzzle solved successfully.";
        
        // Submit solve status to backend to adjust ELO
        const token = localStorage.getItem("access_token");
        if (!token) return;
        
        try {
            const res = await fetch("http://localhost:8000/api/puzzles/submit", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    puzzle_id: this.activePuzzle.id,
                    is_correct: !this.isFailed
                })
            });
            
            if (res.ok) {
                const data = await res.json();
                const delta = data.rating_change;
                
                fb.innerHTML = `🎉 Correct! Puzzle solved successfully.<br><strong style="font-size:0.9rem; color:#fff;">Puzzle rating: ${data.new_rating} (${delta >= 0 ? '+' : ''}${delta})</strong>`;
                
                // Update stats ratings
                document.getElementById("header-puzzle-rating").textContent = data.new_rating;
                document.getElementById("sidebar-rating").textContent = data.new_rating; // play rating remains same, puzzle ELO is printed separately
                document.getElementById("puzzles-user-rating").textContent = data.new_rating;
            }
        } catch (err) {
            console.error("Error submitting puzzle score:", err);
        }
    }
};
