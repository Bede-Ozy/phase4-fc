// Phase 4 FC - Core App Logic (Firebase Integrated)
import {
    db,
    auth,
    collection,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    onSnapshot,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut,
    query,
    orderBy
} from './firebase-config.js';
import Analytics from './analytics.js';
import Icons from './icons.js';
import {
    renderAdminAwards,
    renderManualEntries,
    renderFinalSummary,
    renderYearlyBreakdown,
    getFilteredSummaryRows,
    getDefaultYear
} from './reports.js';

// --- State Management ---
const State = {
    players: [],
    sessions: [],
    adjustments: [],
    currentTab: 'sessions', // Default tab
    playerSearchQuery: '',
    playerFilterPos: 'all',
    matchSearchQuery: '',
    matchFilterType: 'all',
    awardYear: null,
    summaryYear: 'all',
    summaryFilterPos: 'all',
    summarySearch: '',
    summarySortKey: 'totalPoints',
    summarySortDir: 'desc',
    breakdownYear: null,
    manualDraft: null,
    comparisonState: { playerA: null, playerB: null, activeSlot: null }, // Comparison State
    user: null, // Auth user

    init() {
        this.loadFromLocal(); // Fast load for UI
        this.render(); // Initial render
        this.subscribeToData(); // Live sync
        this.initAuth(); // Auth listener
    },

    loadFromLocal() {
        try {
            const savedPlayers = localStorage.getItem('p4fc_players');
            const savedSessions = localStorage.getItem('p4fc_sessions');
            const savedAdjustments = localStorage.getItem('p4fc_adjustments');
            if (savedPlayers) this.players = JSON.parse(savedPlayers);
            if (savedSessions) this.sessions = JSON.parse(savedSessions);
            if (savedAdjustments) this.adjustments = JSON.parse(savedAdjustments);
        } catch (e) {
            console.error("Error loading local storage", e);
        }
    },

    saveLocal() {
        localStorage.setItem('p4fc_players', JSON.stringify(this.players));
        localStorage.setItem('p4fc_sessions', JSON.stringify(this.sessions));
        localStorage.setItem('p4fc_adjustments', JSON.stringify(this.adjustments));
    },

    subscribeToData() {
        // Subscribe to Players
        const qPlayers = query(collection(db, "players"), orderBy("name"));
        onSnapshot(qPlayers, (snapshot) => {
            this.players = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            this.saveLocal();
            this.render();
        });

        // Subscribe to Sessions
        const qSessions = query(collection(db, "sessions"));
        onSnapshot(qSessions, (snapshot) => {
            this.sessions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            this.saveLocal();
            this.render();
        });

        // Subscribe to Independent Player Adjustments
        const qAdjustments = query(collection(db, "adjustments"));
        onSnapshot(qAdjustments, (snapshot) => {
            this.adjustments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            this.saveLocal();
            this.render();
        });
    },

    initAuth() {
        onAuthStateChanged(auth, (user) => {
            this.user = user;
            const adminContent = document.getElementById('admin-content');
            const loginModal = document.getElementById('admin-login-modal');

            if (window.location.pathname.includes('admin.html')) {
                if (user) {
                    if (loginModal) loginModal.classList.add('hidden');
                    if (adminContent) adminContent.classList.remove('hidden');
                    this.renderAdminDashboard();
                } else {
                    if (loginModal) loginModal.classList.remove('hidden');
                    if (adminContent) adminContent.classList.add('hidden');
                }
            }
        });
    },

    render() {
        const path = window.location.pathname.toLowerCase();
        if (path.includes('stats.html')) {
            this.renderStatsPage();
        } else if (path.includes('matches.html')) {
            this.renderMatchHistoryPage();
        } else if (path.includes('player-comparison.html')) {
            this.renderComparePage();
        } else if (path.includes('summary.html')) {
            this.renderSummaryView();
        } else if (path.includes('breakdown.html')) {
            this.renderBreakdownView();
        } else if (path.includes('admin.html')) {
            if (this.user) this.renderAdminDashboard();
        } else {
            this.renderPublicDashboard();
        }
    },

    renderSummaryView() {
        const container = window.location.pathname.toLowerCase().includes('admin.html')
            ? document.getElementById('session-list')
            : document.getElementById('final-summary-container');
        renderFinalSummary(container, this);
    },

    renderBreakdownView() {
        const container = window.location.pathname.toLowerCase().includes('admin.html')
            ? document.getElementById('session-list')
            : document.getElementById('yearly-breakdown-container');
        renderYearlyBreakdown(container, this);
    },

    renderComparePage() {
        this.updateComparisonView();
    },

    renderStatsPage() { this.renderDetailedStats(); },
    renderAdminDashboard() { switchTab(this.currentTab); },

    renderPublicDashboard() {
        this.renderLatestMatch();
        this.renderStatsOverview();
        this.renderMatchList();
        this.renderLeaderboard();
    },

    // --- Render Methods ---
    renderMatchHistoryPage() {
        const container = document.getElementById('full-match-list');
        if (!container) return;
        const searchQuery = (this.matchSearchQuery || '').toLowerCase();
        const filterType = (this.matchFilterType || 'all').toLowerCase();

        let filtered = this.sessions.filter(s => {
            const matchesSearch = s.teams.some(t => t.name.toLowerCase().includes(searchQuery)) ||
                s.date.includes(searchQuery) ||
                s.type.toLowerCase().includes(searchQuery);
            const matchesType = filterType === 'all' || s.type.toLowerCase() === filterType;
            return matchesSearch && matchesType;
        });

        if (filtered.length === 0) {
            container.innerHTML = `<div class="col-span-full py-20 text-center glass-card rounded-3xl"><div class="flex justify-center mb-4 text-slate-400">${Icons.stadium('w-10 h-10')}</div><p class="text-slate-500 italic">No matches found matching your criteria.</p></div>`;
            return;
        }

        filtered.sort((a, b) => new Date(b.date) - new Date(a.date));
        container.innerHTML = filtered.map(s => this.getSessionCardHTML(s)).join('');
    },

    getSessionCardHTML(s) {
        const isAway = (s.location || '').toLowerCase().trim() === 'away' || (s.teams[1] && s.teams[1].name.toLowerCase().includes('phase 4') && s.teams[0] && !s.teams[0].name.toLowerCase().includes('phase 4'));
        const t1 = isAway ? s.teams[1] : s.teams[0];
        const t2 = isAway ? s.teams[0] : s.teams[1];

        return `
            <div class="glass-card overflow-hidden rounded-3xl hover:border-emerald-300 transition-all group">
                <div class="p-5 sm:p-6">
                    <div class="flex flex-col gap-4">
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2.5 flex-wrap">
                                <div class="bg-slate-50 rounded-xl px-3 py-1.5 border border-slate-200 flex items-center gap-2">
                                    <div class="text-xl font-black text-slate-900">${new Date(s.date).getDate()}</div>
                                    <div class="flex flex-col">
                                        <span class="text-[9px] text-slate-500 font-bold uppercase leading-none">${new Date(s.date).toLocaleDateString('en-GB', { month: 'short' })}</span>
                                        <span class="text-[9px] text-slate-400 font-bold uppercase">${new Date(s.date).getFullYear()}</span>
                                    </div>
                                </div>
                                <span class="px-2.5 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-extrabold rounded-lg uppercase tracking-wider border border-emerald-200">${s.type === 'inhouse' ? 'in-house' : s.type}</span>
                                ${s.type === 'match' ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-50 text-sky-700 text-[10px] font-extrabold rounded-lg uppercase tracking-wider border border-sky-200">${(s.location || 'home') === 'away' ? Icons.away('w-3 h-3') : Icons.home('w-3 h-3')} ${s.location || 'home'}</span>` : ''}
                            </div>
                            <div class="text-[11px] text-slate-500 font-semibold uppercase tracking-tight text-right">Coach: ${(s.type === 'training' || s.type === 'inhouse') ? (s.coach || '--') : (s.teams[0].coach || '--')}</div>
                        </div>

                        <div class="flex items-center justify-between gap-4 py-4 bg-slate-50 rounded-2xl px-4 sm:px-6 border border-slate-200/80">
                            <div class="flex-1 flex items-center gap-3 min-w-0">
                                ${this.getTeamFlag(t1.name)}
                                <h4 class="text-base sm:text-xl font-extrabold text-slate-900 truncate">${t1.name}</h4>
                            </div>

                            <div class="flex items-center gap-3 sm:gap-5 px-4 sm:px-7 py-2 bg-white rounded-xl border border-slate-200 shrink-0 shadow-sm">
                                <span class="text-2xl sm:text-3xl font-black text-emerald-600">${t1.score}</span>
                                <span class="text-slate-400 font-bold text-xs">VS</span>
                                <span class="text-2xl sm:text-3xl font-black text-emerald-600">${t2.score}</span>
                            </div>

                            <div class="flex-1 flex items-center justify-end gap-3 text-right min-w-0">
                                <h4 class="text-base sm:text-xl font-extrabold text-slate-900 truncate">${t2.name}</h4>
                                ${this.getTeamFlag(t2.name)}
                            </div>
                        </div>
                    </div>
                    <div class="mt-6 pt-5 border-t border-slate-200/80">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div><h5 class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-3">${t1.name} Lineup & Contributions</h5><div class="flex flex-wrap gap-2">${this.renderExpandedPlayers(t1)}</div></div>
                            <div class="md:text-right"><h5 class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-3">${t2.name} Lineup & Contributions</h5><div class="flex flex-wrap gap-2 md:justify-end">${this.renderExpandedPlayers(t2)}</div></div>
                        </div>
                    </div>
                </div>
            </div>`;
    },

    renderLatestMatch() {
        const container = document.getElementById('latest-match-container');
        if (!container) return;
        if (this.sessions.length === 0) {
            container.innerHTML = `<div class="glass-card p-12 rounded-3xl text-center"><h2 class="text-xl font-bold text-slate-700">Welcome to Phase 4 FC</h2><p class="mt-2 text-slate-500 text-sm">No recent sessions recorded.</p></div>`;
            return;
        }
        const sorted = [...this.sessions].sort((a, b) => new Date(a.date) - new Date(b.date));
        const latest = sorted[sorted.length - 1];

        const isAway = (latest.location || '').toLowerCase().trim() === 'away' || (latest.teams[1] && latest.teams[1].name.toLowerCase().includes('phase 4') && latest.teams[0] && !latest.teams[0].name.toLowerCase().includes('phase 4'));
        const t1 = isAway ? latest.teams[1] : latest.teams[0];
        const t2 = isAway ? latest.teams[0] : latest.teams[1];

        container.innerHTML = `
            <div class="glass-card rounded-3xl overflow-hidden relative">
                <div class="p-6 md:p-8">
                    <div class="flex items-center justify-between mb-6">
                        <div class="text-left flex flex-wrap items-center gap-2">
                            <span class="inline-flex items-center gap-1.5 text-xs text-slate-500 font-semibold mr-2">${Icons.calendar('w-3.5 h-3.5 text-slate-400')} ${new Date(latest.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
                            <span class="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-extrabold rounded-md uppercase tracking-wider border border-emerald-200">${latest.type === 'inhouse' ? 'in-house match' : latest.type}</span>
                            ${latest.type === 'match' ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 bg-sky-50 text-sky-700 text-[10px] font-extrabold rounded-md uppercase tracking-wider border border-sky-200">${(latest.location || 'home') === 'away' ? Icons.away('w-3 h-3') : Icons.home('w-3 h-3')} ${latest.location || 'home'}</span>` : ''}
                        </div>
                        <span class="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-extrabold uppercase tracking-wider">Latest Session</span>
                    </div>

                    <div class="flex items-center justify-between gap-2 sm:gap-6 py-8 bg-slate-50 rounded-2xl px-4 sm:px-10 border border-slate-200/80">
                        <div class="flex-1 flex flex-col items-center md:items-end text-center md:text-right">
                            <div class="flex items-center gap-2 mb-2">
                                ${this.getTeamFlag(t1.name)}
                                <h4 class="text-slate-600 text-xs sm:text-sm font-extrabold uppercase truncate max-w-[90px] sm:max-w-none">${t1.name}</h4>
                            </div>
                            <div class="text-4xl sm:text-6xl font-black text-slate-900">${t1.score}</div>
                        </div>

                        <div class="px-4 sm:px-6 py-2.5 bg-white rounded-xl border border-slate-200 shrink-0 shadow-sm">
                            <span class="text-slate-400 font-black text-xs sm:text-sm">VS</span>
                        </div>

                        <div class="flex-1 flex flex-col items-center md:items-start text-center md:text-left">
                            <div class="flex items-center gap-2 mb-2">
                                <h4 class="text-slate-600 text-xs sm:text-sm font-extrabold uppercase truncate max-w-[90px] sm:max-w-none">${t2.name}</h4>
                                ${this.getTeamFlag(t2.name)}
                            </div>
                            <div class="text-4xl sm:text-6xl font-black text-slate-900">${t2.score}</div>
                        </div>
                    </div>
                    <div class="mt-6 flex justify-center">
                        <button onclick="State.toggleHeroExpand()" class="text-xs font-bold text-slate-600 hover:text-emerald-700 transition-colors flex items-center gap-2 uppercase tracking-wider bg-slate-100 hover:bg-emerald-50 px-5 py-2.5 rounded-full border border-slate-200">
                            ${this.isHeroExpanded ? 'Hide Details' : 'View Lineups'}
                            <svg class="w-4 h-4 transform transition-transform ${this.isHeroExpanded ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                        </button>
                    </div>
                </div>
                <div id="hero-lineups" class="${this.isHeroExpanded ? 'block' : 'hidden'} border-t border-slate-200 bg-slate-50/70">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-0 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                        <div class="p-6 md:p-8"><div class="space-y-2">${this.renderExpandedPlayers(t1)}</div></div>
                        <div class="p-6 md:p-8 sm:text-right"><div class="space-y-2">${this.renderExpandedPlayers(t2)}</div></div>
                    </div>
                </div>
            </div>`;
    },

    isHeroExpanded: false,
    toggleHeroExpand() { this.isHeroExpanded = !this.isHeroExpanded; this.renderLatestMatch(); },

    renderExpandedPlayers(team) {
        const sortedPlayers = [...team.players].sort((a, b) => (a.role === 'sub' ? 1 : 0) - (b.role === 'sub' ? 1 : 0));
        const isBlue = team.name.toLowerCase().includes('blue');
        const isOrange = team.name.toLowerCase().includes('orange');

        return sortedPlayers.map(p => {
            const hasContribution = p.goals > 0 || p.assists > 0 || p.yellow > 0 || p.red > 0;
            const isSub = p.role === 'sub';
            let highlights = 'bg-white text-slate-700 border border-slate-200';
            if (hasContribution) {
                if (isBlue) highlights = 'bg-blue-50 text-blue-700 border border-blue-200';
                else if (isOrange) highlights = 'bg-orange-50 text-orange-700 border border-orange-200';
                else highlights = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
            }

            return `
                <div class="flex items-center gap-2 ${team.name.toLowerCase().includes('blue') || team.name.toLowerCase().includes('team 2') ? 'sm:flex-row-reverse' : ''}">
                    <div class="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase transition-all inline-flex items-center gap-1.5 ${highlights} ${isSub ? 'opacity-80' : ''}">
                        ${p.isCaptain ? '<span class="px-1 rounded bg-amber-100 text-amber-700 font-black text-[9px]" title="Captain">C</span>' : ''}
                        <span>${p.name}</span>
                        ${isSub ? `<span class="text-slate-400" title="Substitute">${Icons.swap('w-3 h-3')}</span>` : ''}
                        ${p.goals > 0 ? `<span class="inline-flex items-center gap-0.5 text-emerald-600 font-extrabold" title="Goals">${Icons.goal('w-3 h-3')}${p.goals}</span>` : ''}
                        ${p.assists > 0 ? `<span class="inline-flex items-center gap-0.5 text-sky-600 font-extrabold" title="Assists">${Icons.assist('w-3 h-3')}${p.assists}</span>` : ''}
                        ${p.ownGoals > 0 ? `<span class="inline-flex items-center gap-0.5 text-red-600 font-extrabold" title="Own Goal">${Icons.alert('w-3 h-3')}OG</span>` : ''}
                        ${(p.yellow > 0 || p.red > 0) ? `<span class="inline-flex items-center gap-0.5 ml-0.5">
                            ${Array(p.yellow || 0).fill(0).map(() => `<span title="Yellow Card">${Icons.cardYellow('w-2.5 h-3.5')}</span>`).join('')}
                            ${Array(p.red || 0).fill(0).map(() => `<span title="Red Card">${Icons.cardRed('w-2.5 h-3.5')}</span>`).join('')}
                        </span>` : ''}
                    </div>
                </div>`;
        }).join('');
    },

    getTeamFlag(teamName) {
        const color = teamName.toLowerCase().includes('orange') || teamName.toLowerCase().includes('team 1') ? '#ea580c' : teamName.toLowerCase().includes('blue') || teamName.toLowerCase().includes('team 2') ? '#2563eb' : '#64748b';
        return `<svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="${color}"><path d="M5 21v-19h14l-2 5 2 5h-12v9h-2z"/></svg>`;
    },

    renderStatsOverview() {
        if (!window.Analytics || (!this.sessions.length && !this.adjustments.length)) return;
        const stats = Analytics.getPlayerStats(this.sessions, this.players, this.adjustments);
        const leaders = Analytics.getLeaders(stats);

        const ts = document.getElementById('top-scorer');
        const ta = document.getElementById('top-assister');
        const tk = document.getElementById('top-attendance');

        if (ts) ts.innerHTML = `<span class="text-4xl font-black text-slate-900">${leaders.topScorer ? leaders.topScorer.goals : 0}</span><div class="flex flex-col"><span class="text-emerald-600 text-[10px] font-extrabold uppercase leading-none">Goals</span><span class="text-slate-500 text-xs font-bold truncate max-w-[140px] mt-0.5">${leaders.topScorer && leaders.topScorer.goals > 0 ? leaders.topScorer.name : '--'}</span></div>`;
        if (ta) ta.innerHTML = `<span class="text-4xl font-black text-slate-900">${leaders.topAssister ? leaders.topAssister.assists : 0}</span><div class="flex flex-col"><span class="text-sky-600 text-[10px] font-extrabold uppercase leading-none">Assists</span><span class="text-slate-500 text-xs font-bold truncate max-w-[140px] mt-0.5">${leaders.topAssister && leaders.topAssister.assists > 0 ? leaders.topAssister.name : '--'}</span></div>`;
        if (tk) tk.innerHTML = `<span class="text-4xl font-black text-slate-900">${leaders.appearanceKing ? leaders.appearanceKing.appearances : 0}</span><div class="flex flex-col"><span class="text-amber-600 text-[10px] font-extrabold uppercase leading-none">Sessions</span><span class="text-slate-500 text-xs font-bold truncate max-w-[140px] mt-0.5">${leaders.appearanceKing && leaders.appearanceKing.appearances > 0 ? leaders.appearanceKing.name : '--'}</span></div>`;
    },

    renderMatchList() {
        const container = document.getElementById('match-list');
        if (!container || this.sessions.length === 0) return;
        const sorted = [...this.sessions].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 8);
        container.innerHTML = sorted.map(s => {
            const isAway = (s.location || '').toLowerCase().trim() === 'away' || (s.teams[1] && s.teams[1].name.toLowerCase().includes('phase 4') && s.teams[0] && !s.teams[0].name.toLowerCase().includes('phase 4'));
            const t1 = isAway ? s.teams[1] : s.teams[0];
            const t2 = isAway ? s.teams[0] : s.teams[1];
            return `
            <div class="glass-card p-4 rounded-2xl flex flex-col gap-3 hover:border-emerald-300 transition-all cursor-default">
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                        <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider">${new Date(s.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                        <span class="w-1 h-1 rounded-full bg-slate-300"></span>
                        <span class="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded uppercase tracking-wider">${s.type === 'inhouse' ? 'in-house match' : s.type}</span>
                        ${s.type === 'match' ? `<span class="text-[10px] font-extrabold text-sky-700 bg-sky-50 px-2 py-0.5 rounded uppercase tracking-wider">${s.location || 'home'}</span>` : ''}
                    </div>
                </div>
                <div class="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <div class="flex items-center gap-2 flex-1 min-w-0">
                        ${this.getTeamFlag(t1.name)}
                        <span class="font-bold text-sm text-slate-900 truncate">${t1.name}</span>
                    </div>

                    <div class="flex items-center gap-3 px-4 py-1.5 bg-white rounded-lg border border-slate-200 mx-2 shrink-0 shadow-sm">
                        <span class="text-xl font-black text-emerald-600">${t1.score}</span>
                        <span class="text-[10px] font-bold text-slate-400">vs</span>
                        <span class="text-xl font-black text-emerald-600">${t2.score}</span>
                    </div>

                    <div class="flex items-center justify-end gap-2 flex-1 text-right min-w-0">
                        <span class="font-bold text-sm text-slate-900 truncate">${t2.name}</span>
                        ${this.getTeamFlag(t2.name)}
                    </div>
                </div>
            </div>`;
        }).join('');
    },

    renderLeaderboard() {
        const container = document.getElementById('leaderboard');
        if (!container || !window.Analytics) return;
        const playerStats = Analytics.getPlayerStats(this.sessions, this.players, this.adjustments);
        const sortKey = this.currentLeaderSort || 'totalPoints';
        const filterRole = (this.currentLeaderFilter || 'all').toLowerCase();
        let filtered = playerStats;
        if (filterRole !== 'all') filtered = playerStats.filter(p => (p.position || '').toLowerCase().includes(filterRole));
        const sorted = [...filtered].sort((a, b) => (b[sortKey] || 0) - (a[sortKey] || 0)).slice(0, 10);

        container.innerHTML = `
            <div class="p-4 bg-slate-50 border-b border-slate-200 flex flex-col gap-3 rounded-t-2xl">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Rankings</span>
                    <select onchange="State.currentLeaderFilter = this.value; State.renderLeaderboard()" class="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-800 outline-none focus:border-emerald-500">
                        <option value="all" ${filterRole === 'all' ? 'selected' : ''}>All Roles</option>
                        <option value="forward" ${filterRole === 'forward' ? 'selected' : ''}>Forwards</option>
                        <option value="midfielder" ${filterRole === 'midfielder' ? 'selected' : ''}>Midfielders</option>
                        <option value="defender" ${filterRole === 'defender' ? 'selected' : ''}>Defenders</option>
                    </select>
                </div>
                <div class="flex gap-2">
                     <button onclick="State.currentLeaderSort = 'totalPoints'; State.renderLeaderboard()" class="flex-1 py-1.5 rounded-lg text-[10px] font-extrabold uppercase border transition-colors ${sortKey === 'totalPoints' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800'}">Points</button>
                     <button onclick="State.currentLeaderSort = 'goals'; State.renderLeaderboard()" class="flex-1 py-1.5 rounded-lg text-[10px] font-extrabold uppercase border transition-colors ${sortKey === 'goals' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800'}">Goals</button>
                     <button onclick="State.currentLeaderSort = 'assists'; State.renderLeaderboard()" class="flex-1 py-1.5 rounded-lg text-[10px] font-extrabold uppercase border transition-colors ${sortKey === 'assists' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500 hover:text-slate-800'}">Assists</button>
                </div>
            </div>
            <div class="divide-y divide-slate-100">
                ${sorted.map((p, i) => `
                    <div class="px-4 py-3.5 flex items-center justify-between group hover:bg-slate-50 transition-all">
                        <div class="flex items-center gap-3.5">
                            <span class="w-6 text-center text-sm font-black ${i < 3 ? 'text-emerald-600' : 'text-slate-400'}">${i + 1}</span>
                            <div>
                                <div class="font-bold text-slate-900 text-sm">${p.name}</div>
                                <div class="text-[10px] text-slate-500 font-semibold uppercase">${p.position}</div>
                            </div>
                        </div>
                        <div class="text-right">
                            <div class="text-base font-black text-slate-900">${p[sortKey] || 0}</div>
                            <div class="text-[9px] text-slate-400 font-bold uppercase tracking-wider">${sortKey === 'totalPoints' ? 'Pts' : sortKey}</div>
                        </div>
                    </div>`).join('')}
            </div>`;
    },

    renderDetailedStats() {
        const container = document.getElementById('detailed-stats-grid');
        if (!container || !window.Analytics) return;
        const playerStats = Analytics.getPlayerStats(this.sessions, this.players, this.adjustments);
        const searchQuery = (this.playerSearchQuery || '').toLowerCase();
        const filterPos = (this.playerFilterPos || 'all').toLowerCase();
        let filtered = playerStats.filter(p => {
            const matchesSearch = p.name.toLowerCase().includes(searchQuery);
            const matchesPos = filterPos === 'all' || (p.position || '').toLowerCase().includes(filterPos);
            return matchesSearch && matchesPos;
        });
        filtered.sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0));
        container.innerHTML = filtered.map(p => `
            <div class="glass-card p-6 rounded-2xl hover:border-emerald-300 transition-all group flex flex-col justify-between">
                <div class="flex justify-between items-start mb-5">
                    <div>
                        <h4 class="text-lg font-extrabold text-slate-900 group-hover:text-emerald-600 transition-colors">${p.name}</h4>
                        <span class="inline-block mt-1 px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-600">${p.position}</span>
                    </div>
                    <div class="text-right">
                        <div class="text-3xl font-black text-emerald-600 leading-none">${p.totalPoints}</div>
                        <div class="text-[9px] font-bold uppercase tracking-wider text-slate-400 mt-1">Total Points</div>
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-2.5 mb-5">
                    <div class="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                        <div class="flex items-center justify-between text-emerald-600 font-black text-lg"><span>${p.goals}</span>${Icons.goal('w-4 h-4')}</div>
                        <div class="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Goals</div>
                    </div>
                    <div class="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                        <div class="flex items-center justify-between text-sky-600 font-black text-lg"><span>${p.assists}</span>${Icons.assist('w-4 h-4')}</div>
                        <div class="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Assists</div>
                    </div>
                    <div class="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                        <div class="flex items-center justify-between text-slate-900 font-black text-lg"><span>${p.appearances}</span>${Icons.calendar('w-4 h-4 text-slate-400')}</div>
                        <div class="text-[10px] font-bold text-slate-500 uppercase mt-0.5">Apps</div>
                    </div>
                    <div class="bg-slate-50 p-3 rounded-xl border border-slate-200/70 flex flex-col justify-between">
                        <div class="flex items-center gap-1.5">
                            <span class="inline-flex items-center gap-1 font-bold text-xs text-slate-800 ${p.yellowCards > 0 ? 'opacity-100' : 'opacity-30'}">${Icons.cardYellow('w-3 h-4')}${p.yellowCards}</span>
                            <span class="inline-flex items-center gap-1 font-bold text-xs text-slate-800 ${p.redCards > 0 ? 'opacity-100' : 'opacity-30'}">${Icons.cardRed('w-3 h-4')}${p.redCards}</span>
                        </div>
                        <div class="text-[10px] font-bold text-slate-500 uppercase mt-1">Cards</div>
                    </div>
                </div>
                <button onclick="openPlayerTrackerModal('${p.id}')" class="w-full py-2.5 bg-sky-50 border border-sky-200 rounded-xl text-xs font-extrabold uppercase tracking-wider text-sky-700 hover:bg-sky-100 transition-all flex items-center justify-center gap-2" title="Track Performance & Points Breakdown">
                    ${Icons.barChart('w-4 h-4')} Track Stats
                </button>
            </div>`).join('');
    },

    renderAdminSessions() {
        const container = document.getElementById('session-list');
        if (!container) return;
        if (this.sessions.length === 0) {
            container.innerHTML = `<div class="glass-card p-12 rounded-2xl flex flex-col items-center justify-center text-center"><p class="text-slate-500 italic">No sessions recorded yet.</p></div>`;
            return;
        }
        const sorted = [...this.sessions].sort((a, b) => new Date(b.date) - new Date(a.date));
        container.innerHTML = `<div class="space-y-3">${sorted.map(s => {
            const isAway = (s.location || '').toLowerCase().trim() === 'away' || (s.teams[1] && s.teams[1].name.toLowerCase().includes('phase 4') && s.teams[0] && !s.teams[0].name.toLowerCase().includes('phase 4'));
            const t1 = isAway ? s.teams[1] : s.teams[0];
            const t2 = isAway ? s.teams[0] : s.teams[1];
            return `
            <div class="glass-card p-4 rounded-2xl flex flex-col gap-3 hover:border-emerald-300 transition-all group">
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-xs font-bold text-slate-500 uppercase tracking-wider">${new Date(s.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                        <span class="w-1 h-1 rounded-full bg-slate-300"></span>
                        <span class="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-extrabold uppercase tracking-wider">${s.type === 'inhouse' ? 'in-house' : s.type}</span>
                        ${s.type === 'match' ? `<span class="px-2 py-0.5 rounded bg-sky-50 text-sky-700 text-[10px] font-extrabold uppercase tracking-wider">${s.location || 'home'}</span>` : ''}
                    </div>
                    <div class="flex items-center gap-1">
                        <button onclick="editSession('${s.id}')" class="text-slate-400 hover:text-emerald-600 p-2 rounded-lg hover:bg-emerald-50 transition-colors" title="Edit Session">${Icons.edit('w-4 h-4')}</button>
                        <button onclick="deleteSession('${s.id}')" class="text-slate-400 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition-colors" title="Delete Session">${Icons.trash('w-4 h-4')}</button>
                    </div>
                </div>

                <div class="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <div class="flex-1 flex items-center gap-2 truncate">
                        ${this.getTeamFlag(t1.name)}
                        <span class="font-bold text-sm text-slate-900 truncate uppercase tracking-tight">${t1.name}</span>
                    </div>

                    <div class="flex items-center gap-3 px-4 py-1 bg-white rounded-lg border border-slate-200 shrink-0 shadow-sm mx-2">
                        <span class="text-xl font-black text-emerald-600">${t1.score}</span>
                        <span class="text-[10px] font-bold text-slate-400">VS</span>
                        <span class="text-xl font-black text-emerald-600">${t2.score}</span>
                    </div>

                    <div class="flex-1 flex items-center justify-end gap-2 text-right truncate">
                        <span class="font-bold text-sm text-slate-900 truncate uppercase tracking-tight">${t2.name}</span>
                        ${this.getTeamFlag(t2.name)}
                    </div>
                </div>
            </div>`;
        }).join('')}</div>`;
    }
};

// --- Tab & Global Funcs ---
function switchTab(tab) {
    State.currentTab = tab;
    const title = document.getElementById('tab-title');
    if (!title) return;
    const addSessionBtn = document.getElementById('add-session-btn');
    if (addSessionBtn) {
        addSessionBtn.classList.toggle('hidden', tab !== 'sessions');
    }
    document.querySelectorAll('#admin-sidebar button, .space-y-4 button').forEach(btn => {
        if (btn.getAttribute('onclick')?.includes(`'${tab}'`)) {
            btn.classList.add('border-emerald-500', 'bg-emerald-50/70');
            btn.classList.remove('border-slate-200', 'border-slate-700');
            btn.querySelector('span')?.classList.remove('text-slate-500', 'text-slate-400');
            btn.querySelector('span')?.classList.add('text-slate-900');
        } else {
            btn.classList.remove('border-emerald-500', 'border-primary', 'border-secondary', 'border-accent', 'bg-emerald-50/70');
            btn.classList.add('border-slate-200');
            btn.querySelector('span')?.classList.add('text-slate-500');
            btn.querySelector('span')?.classList.remove('text-slate-900');
        }
    });
    const sessionList = document.getElementById('session-list');
    if (tab === 'sessions') { title.innerText = 'Session Management'; State.renderAdminSessions(); }
    else if (tab === 'players') { title.innerText = 'Squad Management'; renderPlayerManagement(); }
    else if (tab === 'analytics') { title.innerText = 'Deep Analytics'; renderDeepAnalytics(); }
    else if (tab === 'awards') { title.innerText = 'December Awards'; renderAdminAwards(sessionList, State); }
    else if (tab === 'manual') { title.innerText = 'Individual Contributions'; renderManualEntries(sessionList, State); }
    else if (tab === 'summary') { title.innerText = 'Final Summary Data'; State.renderSummaryView(); }
    else if (tab === 'breakdown') { title.innerText = 'Yearly Breakdown'; State.renderBreakdownView(); }
}

function renderPlayerManagement() {
    const container = document.getElementById('session-list');
    container.innerHTML = `
        <div class="glass-card p-6 rounded-2xl">
            <div class="flex justify-between items-center mb-6">
                <h3 class="font-extrabold text-slate-900">Active Players (${State.players.length})</h3>
                <button class="btn-primary text-xs px-4 py-2" onclick="showAddPlayerModal()">${Icons.plus('w-3.5 h-3.5')} Add Player</button>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                ${State.players.map(p => `
                    <div class="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between group hover:border-emerald-300 transition-all">
                        <div>
                            <div class="font-bold text-slate-900">${p.name}</div>
                            <div class="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">${p.position}</div>
                        </div>
                        <div class="flex items-center gap-1">
                            <button onclick="editPlayer('${p.id}')" class="text-slate-400 hover:text-emerald-600 p-2 rounded-lg hover:bg-emerald-50 transition-colors" title="Edit Player">${Icons.edit('w-4 h-4')}</button>
                            <button onclick="deletePlayer('${p.id}')" class="text-slate-400 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition-colors" title="Delete Player">${Icons.trash('w-4 h-4')}</button>
                        </div>
                    </div>`).join('')}
            </div>
        </div>`;
}

let currentDraft = null;
// Expose currentDraft to global scope for inline HTML event handlers
Object.defineProperty(window, 'currentDraft', {
    get: () => currentDraft,
    set: (v) => currentDraft = v
});
window.openNewSessionModal = async function () {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.remove('hidden');
    // Only initialize if not already set (e.g. by editSession)
    if (!currentDraft) {
        currentDraft = {
            date: new Date().toISOString().split('T')[0],
            type: 'match',
            location: 'home',
            coach: '',
            teams: [
                { name: 'Phase 4 FC', coach: '', score: 0, players: [] },
                { name: 'Opponent', coach: '', score: 0, players: [] }
            ]
        };
    }
    renderSessionModal();
}

window.switchSessionType = function (type) {
    currentDraft.type = type;
    if (type === 'training' || type === 'inhouse') {
        currentDraft.teams[0].name = type === 'training' ? 'Orange' : 'Team A';
        currentDraft.teams[1].name = type === 'training' ? 'Blue' : 'Team B';
        delete currentDraft.location;
    } else {
        currentDraft.teams[0].name = 'Phase 4 FC';
        currentDraft.teams[1].name = 'Opponent';
        currentDraft.location = 'home';
    }
    renderSessionModal();
}

window.renderSessionModal = function () {
    if (!currentDraft) return;
    const overlay = document.getElementById('modal-overlay');
    const existingContent = document.getElementById('session-modal-content');
    const isUpdate = !!existingContent;

    // Safety check for initialize simplified teams if editing old data
    if (!currentDraft.teams[1]) currentDraft.teams[1] = { name: 'Opponent', score: 0, players: [] };

    const isMatch = currentDraft.type === 'match';
    const isInHouse = currentDraft.type === 'inhouse';
    const isTraining = currentDraft.type === 'training';

    overlay.innerHTML = `
        <div id="session-modal-content" class="bg-white border border-slate-200 w-full max-w-6xl max-h-[95vh] overflow-y-auto rounded-3xl p-6 md:p-10 shadow-2xl ${isUpdate ? '' : 'animate-in fade-in zoom-in duration-300'} custom-scrollbar">
            <div class="flex justify-between items-center mb-8">
                <div>
                    <h2 class="text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-900">Entry <span class="text-emerald-600">Console</span></h2>
                    <p class="text-slate-500 text-sm font-medium mt-1">Record session details</p>
                </div>
                <button onclick="closeModal()" class="w-10 h-10 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition-all">${Icons.close('w-5 h-5')}</button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div class="space-y-2.5">
                    <label class="block text-xs font-bold text-slate-500 uppercase">Session Type</label>
                    <div class="flex gap-2">
                        <button onclick="switchSessionType('match')" class="flex-1 py-3 rounded-xl border-2 text-xs font-extrabold transition-colors ${currentDraft.type === 'match' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}">MATCH</button>
                        <button onclick="switchSessionType('inhouse')" class="flex-1 py-3 rounded-xl border-2 text-xs font-extrabold transition-colors ${currentDraft.type === 'inhouse' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}">IN-HOUSE</button>
                        <button onclick="switchSessionType('training')" class="flex-1 py-3 rounded-xl border-2 text-xs font-extrabold transition-colors ${currentDraft.type === 'training' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}">TRAINING</button>
                    </div>
                </div>
                <div class="space-y-2.5">
                    <label class="block text-xs font-bold text-slate-500 uppercase">Date</label>
                    <input type="date" value="${currentDraft.date}" onchange="currentDraft.date=this.value" class="w-full bg-white border-2 border-slate-200 rounded-xl p-2.5 text-slate-900 font-bold outline-none focus:border-emerald-500">
                </div>
            </div>

            ${isMatch ? `
            <div class="mb-8 space-y-2.5">
                <label class="block text-xs font-bold text-slate-500 uppercase">Match Location</label>
                <div class="flex gap-2">
                    <button onclick="currentDraft.location='home'; renderSessionModal()" class="flex-1 py-3 rounded-xl border-2 text-xs font-extrabold flex items-center justify-center gap-2 ${currentDraft.location === 'home' ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 bg-white text-slate-500'}">${Icons.home('w-4 h-4')} HOME GAME</button>
                    <button onclick="currentDraft.location='away'; renderSessionModal()" class="flex-1 py-3 rounded-xl border-2 text-xs font-extrabold flex items-center justify-center gap-2 ${currentDraft.location === 'away' ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-200 bg-white text-slate-500'}">${Icons.away('w-4 h-4')} AWAY GAME</button>
                </div>
            </div>
            ` : ''}

            ${!isMatch && !isInHouse ? `<div class="mb-8 space-y-2.5"><label class="block text-xs font-bold text-slate-500 uppercase tracking-wider">Training Lead Coach</label><input type="text" placeholder="Enter Coach Name" value="${currentDraft.coach}" onchange="currentDraft.coach=this.value" class="w-full bg-white border-2 border-slate-200 rounded-xl p-3 text-slate-900 font-bold focus:border-emerald-500 outline-none transition-colors"></div>` : ''}

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                ${isMatch ? `
                    ${renderTeamDraft(0, 'Phase 4 FC', 'Our Team')}
                    ${renderOpponentDraft(1)}
                ` : `
                    ${renderTeamDraft(0, currentDraft.teams[0].name, isInHouse ? 'Team 1' : 'Team 1 (Orange)')}
                    ${renderTeamDraft(1, currentDraft.teams[1].name, isInHouse ? 'Team 2' : 'Team 2 (Blue)')}
                `}
            </div>

            <div class="mt-10 flex justify-end gap-3"><button onclick="closeModal()" class="btn-secondary">Cancel</button><button onclick="saveSession()" class="btn-primary px-10">Submit Data</button></div>
        </div>`;
}

window.calculateTeamScores = function () {
    if (!currentDraft || !currentDraft.teams) return;

    // Team 0 Score = Team 0 Goals + Team 1 Own Goals
    const team0Goals = currentDraft.teams[0].players.reduce((sum, p) => sum + (p.goals || 0), 0);
    const team1OwnGoals = currentDraft.teams[1] && currentDraft.teams[1].players ? currentDraft.teams[1].players.reduce((sum, p) => sum + (p.ownGoals || 0), 0) : 0;
    currentDraft.teams[0].score = team0Goals + team1OwnGoals;

    // Team 1 Score (Only if it has players, i.e., Training or internal match)
    if (currentDraft.type === 'training' || currentDraft.type === 'inhouse' || (currentDraft.teams[1].players && currentDraft.teams[1].players.length > 0)) {
        const team1Goals = currentDraft.teams[1].players.reduce((sum, p) => sum + (p.goals || 0), 0);
        const team0OwnGoals = currentDraft.teams[0].players.reduce((sum, p) => sum + (p.ownGoals || 0), 0);
        currentDraft.teams[1].score = team1Goals + team0OwnGoals;
    }
    // For external opponent, score is manual, so we don't overwrite it here
}

window.updatePlayerStat = function (ti, pi, s, v) {
    currentDraft.teams[ti].players[pi][s] = v;
    calculateTeamScores();
    renderSessionModal();
}

function renderTeamDraft(teamIndex, defaultName, label) {
    const team = currentDraft.teams[teamIndex];
    if (!team.name && defaultName) currentDraft.teams[teamIndex].name = defaultName;
    const isAutoScore = currentDraft.type === 'training' || currentDraft.type === 'inhouse' || teamIndex === 0;

    return `
        <div class="bg-slate-50 p-5 rounded-2xl border border-slate-200 h-full">
            <div class="mb-4 flex justify-between items-center gap-3">
                <div class="flex-1">
                     <span class="block text-[10px] font-bold text-slate-500 uppercase mb-1">${label || 'Team Name'}</span>
                     <input type="text" value="${team.name}" onchange="currentDraft.teams[${teamIndex}].name=this.value" class="w-full bg-transparent text-lg font-extrabold text-slate-900 border-b border-slate-200 focus:border-emerald-500 outline-none" placeholder="Team Name">
                </div>
                <div class="flex-1">
                      <span class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Coach</span>
                      <input type="text" value="${team.coach || ''}" onchange="currentDraft.teams[${teamIndex}].coach=this.value" class="w-full bg-transparent text-xs font-bold text-slate-700 border-b border-slate-200 focus:border-emerald-500 outline-none" placeholder="Coach Name">
                </div>
                <div>
                    <span class="block text-[10px] font-bold text-slate-500 uppercase mb-1 text-center">Score</span>
                    <input type="number" value="${team.score}" ${isAutoScore ? 'readonly' : `onchange="currentDraft.teams[${teamIndex}].score=parseInt(this.value)"`} class="w-16 bg-white p-2 rounded-xl text-center font-black text-lg text-slate-900 border border-slate-300 focus:border-emerald-500 outline-none ${isAutoScore ? 'bg-slate-100 cursor-not-allowed' : ''}">
                </div>
            </div>

            <div class="space-y-3">
                <div class="bg-white p-2.5 rounded-xl border border-slate-200">
                    <div class="flex gap-2">
                        <select id="player-select-${teamIndex}" class="flex-1 bg-slate-50 rounded-lg p-2 text-xs font-semibold text-slate-900 border border-slate-200 outline-none focus:border-emerald-500">
                            <option value="">Select Player...</option>
                            ${State.players.map(p => `<option value="${p.name}">${p.name}</option>`).join('')}
                        </select>
                        <button onclick="addPlayerToTeam(${teamIndex})" class="bg-emerald-600 text-white px-3.5 rounded-lg font-bold hover:bg-emerald-700 transition-colors text-xs">+</button>
                    </div>
                </div>

                <div class="space-y-1.5 max-h-[400px] overflow-y-auto pr-1 custom-scrollbar">
                    ${team.players.length === 0 ? `<div class="text-center py-8 text-slate-400 italic text-sm">No players added yet</div>` : ''}
                    ${team.players.map((p, idx) => `
                    <div class="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2 hover:border-slate-300 transition-all">
                        <div class="flex items-center gap-1.5 min-w-0">
                             <button onclick="removePlayerFromTeam(${teamIndex}, ${idx})" class="text-slate-400 hover:text-red-500 font-bold px-1 text-xs">×</button>
                             <div class="font-bold text-xs text-slate-900 truncate max-w-[85px]" title="${p.name}">${p.name}</div>
                        </div>

                        <div class="flex items-center gap-1.5 flex-wrap">
                            <select onchange="updatePlayerStat(${teamIndex}, ${idx}, 'role', this.value)" class="bg-slate-50 text-[10px] p-1 rounded-md border border-slate-200 text-slate-700 outline-none uppercase font-bold w-14">
                                <option value="starter" ${p.role === 'starter' ? 'selected' : ''}>Start</option>
                                <option value="sub" ${p.role === 'sub' ? 'selected' : ''}>Sub</option>
                                <option value="swap" ${p.role === 'swap' ? 'selected' : ''}>Swap</option>
                            </select>

                            <button onclick="toggleCaptain(${teamIndex}, ${idx})" class="w-6 h-6 rounded-md flex items-center justify-center border ${p.isCaptain ? 'bg-amber-500 border-amber-500 text-white' : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-amber-400'} transition-all" title="Set as Captain">
                                <span class="text-[10px] font-black">C</span>
                            </button>

                            <div class="flex items-center bg-slate-50 rounded-md border border-slate-200">
                                <button onclick="updatePlayerStat(${teamIndex}, ${idx}, 'goals', Math.max(0, ${(p.goals || 0) - 1}));" class="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-l transition-colors font-bold text-xs">-</button>
                                <span class="w-5 text-center text-xs font-black text-emerald-600" title="Goals">${p.goals || 0}</span>
                                <button onclick="updatePlayerStat(${teamIndex}, ${idx}, 'goals', ${(p.goals || 0) + 1});" class="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-r transition-colors font-bold text-xs">+</button>
                            </div>

                            <div class="flex items-center bg-slate-50 rounded-md border border-slate-200">
                                <button onclick="updatePlayerStat(${teamIndex}, ${idx}, 'assists', Math.max(0, ${(p.assists || 0) - 1}));" class="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-l transition-colors font-bold text-xs">-</button>
                                <span class="w-5 text-center text-xs font-black text-sky-600" title="Assists">${p.assists || 0}</span>
                                <button onclick="updatePlayerStat(${teamIndex}, ${idx}, 'assists', ${(p.assists || 0) + 1});" class="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-r transition-colors font-bold text-xs">+</button>
                            </div>

                            <div class="flex items-center gap-1">
                                <button onclick="updatePlayerStat(${teamIndex}, ${idx}, 'yellow', ${(p.yellow || 0) + 1 > 2 ? 0 : (p.yellow || 0) + 1});" 
                                    class="w-5 h-5 flex items-center justify-center rounded border ${p.yellow > 0 ? 'bg-yellow-400 border-yellow-500 text-slate-900' : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-yellow-400'} transition-all relative" title="Yellow Card">
                                    <span class="text-[9px] font-black">Y</span>
                                    ${p.yellow > 1 ? '<span class="absolute -top-1 -right-1 w-3 h-3 bg-red-600 rounded-full text-[7px] flex items-center justify-center text-white font-bold">2</span>' : ''}
                                </button>
                                <button onclick="updatePlayerStat(${teamIndex}, ${idx}, 'red', ${(p.red || 0) === 1 ? 0 : 1});" 
                                    class="w-5 h-5 flex items-center justify-center rounded border ${p.red > 0 ? 'bg-red-600 border-red-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-red-400'} transition-all" title="Red Card">
                                    <span class="text-[9px] font-black">R</span>
                                </button>
                            </div>

                            <div class="flex items-center bg-slate-50 rounded-md border border-slate-200">
                                <button onclick="updatePlayerStat(${teamIndex}, ${idx}, 'ownGoals', Math.max(0, ${(p.ownGoals || 0) - 1}));" class="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-l transition-colors font-bold text-xs">-</button>
                                <span class="w-5 text-center text-xs font-black text-red-500" title="Own Goals">${p.ownGoals || 0}</span>
                                <button onclick="updatePlayerStat(${teamIndex}, ${idx}, 'ownGoals', ${(p.ownGoals || 0) + 1});" class="w-5 h-5 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-r transition-colors font-bold text-xs">+</button>
                            </div>
                        </div>
                    </div>`).join('')}
                </div>
            </div>
        </div>`;
}

function renderOpponentDraft(teamIndex) {
    const team = currentDraft.teams[teamIndex];
    return `
        <div class="bg-slate-50 p-6 rounded-2xl border border-slate-200 h-full flex flex-col">
            <div class="mb-auto">
                <span class="block text-xs font-bold text-slate-500 uppercase mb-2">Opponent</span>
                <input type="text" placeholder="Opponent Name" value="${team.name === 'Opponent' ? '' : team.name}" onchange="currentDraft.teams[${teamIndex}].name=this.value" class="w-full bg-white text-xl font-bold text-slate-900 p-4 rounded-xl border border-slate-300 focus:border-red-500 outline-none mb-6">

                <span class="block text-xs font-bold text-slate-500 uppercase mb-2">Opponent Score</span>
                <input type="number" value="${team.score}" onchange="currentDraft.teams[${teamIndex}].score=parseInt(this.value)" class="w-full bg-white p-8 rounded-xl text-center font-black text-6xl border border-slate-300 focus:border-red-500 outline-none text-red-600">
            </div>
            <div class="mt-8 p-4 bg-white rounded-xl border border-slate-200 text-center">
                <p class="text-xs text-slate-500">Opponent squad tracking is not enabled.</p>
            </div>
        </div>`;
}

window.addPlayerToTeam = function (teamIndex) {
    const select = document.getElementById(`player-select-${teamIndex}`);
    const name = select.value;
    if (!name || currentDraft.teams[teamIndex].players.find(p => p.name === name)) { alert("Player invalid or already added"); return; }
    
    const playerInfo = State.players.find(p => p.name === name);
    currentDraft.teams[teamIndex].players.push({ 
        name, 
        position: playerInfo ? playerInfo.position : 'Midfielder',
        goals: 0, 
        assists: 0, 
        yellow: 0, 
        red: 0, 
        ownGoals: 0, 
        role: 'starter',
        isCaptain: false
    });
    calculateTeamScores();
    renderSessionModal();
}
window.toggleCaptain = function (teamIndex, playerIndex) {
    const players = currentDraft.teams[teamIndex].players;
    const currentState = !!players[playerIndex].isCaptain;
    players.forEach(p => p.isCaptain = false);
    players[playerIndex].isCaptain = !currentState;
    renderSessionModal();
}
window.removePlayerFromTeam = function (teamIndex, idx) {
    currentDraft.teams[teamIndex].players.splice(idx, 1);
    calculateTeamScores();
    renderSessionModal();
}
// window.updatePlayerStat is defined above
window.openPlayerTrackerModal = function (playerId) {
    if (!window.Analytics) return;
    const p = Analytics.getPlayerStats(State.sessions, State.players, State.adjustments).find(x => x.id === playerId);
    if (!p) return;

    const year = new Date().getFullYear();
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year, 11, 31);

    const saturdaysByMonth = {};
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        if (d.getDay() === 6) {
            const month = d.toLocaleString('default', { month: 'short' });
            if (!saturdaysByMonth[month]) saturdaysByMonth[month] = [];
            saturdaysByMonth[month].push(d.toISOString().split('T')[0]);
        }
    }

    let calendarHTML = '<div class="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">';
    Object.keys(saturdaysByMonth).forEach(month => {
        calendarHTML += `
            <div class="flex-shrink-0 flex flex-col gap-2">
                <span class="text-[10px] text-slate-500 font-bold uppercase">${month}</span>
                <div class="flex gap-1.5">
                    ${saturdaysByMonth[month].map(dateStr => {
            const satTime = new Date(dateStr).getTime();
            let didAttend = false;
            let isSub = false;
            if (p.attendedDates) {
                const match = p.attendedDates.find(ad => {
                    const t = new Date(ad.date || ad).getTime();
                    return Math.abs(t - satTime) <= 3 * 24 * 60 * 60 * 1000;
                });
                if (match) {
                    didAttend = true;
                    isSub = match.role === 'sub';
                }
            }
            const dotColor = didAttend ? (isSub ? 'bg-sky-300' : 'bg-sky-600') : 'bg-slate-200';
            return '<div class="w-4 h-4 rounded-sm flex-shrink-0 ' + dotColor + '" title="' + dateStr + (didAttend ? (isSub ? ' - Sub' : ' - Started') : '') + '"></div>';
        }).join('')}
                </div>
            </div>`;
    });
    calendarHTML += '</div>';

    let overlay = document.getElementById('modal-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'modal-overlay';
        overlay.className = 'fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] hidden flex items-center justify-center p-4';
        document.body.appendChild(overlay);
    }
    overlay.classList.remove('hidden');

    const playerSessions = State.sessions.filter(s =>
        s.teams.some(t => t.players.some(playerInTeam => playerInTeam.name === p.name))
    ).sort((a, b) => new Date(b.date) - new Date(a.date));

    const historyHTML = playerSessions.map(s => {
        const team = s.teams.find(t => t.players.some(playerInTeam => playerInTeam.name === p.name));
        const opponent = s.teams.find(t => t.name !== team.name) || { name: 'Opponent', score: 0 };
        const pData = team.players.find(playerInTeam => playerInTeam.name === p.name);

        const isWin = team.score > opponent.score;
        const isDraw = team.score === opponent.score;

        const badge = isWin ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      isDraw ? 'bg-slate-100 text-slate-600 border-slate-200' :
                      'bg-red-50 text-red-600 border-red-200';
        const badgeText = isWin ? 'WIN' : isDraw ? 'DRAW' : 'LOSS';

        return `
            <div class="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 mb-2 hover:bg-white transition-all">
                <div class="flex items-center gap-3 flex-1 min-w-0">
                    <div class="text-[11px] font-bold text-slate-500 w-12 shrink-0">${new Date(s.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</div>
                    <div class="flex items-center gap-2 flex-1 truncate">
                        <span class="text-xs font-bold text-slate-800 truncate max-w-[80px]">${team.name}</span>
                        <span class="px-2 py-0.5 bg-white border border-slate-200 rounded text-[11px] font-black text-emerald-600 shrink-0">${team.score} - ${opponent.score}</span>
                        <span class="text-xs font-semibold text-slate-500 truncate max-w-[80px]">${opponent.name}</span>
                    </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    ${(pData.goals > 0) ? `<div class="flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-emerald-700">${Icons.goal('w-3 h-3')}<span class="text-[11px] font-black">${pData.goals}</span></div>` : ''}
                    <div class="px-2 py-0.5 rounded border text-[9px] font-extrabold uppercase tracking-wider ${badge}">${badgeText}</div>
                </div>
            </div>`;
    }).join('');

    overlay.innerHTML = `
        <div id="session-modal-content" class="bg-white border border-slate-200 w-full max-w-4xl max-h-[95vh] overflow-y-auto rounded-3xl p-6 md:p-10 shadow-2xl animate-in fade-in zoom-in duration-300 custom-scrollbar">
            <div class="flex justify-between items-center mb-8">
                <div>
                    <h2 class="text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-900">${p.name}</h2>
                    <p class="text-slate-500 text-sm font-medium mt-1">${p.position} • Performance Tracker</p>
                </div>
                <button onclick="closeModal()" class="w-10 h-10 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition-all">${Icons.close('w-5 h-5')}</button>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div class="lg:col-span-2 space-y-8">
                    <div>
                        <h3 class="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-3">Availability Horizon (${year})</h3>
                        <div class="bg-slate-50 p-5 rounded-2xl border border-slate-200">
                            <p class="text-[11px] text-slate-500 mb-4">Saturdays tracked across the year. <span class="text-sky-600 font-bold">Dark Blue</span> implies started. <span class="text-sky-400 font-bold">Light Blue</span> implies substituted.</p>
                            ${calendarHTML}
                        </div>
                    </div>

                    <div>
                        <h3 class="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-3">Recent Session History</h3>
                        <div class="max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                            ${historyHTML || '<p class="text-slate-400 italic text-sm">No match history recorded.</p>'}
                        </div>
                    </div>
                </div>

                <div class="space-y-3">
                    <h3 class="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-3">Points Breakdown</h3>
                    <div class="space-y-2.5">
                        <div class="bg-slate-50 p-3.5 rounded-xl flex justify-between items-center border border-slate-200">
                            <div class="flex flex-col gap-1.5">
                                <span class="text-slate-600 text-[11px] font-extrabold uppercase tracking-tight">Attendance</span>
                                <div class="flex flex-wrap gap-1">
                                    <span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase">Starts: ${p.starts}</span>
                                    <span class="bg-sky-50 text-sky-700 border border-sky-200 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase">Subs: ${p.subs}</span>
                                    <span class="bg-orange-50 text-orange-700 border border-orange-200 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase">Swaps: ${p.swaps || 0}</span>
                                </div>
                            </div>
                            <span class="text-slate-900 font-black text-xl">${p.breakdown.attendance}</span>
                        </div>
                        <div class="bg-slate-50 p-3.5 rounded-xl flex justify-between items-center border border-slate-200">
                            <span class="text-slate-600 text-[11px] font-bold uppercase tracking-tight">Goals (${p.goals})</span>
                            <span class="text-emerald-600 font-black text-xl">+${p.breakdown.goals}</span>
                        </div>
                        <div class="bg-slate-50 p-3.5 rounded-xl flex justify-between items-center border border-slate-200">
                            <span class="text-slate-600 text-[11px] font-bold uppercase tracking-tight">Assists (${p.assists})</span>
                            <span class="text-sky-600 font-black text-xl">+${p.breakdown.assists}</span>
                        </div>
                        <div class="bg-slate-50 p-3.5 rounded-xl flex justify-between items-center border border-slate-200">
                            <span class="text-slate-600 text-[11px] font-bold uppercase tracking-tight">Clean Sheets (${p.cleanSheets || 0})</span>
                            <span class="text-blue-600 font-black text-xl">+${p.breakdown.cleanSheets}</span>
                        </div>
                        <div class="bg-slate-50 p-3.5 rounded-xl flex justify-between items-center border border-slate-200">
                            <span class="text-slate-600 text-[11px] font-bold uppercase tracking-tight">Win Bonus</span>
                            <span class="text-amber-600 font-black text-xl">+${p.breakdown.winBonus}</span>
                        </div>
                        <div class="bg-slate-50 p-3.5 rounded-xl flex justify-between items-center border border-slate-200">
                            <div class="flex flex-col gap-1.5">
                                <span class="text-slate-600 text-[11px] font-extrabold uppercase tracking-tight">Cards</span>
                                <div class="flex flex-wrap gap-1">
                                    <span class="bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase">Yellow: ${p.yellowCards}</span>
                                    <span class="bg-red-50 text-red-700 border border-red-200 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase">Red: ${p.redCards}</span>
                                </div>
                            </div>
                            <span class="text-red-600 font-black text-xl">${p.breakdown.cardDeductions}</span>
                        </div>
                        <div class="bg-slate-50 p-3.5 rounded-xl flex justify-between items-center border border-slate-200">
                            <span class="text-slate-600 text-[11px] font-bold uppercase tracking-tight">Own Goals (${p.ownGoals || 0})</span>
                            <span class="text-red-600 font-black text-xl">${p.breakdown.ownGoalDeduction}</span>
                        </div>
                        ${p.breakdown.manualBonus ? `
                        <div class="bg-slate-50 p-3.5 rounded-xl flex justify-between items-center border border-slate-200">
                            <span class="text-slate-600 text-[11px] font-bold uppercase tracking-tight">Manual Bonus</span>
                            <span class="text-emerald-600 font-black text-xl">${p.breakdown.manualBonus >= 0 ? `+${p.breakdown.manualBonus}` : p.breakdown.manualBonus}</span>
                        </div>` : ''}
                        <div class="bg-emerald-50 p-4 rounded-xl flex justify-between items-center border border-emerald-200">
                            <span class="text-emerald-800 text-sm font-black uppercase tracking-wider">Total Points</span>
                            <span class="text-emerald-700 font-black text-2xl">${p.totalPoints}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
}

window.closeModal = function () { document.getElementById('modal-overlay').classList.add('hidden'); currentDraft = null; }
window.saveSession = async function () {
    if (!currentDraft) return;
    try {
        if (currentDraft.id) await updateDoc(doc(db, "sessions", currentDraft.id), currentDraft);
        else await addDoc(collection(db, "sessions"), currentDraft);

        // Sync player stats back to Firestore for leaderboards
        if (window.syncPlayerStatsToFirestore) await window.syncPlayerStatsToFirestore(true);

        closeModal();
    } catch (e) { console.error(e); alert("Failed to save session."); }
}

window.exportStatsCSV = function () {
    if (!window.Analytics || State.sessions.length === 0) {
        alert("No session data available to export.");
        return;
    }
    try {
        const csvContent = Analytics.generateCSV(State.sessions);
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `phase4fc_export_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (e) {
        console.error(e);
        alert("Failed to generate CSV export.");
    }
}
window.syncPlayerStatsToFirestore = async function (silent = false) {
    if (!window.Analytics || State.players.length === 0) {
        if (!silent) alert("Cannot sync: Analytics or Squad data missing.");
        return;
    }

    try {
        if (!silent) console.log("Syncing player stats to Firestore...");
        const allStats = Analytics.getPlayerStats(State.sessions, State.players, State.adjustments);

        for (const stat of allStats) {
            const playerRef = doc(db, "players", stat.id);
            await updateDoc(playerRef, {
                totalPoints: stat.totalPoints || 0,
                goals: stat.goals || 0,
                assists: stat.assists || 0,
                cleanSheets: stat.cleanSheets || 0,
                goalsConceded: stat.goalsConceded || 0,
                wins: stat.wins || 0,
                appearances: stat.appearances || 0,
                starts: stat.starts || 0,
                subs: stat.subs || 0,
                attendancePoints: stat.attendancePoints || 0,
                yellowCards: stat.yellowCards || 0,
                redCards: stat.redCards || 0,
                lastUpdated: new Date().toISOString()
            });
        }
        if (!silent) alert("All player stats synced to Firestore successfully!");
    } catch (e) {
        console.error(e);
        if (!silent) alert("Failed to sync stats.");
    }
}
window.deleteSession = async function (id) { if (confirm('Delete session?')) { try { await deleteDoc(doc(db, "sessions", id)); } catch (e) { console.error(e); } } }
window.editSession = function (id) { const s = State.sessions.find(s => s.id === id); if (s) { currentDraft = JSON.parse(JSON.stringify(s)); openNewSessionModal(); } }
window.showAddPlayerModal = async function () {
    const name = prompt("Player Name:"); if (!name) return;
    const position = prompt("Position:"); if (!position) return;
    await addDoc(collection(db, "players"), { name, position, active: true });
}
window.deletePlayer = async function (id) { if (confirm("Delete player?")) await deleteDoc(doc(db, "players", id)); }
window.editPlayer = async function (id) {
    const p = State.players.find(p => p.id === id); if (!p) return;
    const name = prompt("Name:", p.name), position = prompt("Pos:", p.position);
    if (name && position) await updateDoc(doc(db, "players", id), { name, position });
}
window.clearData = async function (type) { alert("Bulk clear disabled."); }

// --- Player Comparison Logic ---
window.openPlayerSelectModal = function (slot) {
    State.comparisonState.activeSlot = slot;
    const modal = document.getElementById('player-select-modal');
    if (modal) {
        modal.classList.remove('hidden');
        document.getElementById('player-search-input').value = '';
        document.getElementById('player-search-input').focus();
        window.filterPlayerSelection();
    }
}

window.closePlayerSelectModal = function () {
    document.getElementById('player-select-modal').classList.add('hidden');
    State.comparisonState.activeSlot = null;
}

window.filterPlayerSelection = function () {
    const query = (document.getElementById('player-search-input').value || '').toLowerCase();
    const container = document.getElementById('player-selection-list');
    if (!container) return;

    const filtered = State.players.filter(p => p.name.toLowerCase().includes(query));

    container.innerHTML = filtered.map(p => `
        <button onclick="selectPlayerForComparison('${p.id}')" class="w-full text-left p-3 hover:bg-slate-100 rounded-xl transition-colors flex items-center justify-between group">
            <span class="font-bold text-slate-800 group-hover:text-emerald-700">${p.name}</span>
            <span class="text-xs text-slate-500 uppercase font-bold">${p.position}</span>
        </button>
    `).join('');
}

window.selectPlayerForComparison = function (playerId) {
    const player = State.players.find(p => p.id === playerId);
    if (!player) return;

    if (State.comparisonState.activeSlot === 'A') State.comparisonState.playerA = player;
    else if (State.comparisonState.activeSlot === 'B') State.comparisonState.playerB = player;

    State.updateComparisonView();
    window.closePlayerSelectModal();
}

State.updateComparisonView = function () {
    const pA = this.comparisonState.playerA;
    const pB = this.comparisonState.playerB;

    // Get Stats
    const statsA = pA ? Analytics.getPlayerStats(this.sessions, [pA], this.adjustments)[0] : null;
    const statsB = pB ? Analytics.getPlayerStats(this.sessions, [pB], this.adjustments)[0] : null;

    this.renderComparisonCard('A', pA, statsA, statsB);
    this.renderComparisonCard('B', pB, statsB, statsA);
}

State.renderComparisonCard = function (slot, player, stats, opponentStats) {
    const summaryCard = document.getElementById(`summary-card-${slot.toLowerCase()}`);
    const detailCard = document.getElementById(`detail-card-${slot.toLowerCase()}`);

    if (!player) {
        // Default empty state handles itself in HTML, but if we need to reset:
        if (summaryCard.querySelector('.player-summary')) {
            summaryCard.innerHTML = `
                <button onclick="openPlayerSelectModal('${slot}')" class="flex flex-col items-center gap-3 text-slate-400 hover:text-emerald-600 transition-colors group-hover:scale-105 duration-300">
                    <div class="w-16 h-16 rounded-full border-2 border-dashed border-current flex items-center justify-center"><span class="text-4xl font-light">+</span></div>
                    <span class="text-sm font-bold uppercase tracking-widest">Select Player ${slot}</span>
                </button>`;
            detailCard.classList.add('opacity-60');
            detailCard.innerHTML = `<p class="text-slate-400 italic">Select player to view details</p>`;
        }
        return;
    }

    summaryCard.innerHTML = `
        <div class="player-summary flex flex-col items-center w-full animate-in fade-in zoom-in duration-300">
            <div class="relative mb-2">
                 <div class="w-14 h-14 md:w-20 md:h-20 bg-emerald-50 text-emerald-700 rounded-full flex items-center justify-center text-xl md:text-3xl font-black shadow-sm border-2 border-emerald-200">
                    ${player.name.charAt(0)}
                 </div>
                 <button onclick="openPlayerSelectModal('${slot}')" class="absolute -bottom-1 -right-1 w-6 h-6 md:w-8 md:h-8 bg-white hover:bg-emerald-600 text-slate-700 hover:text-white rounded-full flex items-center justify-center border border-slate-300 transition-colors shadow-sm" title="Change Player">
                    ${Icons.swap('w-3.5 h-3.5')}
                 </button>
            </div>
            <h2 class="text-sm md:text-xl font-black text-slate-900 text-center leading-tight mb-1">${player.name}</h2>
            <span class="px-2.5 py-0.5 bg-slate-100 rounded-md text-[10px] font-bold uppercase tracking-wider text-slate-600">${player.position}</span>
        </div>`;

    detailCard.classList.remove('opacity-60', 'opacity-50');

    const comp = (val, oppVal, inverse = false) => {
        if (oppVal === undefined || oppVal === null) return 'text-slate-900';
        if (val === oppVal) return 'text-slate-700';
        const better = val > oppVal;
        if (inverse) return better ? 'text-red-600' : 'text-emerald-600';
        return better ? 'text-emerald-600' : 'text-red-600';
    };

    detailCard.innerHTML = `
        <div class="w-full space-y-5 animate-in slide-in-from-bottom-4 duration-500">
            <div class="text-center p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <span class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Total Impact</span>
                <span class="text-3xl md:text-4xl font-black ${comp(stats.totalPoints, opponentStats?.totalPoints)}">${stats.totalPoints}</span>
                <span class="block text-[10px] font-bold uppercase text-slate-400 mt-1">Points</span>
            </div>

            <div class="grid grid-cols-1 xl:grid-cols-2 gap-2.5 md:gap-3.5">
                <div class="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-center">
                    <span class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Goals</span>
                    <span class="text-lg md:text-2xl font-black ${comp(stats.goals, opponentStats?.goals)}">${stats.goals}</span>
                </div>
                <div class="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-center">
                    <span class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Assists</span>
                    <span class="text-lg md:text-2xl font-black ${comp(stats.assists, opponentStats?.assists)}">${stats.assists}</span>
                </div>
                <div class="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-center">
                    <span class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Apps</span>
                    <span class="text-lg md:text-2xl font-black ${comp(stats.appearances, opponentStats?.appearances)}">${stats.appearances}</span>
                </div>
                <div class="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-center">
                    <span class="block text-[10px] font-bold uppercase text-slate-500 mb-1">Clean Sheets</span>
                    <span class="text-lg md:text-2xl font-black ${comp(stats.cleanSheets, opponentStats?.cleanSheets)}">${stats.cleanSheets}</span>
                </div>
            </div>

            <div class="space-y-3 pt-4 border-t border-slate-200">
                <div class="flex justify-between items-center">
                    <span class="text-xs font-bold text-slate-500 uppercase">Yellow Cards</span>
                    <span class="font-black ${comp(stats.yellowCards, opponentStats?.yellowCards, true)}">${stats.yellowCards}</span>
                </div>
                <div class="flex justify-between items-center">
                    <span class="text-xs font-bold text-slate-500 uppercase">Red Cards</span>
                    <span class="font-black ${comp(stats.redCards, opponentStats?.redCards, true)}">${stats.redCards}</span>
                </div>
            </div>

             <div class="pt-4 border-t border-slate-200 text-center">
                <span class="block text-[10px] font-bold uppercase text-slate-500 mb-1">G/A per App</span>
                <span class="text-xl font-black text-slate-900">${((stats.goals + stats.assists) / (stats.appearances || 1)).toFixed(2)}</span>
            </div>
        </div>`;
}


window.login = async function (e) {
    e.preventDefault();
    try {
        await signInWithEmailAndPassword(auth, document.getElementById('admin-email').value, document.getElementById('admin-password').value);
        document.getElementById('login-error').classList.add('hidden');
    } catch (error) { document.getElementById('login-error').classList.remove('hidden'); }
}
window.logout = function () { signOut(auth); window.location.href = 'index.html'; }

function renderDeepAnalytics() {
    const c = document.getElementById('session-list');
    if (!window.Analytics) { c.innerHTML = "Analytics not loaded"; return; }
    const stats = Analytics.getPlayerStats(State.sessions, State.players, State.adjustments).sort((a, b) => b.totalPoints - a.totalPoints);
    c.innerHTML = `<div class="glass-card overflow-hidden rounded-2xl"><div class="overflow-x-auto"><table class="w-full text-left text-sm whitespace-nowrap"><thead class="bg-slate-50 text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-200"><tr><th class="px-4 py-3.5">Player</th><th class="px-4 py-3.5">Pos</th><th class="px-4 py-3.5">Apps</th><th class="px-4 py-3.5 text-emerald-600">G</th><th class="px-4 py-3.5 text-sky-600">A</th><th class="px-4 py-3.5 text-blue-600">CS</th><th class="px-4 py-3.5 text-red-500">GA</th><th class="px-4 py-3.5 text-amber-600">Y</th><th class="px-4 py-3.5 text-red-600">R</th><th class="px-4 py-3.5 text-red-500">OG</th><th class="px-4 py-3.5 font-extrabold text-slate-900">Pts</th></tr></thead><tbody class="divide-y divide-slate-100 bg-white">${stats.map(p => {
        return `<tr class="hover:bg-slate-50 transition-colors">
            <td class="px-4 py-3 font-bold text-slate-900">${p.name}</td>
            <td class="px-4 py-3 text-slate-500 text-xs">${p.position}</td>
            <td class="px-4 py-3 text-slate-700">${p.appearances}</td>
            <td class="px-4 py-3 text-emerald-600 font-bold">${p.goals}</td>
            <td class="px-4 py-3 text-sky-600 font-bold">${p.assists}</td>
            <td class="px-4 py-3 text-blue-600 font-bold">${p.cleanSheets || 0}</td>
            <td class="px-4 py-3 text-red-500 font-bold">${p.goalsConceded || 0}</td>
            <td class="px-4 py-3 text-amber-600 font-bold">${p.yellowCards || 0}</td>
            <td class="px-4 py-3 text-red-600 font-bold">${p.redCards || 0}</td>
            <td class="px-4 py-3 text-red-500 font-bold">${p.ownGoals || 0}</td>
            <td class="px-4 py-3 font-black text-slate-900">${p.totalPoints}</td>
        </tr>`;
    }).join('')}</tbody></table></div></div>`;
}

// --- Manual Adjustments, Summary & Awards Global Handlers ---
window.updateManualDraft = function (key, value) {
    if (!State.manualDraft) return;
    if (key === 'playerId' || key === 'note') {
        State.manualDraft[key] = value;
    } else {
        const parsed = parseInt(value, 10);
        State.manualDraft[key] = Number.isFinite(parsed) ? parsed : 0;
    }
    const preview = document.getElementById('manual-points-preview');
    if (preview) {
        const player = State.players.find(p => p.id === State.manualDraft.playerId);
        const pts = Analytics.calculateAdjustmentPoints(State.manualDraft, player ? player.position : 'Midfielder');
        preview.innerHTML = `<div class="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Points Impact</div><div class="text-2xl font-black text-emerald-700">${pts.total >= 0 ? `+${pts.total}` : pts.total} pts</div>`;
    }
};

window.resetManualDraft = function () {
    State.manualDraft = null;
    renderManualEntries(document.getElementById('session-list'), State);
};

window.saveManualAdjustment = async function (e) {
    e.preventDefault();
    const draft = State.manualDraft;
    if (!draft || !draft.playerId) {
        alert('Please select a player.');
        return;
    }
    const player = State.players.find(p => p.id === draft.playerId);
    const payload = {
        playerId: draft.playerId,
        playerName: player ? player.name : (draft.playerName || ''),
        year: parseInt(draft.year, 10) || new Date().getFullYear(),
        starts: Number(draft.starts) || 0,
        subs: Number(draft.subs) || 0,
        goals: Number(draft.goals) || 0,
        assists: Number(draft.assists) || 0,
        cleanSheets: Number(draft.cleanSheets) || 0,
        wins: Number(draft.wins) || 0,
        captainWins: Number(draft.captainWins) || 0,
        goalsConceded: Number(draft.goalsConceded) || 0,
        yellowCards: Number(draft.yellowCards) || 0,
        redCards: Number(draft.redCards) || 0,
        ownGoals: Number(draft.ownGoals) || 0,
        bonusPoints: Number(draft.bonusPoints) || 0,
        note: (draft.note || '').trim(),
        updatedAt: new Date().toISOString()
    };

    try {
        if (draft.id) {
            await updateDoc(doc(db, 'adjustments', draft.id), payload);
        } else {
            payload.createdAt = new Date().toISOString();
            await addDoc(collection(db, 'adjustments'), payload);
        }
        State.manualDraft = null;
        if (window.syncPlayerStatsToFirestore) await window.syncPlayerStatsToFirestore(true);
        renderManualEntries(document.getElementById('session-list'), State);
    } catch (err) {
        console.error(err);
        alert('Failed to save manual entry. Check permissions/connection.');
    }
};

window.editManualAdjustment = function (id) {
    const item = State.adjustments.find(a => a.id === id);
    if (!item) return;
    State.manualDraft = { ...item };
    renderManualEntries(document.getElementById('session-list'), State);
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.deleteManualAdjustment = async function (id) {
    if (!confirm('Delete this manual entry?')) return;
    try {
        await deleteDoc(doc(db, 'adjustments', id));
        if (window.syncPlayerStatsToFirestore) await window.syncPlayerStatsToFirestore(true);
    } catch (err) {
        console.error(err);
        alert('Failed to delete manual entry.');
    }
};

window.sortFinalSummary = function (key) {
    if (State.summarySortKey === key) {
        State.summarySortDir = State.summarySortDir === 'desc' ? 'asc' : 'desc';
    } else {
        State.summarySortKey = key;
        State.summarySortDir = key === 'name' ? 'asc' : 'desc';
    }
    State.renderSummaryView();
};

window.downloadFinalSummaryCSV = function () {
    const rows = getFilteredSummaryRows(State);
    if (!rows.length) {
        alert('No player summary data available to download.');
        return;
    }
    const csvContent = Analytics.generateSummaryCSV(rows);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const yearSuffix = State.summaryYear || 'all';
    link.setAttribute('href', url);
    link.setAttribute('download', `phase4fc_final_summary_${yearSuffix}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

window.copyAwardsSummary = async function () {
    const year = State.awardYear || getDefaultYear(State.sessions, State.adjustments);
    const awards = Analytics.getAwards(State.sessions, State.players, State.adjustments, year);
    const label = year === 'all' ? 'All Time' : year;
    const fmt = (w, metric) => w ? `${w.name} (${metric})` : 'N/A';
    const text = [
        `Phase 4 FC — December Awards (${label})`,
        `Player of the Year: ${fmt(awards.playerOfTheYear.winner, `${awards.playerOfTheYear.winner?.totalPoints || 0} pts`)}`,
        `Golden Boot (Top Scorer): ${fmt(awards.goldenBoot.winner, `${awards.goldenBoot.winner?.goals || 0} goals`)}`,
        `Top Assist: ${fmt(awards.topAssist.winner, `${awards.topAssist.winner?.assists || 0} assists`)}`,
        `Best Goalkeeper: ${fmt(awards.bestGoalkeeper.winner, `${awards.bestGoalkeeper.winner?.wins || 0}W + ${awards.bestGoalkeeper.winner?.cleanSheets || 0}CS`)}`,
        `Best Defender: ${fmt(awards.bestDefender.winner, `${awards.bestDefender.winner?.cleanSheets || 0} CS, ${awards.bestDefender.winner?.goalContributions || 0} G+A`)}`
    ].join('\n');
    try {
        await navigator.clipboard.writeText(text);
        alert('Awards summary copied to clipboard!');
    } catch {
        prompt('Copy awards summary:', text);
    }
};

window.State = State; window.switchTab = switchTab;
State.init();

// --- Mobile Menu Logic ---
window.toggleMobileMenu = function () {
    const menu = document.getElementById('mobile-menu');
    const iconPath = document.getElementById('hamburger-icon-path');

    if (!menu) return;

    if (menu.classList.contains('translate-x-full')) {
        // Open Menu
        menu.classList.remove('translate-x-full');
        if (iconPath) iconPath.setAttribute('d', 'M6 18L18 6M6 6l12 12'); // Close Icon
    } else {
        // Close Menu
        menu.classList.add('translate-x-full');
        if (iconPath) iconPath.setAttribute('d', 'M4 6h16M4 12h16m-7 6h7'); // Hamburger Icon
    }
}
