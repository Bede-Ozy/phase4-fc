// Phase 4 FC - Crisp Vector UI Icon Library (Lucide-style SVGs)

const svg = (paths, cls = 'w-4 h-4', extra = '') =>
    `<svg class="${cls} inline-block shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${paths}</svg>`;

export const Icons = {
    trophy: (cls = 'w-5 h-5') => svg('<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>', cls),

    crown: (cls = 'w-5 h-5') => svg('<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>', cls),

    award: (cls = 'w-5 h-5') => svg('<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>', cls),

    goal: (cls = 'w-4 h-4') => svg('<circle cx="12" cy="12" r="10"/><path d="m12 7 3.5 2.5-1.3 4.2H9.8L8.5 9.5Z"/><path d="M12 7V2"/><path d="m15.5 9.5 4.7-1.5"/><path d="m14.2 13.7 3 4.3"/><path d="m9.8 13.7-3 4.3"/><path d="M8.5 9.5 3.8 8"/>', cls),

    assist: (cls = 'w-4 h-4') => svg('<path d="M13 4v6l5 3-2 4-5-3-4 4-2-2 4-4-2-5 6-3Z"/><path d="M19 4h2v2"/>', cls),

    zap: (cls = 'w-4 h-4') => svg('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>', cls),

    shield: (cls = 'w-5 h-5') => svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>', cls),

    shieldCheck: (cls = 'w-5 h-5') => svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>', cls),

    glove: (cls = 'w-5 h-5') => svg('<path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/><path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>', cls),

    calendar: (cls = 'w-4 h-4') => svg('<rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>', cls),

    users: (cls = 'w-4 h-4') => svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', cls),

    chart: (cls = 'w-4 h-4') => svg('<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>', cls),

    barChart: (cls = 'w-4 h-4') => svg('<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>', cls),

    edit: (cls = 'w-4 h-4') => svg('<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>', cls),

    trash: (cls = 'w-4 h-4') => svg('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>', cls),

    download: (cls = 'w-4 h-4') => svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>', cls),

    printer: (cls = 'w-4 h-4') => svg('<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>', cls),

    copy: (cls = 'w-4 h-4') => svg('<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>', cls),

    home: (cls = 'w-3.5 h-3.5') => svg('<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>', cls),

    away: (cls = 'w-3.5 h-3.5') => svg('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>', cls),

    swap: (cls = 'w-3.5 h-3.5') => svg('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>', cls),

    alert: (cls = 'w-4 h-4') => svg('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/>', cls),

    cardYellow: (cls = 'w-3 h-4') => `<svg class="${cls} inline-block shrink-0" viewBox="0 0 16 20" fill="none"><rect x="2" y="1" width="12" height="18" rx="2" fill="#eab308" stroke="#ca8a04" stroke-width="1.5"/></svg>`,

    cardRed: (cls = 'w-3 h-4') => `<svg class="${cls} inline-block shrink-0" viewBox="0 0 16 20" fill="none"><rect x="2" y="1" width="12" height="18" rx="2" fill="#dc2626" stroke="#b91c1c" stroke-width="1.5"/></svg>`,

    close: (cls = 'w-4 h-4') => svg('<line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/>', cls),

    chevronDown: (cls = 'w-4 h-4') => svg('<path d="m6 9 6 6 6-6"/>', cls),

    plus: (cls = 'w-4 h-4') => svg('<path d="M5 12h14"/><path d="M12 5v14"/>', cls),

    search: (cls = 'w-4 h-4') => svg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', cls),

    stadium: (cls = 'w-8 h-8') => svg('<ellipse cx="12" cy="12" rx="10" ry="6"/><path d="M2 12v4c0 3.3 4.5 6 10 6s10-2.7 10-6v-4"/><path d="M7 12h10"/><path d="M12 6v12"/>', cls)
};

export default Icons;

