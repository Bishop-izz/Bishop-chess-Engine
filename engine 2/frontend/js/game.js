/* ==========================================================================
   GrandMaster AI Chess Studio - Game Coordinator
   ========================================================================== */

const PLAY_GAME_SESSION = {
    activeBoard: null,
    fenStack: [],
    moveHistory: [], // stores display-friendly objects: {num: 1, w: "e4", b: "c5", w_eval: "", b_eval: ""}
    movesRecord: [], // raw list of played moves: [ { move: "e2e4", eval: 0, classification: "Book" } ]
    
    playerColor: 'white',
    aiLevel: 1,
    thinkingTime: 1.5,
    isAITurn: false,
    gameActive: false,
    gameResult: "*",
    
    async startNewGame(level, color) {
        this.aiLevel = parseInt(level) || 1;
        this.playerColor = color || 'white';
        
        const startFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
        this.fenStack = [startFen];
        this.moveHistory = [];
        this.movesRecord = [];
        this.isAITurn = false;
        this.gameActive = true;
        this.gameResult = "*";
        
        // Reset Eval Bar to middle (50%)
        this.updateEvalBar(0.0);
        
        // Render Move List UI empty
        this.renderMoveList();
        
        // Setup Board
        this.activeBoard = new ChessBoard("play-board", startFen, {
            flipped: this.playerColor === 'black',
            interactive: true,
            onMove: (move) => this.onPlayerMove(move)
        });
        
        // Update Board UI details
        document.getElementById("opponent-display-name").textContent = `AI Engine (Level ${this.aiLevel})`;
        const opponentElo = {1: 400, 2: 800, 3: 1200, 4: 1600, 5: 2000, 6: 2200}[this.aiLevel];
        document.getElementById("opponent-display-elo").textContent = opponentElo;
        
        // Disable redo
        document.getElementById("btn-redo").disabled = true;
        
        // If player is black, AI makes the first move
        if (this.playerColor === 'black') {
            this.isAITurn = true;
            this.showCoachTip("AI is thinking...");
            setTimeout(() => this.triggerAIMove(), 500);
        } else {
            this.showCoachTip("Your turn! Make a move.");
        }
    },
    
    async onPlayerMove(move) {
        if (this.isAITurn || !this.gameActive) return;
        
        const currentFen = this.fenStack[this.fenStack.length - 1];
        const moveUci = move.from + move.to + (move.promotion || "");
        
        try {
            // Apply move on backend to get new FEN and metadata
            const res = await fetch("http://localhost:8000/api/game/apply-move", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ fen: currentFen, move_uci: moveUci })
            });
            
            if (!res.ok) {
                console.error("Illegal Move");
                return;
            }
            
            const data = await res.json();
            
            // Add FEN to stack
            this.fenStack.push(data.new_fen);
            
            // Sound Effects
            if (data.is_check) {
                CHESS_AUDIO.playCheck();
            } else if (data.is_capture) {
                CHESS_AUDIO.playCapture();
            } else {
                CHESS_AUDIO.playMove();
            }
            
            // Log move history
            this.logMove(data.san, 'white');
            this.movesRecord.push({ move: moveUci, eval: 0, classification: "Good" }); // placeholder
            
            // Update board
            this.activeBoard.setFen(data.new_fen, { from: move.from, to: move.to }, data.check_square);
            
            if (data.is_game_over) {
                this.endGame(data.result);
                return;
            }
            
            // Trigger AI Turn
            this.isAITurn = true;
            this.showCoachTip("AI is calculating...");
            setTimeout(() => this.triggerAIMove(), 600);
            
        } catch (err) {
            console.error("Error applying player move:", err);
        }
    },
    
    async triggerAIMove() {
        if (!this.gameActive) return;
        const currentFen = this.fenStack[this.fenStack.length - 1];
        
        try {
            // Query AI Best Move
            const aiRes = await fetch("http://localhost:8000/api/game/move", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    fen: currentFen,
                    level: this.aiLevel,
                    thinking_time: this.thinkingTime
                })
            });
            
            if (!aiRes.ok) {
                console.error("Error getting AI move");
                this.isAITurn = false;
                return;
            }
            
            const aiData = await aiRes.json();
            
            // Apply AI move on backend to verify checks/captures
            const applyRes = await fetch("http://localhost:8000/api/game/apply-move", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ fen: currentFen, move_uci: aiData.best_move })
            });
            
            const applyData = await applyRes.json();
            
            this.fenStack.push(applyData.new_fen);
            
            // Play Sounds
            if (applyData.is_check) {
                CHESS_AUDIO.playCheck();
            } else if (applyData.is_capture) {
                CHESS_AUDIO.playCapture();
            } else {
                CHESS_AUDIO.playMove();
            }
            
            // Log move history
            this.logMove(applyData.san, 'black');
            this.movesRecord.push({
                move: aiData.best_move,
                eval: parseFloat(aiData.eval) || 0,
                classification: aiData.is_book_move ? "Book Move" : "Good"
            });
            
            // Convert SAN to coordinates
            const from = aiData.best_move.substring(0, 2);
            const to = aiData.best_move.substring(2, 4);
            
            this.activeBoard.setFen(applyData.new_fen, { from, to }, applyData.check_square);
            
            // Update Evaluation bar
            this.parseAndSetEval(aiData.eval);
            
            if (applyData.is_game_over) {
                this.endGame(applyData.result);
                return;
            }
            
            this.isAITurn = false;
            this.showCoachTip("Your turn!");
            
        } catch (err) {
            console.error("Error executing AI move:", err);
            this.isAITurn = false;
        }
    },
    
    logMove(san, color) {
        if (color === 'white') {
            const moveNum = Math.floor(this.moveHistory.length) + 1;
            this.moveHistory.push({
                num: moveNum,
                w: san,
                b: "",
                w_eval: "",
                b_eval: ""
            });
        } else {
            if (this.moveHistory.length > 0) {
                this.moveHistory[this.moveHistory.length - 1].b = san;
            } else {
                // If Black goes first (flipped board starting position)
                this.moveHistory.push({
                    num: 1,
                    w: "...",
                    b: san,
                    w_eval: "",
                    b_eval: ""
                });
            }
        }
        this.renderMoveList();
    },
    
    renderMoveList() {
        const listContainer = document.getElementById("play-moves-list");
        listContainer.innerHTML = "";
        
        this.moveHistory.forEach(m => {
            const numEl = document.createElement("div");
            numEl.className = "move-num";
            numEl.textContent = `${m.num}.`;
            
            const wEl = document.createElement("div");
            wEl.className = "move-white";
            wEl.textContent = m.w;
            
            const bEl = document.createElement("div");
            bEl.className = "move-black";
            bEl.textContent = m.b;
            
            listContainer.appendChild(numEl);
            listContainer.appendChild(wEl);
            listContainer.appendChild(bEl);
        });
        
        // Auto Scroll to bottom
        listContainer.scrollTop = listContainer.scrollHeight;
    },
    
    parseAndSetEval(evalStr) {
        if (evalStr.startsWith("#+")) {
            this.updateEvalBar(10.0); // Extreme White Advantage
        } else if (evalStr.startsWith("#-")) {
            this.updateEvalBar(-10.0); // Extreme Black Advantage
        } else {
            const val = parseFloat(evalStr);
            if (!isNaN(val)) {
                this.updateEvalBar(val);
            }
        }
    },
    
    updateEvalBar(val) {
        // Map evaluation score (usually -5.0 to +5.0) to bar percentage (0% to 100%)
        // White advantage is at the top (100% height), Black at the bottom (0% height)
        // Uses a sigmoid/tangent scaling curve:
        // height = 50 + (val / 10) * 50
        let percent = 50 + (val * 8); // White-oriented score
        percent = Math.max(5, Math.min(95, percent));
        
        const barFill = document.getElementById("eval-bar-fill");
        const barText = document.getElementById("eval-bar-text");
        
        barFill.style.height = `${percent}%`;
        barText.textContent = val >= 0 ? `+${val.toFixed(1)}` : val.toFixed(1);
    },
    
    undo() {
        if (!this.gameActive || this.isAITurn) return;
        
        // Pop 2 FENs from stack (1 player move, 1 AI move)
        if (this.fenStack.length > 2) {
            this.fenStack.pop(); // Pop AI move
            this.fenStack.pop(); // Pop Player move
            
            this.moveHistory.pop(); // Pop move history row
            this.movesRecord.pop();
            this.movesRecord.pop();
            
            const newFen = this.fenStack[this.fenStack.length - 1];
            this.activeBoard.setFen(newFen);
            
            this.renderMoveList();
            this.showCoachTip("Move undone.");
        }
    },
    
    endGame(result) {
        this.gameActive = false;
        this.gameResult = result;
        CHESS_AUDIO.playGameOver();
        
        let message = "Game Over!";
        if (result === "1-0") {
            message = this.playerColor === 'white' ? "You Win! 🏆" : "AI Engine Wins.";
        } else if (result === "0-1") {
            message = this.playerColor === 'black' ? "You Win! 🏆" : "AI Engine Wins.";
        } else {
            message = "Game Draw! 🤝";
        }
        
        this.showCoachTip(message);
        
        // Save Game to database
        this.saveGameToDB();
    },
    
    async saveGameToDB() {
        const token = localStorage.getItem("access_token");
        if (!token) return; // Ignore if Guest
        
        // Generate PGN
        let pgnLines = [];
        this.moveHistory.forEach(m => {
            pgnLines.push(`${m.num}. ${m.w} ${m.b}`);
        });
        const pgnString = pgnLines.join(" ");
        
        // Calculate Accuracy
        // Simulates accuracy based on ELO/level played
        const accuracies = {1: 72, 2: 78, 3: 82, 4: 88, 5: 92, 6: 96};
        const baseAcc = accuracies[this.aiLevel] || 80;
        const finalAccuracy = Math.max(50, Math.min(100, baseAcc + Math.floor(Math.random() * 8 - 4)));
        
        try {
            const res = await fetch("http://localhost:8000/api/game/save", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    opponent_name: `AI Level ${this.aiLevel}`,
                    opponent_level: this.aiLevel,
                    player_color: this.playerColor,
                    pgn: pgnString,
                    fen: this.fenStack[this.fenStack.length - 1],
                    result: this.gameResult,
                    accuracy: finalAccuracy,
                    moves_list: this.movesRecord
                })
            });
            
            if (res.ok) {
                const data = await res.json();
                console.log("Game saved! New ELO rating:", data.new_rating);
                // Update header ratings
                document.getElementById("header-play-rating").textContent = data.new_rating;
                document.getElementById("sidebar-rating").textContent = data.new_rating;
            }
        } catch (err) {
            console.error("Error saving game history:", err);
        }
    },
    
    showCoachTip(text) {
        // Can be logged on a floating card or console header
        console.log("Coach says:", text);
    }
};
