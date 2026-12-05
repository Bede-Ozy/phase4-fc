// Phase 4 FC - Awards, Manual Adjustments, Final Summary & Yearly Breakdown UI
import Analytics from './analytics.js';
import Icons from './icons.js';

export function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function getDefaultYear(sessions = [], adjustments = []) {
    const currentYear = new Date().getFullYear();
    const hasCurrent = sessions.some(s => Analytics.getSessionYear(s) === currentYear) ||
        adjustments.some(a => parseInt(a.year, 10) === currentYear);
    if (hasCurrent) return String(currentYear);

    const years = Analytics.getAvailableYears(sessions, adjustments);
    const nonEmpty = years.find(yr =>
        sessions.some(s => Analytics.getSessionYear(s) === yr) ||
        adjustments.some(a => parseInt(a.year, 10) === yr)
    );
    return String(nonEmpty || currentYear);
}

function renderYearOptions(sessions, adjustments, selectedYear) {
    const years = Analytics.getAvailableYears(sessions, adjustments);
    return [
        `<option value="all" ${selectedYear === 'all' ? 'selected' : ''}>All Time</option>`,
        ...years.map(yr => `<option value="${yr}" ${String(selectedYear) === String(yr) ? 'selected' : ''}>${yr}</option>`)
    ].join('');
}

function getTiedNames(list, metricFn) {
    if (!list || list.length === 0) return [];
    const topVal = metricFn(list[0]);
    if (topVal <= 0) return [];
    return list.filter(item => metricFn(item) === topVal).map(item => item.name);
}

// --- 1. DECEMBER AWARDS VIEW (Admin) ---
export function renderAdminAwards(container, state) {
    if (!container) return;
    if (!state.awardYear) {
        state.awardYear = getDefaultYear(state.sessions, state.adjustments);
    }

    const awards = Analytics.getAwards(state.sessions, state.players, state.adjustments, state.awardYear);
    const yearLabel = state.awardYear === 'all' ? 'All Time' : state.awardYear;

    const awardCard = ({ title, subtitle, icon, iconBg, borderClass, badgeClass, primaryColor, winner, primaryStatLabel, primaryStatValue, metaItems, isTied, tiedNames, emptyText }) => {
        const hasWinner = winner && (primaryStatValue > 0 || (winner.appearances || 0) > 0 || (winner.totalPoints || 0) !== 0);
        return `
            <div class="glass-card p-6 rounded-2xl border-t-4 ${borderClass} flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                    <div class="flex items-start justify-between gap-3 mb-5">
                        <div>
                            <span class="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${badgeClass} mb-2">${escapeHtml(subtitle)}</span>
                            <h3 class="text-lg font-extrabold text-slate-900 tracking-tight">${escapeHtml(title)}</h3>
                        </div>
                        <div class="w-11 h-11 rounded-xl ${iconBg} flex items-center justify-center shrink-0">${icon}</div>
                    </div>

                    ${hasWinner ? `
                        <div class="bg-slate-50 p-4 rounded-xl border border-slate-200/80 mb-4">
                            <div class="flex items-center justify-between gap-3">
                                <div class="min-w-0">
                                    <div class="text-xl font-extrabold text-slate-900 truncate">${escapeHtml(winner.name)}</div>
                                    <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mt-0.5">${escapeHtml(winner.position)}</div>
                                </div>
                                <div class="text-right shrink-0">
                                    <div class="text-3xl font-black ${primaryColor} leading-none">${primaryStatValue}</div>
                                    <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">${escapeHtml(primaryStatLabel)}</div>
                                </div>
                            </div>
                            ${isTied && tiedNames && tiedNames.length > 1 ? `
                                <div class="mt-3 pt-2.5 border-t border-slate-200 text-[11px] text-amber-700 font-semibold flex items-center gap-1.5">
                                    ${Icons.alert('w-3.5 h-3.5 text-amber-600')}
                                    <span>Tied: ${tiedNames.map(escapeHtml).join(', ')}</span>
                                </div>
                            ` : ''}
                        </div>
                        <div class="grid grid-cols-3 gap-2">
                            ${metaItems.map(m => `
                                <div class="bg-slate-50/80 p-2.5 rounded-xl text-center border border-slate-200/60">
                                    <div class="text-sm font-extrabold text-slate-900">${escapeHtml(m.value)}</div>
                                    <div class="text-[10px] font-semibold uppercase text-slate-500 mt-0.5">${escapeHtml(m.label)}</div>
                                </div>
                            `).join('')}
                        </div>
                    ` : `
                        <div class="bg-slate-50 p-6 rounded-xl border border-dashed border-slate-200 text-center text-slate-400 text-xs italic">
                            ${escapeHtml(emptyText || 'No qualifying performance recorded yet.')}
                        </div>
                    `}
                </div>
            </div>
        `;
    };

    const gb = awards.goldenBoot;
    const ta = awards.topAssist;
    const gk = awards.bestGoalkeeper;
    const df = awards.bestDefender;
    const poty = awards.playerOfTheYear;

    const potyCard = awardCard({
        title: 'Player of the Year',
        subtitle: `Overall MVP • ${yearLabel}`,
        icon: Icons.crown('w-5 h-5 text-amber-600'),
        iconBg: 'bg-amber-50 border border-amber-200',
        borderClass: 'border-t-amber-500',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        primaryColor: 'text-amber-600',
        winner: poty.winner,
        primaryStatLabel: 'Points',
        primaryStatValue: poty.winner ? poty.winner.totalPoints : 0,
        isTied: poty.isTied,
        tiedNames: getTiedNames(poty.contenders, p => p.totalPoints),
        metaItems: poty.winner ? [
            { label: 'Apps', value: poty.winner.appearances },
            { label: 'G + A', value: (poty.winner.goals || 0) + (poty.winner.assists || 0) },
            { label: 'Wins', value: poty.winner.wins }
        ] : []
    });

    const gbCard = awardCard({
        title: 'Golden Boot',
        subtitle: `Top Goal Scorer • ${yearLabel}`,
        icon: Icons.goal('w-5 h-5 text-emerald-600'),
        iconBg: 'bg-emerald-50 border border-emerald-200',
        borderClass: 'border-t-emerald-500',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        primaryColor: 'text-emerald-600',
        winner: gb.winner,
        primaryStatLabel: 'Goals',
        primaryStatValue: gb.winner ? gb.winner.goals : 0,
        isTied: gb.isTied,
        tiedNames: getTiedNames(gb.contenders, p => p.goals),
        metaItems: gb.winner ? [
            { label: 'Assists', value: gb.winner.assists },
            { label: 'Apps', value: gb.winner.appearances },
            { label: 'G/App', value: (gb.winner.goals / (gb.winner.appearances || 1)).toFixed(2) }
        ] : []
    });

    const taCard = awardCard({
        title: 'Top Assist',
        subtitle: `Playmaker • ${yearLabel}`,
        icon: Icons.assist('w-5 h-5 text-sky-600'),
        iconBg: 'bg-sky-50 border border-sky-200',
        borderClass: 'border-t-sky-500',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
        primaryColor: 'text-sky-600',
        winner: ta.winner,
        primaryStatLabel: 'Assists',
        primaryStatValue: ta.winner ? ta.winner.assists : 0,
        isTied: ta.isTied,
        tiedNames: getTiedNames(ta.contenders, p => p.assists),
        metaItems: ta.winner ? [
            { label: 'Goals', value: ta.winner.goals },
            { label: 'Apps', value: ta.winner.appearances },
            { label: 'A/App', value: (ta.winner.assists / (ta.winner.appearances || 1)).toFixed(2) }
        ] : []
    });

    const gkCard = awardCard({
        title: 'Best Goalkeeper',
        subtitle: `Wins + Clean Sheets • ${yearLabel}`,
        icon: Icons.glove('w-5 h-5 text-violet-600'),
        iconBg: 'bg-violet-50 border border-violet-200',
        borderClass: 'border-t-violet-500',
        badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
        primaryColor: 'text-violet-600',
        winner: gk.winner,
        primaryStatLabel: 'Wins + CS',
        primaryStatValue: gk.winner ? gk.winner.gkScore : 0,
        isTied: gk.isTied,
        tiedNames: getTiedNames(gk.contenders, p => p.gkScore),
        emptyText: 'No players with Goalkeeper position found.',
        metaItems: gk.winner ? [
            { label: 'Wins', value: gk.winner.wins },
            { label: 'Clean Sheets', value: gk.winner.cleanSheets },
            { label: 'Conceded', value: gk.winner.goalsConceded }
        ] : []
    });

    const dfCard = awardCard({
        title: 'Best Defender',
        subtitle: df.tieBreakerUsed ? 'Tie-Breaker: Goals + Assists' : `Most Clean Sheets • ${yearLabel}`,
        icon: Icons.shieldCheck('w-5 h-5 text-blue-600'),
        iconBg: 'bg-blue-50 border border-blue-200',
        borderClass: 'border-t-blue-500',
        badgeClass: df.tieBreakerUsed ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200',
        primaryColor: 'text-blue-600',
        winner: df.winner,
        primaryStatLabel: 'Clean Sheets',
        primaryStatValue: df.winner ? df.winner.cleanSheets : 0,
        isTied: df.isTied,
        tiedNames: df.winner ? df.contenders.filter(p => p.cleanSheets === df.winner.cleanSheets && p.goalContributions === df.winner.goalContributions && p.cleanSheets > 0).map(p => p.name) : [],
        emptyText: 'No players with Defender position found.',
        metaItems: df.winner ? [
            { label: 'G + A', value: df.winner.goalContributions },
            { label: 'Goals', value: df.winner.goals },
            { label: 'Assists', value: df.winner.assists }
        ] : []
    });

    const renderContendersTable = (title, rows, cols) => `
        <div class="glass-card rounded-2xl overflow-hidden">
            <div class="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-bold text-xs uppercase tracking-wider text-slate-600">${escapeHtml(title)}</div>
            ${rows.length === 0 ? `<div class="p-6 text-center text-xs text-slate-400 italic">No eligible players</div>` : `
                <div class="overflow-x-auto">
                    <table class="w-full text-left text-xs">
                        <thead class="bg-slate-50/70 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                            <tr>
                                <th class="px-4 py-2.5">#</th>
                                <th class="px-4 py-2.5">Player</th>
                                ${cols.map(c => `<th class="px-4 py-2.5 text-right">${escapeHtml(c.label)}</th>`).join('')}
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            ${rows.map((r, i) => `
                                <tr class="${i === 0 ? 'bg-emerald-50/60' : 'hover:bg-slate-50'}">
                                    <td class="px-4 py-2.5 font-extrabold ${i === 0 ? 'text-emerald-600' : 'text-slate-400'}">${i + 1}</td>
                                    <td class="px-4 py-2.5 font-bold text-slate-900">${escapeHtml(r.name)}</td>
                                    ${cols.map(c => `<td class="px-4 py-2.5 text-right ${c.cls || 'text-slate-600 font-semibold'}">${escapeHtml(c.val(r))}</td>`).join('')}
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `}
        </div>
    `;

    container.innerHTML = `
        <div class="space-y-8">
            <div class="glass-card p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 class="text-lg font-extrabold text-slate-900">December Awards — ${escapeHtml(yearLabel)}</h3>
                    <p class="text-xs text-slate-500 mt-0.5">${awards.sessionCount} sessions & ${awards.adjustmentCount} manual entries included</p>
                </div>
                <div class="flex flex-wrap items-center gap-3">
                    <select onchange="State.awardYear=this.value; State.renderAdminDashboard()" class="bg-white border border-slate-300 rounded-xl px-4 py-2 text-sm font-bold text-slate-900 outline-none focus:border-emerald-500">
                        ${renderYearOptions(state.sessions, state.adjustments, state.awardYear)}
                    </select>
                    <button onclick="copyAwardsSummary()" class="btn-secondary text-xs px-4 py-2">
                        ${Icons.copy('w-3.5 h-3.5 text-slate-600')} Copy Summary
                    </button>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                ${potyCard}
                ${gbCard}
                ${taCard}
                ${gkCard}
                ${dfCard}
            </div>

            <div>
                <h3 class="text-xs font-extrabold uppercase tracking-widest text-slate-500 mb-4">Standings & Tie-Breaker Verification</h3>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    ${renderContendersTable('Best Defender Standings (CS → G+A)', df.contenders, [
                        { label: 'CS', val: r => r.cleanSheets, cls: 'text-blue-600 font-extrabold' },
                        { label: 'G+A', val: r => r.goalContributions, cls: 'text-emerald-600 font-extrabold' },
                        { label: 'G', val: r => r.goals },
                        { label: 'A', val: r => r.assists },
                        { label: 'Apps', val: r => r.appearances }
                    ])}
                    ${renderContendersTable('Best Goalkeeper Standings (Wins + CS)', gk.contenders, [
                        { label: 'W+CS', val: r => r.gkScore, cls: 'text-violet-600 font-extrabold' },
                        { label: 'Wins', val: r => r.wins },
                        { label: 'CS', val: r => r.cleanSheets },
                        { label: 'GA', val: r => r.goalsConceded },
                        { label: 'Apps', val: r => r.appearances }
                    ])}
                    ${renderContendersTable('Golden Boot Race', gb.contenders, [
                        { label: 'Goals', val: r => r.goals, cls: 'text-emerald-600 font-extrabold' },
                        { label: 'Assists', val: r => r.assists },
                        { label: 'Apps', val: r => r.appearances }
                    ])}
                    ${renderContendersTable('Top Assist & POTY Leaders', poty.contenders, [
                        { label: 'Pts', val: r => r.totalPoints, cls: 'text-amber-600 font-extrabold' },
                        { label: 'Goals', val: r => r.goals },
                        { label: 'Assists', val: r => r.assists },
                        { label: 'Apps', val: r => r.appearances }
                    ])}
                </div>
            </div>
        </div>
    `;
}

// --- 2. MANUAL / INDEPENDENT PLAYER CONTRIBUTIONS VIEW (Admin) ---
export function renderManualEntries(container, state) {
    if (!container) return;

    const draft = state.manualDraft || {
        id: null,
        playerId: '',
        year: new Date().getFullYear(),
        starts: 0,
        subs: 0,
        goals: 0,
        assists: 0,
        cleanSheets: 0,
        wins: 0,
        captainWins: 0,
        goalsConceded: 0,
        yellowCards: 0,
        redCards: 0,
        ownGoals: 0,
        bonusPoints: 0,
        note: ''
    };
    state.manualDraft = draft;

    const selectedPlayer = state.players.find(p => p.id === draft.playerId);
    const previewPts = Analytics.calculateAdjustmentPoints(draft, selectedPlayer ? selectedPlayer.position : 'Midfielder');
    const sortedAdjustments = [...(state.adjustments || [])].sort((a, b) =>
        (b.createdAt || '').localeCompare(a.createdAt || '')
    );

    const numField = (key, label, colorClass = 'text-slate-900', min = 0) => `
        <div class="bg-slate-50 p-3 rounded-xl border border-slate-200">
            <label class="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">${escapeHtml(label)}</label>
            <input type="number" ${min !== null ? `min="${min}"` : ''} value="${draft[key] ?? 0}"
                oninput="updateManualDraft('${key}', this.value)"
                class="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-base font-extrabold ${colorClass} outline-none focus:border-emerald-500">
        </div>
    `;

    container.innerHTML = `
        <div class="space-y-8">
            <div class="glass-card p-6 rounded-2xl">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <div>
                        <h3 class="text-xl font-extrabold text-slate-900">${draft.id ? 'Edit Individual Entry' : 'Add Missed Player Contribution'}</h3>
                        <p class="text-xs text-slate-500 mt-0.5">Independent of any training or match date. Automatically updates player totals, awards, summary, and yearly stats.</p>
                    </div>
                    <div id="manual-points-preview" class="bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-xl text-right shrink-0">
                        <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Points Impact</div>
                        <div class="text-2xl font-black text-emerald-700">${previewPts.total >= 0 ? `+${previewPts.total}` : previewPts.total} pts</div>
                    </div>
                </div>

                <form onsubmit="saveManualAdjustment(event)" class="space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-xs font-bold text-slate-600 uppercase mb-1.5">Player *</label>
                            <select required onchange="updateManualDraft('playerId', this.value)"
                                class="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500">
                                <option value="">Select Player...</option>
                                ${state.players.map(p => `<option value="${escapeHtml(p.id)}" ${draft.playerId === p.id ? 'selected' : ''}>${escapeHtml(p.name)} (${escapeHtml(p.position)})</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-600 uppercase mb-1.5">Season Year *</label>
                            <input type="number" required min="2020" max="2099" value="${draft.year}"
                                oninput="updateManualDraft('year', this.value)"
                                class="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-600 uppercase mb-1.5">Note / Reason</label>
                            <input type="text" placeholder="e.g. Missed goals from earlier session" value="${escapeHtml(draft.note || '')}"
                                oninput="updateManualDraft('note', this.value)"
                                class="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500">
                        </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                        ${numField('starts', 'Starts (+1)', 'text-slate-900')}
                        ${numField('subs', 'Subs (+0.5)', 'text-slate-700')}
                        ${numField('goals', 'Goals', 'text-emerald-600')}
                        ${numField('assists', 'Assists', 'text-sky-600')}
                        ${numField('cleanSheets', 'Clean Sheets', 'text-blue-600')}
                        ${numField('wins', 'Wins (+1)', 'text-amber-600')}
                        ${numField('captainWins', 'Capt Wins (+1)', 'text-amber-700')}
                        ${numField('goalsConceded', 'Goals Conceded', 'text-slate-700')}
                        ${numField('yellowCards', 'Yellows (-2)', 'text-amber-600')}
                        ${numField('redCards', 'Reds (-4)', 'text-red-600')}
                        ${numField('ownGoals', 'Own Goals (-1)', 'text-red-500')}
                        ${numField('bonusPoints', 'Extra Bonus Pts', 'text-emerald-700', null)}
                    </div>

                    <div class="flex flex-wrap justify-end gap-3 pt-2">
                        ${draft.id ? `<button type="button" onclick="resetManualDraft()" class="btn-secondary text-sm">Cancel Edit</button>` : ''}
                        <button type="submit" class="btn-primary text-sm px-8">${draft.id ? 'Update Entry' : 'Save Contribution'}</button>
                    </div>
                </form>
            </div>

            <div class="glass-card rounded-2xl overflow-hidden">
                <div class="p-5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                    <div>
                        <h3 class="font-extrabold text-slate-900">Recorded Manual Entries (${sortedAdjustments.length})</h3>
                        <p class="text-xs text-slate-500">Independent adjustments applied on top of session records</p>
                    </div>
                </div>
                ${sortedAdjustments.length === 0 ? `
                    <div class="p-10 text-center text-slate-400 italic text-sm">No manual contributions recorded yet.</div>
                ` : `
                    <div class="divide-y divide-slate-100">
                        ${sortedAdjustments.map(a => {
                            const pl = state.players.find(p => p.id === a.playerId || p.name === a.playerName);
                            const pts = Analytics.calculateAdjustmentPoints(a, pl ? pl.position : 'Midfielder');
                            const pills = [
                                a.starts ? `${a.starts} Start` : '',
                                a.subs ? `${a.subs} Sub` : '',
                                a.goals ? `${Icons.goal('w-3 h-3 text-emerald-600')} ${a.goals}G` : '',
                                a.assists ? `${Icons.assist('w-3 h-3 text-sky-600')} ${a.assists}A` : '',
                                a.cleanSheets ? `${Icons.shieldCheck('w-3 h-3 text-blue-600')} ${a.cleanSheets}CS` : '',
                                a.wins ? `${Icons.trophy('w-3 h-3 text-amber-600')} ${a.wins}W` : '',
                                a.goalsConceded ? `GA ${a.goalsConceded}` : '',
                                a.yellowCards ? `${Icons.cardYellow('w-2.5 h-3.5')} ${a.yellowCards}` : '',
                                a.redCards ? `${Icons.cardRed('w-2.5 h-3.5')} ${a.redCards}` : '',
                                a.ownGoals ? `${Icons.alert('w-3 h-3 text-red-500')} ${a.ownGoals}OG` : '',
                                a.bonusPoints ? `Bonus ${a.bonusPoints >= 0 ? '+' : ''}${a.bonusPoints}` : ''
                            ].filter(Boolean);

                            return `
                                <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 transition-colors">
                                    <div class="space-y-1.5">
                                        <div class="flex flex-wrap items-center gap-2">
                                            <span class="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded-md text-[10px] font-bold text-slate-700">${escapeHtml(a.year)}</span>
                                            <span class="font-bold text-slate-900">${escapeHtml(pl ? pl.name : a.playerName)}</span>
                                            <span class="text-[10px] uppercase font-semibold text-slate-500">${escapeHtml(pl ? pl.position : '')}</span>
                                            <span class="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold">${pts.total >= 0 ? `+${pts.total}` : pts.total} pts</span>
                                        </div>
                                        <div class="flex flex-wrap gap-1.5">
                                            ${pills.map(tag => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-[10px] font-semibold text-slate-700">${tag}</span>`).join('')}
                                        </div>
                                        ${a.note ? `<p class="text-xs text-slate-500 italic">"${escapeHtml(a.note)}"</p>` : ''}
                                    </div>
                                    <div class="flex items-center gap-2 shrink-0">
                                        <button onclick="editManualAdjustment('${escapeHtml(a.id)}')" class="btn-secondary text-xs px-3 py-1.5">
                                            ${Icons.edit('w-3.5 h-3.5')} Edit
                                        </button>
                                        <button onclick="deleteManualAdjustment('${escapeHtml(a.id)}')" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 text-xs font-semibold">
                                            ${Icons.trash('w-3.5 h-3.5')} Delete
                                        </button>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `}
            </div>
        </div>
    `;
}

// --- 3. FINAL SUMMARY PAGE (Downloadable) ---
export function getFilteredSummaryRows(state) {
    const year = state.summaryYear || 'all';
    const posFilter = (state.summaryFilterPos || 'all').toLowerCase();
    const search = (state.summarySearch || '').toLowerCase().trim();
    const sortKey = state.summarySortKey || 'totalPoints';
    const sortDir = state.summarySortDir || 'desc';

    const filtered = Analytics.filterByYear(state.sessions, state.adjustments, year);
    let rows = Analytics.getPlayerStats(filtered.sessions, state.players, filtered.adjustments);

    rows = rows.filter(p => {
        const matchesSearch = !search || p.name.toLowerCase().includes(search);
        const matchesPos = posFilter === 'all' || (p.position || '').toLowerCase().includes(posFilter);
        return matchesSearch && matchesPos;
    });

    rows.sort((a, b) => {
        if (sortKey === 'name') {
            return sortDir === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
        }
        const diff = (a[sortKey] || 0) - (b[sortKey] || 0);
        if (diff !== 0) return sortDir === 'asc' ? diff : -diff;
        return (b.totalPoints - a.totalPoints) || a.name.localeCompare(b.name);
    });

    return rows;
}

export function renderFinalSummary(container, state) {
    if (!container) return;
    if (!state.summaryYear) state.summaryYear = 'all';
    if (!state.summarySortKey) state.summarySortKey = 'totalPoints';
    if (!state.summarySortDir) state.summarySortDir = 'desc';

    const rows = getFilteredSummaryRows(state);
    const totals = rows.reduce((acc, r) => {
        acc.apps += r.appearances || 0;
        acc.goals += r.goals || 0;
        acc.assists += r.assists || 0;
        acc.cleanSheets += r.cleanSheets || 0;
        acc.goalsConceded += r.goalsConceded || 0;
        acc.points += r.totalPoints || 0;
        return acc;
    }, { apps: 0, goals: 0, assists: 0, cleanSheets: 0, goalsConceded: 0, points: 0 });

    const sortHeader = (key, label, align = 'right', extraCls = '') => {
        const active = state.summarySortKey === key;
        const arrow = active ? (state.summarySortDir === 'asc' ? ' ▲' : ' ▼') : '';
        return `<th onclick="sortFinalSummary('${key}')" class="px-4 py-3.5 cursor-pointer select-none hover:text-slate-900 transition-colors ${align === 'left' ? 'text-left' : 'text-right'} ${extraCls}">${escapeHtml(label)}${arrow}</th>`;
    };

    container.innerHTML = `
        <div class="space-y-6">
            <div class="glass-card p-4 sm:p-5 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div class="flex flex-wrap items-center gap-3">
                    <div class="relative w-full sm:w-56">
                        <span class="absolute left-3.5 top-2.5 text-slate-400">${Icons.search('w-4 h-4')}</span>
                        <input type="text" placeholder="Search player..." value="${escapeHtml(state.summarySearch || '')}"
                            oninput="State.summarySearch=this.value; State.renderSummaryView()"
                            class="bg-white border border-slate-300 rounded-xl pl-10 pr-4 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 w-full">
                    </div>

                    <select onchange="State.summaryYear=this.value; State.renderSummaryView()"
                        class="bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500">
                        ${renderYearOptions(state.sessions, state.adjustments, state.summaryYear)}
                    </select>

                    <select onchange="State.summaryFilterPos=this.value; State.renderSummaryView()"
                        class="bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500">
                        <option value="all" ${(state.summaryFilterPos || 'all') === 'all' ? 'selected' : ''}>All Positions</option>
                        <option value="forward" ${state.summaryFilterPos === 'forward' ? 'selected' : ''}>Forwards</option>
                        <option value="midfielder" ${state.summaryFilterPos === 'midfielder' ? 'selected' : ''}>Midfielders</option>
                        <option value="defender" ${state.summaryFilterPos === 'defender' ? 'selected' : ''}>Defenders</option>
                        <option value="goal" ${state.summaryFilterPos === 'goal' ? 'selected' : ''}>Goalkeepers</option>
                    </select>
                </div>

                <div class="flex flex-wrap items-center gap-3">
                    <button onclick="downloadFinalSummaryCSV()" class="btn-primary text-sm px-5 py-2.5">
                        ${Icons.download('w-4 h-4')} Download CSV
                    </button>
                    <button onclick="window.print()" class="btn-secondary text-sm px-4 py-2.5">
                        ${Icons.printer('w-4 h-4 text-slate-600')} Print
                    </button>
                </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div class="glass-card p-4 rounded-xl">
                    <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">Players</div>
                    <div class="text-2xl font-black text-slate-900 mt-1">${rows.length}</div>
                </div>
                <div class="glass-card p-4 rounded-xl">
                    <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">Appearances</div>
                    <div class="text-2xl font-black text-slate-900 mt-1">${totals.apps}</div>
                </div>
                <div class="glass-card p-4 rounded-xl">
                    <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Goals</div>
                    <div class="text-2xl font-black text-emerald-600 mt-1">${totals.goals}</div>
                </div>
                <div class="glass-card p-4 rounded-xl">
                    <div class="text-[10px] font-bold uppercase tracking-wider text-sky-600">Assists</div>
                    <div class="text-2xl font-black text-sky-600 mt-1">${totals.assists}</div>
                </div>
                <div class="glass-card p-4 rounded-xl">
                    <div class="text-[10px] font-bold uppercase tracking-wider text-blue-600">Clean Sheets</div>
                    <div class="text-2xl font-black text-blue-600 mt-1">${totals.cleanSheets}</div>
                </div>
                <div class="glass-card p-4 rounded-xl">
                    <div class="text-[10px] font-bold uppercase tracking-wider text-amber-600">Total Points</div>
                    <div class="text-2xl font-black text-amber-600 mt-1">${totals.points}</div>
                </div>
            </div>

            <div class="glass-card rounded-2xl overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="w-full text-left text-sm whitespace-nowrap">
                        <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-200">
                            <tr>
                                <th class="px-4 py-3.5">#</th>
                                ${sortHeader('name', 'Player', 'left')}
                                <th class="px-4 py-3.5 text-left">Position</th>
                                ${sortHeader('appearances', 'Appearances')}
                                ${sortHeader('goals', 'Goals', 'right', 'text-emerald-600')}
                                ${sortHeader('assists', 'Assists', 'right', 'text-sky-600')}
                                ${sortHeader('cleanSheets', 'Clean Sheets', 'right', 'text-blue-600')}
                                ${sortHeader('goalsConceded', 'Goals Conceded', 'right', 'text-red-600')}
                                ${sortHeader('wins', 'Wins')}
                                ${sortHeader('totalPoints', 'Points', 'right', 'text-slate-900')}
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            ${rows.length === 0 ? `
                                <tr><td colspan="10" class="px-4 py-12 text-center text-slate-400 italic">No player records match your filter.</td></tr>
                            ` : rows.map((p, idx) => `
                                <tr class="hover:bg-slate-50 transition-colors">
                                    <td class="px-4 py-3.5 font-extrabold ${idx < 3 ? 'text-emerald-600' : 'text-slate-400'}">${idx + 1}</td>
                                    <td class="px-4 py-3.5">
                                        <button onclick="openPlayerTrackerModal('${escapeHtml(p.id)}')" class="font-bold text-slate-900 hover:text-emerald-600 transition-colors text-left">
                                            ${escapeHtml(p.name)}
                                        </button>
                                    </td>
                                    <td class="px-4 py-3.5"><span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">${escapeHtml(p.position)}</span></td>
                                    <td class="px-4 py-3.5 text-right">
                                        <span class="font-bold text-slate-900">${p.appearances}</span>
                                        <span class="text-[11px] text-slate-400 ml-1">(${p.starts}S/${p.subs}B)</span>
                                    </td>
                                    <td class="px-4 py-3.5 text-right font-extrabold text-emerald-600">${p.goals}</td>
                                    <td class="px-4 py-3.5 text-right font-extrabold text-sky-600">${p.assists}</td>
                                    <td class="px-4 py-3.5 text-right font-extrabold text-blue-600">${p.cleanSheets}</td>
                                    <td class="px-4 py-3.5 text-right font-bold text-red-500">${p.goalsConceded}</td>
                                    <td class="px-4 py-3.5 text-right font-semibold text-slate-700">${p.wins}</td>
                                    <td class="px-4 py-3.5 text-right font-black text-base text-slate-900">${p.totalPoints}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
}

// --- 4. YEARLY BREAKDOWN VIEW ---
export function renderYearlyBreakdown(container, state) {
    if (!container) return;
    if (!state.breakdownYear) {
        state.breakdownYear = getDefaultYear(state.sessions, state.adjustments);
    }

    const data = Analytics.getYearlyBreakdown(state.sessions, state.players, state.adjustments, state.breakdownYear);
    const yearLabel = state.breakdownYear === 'all' ? 'All Years' : state.breakdownYear;

    const renderLeaderList = (items, emptyText, accentCls = 'text-emerald-600') => {
        if (!items || items.length === 0) return `<span class="text-xs text-slate-400 italic">${escapeHtml(emptyText)}</span>`;
        return items.slice(0, 3).map((item, i) => `
            <div class="flex items-center justify-between text-xs py-1.5 ${i > 0 ? 'border-t border-slate-200/70' : ''}">
                <span class="font-bold ${i === 0 ? 'text-slate-900' : 'text-slate-600'}">${i + 1}. ${escapeHtml(item.name)}</span>
                <span class="font-extrabold ${i === 0 ? accentCls : 'text-slate-500'}">${item.count}</span>
            </div>
        `).join('');
    };

    const renderTrainingSideCard = (sideStats, colorTheme) => {
        const isOrange = colorTheme === 'orange';
        const border = isOrange ? 'border-t-4 border-t-orange-500' : 'border-t-4 border-t-blue-500';
        const badge = isOrange ? 'bg-orange-50 text-orange-700 border-orange-200' : 'bg-blue-50 text-blue-700 border-blue-200';
        const accentText = isOrange ? 'text-orange-600' : 'text-blue-600';

        return `
            <div class="glass-card p-6 rounded-2xl ${border} space-y-5">
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-3">
                        <span class="px-3 py-1 rounded-lg border text-xs font-extrabold uppercase tracking-wider ${badge}">${escapeHtml(sideStats.side)} Side</span>
                        <span class="text-xs text-slate-500 font-semibold">${sideStats.sessions} Sessions</span>
                    </div>
                    <div class="text-right">
                        <div class="text-2xl font-black ${accentText}">${sideStats.winRate}%</div>
                        <div class="text-[10px] font-bold uppercase text-slate-400">Win Rate</div>
                    </div>
                </div>

                <div class="grid grid-cols-3 gap-3">
                    <div class="bg-emerald-50/70 p-3 rounded-xl border border-emerald-200/70 text-center">
                        <div class="text-xl font-black text-emerald-700">${sideStats.wins}</div>
                        <div class="text-[10px] font-bold uppercase text-emerald-600">Wins</div>
                    </div>
                    <div class="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                        <div class="text-xl font-black text-slate-700">${sideStats.draws}</div>
                        <div class="text-[10px] font-bold uppercase text-slate-500">Draws</div>
                    </div>
                    <div class="bg-red-50/70 p-3 rounded-xl border border-red-200/70 text-center">
                        <div class="text-xl font-black text-red-600">${sideStats.losses}</div>
                        <div class="text-[10px] font-bold uppercase text-red-500">Losses</div>
                    </div>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div class="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                        <div class="text-lg font-black text-slate-900">${sideStats.goalsScored}</div>
                        <div class="text-[10px] font-bold uppercase text-slate-500">Goals Scored</div>
                    </div>
                    <div class="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                        <div class="text-lg font-black text-red-600">${sideStats.goalsConceded}</div>
                        <div class="text-[10px] font-bold uppercase text-slate-500">Conceded</div>
                    </div>
                    <div class="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                        <div class="text-lg font-black ${sideStats.goalDifference >= 0 ? 'text-emerald-600' : 'text-red-600'}">${sideStats.goalDifference >= 0 ? `+${sideStats.goalDifference}` : sideStats.goalDifference}</div>
                        <div class="text-[10px] font-bold uppercase text-slate-500">Goal Diff</div>
                    </div>
                    <div class="bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                        <div class="text-lg font-black text-blue-600">${sideStats.cleanSheets}</div>
                        <div class="text-[10px] font-bold uppercase text-slate-500">Clean Sheets</div>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                    <div>
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Highest Scorer (${escapeHtml(sideStats.side)})</div>
                        ${renderLeaderList(sideStats.topScorers, 'No goals recorded', accentText)}
                    </div>
                    <div>
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Top Assister (${escapeHtml(sideStats.side)})</div>
                        ${renderLeaderList(sideStats.topAssisters, 'No assists recorded', 'text-sky-600')}
                    </div>
                </div>
            </div>
        `;
    };

    const m = data.matches;
    const tr = data.training;
    const disc = data.discipline;
    const ov = data.overall;

    const totalTrainingGames = tr.orange.sessions || 0;
    const orangeWinPct = totalTrainingGames ? (tr.orange.wins / totalTrainingGames) * 100 : 0;
    const drawPct = totalTrainingGames ? (tr.orange.draws / totalTrainingGames) * 100 : 0;
    const blueWinPct = totalTrainingGames ? (tr.blue.wins / totalTrainingGames) * 100 : 0;

    container.innerHTML = `
        <div class="space-y-8">
            <div class="glass-card p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 class="text-xl font-extrabold text-slate-900">Season Breakdown — ${escapeHtml(yearLabel)}</h3>
                    <p class="text-xs text-slate-500 mt-0.5">
                        ${data.counts.totalSessions} Total Sessions (${data.counts.matches} Matches • ${data.counts.training} Training • ${data.counts.inhouse} In-House)
                        ${data.counts.manualAdjustments > 0 ? ` • ${data.counts.manualAdjustments} Manual Adjustments` : ''}
                    </p>
                </div>
                <select onchange="State.breakdownYear=this.value; State.renderBreakdownView()"
                    class="bg-white border border-slate-300 rounded-xl px-4 py-2 text-sm font-bold text-slate-900 outline-none focus:border-emerald-500">
                    ${renderYearOptions(state.sessions, state.adjustments, state.breakdownYear)}
                </select>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div class="glass-card p-5 rounded-2xl border-l-4 border-l-emerald-500">
                    <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        <span>Overall Top Scorer (${escapeHtml(yearLabel)})</span>
                        ${Icons.goal('w-4 h-4 text-emerald-600')}
                    </div>
                    <div class="mt-2.5 flex items-baseline justify-between">
                        <span class="text-lg font-extrabold text-slate-900">${escapeHtml(ov.leaders.topScorer && ov.leaders.topScorer.goals > 0 ? ov.leaders.topScorer.name : '--')}</span>
                        <span class="text-2xl font-black text-emerald-600">${ov.leaders.topScorer ? ov.leaders.topScorer.goals : 0} <span class="text-xs text-slate-400">G</span></span>
                    </div>
                </div>
                <div class="glass-card p-5 rounded-2xl border-l-4 border-l-sky-500">
                    <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        <span>Overall Top Assist (${escapeHtml(yearLabel)})</span>
                        ${Icons.assist('w-4 h-4 text-sky-600')}
                    </div>
                    <div class="mt-2.5 flex items-baseline justify-between">
                        <span class="text-lg font-extrabold text-slate-900">${escapeHtml(ov.leaders.topAssister && ov.leaders.topAssister.assists > 0 ? ov.leaders.topAssister.name : '--')}</span>
                        <span class="text-2xl font-black text-sky-600">${ov.leaders.topAssister ? ov.leaders.topAssister.assists : 0} <span class="text-xs text-slate-400">A</span></span>
                    </div>
                </div>
                <div class="glass-card p-5 rounded-2xl border-l-4 border-l-amber-500">
                    <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        <span>Points Leader (${escapeHtml(yearLabel)})</span>
                        ${Icons.trophy('w-4 h-4 text-amber-600')}
                    </div>
                    <div class="mt-2.5 flex items-baseline justify-between">
                        <span class="text-lg font-extrabold text-slate-900">${escapeHtml(ov.leaders.topPoints && ov.leaders.topPoints.totalPoints > 0 ? ov.leaders.topPoints.name : '--')}</span>
                        <span class="text-2xl font-black text-amber-600">${ov.leaders.topPoints ? ov.leaders.topPoints.totalPoints : 0} <span class="text-xs text-slate-400">PTS</span></span>
                    </div>
                </div>
            </div>

            <section class="glass-card p-6 rounded-2xl space-y-6">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
                    <div>
                        <h3 class="text-lg font-extrabold uppercase tracking-tight text-slate-900">Club Matches <span class="text-emerald-600">Summary</span></h3>
                        <p class="text-xs text-slate-500">External competitive fixtures against opponent clubs</p>
                    </div>
                    <span class="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold uppercase">${m.played} Matches Played</span>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                        <div class="text-[10px] font-bold uppercase text-slate-500">Played</div>
                        <div class="text-2xl font-black text-slate-900 mt-1">${m.played}</div>
                        <div class="text-[10px] text-slate-500 mt-1">${m.home.played}H / ${m.away.played}A</div>
                    </div>
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                        <div class="text-[10px] font-bold uppercase text-slate-500">Matches Won</div>
                        <div class="text-2xl font-black text-emerald-600 mt-1">${m.wins}</div>
                        <div class="text-[10px] text-slate-500 mt-1">${m.draws}D • ${m.losses}L</div>
                    </div>
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                        <div class="text-[10px] font-bold uppercase text-slate-500">Win Rate</div>
                        <div class="text-2xl font-black text-emerald-600 mt-1">${m.winRate}%</div>
                        <div class="text-[10px] text-slate-500 mt-1">${m.cleanSheets} Clean Sheets</div>
                    </div>
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                        <div class="text-[10px] font-bold uppercase text-slate-500">Goals Scored</div>
                        <div class="text-2xl font-black text-slate-900 mt-1">${m.goalsScored}</div>
                        <div class="text-[10px] text-slate-500 mt-1">${(m.goalsScored / (m.played || 1)).toFixed(2)} / match</div>
                    </div>
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                        <div class="text-[10px] font-bold uppercase text-slate-500">Goals Conceded</div>
                        <div class="text-2xl font-black text-red-600 mt-1">${m.goalsConceded}</div>
                        <div class="text-[10px] text-slate-500 mt-1">${(m.goalsConceded / (m.played || 1)).toFixed(2)} / match</div>
                    </div>
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                        <div class="text-[10px] font-bold uppercase text-slate-500">Goal Diff</div>
                        <div class="text-2xl font-black mt-1 ${m.goalDifference >= 0 ? 'text-emerald-600' : 'text-red-600'}">${m.goalDifference >= 0 ? `+${m.goalDifference}` : m.goalDifference}</div>
                        <div class="text-[10px] text-slate-500 mt-1">Home ${m.home.wins}W / Away ${m.away.wins}W</div>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Match Top Scorers</div>
                        ${renderLeaderList(m.topScorers, 'No match goals recorded', 'text-emerald-600')}
                    </div>
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Match Top Assisters</div>
                        ${renderLeaderList(m.topAssisters, 'No match assists recorded', 'text-sky-600')}
                    </div>
                </div>
            </section>

            <section class="space-y-4">
                <div class="glass-card p-5 rounded-2xl">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                        <div>
                            <h3 class="text-lg font-extrabold uppercase tracking-tight text-slate-900">Training Sides: <span class="text-orange-600">Orange</span> vs <span class="text-blue-600">Blue</span></h3>
                            <p class="text-xs text-slate-500">${totalTrainingGames} training sessions analyzed in ${escapeHtml(yearLabel)}</p>
                        </div>
                        <div class="text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full">
                            Orange ${tr.orange.wins}W • ${tr.orange.draws}D • Blue ${tr.blue.wins}W
                        </div>
                    </div>
                    <div class="w-full h-3 bg-slate-200 rounded-full overflow-hidden flex">
                        <div style="width: ${orangeWinPct}%" class="bg-orange-500 h-full transition-all" title="Orange Wins"></div>
                        <div style="width: ${drawPct}%" class="bg-slate-400 h-full transition-all" title="Draws"></div>
                        <div style="width: ${blueWinPct}%" class="bg-blue-500 h-full transition-all" title="Blue Wins"></div>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    ${renderTrainingSideCard(tr.orange, 'orange')}
                    ${renderTrainingSideCard(tr.blue, 'blue')}
                </div>
            </section>

            <section class="glass-card p-6 rounded-2xl space-y-6">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
                    <div>
                        <h3 class="text-lg font-extrabold uppercase tracking-tight text-slate-900">Discipline <span class="text-amber-600">Breakdown</span></h3>
                        <p class="text-xs text-slate-500">Yellow cards, red cards, own goals, and most-booked players in ${escapeHtml(yearLabel)}</p>
                    </div>
                    <div class="flex flex-wrap gap-2 text-[10px] font-bold uppercase">
                        <span class="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">Matches: ${disc.bySource.match.y}Y / ${disc.bySource.match.r}R</span>
                        <span class="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">Training: ${disc.bySource.training.y}Y / ${disc.bySource.training.r}R</span>
                        <span class="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">In-House: ${disc.bySource.inhouse.y}Y / ${disc.bySource.inhouse.r}R</span>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div class="bg-amber-50/70 p-4 rounded-xl border border-amber-200">
                        <div class="flex items-center justify-between text-[10px] font-extrabold uppercase text-amber-700">
                            <span>Yellow Cards Issued</span>
                            ${Icons.cardYellow('w-3.5 h-4.5')}
                        </div>
                        <div class="text-3xl font-black text-slate-900 mt-1">${disc.totalYellows}</div>
                        <div class="text-xs text-slate-600 mt-2">
                            Most: <span class="font-bold text-slate-900">${disc.mostYellows ? `${escapeHtml(disc.mostYellows.name)} (${disc.mostYellows.yellowCards})` : 'None'}</span>
                        </div>
                    </div>
                    <div class="bg-red-50/70 p-4 rounded-xl border border-red-200">
                        <div class="flex items-center justify-between text-[10px] font-extrabold uppercase text-red-700">
                            <span>Red Cards Issued</span>
                            ${Icons.cardRed('w-3.5 h-4.5')}
                        </div>
                        <div class="text-3xl font-black text-slate-900 mt-1">${disc.totalReds}</div>
                        <div class="text-xs text-slate-600 mt-2">
                            Most: <span class="font-bold text-slate-900">${disc.mostReds ? `${escapeHtml(disc.mostReds.name)} (${disc.mostReds.redCards})` : 'None'}</span>
                        </div>
                    </div>
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <div class="flex items-center justify-between text-[10px] font-extrabold uppercase text-slate-600">
                            <span>Own Goals</span>
                            ${Icons.alert('w-4 h-4 text-red-500')}
                        </div>
                        <div class="text-3xl font-black text-red-600 mt-1">${disc.totalOwnGoals}</div>
                        <div class="text-xs text-slate-600 mt-2">
                            Most: <span class="font-bold text-slate-900">${disc.ownGoalLeaders[0] ? `${escapeHtml(disc.ownGoalLeaders[0].name)} (${disc.ownGoalLeaders[0].ownGoals})` : 'None'}</span>
                        </div>
                    </div>
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <div class="text-[10px] font-extrabold uppercase text-slate-600">Total Bookings</div>
                        <div class="text-3xl font-black text-slate-900 mt-1">${disc.totalYellows + disc.totalReds}</div>
                        <div class="text-xs text-slate-500 mt-2">
                            -${(disc.totalYellows * 2) + (disc.totalReds * 4)} discipline pts
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 mb-3">Most Yellow Cards</div>
                        ${disc.yellowLeaders.length === 0 ? `<p class="text-xs text-slate-400 italic">No yellow cards recorded.</p>` : `
                            <div class="space-y-2">
                                ${disc.yellowLeaders.slice(0, 5).map((p, i) => `
                                    <div class="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-lg border border-slate-200/80">
                                        <span class="font-bold text-slate-900">${i + 1}. ${escapeHtml(p.name)}</span>
                                        <span class="inline-flex items-center gap-1.5 font-extrabold text-amber-700">${p.yellowCards} ${Icons.cardYellow('w-2.5 h-3.5')}</span>
                                    </div>
                                `).join('')}
                            </div>
                        `}
                    </div>
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <div class="text-[10px] font-extrabold uppercase tracking-wider text-red-700 mb-3">Most Red Cards</div>
                        ${disc.redLeaders.length === 0 ? `<p class="text-xs text-slate-400 italic">No red cards recorded.</p>` : `
                            <div class="space-y-2">
                                ${disc.redLeaders.slice(0, 5).map((p, i) => `
                                    <div class="flex items-center justify-between text-xs bg-white px-3 py-2 rounded-lg border border-slate-200/80">
                                        <span class="font-bold text-slate-900">${i + 1}. ${escapeHtml(p.name)}</span>
                                        <span class="inline-flex items-center gap-1.5 font-extrabold text-red-600">${p.redCards} ${Icons.cardRed('w-2.5 h-3.5')}</span>
                                    </div>
                                `).join('')}
                            </div>
                        `}
                    </div>
                </div>

                ${disc.table.length > 0 ? `
                    <div class="overflow-x-auto rounded-xl border border-slate-200">
                        <table class="w-full text-left text-xs whitespace-nowrap">
                            <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                                <tr>
                                    <th class="px-4 py-3">Player</th>
                                    <th class="px-4 py-3">Pos</th>
                                    <th class="px-4 py-3 text-right text-amber-600">Yellow</th>
                                    <th class="px-4 py-3 text-right text-red-600">Red</th>
                                    <th class="px-4 py-3 text-right text-red-500">Own Goals</th>
                                    <th class="px-4 py-3 text-right">Pts Deducted</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-100 bg-white">
                                ${disc.table.map(p => `
                                    <tr class="hover:bg-slate-50">
                                        <td class="px-4 py-2.5 font-bold text-slate-900">${escapeHtml(p.name)}</td>
                                        <td class="px-4 py-2.5 text-slate-500">${escapeHtml(p.position)}</td>
                                        <td class="px-4 py-2.5 text-right font-extrabold text-amber-600">${p.yellowCards}</td>
                                        <td class="px-4 py-2.5 text-right font-extrabold text-red-600">${p.redCards}</td>
                                        <td class="px-4 py-2.5 text-right font-bold text-red-500">${p.ownGoals}</td>
                                        <td class="px-4 py-2.5 text-right font-bold text-red-600">${p.breakdown.cardDeductions + p.breakdown.ownGoalDeduction}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                ` : ''}
            </section>
        </div>
    `;
}
