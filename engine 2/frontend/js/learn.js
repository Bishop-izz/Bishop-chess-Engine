/* ==========================================================================
   GrandMaster AI Chess Studio - Learn Center Module
   ========================================================================== */

const LEARN_CONTROLLER = {
    lessonsCatalog: [],
    activeLesson: null,
    activeBoard: null,
    currentStepIndex: 0,
    currentFen: "",
    
    init() {
        this.fetchLessons();
        
        document.getElementById("btn-back-to-catalog").onclick = () => {
            document.getElementById("active-lesson-view").style.display = "none";
            document.getElementById("lessons-catalog-view").style.display = "flex";
            this.activeLesson = null;
            this.activeBoard = null;
        };
    },
    
    async fetchLessons() {
        try {
            const res = await fetch("http://localhost:8000/api/lessons/list");
            if (res.ok) {
                this.lessonsCatalog = await res.json();
                this.renderLessonsCatalog();
            }
        } catch (err) {
            console.error("Error loading lessons:", err);
        }
    },
    
    renderLessonsCatalog() {
        const beginnerCol = document.getElementById("lessons-beginner");
        const intermediateCol = document.getElementById("lessons-intermediate");
        const advancedCol = document.getElementById("lessons-advanced");
        
        beginnerCol.innerHTML = "";
        intermediateCol.innerHTML = "";
        advancedCol.innerHTML = "";
        
        this.lessonsCatalog.forEach(l => {
            const card = document.createElement("div");
            card.className = "lesson-card glass-card";
            
            const badge = document.createElement("span");
            badge.className = `badge badge-${l.category.toLowerCase()}`;
            badge.textContent = l.category;
            
            const title = document.createElement("h3");
            title.textContent = l.title;
            
            const desc = document.createElement("p");
            desc.textContent = l.description.substring(0, 100) + "...";
            
            card.appendChild(badge);
            card.appendChild(title);
            card.appendChild(desc);
            
            card.addEventListener("click", () => this.startLesson(l));
            
            if (l.category === "Beginner") {
                beginnerCol.appendChild(card);
            } else if (l.category === "Intermediate") {
                intermediateCol.appendChild(card);
            } else {
                advancedCol.appendChild(card);
            }
        });
    },
    
    startLesson(lesson) {
        this.activeLesson = lesson;
        this.currentStepIndex = 0;
        this.currentFen = lesson.fen;
        
        // Toggle view
        document.getElementById("lessons-catalog-view").style.display = "none";
        document.getElementById("active-lesson-view").style.display = "grid";
        
        // Populate text
        document.getElementById("lesson-title").textContent = lesson.title;
        const badge = document.getElementById("lesson-badge-category");
        badge.className = `badge badge-${lesson.category.toLowerCase()}`;
        badge.textContent = lesson.category;
        document.getElementById("lesson-text-desc").textContent = lesson.description;
        
        // Reset feedback
        const feedback = document.getElementById("lesson-feedback-alert");
        feedback.style.display = "none";
        feedback.className = "lesson-feedback";
        
        // Render step instructions
        this.renderStepInstructions();
        
        // Load Board
        this.activeBoard = new ChessBoard("lesson-board", lesson.fen, {
            interactive: true,
            flipped: false,
            onMove: (move) => this.onLessonMove(move)
        });
        
        this.updateProgressBar();
    },
    
    renderStepInstructions() {
        const step = this.activeLesson.steps[this.currentStepIndex];
        document.getElementById("lesson-goal-text").textContent = step.description;
    },
    
    async onLessonMove(move) {
        const step = this.activeLesson.steps[this.currentStepIndex];
        const moveUci = move.from + move.to + (move.promotion || "");
        
        const feedback = document.getElementById("lesson-feedback-alert");
        
        // Verify move is correct for this step
        if (moveUci === step.expected_move) {
            try {
                // Apply move to get new FEN
                const res = await fetch("http://localhost:8000/api/game/apply-move", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ fen: this.currentFen, move_uci: moveUci })
                });
                
                if (res.ok) {
                    const data = await res.json();
                    
                    // Increment step
                    this.currentStepIndex++;
                    this.currentFen = data.new_fen;
                    
                    // Sound
                    if (data.is_check) {
                        CHESS_AUDIO.playCheck();
                    } else if (data.is_capture) {
                        CHESS_AUDIO.playCapture();
                    } else {
                        CHESS_AUDIO.playMove();
                    }
                    
                    this.activeBoard.setFen(data.new_fen, { from: move.from, to: move.to }, data.check_square);
                    this.updateProgressBar();
                    
                    // Show success alert
                    feedback.style.display = "block";
                    feedback.className = "lesson-feedback feedback-success";
                    feedback.textContent = "Correct! Move successful.";
                    
                    if (this.currentStepIndex >= this.activeLesson.steps.length) {
                        // Lesson Completed!
                        setTimeout(() => {
                            feedback.textContent = "🎉 Lesson Completed! Excellent job!";
                            CHESS_AUDIO.playGameOver();
                        }, 500);
                        this.activeBoard.interactive = false;
                    } else {
                        // Move to next step
                        setTimeout(() => {
                            feedback.style.display = "none";
                            this.renderStepInstructions();
                        }, 1200);
                    }
                }
            } catch (err) {
                console.error("Error applying lesson move:", err);
            }
        } else {
            // Incorrect Move
            feedback.style.display = "block";
            feedback.className = "lesson-feedback feedback-error";
            feedback.textContent = "Incorrect move! Try again.";
            
            // Play a soft capture/error sound or simply reset FEN
            setTimeout(() => {
                feedback.style.display = "none";
                this.activeBoard.setFen(this.currentFen);
            }, 1500);
        }
    },
    
    updateProgressBar() {
        const total = this.activeLesson.steps.length;
        const progress = (this.currentStepIndex / total) * 100;
        document.getElementById("lesson-progress-bar").style.width = `${progress}%`;
    }
};
