/* ==========================================================================
   GrandMaster AI Chess Studio - Main App Coordinator & Dashboard
   ========================================================================== */

let RATING_CHART_INSTANCE = null;

document.addEventListener("DOMContentLoaded", () => {
    APP.init();
});

const APP = {
    user: null,
    activeTab: 'dashboard',
    
    init() {
        this.setupTabNavigation();
        this.setupAuthModals();
        this.checkAuthStatus();
        this.setupSettings();
        
        // Initial dashboard metrics loading (for guest)
        this.loadDashboardStats();
    },
    
    setupTabNavigation() {
        const menuItems = document.querySelectorAll(".menu-item");
        menuItems.forEach(item => {
            item.addEventListener("click", (e) => {
                e.preventDefault();
                const tabId = item.dataset.tab;
                this.switchTab(tabId);
            });
        });
    },
    
    switchTab(tabId) {
        this.activeTab = tabId;
        
        // Update menu highlight
        const menuItems = document.querySelectorAll(".menu-item");
        menuItems.forEach(el => {
            if (el.dataset.tab === tabId) {
                el.classList.add("active");
            } else {
                el.classList.remove("active");
            }
        });
        
        // Toggle tab panes
        const panes = document.querySelectorAll(".tab-pane");
        panes.forEach(pane => {
            if (pane.id === `tab-${tabId}`) {
                pane.classList.add("active");
            } else {
                pane.classList.remove("active");
            }
        });
        
        // Update header title
        const titles = {
            'dashboard': 'Dashboard',
            'play': 'Play vs AI',
            'analysis': 'Analysis Board',
            'learn': 'Learn Center',
            'openings': 'Opening Theory',
            'puzzles': 'Puzzle Trainer',
            'settings': 'Settings'
        };
        document.getElementById("page-title").textContent = titles[tabId] || 'Dashboard';
        
        // Module activation hooks
        if (tabId === 'dashboard') {
            this.loadDashboardStats();
        } else if (tabId === 'play') {
            // Start play session if not active
            if (!PLAY_GAME_SESSION.gameActive) {
                const lvl = document.getElementById("ai-level-select").value;
                PLAY_GAME_SESSION.startNewGame(lvl, 'white');
            }
        } else if (tabId === 'analysis') {
            OPENINGS_CONTROLLER.initExplorer();
        } else if (tabId === 'learn') {
            LEARN_CONTROLLER.init();
        } else if (tabId === 'openings') {
            OPENINGS_CONTROLLER.init();
        } else if (tabId === 'puzzles') {
            PUZZLES_CONTROLLER.init();
            PUZZLES_CONTROLLER.fetchPuzzles();
        }
    },
    
    setupAuthModals() {
        const modal = document.getElementById("auth-modal");
        const trigger = document.getElementById("login-trigger-btn");
        const close = document.getElementById("btn-close-auth");
        
        const loginTab = document.getElementById("auth-login-tab");
        const registerTab = document.getElementById("auth-register-tab");
        const loginForm = document.getElementById("login-form");
        const registerForm = document.getElementById("register-form");
        
        trigger.onclick = () => {
            modal.style.display = "flex";
            document.getElementById("auth-feedback-box").style.display = "none";
        };
        
        close.onclick = () => {
            modal.style.display = "none";
        };
        
        loginTab.onclick = () => {
            loginTab.classList.add("active");
            registerTab.classList.remove("active");
            loginForm.style.display = "block";
            registerForm.style.display = "none";
        };
        
        registerTab.onclick = () => {
            registerTab.classList.add("active");
            loginTab.classList.remove("active");
            registerForm.style.display = "block";
            loginForm.style.display = "none";
        };
        
        // Submit forms
        loginForm.onsubmit = async (e) => {
            e.preventDefault();
            const username = document.getElementById("login-username").value;
            const password = document.getElementById("login-password").value;
            await this.login(username, password);
        };
        
        registerForm.onsubmit = async (e) => {
            e.preventDefault();
            const username = document.getElementById("reg-username").value;
            const password = document.getElementById("reg-password").value;
            await this.register(username, password);
        };
        
        document.getElementById("logout-btn").onclick = () => {
            this.logout();
        };
    },
    
    async checkAuthStatus() {
        const token = localStorage.getItem("access_token");
        if (!token) {
            this.setGuestState();
            return;
        }
        
        try {
            const res = await fetch("http://localhost:8000/api/auth/me", {
                headers: { "Authorization": `Bearer ${token}` }
            });
            
            if (res.ok) {
                const user = await res.json();
                this.setUserState(user);
            } else {
                this.logout();
            }
        } catch (err) {
            console.error("Error verifying authentication status:", err);
            this.setGuestState();
        }
    },
    
    setUserState(user) {
        this.user = user;
        
        // Header
        document.getElementById("header-play-rating").textContent = user.rating;
        document.getElementById("header-puzzle-rating").textContent = user.puzzle_rating;
        
        // Sidebar
        document.getElementById("sidebar-username").textContent = user.username;
        document.getElementById("sidebar-rating").textContent = user.rating;
        document.getElementById("sidebar-avatar").src = `https://api.dicebear.com/7.x/bottts/svg?seed=${user.username}`;
        document.getElementById("play-player-avatar").src = `https://api.dicebear.com/7.x/bottts/svg?seed=${user.username}`;
        document.getElementById("play-player-name").textContent = user.username;
        document.getElementById("play-player-elo").textContent = user.rating;
        
        // Toggle buttons
        document.getElementById("login-trigger-btn").style.display = "none";
        document.getElementById("logout-btn").style.display = "block";
        
        this.loadDashboardStats();
    },
    
    setGuestState() {
        this.user = null;
        document.getElementById("header-play-rating").textContent = "1200";
        document.getElementById("header-puzzle-rating").textContent = "1000";
        
        document.getElementById("sidebar-username").textContent = "Guest User";
        document.getElementById("sidebar-rating").textContent = "1200";
        document.getElementById("sidebar-avatar").src = "https://api.dicebear.com/7.x/bottts/svg?seed=grandmaster";
        
        document.getElementById("play-player-name").textContent = "Guest User";
        document.getElementById("play-player-elo").textContent = "1200";
        document.getElementById("play-player-avatar").src = "https://api.dicebear.com/7.x/bottts/svg?seed=grandmaster";
        
        document.getElementById("login-trigger-btn").style.display = "block";
        document.getElementById("logout-btn").style.display = "none";
    },
    
    async login(username, password) {
        const fb = document.getElementById("auth-feedback-box");
        fb.style.display = "none";
        
        try {
            // OAuth2 expects form-urlencoded body
            const body = new URLSearchParams();
            body.append("username", username);
            body.append("password", password);
            
            const res = await fetch("http://localhost:8000/api/auth/token", {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: body
            });
            
            if (res.ok) {
                const data = await res.json();
                localStorage.setItem("access_token", data.access_token);
                document.getElementById("auth-modal").style.display = "none";
                await this.checkAuthStatus();
            } else {
                const errData = await res.json();
                fb.textContent = errData.detail || "Authentication failed.";
                fb.style.display = "block";
            }
        } catch (err) {
            console.error("Login request error:", err);
            fb.textContent = "Unable to connect to the backend server.";
            fb.style.display = "block";
        }
    },
    
    async register(username, password) {
        const fb = document.getElementById("auth-feedback-box");
        fb.style.display = "none";
        
        try {
            const res = await fetch("http://localhost:8000/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password })
            });
            
            if (res.ok) {
                const data = await res.json();
                localStorage.setItem("access_token", data.access_token);
                document.getElementById("auth-modal").style.display = "none";
                await this.checkAuthStatus();
            } else {
                const errData = await res.json();
                fb.textContent = errData.detail || "Registration failed.";
                fb.style.display = "block";
            }
        } catch (err) {
            console.error("Registration request error:", err);
            fb.textContent = "Unable to connect to the backend server.";
            fb.style.display = "block";
        }
    },
    
    logout() {
        localStorage.removeItem("access_token");
        this.setGuestState();
        this.switchTab("dashboard");
    },
    
    async loadDashboardStats() {
        const token = localStorage.getItem("access_token");
        let headers = {};
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }
        
        try {
            const res = await fetch("http://localhost:8000/api/stats/dashboard", { headers });
            if (res.ok) {
                const data = await res.json();
                this.renderDashboardData(data);
            }
        } catch (err) {
            console.error("Error loading dashboard metrics:", err);
        }
    },
    
    renderDashboardData(data) {
        // Metric boxes
        document.getElementById("stat-games-played").textContent = data.games_played;
        document.getElementById("stat-win-rate").textContent = `${data.win_rate}%`;
        document.getElementById("stat-accuracy").textContent = `${data.avg_accuracy}%`;
        document.getElementById("stat-puzzles-solved").textContent = data.completed_puzzles;
        document.getElementById("stat-puzzle-elo").textContent = data.puzzle_rating;
        
        // Render Rating History Chart using ChartJS
        const chartCanvas = document.getElementById("ratingChart");
        if (chartCanvas) {
            const ctx = chartCanvas.getContext("2d");
            
            const labels = data.rating_history.map(pt => pt.date);
            const playHistory = data.rating_history.map(pt => pt.rating);
            const puzzleHistory = data.rating_history.map(pt => pt.puzzle);
            
            if (RATING_CHART_INSTANCE) {
                RATING_CHART_INSTANCE.destroy();
            }
            
            RATING_CHART_INSTANCE = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'Play Rating (ELO)',
                            data: playHistory,
                            borderColor: '#06b6d4',
                            backgroundColor: 'rgba(6, 182, 212, 0.04)',
                            tension: 0.3,
                            fill: true,
                            borderWidth: 3,
                            pointRadius: 4,
                            pointBackgroundColor: '#06b6d4'
                        },
                        {
                            label: 'Puzzle Rating (ELO)',
                            data: puzzleHistory,
                            borderColor: '#f59e0b',
                            backgroundColor: 'rgba(245, 158, 11, 0.04)',
                            tension: 0.3,
                            fill: true,
                            borderWidth: 3,
                            pointRadius: 4,
                            pointBackgroundColor: '#f59e0b'
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            grid: { color: 'rgba(255, 255, 255, 0.05)' },
                            ticks: { color: '#9ca3af' }
                        },
                        x: {
                            grid: { display: false },
                            ticks: { color: '#9ca3af' }
                        }
                    },
                    plugins: {
                        legend: {
                            labels: { color: '#f3f4f6', font: { family: 'Plus Jakarta Sans' } }
                        }
                    }
                }
            });
        }
        
        // Render Opening stats bars
        const openingContainer = document.getElementById("opening-stats-bars");
        openingContainer.innerHTML = "";
        
        data.opening_stats.forEach(o => {
            const barRow = document.createElement("div");
            barRow.style.marginBottom = "14px";
            
            const labels = document.createElement("div");
            labels.style.display = "flex";
            labels.style.justifyContent = "space-between";
            labels.style.fontSize = "0.8rem";
            labels.style.marginBottom = "4px";
            labels.innerHTML = `<strong>${o.name}</strong> <span>${o.wins} Wins / ${o.played} Games</span>`;
            
            const barBg = document.createElement("div");
            barBg.style.height = "6px";
            barBg.style.background = "rgba(255, 255, 255, 0.05)";
            barBg.style.borderRadius = "3px";
            barBg.style.overflow = "hidden";
            
            const winRatePercent = o.played > 0 ? (o.wins / o.played) * 100 : 0;
            const barFill = document.createElement("div");
            barFill.style.height = "100%";
            barFill.style.background = "linear-gradient(to right, var(--accent-success), var(--accent-secondary))";
            barFill.style.width = `${winRatePercent}%`;
            
            barBg.appendChild(barFill);
            barRow.appendChild(labels);
            barRow.appendChild(barBg);
            
            openingContainer.appendChild(barRow);
        });
        
        // Load recent games
        this.loadRecentGamesUI();
    },
    
    async loadRecentGamesUI() {
        const token = localStorage.getItem("access_token");
        if (!token) return;
        
        try {
            const res = await fetch("http://localhost:8000/api/game/recent", {
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (res.ok) {
                const list = await res.json();
                const container = document.getElementById("recent-games-list");
                container.innerHTML = "";
                
                if (list.length === 0) {
                    container.innerHTML = "<p class='placeholder-text'>No games recorded yet. Click 'Play vs AI' to start!</p>";
                    return;
                }
                
                list.forEach(g => {
                    const item = document.createElement("div");
                    item.className = "game-item";
                    
                    const left = document.createElement("div");
                    left.className = "game-item-left";
                    
                    // Win/Loss badge
                    const isWin = (g.result === "1-0" && g.player_color === "white") || (g.result === "0-1" && g.player_color === "black");
                    const isDraw = g.result === "1/2-1/2";
                    
                    const badge = document.createElement("span");
                    badge.className = `game-result-badge ${isDraw ? 'result-draw' : (isWin ? 'result-win' : 'result-loss')}`;
                    badge.textContent = isDraw ? 'Draw' : (isWin ? 'Win' : 'Loss');
                    
                    const desc = document.createElement("div");
                    desc.innerHTML = `<h4 style="font-size:0.85rem; font-weight:600;">vs AI Level ${g.opponent_level}</h4><p style="font-size:0.75rem; color:var(--text-muted);">${g.played_at}</p>`;
                    
                    left.appendChild(badge);
                    left.appendChild(desc);
                    
                    const right = document.createElement("div");
                    right.innerHTML = `<span style="font-size:0.85rem; font-weight:700; color:var(--accent-secondary);">${g.accuracy}% Accuracy</span>`;
                    
                    item.appendChild(left);
                    item.appendChild(right);
                    container.appendChild(item);
                });
            }
        } catch (err) {
            console.error("Error loading recent games list:", err);
        }
    },
    
    setupSettings() {
        const boardThemeSelect = document.getElementById("setting-board-theme");
        const pieceThemeSelect = document.getElementById("setting-piece-theme");
        const soundToggle = document.getElementById("setting-sound-toggle");
        const maxDepthSelect = document.getElementById("setting-max-depth");
        
        boardThemeSelect.onchange = () => {
            const theme = boardThemeSelect.value;
            if (PLAY_GAME_SESSION.activeBoard) {
                PLAY_GAME_SESSION.activeBoard.boardTheme = theme;
                PLAY_GAME_SESSION.activeBoard.render();
            }
            if (OPENINGS_CONTROLLER.explorerBoard) {
                OPENINGS_CONTROLLER.explorerBoard.boardTheme = theme;
                OPENINGS_CONTROLLER.explorerBoard.render();
            }
            if (LEARN_CONTROLLER.activeBoard) {
                LEARN_CONTROLLER.activeBoard.boardTheme = theme;
                LEARN_CONTROLLER.activeBoard.render();
            }
            if (PUZZLES_CONTROLLER.activeBoard) {
                PUZZLES_CONTROLLER.activeBoard.boardTheme = theme;
                PUZZLES_CONTROLLER.activeBoard.render();
            }
        };
        
        soundToggle.onchange = () => {
            CHESS_AUDIO.enabled = soundToggle.checked;
        };
        
        // Link AI controller sliders
        const slider = document.getElementById("thinking-time-slider");
        const label = document.getElementById("thinking-time-val");
        slider.oninput = () => {
            const time = parseFloat(slider.value).toFixed(1);
            label.textContent = time;
            PLAY_GAME_SESSION.thinkingTime = parseFloat(time);
        };
        
        maxDepthSelect.onchange = () => {
            const depth = parseInt(maxDepthSelect.value);
            // Will force limits if needed
        };
    }
};
