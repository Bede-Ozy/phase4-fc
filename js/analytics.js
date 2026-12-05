// Phase 4 FC - Analytics Logic

const Analytics = {

    getPositionMultipliers(position) {
        const pos = (position || '').toLowerCase();
        if (pos.includes('goal') || pos === 'gk') {
            return { goal: 5, assist: 3, cleanSheet: 4, roleGroup: 'goalkeeper' };
        }
        if (pos.includes('defender') || pos === 'def') {
            return { goal: 3, assist: 3, cleanSheet: 3, roleGroup: 'defender' };
        }
        if (pos.includes('midfield') || pos === 'mid') {
            return { goal: 2, assist: 2, cleanSheet: 2, roleGroup: 'midfielder' };
        }
        return { goal: 2, assist: 1, cleanSheet: 2, roleGroup: 'forward' };
    },

    getSessionYear(session) {
        if (!session || !session.date) return null;
        const yr = parseInt(String(session.date).slice(0, 4), 10);
        return Number.isFinite(yr) ? yr : null;
    },

    getAvailableYears(sessions = [], adjustments = []) {
        const years = new Set([new Date().getFullYear()]);
        sessions.forEach(s => {
            const yr = this.getSessionYear(s);
            if (yr) years.add(yr);
        });
        adjustments.forEach(a => {
            const yr = parseInt(a.year, 10);
            if (Number.isFinite(yr)) years.add(yr);
        });
        return Array.from(years).sort((a, b) => b - a);
    },

    filterByYear(sessions = [], adjustments = [], year = 'all') {
        if (!year || year === 'all') {
            return { sessions, adjustments };
        }
        const targetYear = parseInt(year, 10);
        return {
            sessions: sessions.filter(s => this.getSessionYear(s) === targetYear),
            adjustments: adjustments.filter(a => parseInt(a.year, 10) === targetYear)
        };
    },

    calculateAdjustmentPoints(adj, position) {
        const mult = this.getPositionMultipliers(position);
        const starts = Number(adj.starts) || 0;
        const subs = Number(adj.subs) || 0;
        const goals = Number(adj.goals) || 0;
        const assists = Number(adj.assists) || 0;
        const cleanSheets = Number(adj.cleanSheets) || 0;
        const wins = Number(adj.wins) || 0;
        const yellow = Number(adj.yellowCards) || 0;
        const red = Number(adj.redCards) || 0;
        const ownGoals = Number(adj.ownGoals) || 0;
        const captainWins = Number(adj.captainWins) || 0;
        const bonusPoints = Number(adj.bonusPoints) || 0;

        const attendance = (starts * 1.0) + (subs * 0.5);
        const goalPts = goals * mult.goal;
        const assistPts = assists * mult.assist;
        const csPts = cleanSheets * mult.cleanSheet;
        const winPts = wins * 1;
        const capPts = captainWins * 1;
        const cardDed = (yellow * 2) + (red * 4);
        const ogDed = ownGoals * 1;

        return {
            attendance,
            goals: goalPts,
            assists: assistPts,
            cleanSheets: csPts,
            winBonus: winPts,
            captainBonus: capPts,
            cardDeductions: -cardDed,
            ownGoalDeduction: -ogDed,
            manualBonus: bonusPoints,
            total: attendance + goalPts + assistPts + csPts + winPts + capPts - cardDed - ogDed + bonusPoints
        };
    },

    // Calculates cumulative stats for all players (sessions + optional independent adjustments)
    getPlayerStats(sessions, players, adjustments = []) {
        const stats = {};
        const playerNameById = {};

        // Initialize stats for each player
        players.forEach(p => {
            if (p.id) playerNameById[p.id] = p.name;
            stats[p.name] = {
                id: p.id,
                name: p.name,
                goals: 0,
                assists: 0,
                yellowCards: 0,
                redCards: 0,
                ownGoals: 0,
                appearances: 0,
                wins: 0,
                goalsConceded: 0,
                totalPoints: 0,
                position: p.position || 'Midfielder',
                starts: 0,
                subs: 0,
                swaps: 0,
                cleanSheets: 0,
                attendancePoints: 0,
                captainBonus: 0,
                manualAdjustmentsCount: 0,
                attendedDates: [],
                breakdown: {
                    attendance: 0,
                    goals: 0,
                    assists: 0,
                    cleanSheets: 0,
                    cardDeductions: 0,
                    ownGoalDeduction: 0,
                    captainBonus: 0,
                    winBonus: 0,
                    manualBonus: 0
                }
            };
        });

        // Process each session
        (sessions || []).forEach(session => {
            const teams = session.teams || [];
            teams.forEach(team => {
                const opponent = teams.find(t => t !== team) || teams.find(t => t.name !== team.name);
                const oppScore = opponent ? (Number(opponent.score) || 0) : 0;
                const teamScore = Number(team.score) || 0;

                (team.players || []).forEach(playerData => {
                    const name = playerData.name;
                    if (!stats[name]) return;

                    const goals = Number(playerData.goals) || 0;
                    const assists = Number(playerData.assists) || 0;
                    const yellow = Number(playerData.yellow) || 0;
                    const red = Number(playerData.red) || 0;
                    const ownGoals = Number(playerData.ownGoals) || 0;

                    stats[name].goals += goals;
                    stats[name].assists += assists;
                    stats[name].yellowCards += yellow;
                    stats[name].redCards += red;
                    stats[name].ownGoals += ownGoals;
                    stats[name].appearances += 1;
                    stats[name].attendedDates.push({ date: session.date, role: playerData.role || 'starter' });

                    let sessionPoints = 0;

                    // Appearance Points (Starter vs Sub vs Swap)
                    const role = playerData.role || 'starter';
                    let weight = 0;
                    if (role === 'starter') {
                        weight = 1.0;
                        stats[name].starts += 1;
                    } else if (role === 'sub') {
                        weight = 0.5;
                        stats[name].subs += 1;
                    } else if (role === 'swap') {
                        weight = 0; // Already got points from start/sub entry
                        stats[name].swaps += 1;
                    }

                    stats[name].attendancePoints += weight;
                    sessionPoints += weight;
                    stats[name].breakdown.attendance += weight;

                    const mult = this.getPositionMultipliers(stats[name].position);
                    const gp = goals * mult.goal;
                    const ap = assists * mult.assist;
                    sessionPoints += gp + ap;
                    stats[name].breakdown.goals += gp;
                    stats[name].breakdown.assists += ap;

                    // Clean Sheet Bonus & Goals Conceded
                    let cs = 0;
                    if (opponent) {
                        stats[name].goalsConceded += oppScore;
                        if (oppScore === 0) {
                            stats[name].cleanSheets += 1;
                            cs = mult.cleanSheet;
                        }
                    }
                    sessionPoints += cs;
                    stats[name].breakdown.cleanSheets += cs;

                    // Card & Own Goal deductions
                    const cardDeductions = (yellow * 2) + (red * 4);
                    const ogDeduction = ownGoals > 0 ? 1 : 0;

                    sessionPoints -= (cardDeductions + ogDeduction);
                    stats[name].breakdown.cardDeductions -= cardDeductions;
                    stats[name].breakdown.ownGoalDeduction -= ogDeduction;

                    // Win Bonus (+1 for all players on the winning team they finished with)
                    const hasSwappedOut = opponent && (opponent.players || []).some(p => p.name === name && p.role === 'swap');
                    const isFinalTeam = role === 'swap' || !hasSwappedOut;

                    if (isFinalTeam && opponent && teamScore > oppScore) {
                        stats[name].wins += 1;
                        sessionPoints += 1;
                        stats[name].breakdown.winBonus += 1;
                    }

                    // Captain Win Bonus (Extra +1)
                    if (playerData.isCaptain && opponent && teamScore > oppScore) {
                        sessionPoints += 1;
                        stats[name].captainBonus += 1;
                        stats[name].breakdown.captainBonus += 1;
                    }

                    stats[name].totalPoints += sessionPoints;
                });
            });
        });

        // Process independent manual adjustments
        (adjustments || []).forEach(adj => {
            const resolvedName = (adj.playerId && playerNameById[adj.playerId]) || adj.playerName;
            if (!resolvedName || !stats[resolvedName]) return;

            const s = stats[resolvedName];
            const starts = Number(adj.starts) || 0;
            const subs = Number(adj.subs) || 0;
            const goals = Number(adj.goals) || 0;
            const assists = Number(adj.assists) || 0;
            const cleanSheets = Number(adj.cleanSheets) || 0;
            const wins = Number(adj.wins) || 0;
            const goalsConceded = Number(adj.goalsConceded) || 0;
            const yellow = Number(adj.yellowCards) || 0;
            const red = Number(adj.redCards) || 0;
            const ownGoals = Number(adj.ownGoals) || 0;
            const captainWins = Number(adj.captainWins) || 0;

            s.starts += starts;
            s.subs += subs;
            s.appearances += (starts + subs);
            s.goals += goals;
            s.assists += assists;
            s.cleanSheets += cleanSheets;
            s.wins += wins;
            s.goalsConceded += goalsConceded;
            s.yellowCards += yellow;
            s.redCards += red;
            s.ownGoals += ownGoals;
            s.captainBonus += captainWins;
            s.manualAdjustmentsCount += 1;

            const pts = this.calculateAdjustmentPoints(adj, s.position);
            s.attendancePoints += pts.attendance;
            s.breakdown.attendance += pts.attendance;
            s.breakdown.goals += pts.goals;
            s.breakdown.assists += pts.assists;
            s.breakdown.cleanSheets += pts.cleanSheets;
            s.breakdown.winBonus += pts.winBonus;
            s.breakdown.captainBonus += pts.captainBonus;
            s.breakdown.cardDeductions += pts.cardDeductions;
            s.breakdown.ownGoalDeduction += pts.ownGoalDeduction;
            s.breakdown.manualBonus += pts.manualBonus;
            s.totalPoints += pts.total;
        });

        return Object.values(stats);
    },

    // Get top leaders for dashboard
    getLeaders(playerStats) {
        return {
            topPoints: [...playerStats].sort((a, b) => b.totalPoints - a.totalPoints)[0],
            topScorer: [...playerStats].sort((a, b) => b.goals - a.goals)[0],
            topAssister: [...playerStats].sort((a, b) => b.assists - a.assists)[0],
            appearanceKing: [...playerStats].sort((a, b) => (b.attendancePoints - a.attendancePoints) || (b.appearances - a.appearances))[0]
        };
    },

    // Compute December Awards for a given year (or 'all')
    getAwards(sessions, players, adjustments = [], year = 'all') {
        const filtered = this.filterByYear(sessions, adjustments, year);
        const allStats = this.getPlayerStats(filtered.sessions, players, filtered.adjustments);
        const activeStats = allStats.filter(p =>
            p.appearances > 0 || p.goals > 0 || p.assists > 0 || p.cleanSheets > 0 || p.wins > 0 || p.totalPoints !== 0
        );
        const pool = activeStats.length > 0 ? activeStats : allStats;

        // 1. Golden Boot (Top Goal Scorer)
        const goldenBootList = [...pool].sort((a, b) =>
            (b.goals - a.goals) || (b.assists - a.assists) || (b.totalPoints - a.totalPoints)
        );
        const gbTop = goldenBootList[0];
        const gbTied = gbTop ? goldenBootList.filter(p => p.goals === gbTop.goals && p.goals > 0).length > 1 : false;

        // 2. Top Assist
        const topAssistList = [...pool].sort((a, b) =>
            (b.assists - a.assists) || (b.goals - a.goals) || (b.totalPoints - a.totalPoints)
        );
        const taTop = topAssistList[0];
        const taTied = taTop ? topAssistList.filter(p => p.assists === taTop.assists && p.assists > 0).length > 1 : false;

        // 3. Best Goalkeeper (Most Wins + Clean Sheets)
        const gkPool = allStats
            .filter(p => this.getPositionMultipliers(p.position).roleGroup === 'goalkeeper')
            .map(p => ({ ...p, gkScore: p.wins + p.cleanSheets }))
            .sort((a, b) =>
                (b.gkScore - a.gkScore) ||
                (b.cleanSheets - a.cleanSheets) ||
                (b.wins - a.wins) ||
                (a.goalsConceded - b.goalsConceded) ||
                (b.totalPoints - a.totalPoints)
            );
        const gkTop = gkPool[0];
        const gkTied = gkTop ? gkPool.filter(p => p.gkScore === gkTop.gkScore && p.gkScore > 0).length > 1 : false;

        // 4. Best Defender (Most Clean Sheets; tie-breaker: Goals + Assists)
        const defPool = allStats
            .filter(p => this.getPositionMultipliers(p.position).roleGroup === 'defender')
            .map(p => ({ ...p, goalContributions: p.goals + p.assists }))
            .sort((a, b) =>
                (b.cleanSheets - a.cleanSheets) ||
                (b.goalContributions - a.goalContributions) ||
                (b.wins - a.wins) ||
                (b.totalPoints - a.totalPoints)
            );
        const defTop = defPool[0];
        const defCleanSheetTiedCount = defTop ? defPool.filter(p => p.cleanSheets === defTop.cleanSheets && p.cleanSheets > 0).length : 0;
        const defTieBreakerUsed = defCleanSheetTiedCount > 1;
        const defStillTied = defTop ? defPool.filter(p => p.cleanSheets === defTop.cleanSheets && p.goalContributions === defTop.goalContributions && p.cleanSheets > 0).length > 1 : false;

        // 5. Player of the Year (Total Points)
        const potyList = [...pool].sort((a, b) =>
            (b.totalPoints - a.totalPoints) ||
            ((b.goals + b.assists) - (a.goals + a.assists)) ||
            (b.wins - a.wins) ||
            (b.appearances - a.appearances)
        );
        const potyTop = potyList[0];
        const potyTied = potyTop ? potyList.filter(p => p.totalPoints === potyTop.totalPoints && p.totalPoints > 0).length > 1 : false;

        return {
            year,
            sessionCount: filtered.sessions.length,
            adjustmentCount: filtered.adjustments.length,
            goldenBoot: { winner: gbTop || null, contenders: goldenBootList.slice(0, 5), isTied: gbTied },
            topAssist: { winner: taTop || null, contenders: topAssistList.slice(0, 5), isTied: taTied },
            bestGoalkeeper: { winner: gkTop || null, contenders: gkPool, isTied: gkTied },
            bestDefender: {
                winner: defTop || null,
                contenders: defPool.slice(0, 8),
                tieBreakerUsed: defTieBreakerUsed,
                isTied: defStillTied
            },
            playerOfTheYear: { winner: potyTop || null, contenders: potyList.slice(0, 5), isTied: potyTied }
        };
    },

    // Identify Phase 4 FC team vs Opponent in an external match
    resolveMatchTeams(session) {
        const teams = session.teams || [];
        if (teams.length < 2) {
            return { ourTeam: teams[0] || { name: 'Phase 4 FC', score: 0, players: [] }, oppTeam: { name: 'Opponent', score: 0, players: [] } };
        }
        const t0Name = (teams[0].name || '').toLowerCase();
        const t1Name = (teams[1].name || '').toLowerCase();
        if (t1Name.includes('phase 4') && !t0Name.includes('phase 4')) {
            return { ourTeam: teams[1], oppTeam: teams[0] };
        }
        if (t0Name.includes('phase 4')) {
            return { ourTeam: teams[0], oppTeam: teams[1] };
        }
        if ((teams[1].players || []).length > 0 && (teams[0].players || []).length === 0) {
            return { ourTeam: teams[1], oppTeam: teams[0] };
        }
        return { ourTeam: teams[0], oppTeam: teams[1] };
    },

    // Summarize a training side ('orange' or 'blue')
    summarizeTrainingSide(trainingSessions, sideKey) {
        const isOrange = sideKey === 'orange';
        const summary = {
            side: isOrange ? 'Orange' : 'Blue',
            sessions: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            winRate: '0.0',
            goalsScored: 0,
            goalsConceded: 0,
            goalDifference: 0,
            cleanSheets: 0,
            yellowCards: 0,
            redCards: 0,
            scorers: {},
            assisters: {}
        };

        trainingSessions.forEach(s => {
            const teams = s.teams || [];
            if (teams.length < 2) return;

            let sideTeam = teams.find(t => (t.name || '').toLowerCase().includes(sideKey));
            if (!sideTeam) {
                sideTeam = isOrange ? teams[0] : teams[1];
            }
            const oppTeam = teams.find(t => t !== sideTeam) || (isOrange ? teams[1] : teams[0]);
            if (!sideTeam || !oppTeam) return;

            const gf = Number(sideTeam.score) || 0;
            const ga = Number(oppTeam.score) || 0;

            summary.sessions += 1;
            summary.goalsScored += gf;
            summary.goalsConceded += ga;
            if (ga === 0) summary.cleanSheets += 1;

            if (gf > ga) summary.wins += 1;
            else if (gf === ga) summary.draws += 1;
            else summary.losses += 1;

            (sideTeam.players || []).forEach(p => {
                const g = Number(p.goals) || 0;
                const a = Number(p.assists) || 0;
                summary.yellowCards += Number(p.yellow) || 0;
                summary.redCards += Number(p.red) || 0;
                if (g > 0) summary.scorers[p.name] = (summary.scorers[p.name] || 0) + g;
                if (a > 0) summary.assisters[p.name] = (summary.assisters[p.name] || 0) + a;
            });
        });

        summary.goalDifference = summary.goalsScored - summary.goalsConceded;
        summary.winRate = summary.sessions > 0 ? ((summary.wins / summary.sessions) * 100).toFixed(1) : '0.0';

        const toSortedList = (map) => Object.entries(map)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

        summary.topScorers = toSortedList(summary.scorers);
        summary.topAssisters = toSortedList(summary.assisters);
        summary.highestScorer = summary.topScorers[0] || null;
        summary.highestAssister = summary.topAssisters[0] || null;

        return summary;
    },

    // Full Year Breakdown Analytics
    getYearlyBreakdown(sessions, players, adjustments = [], year = 'all') {
        const filtered = this.filterByYear(sessions, adjustments, year);
        const yearSessions = filtered.sessions;
        const yearAdjustments = filtered.adjustments;

        const matchSessions = yearSessions.filter(s => (s.type || '').toLowerCase() === 'match');
        const trainingSessions = yearSessions.filter(s => (s.type || '').toLowerCase() === 'training');
        const inhouseSessions = yearSessions.filter(s => (s.type || '').toLowerCase() === 'inhouse');

        // 1. External Matches Summary
        const matchesSummary = {
            played: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            winRate: '0.0',
            goalsScored: 0,
            goalsConceded: 0,
            goalDifference: 0,
            cleanSheets: 0,
            home: { played: 0, wins: 0, draws: 0, losses: 0 },
            away: { played: 0, wins: 0, draws: 0, losses: 0 },
            topScorers: [],
            topAssisters: []
        };

        const matchScorers = {};
        const matchAssisters = {};

        matchSessions.forEach(s => {
            const { ourTeam, oppTeam } = this.resolveMatchTeams(s);
            const gf = Number(ourTeam.score) || 0;
            const ga = Number(oppTeam.score) || 0;
            const loc = (s.location || 'home').toLowerCase().trim() === 'away' ? 'away' : 'home';

            matchesSummary.played += 1;
            matchesSummary.goalsScored += gf;
            matchesSummary.goalsConceded += ga;
            if (ga === 0) matchesSummary.cleanSheets += 1;

            matchesSummary[loc].played += 1;
            if (gf > ga) {
                matchesSummary.wins += 1;
                matchesSummary[loc].wins += 1;
            } else if (gf === ga) {
                matchesSummary.draws += 1;
                matchesSummary[loc].draws += 1;
            } else {
                matchesSummary.losses += 1;
                matchesSummary[loc].losses += 1;
            }

            (ourTeam.players || []).forEach(p => {
                const g = Number(p.goals) || 0;
                const a = Number(p.assists) || 0;
                if (g > 0) matchScorers[p.name] = (matchScorers[p.name] || 0) + g;
                if (a > 0) matchAssisters[p.name] = (matchAssisters[p.name] || 0) + a;
            });
        });

        matchesSummary.goalDifference = matchesSummary.goalsScored - matchesSummary.goalsConceded;
        matchesSummary.winRate = matchesSummary.played > 0
            ? ((matchesSummary.wins / matchesSummary.played) * 100).toFixed(1)
            : '0.0';
        matchesSummary.topScorers = Object.entries(matchScorers)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
        matchesSummary.topAssisters = Object.entries(matchAssisters)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

        // 2. Training Data (Orange vs Blue)
        const orange = this.summarizeTrainingSide(trainingSessions, 'orange');
        const blue = this.summarizeTrainingSide(trainingSessions, 'blue');

        // 3. Overall Player Stats (all sessions + adjustments for that year)
        const playerStats = this.getPlayerStats(yearSessions, players, yearAdjustments);
        const leaders = this.getLeaders(playerStats);

        // 4. Discipline Breakdown
        let totalYellows = 0;
        let totalReds = 0;
        let totalOwnGoals = 0;
        const bySource = { match: { y: 0, r: 0 }, training: { y: 0, r: 0 }, inhouse: { y: 0, r: 0 }, manual: { y: 0, r: 0 } };

        yearSessions.forEach(s => {
            const typeKey = ['match', 'training', 'inhouse'].includes((s.type || '').toLowerCase())
                ? s.type.toLowerCase()
                : 'training';
            (s.teams || []).forEach(t => {
                (t.players || []).forEach(p => {
                    bySource[typeKey].y += Number(p.yellow) || 0;
                    bySource[typeKey].r += Number(p.red) || 0;
                });
            });
        });
        yearAdjustments.forEach(a => {
            bySource.manual.y += Number(a.yellowCards) || 0;
            bySource.manual.r += Number(a.redCards) || 0;
        });

        playerStats.forEach(p => {
            totalYellows += p.yellowCards || 0;
            totalReds += p.redCards || 0;
            totalOwnGoals += p.ownGoals || 0;
        });

        const yellowLeaders = [...playerStats]
            .filter(p => p.yellowCards > 0)
            .sort((a, b) => b.yellowCards - a.yellowCards || b.redCards - a.redCards || a.name.localeCompare(b.name));
        const redLeaders = [...playerStats]
            .filter(p => p.redCards > 0)
            .sort((a, b) => b.redCards - a.redCards || b.yellowCards - a.yellowCards || a.name.localeCompare(b.name));
        const ownGoalLeaders = [...playerStats]
            .filter(p => p.ownGoals > 0)
            .sort((a, b) => b.ownGoals - a.ownGoals || a.name.localeCompare(b.name));
        const disciplineTable = [...playerStats]
            .filter(p => p.yellowCards > 0 || p.redCards > 0 || p.ownGoals > 0)
            .sort((a, b) => ((b.redCards * 4 + b.yellowCards * 2 + b.ownGoals) - (a.redCards * 4 + a.yellowCards * 2 + a.ownGoals)) || b.yellowCards - a.yellowCards);

        return {
            year,
            counts: {
                totalSessions: yearSessions.length,
                matches: matchSessions.length,
                training: trainingSessions.length,
                inhouse: inhouseSessions.length,
                manualAdjustments: yearAdjustments.length
            },
            matches: matchesSummary,
            training: { orange, blue },
            overall: {
                leaders,
                topScorers: [...playerStats].filter(p => p.goals > 0).sort((a, b) => b.goals - a.goals || b.assists - a.assists),
                topAssisters: [...playerStats].filter(p => p.assists > 0).sort((a, b) => b.assists - a.assists || b.goals - a.goals),
                playerStats
            },
            discipline: {
                totalYellows,
                totalReds,
                totalOwnGoals,
                bySource,
                yellowLeaders,
                redLeaders,
                ownGoalLeaders,
                mostYellows: yellowLeaders[0] || null,
                mostReds: redLeaders[0] || null,
                table: disciplineTable
            }
        };
    },

    escapeCSV(val) {
        const str = String(val ?? '');
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    },

    // Formats player summary data for CSV export on the Final Summary page
    generateSummaryCSV(playerStats) {
        const headers = [
            'Rank', 'Player Name', 'Position', 'Appearances', 'Starts', 'Subs',
            'Goals', 'Assists', 'Clean Sheets', 'Goals Conceded', 'Wins',
            'Yellow Cards', 'Red Cards', 'Own Goals', 'Total Points'
        ];
        const rows = [headers.join(',')];
        playerStats.forEach((p, idx) => {
            rows.push([
                idx + 1,
                this.escapeCSV(p.name),
                this.escapeCSV(p.position),
                p.appearances || 0,
                p.starts || 0,
                p.subs || 0,
                p.goals || 0,
                p.assists || 0,
                p.cleanSheets || 0,
                p.goalsConceded || 0,
                p.wins || 0,
                p.yellowCards || 0,
                p.redCards || 0,
                p.ownGoals || 0,
                p.totalPoints || 0
            ].join(','));
        });
        return rows.join('\n');
    },

    // Formats session-level data for CSV export
    generateCSV(sessions) {
        let csv = 'Session ID,Date,Type,Team,Player Name,Position,Role,Goals,Assists,Yellow,Red,Own Goals,Points\n';

        sessions.forEach(s => {
            (s.teams || []).forEach(t => {
                (t.players || []).forEach(p => {
                    const stats = Analytics.getPlayerStats([s], [{ name: p.name, position: p.position }]);
                    const points = stats[0] ? stats[0].totalPoints : 0;
                    csv += `${this.escapeCSV(s.id)},${this.escapeCSV(s.date)},${this.escapeCSV(s.type)},${this.escapeCSV(t.name)},${this.escapeCSV(p.name)},${this.escapeCSV(p.position || '')},${this.escapeCSV(p.role)},${p.goals || 0},${p.assists || 0},${p.yellow || 0},${p.red || 0},${p.ownGoals || 0},${points}\n`;
                });
            });
        });

        return csv;
    }
};

window.Analytics = Analytics;
export default Analytics;
