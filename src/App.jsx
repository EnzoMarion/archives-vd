import React, { useState, useMemo, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, deleteDoc, collection, onSnapshot } from 'firebase/firestore';
import {
    getAuth,
    GoogleAuthProvider,
    onAuthStateChanged,
    signInWithPopup,
    signInWithCustomToken,
    signOut,
} from 'firebase/auth';
import {
    BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
    PieChart, Pie, LineChart, Line, CartesianGrid, Legend
} from 'recharts';
import {
    Trophy, ChevronLeft, Sword, Zap, Crown, BarChart3, Shield, ChevronRight,
    Plus, Trash2, Lock, LogOut, Bot, Pickaxe, Layers3, CookingPot, Sun, Moon, Pause, Play
} from 'lucide-react';
import Season5RecipeBook from './components/Season5RecipeBook.jsx';
import CoachPage from './CoachPage.jsx';
import AdminPlayerProgress from './components/AdminPlayerProgress.jsx';
import AdminCoachFeedback from './components/AdminCoachFeedback.jsx';
import { GuildPromotionStats } from './components/PromotionProgress.jsx';
import OrbitBackdrop from './components/OrbitBackdrop.jsx';

// --- CONFIG FIREBASE ---
const firebaseConfig = {
    apiKey: "AIzaSyDweheuX3dU3SJb8_Yo3NH7bbBgZcujPg8",
    authDomain: "archives-vd-loghorizon.firebaseapp.com",
    projectId: "archives-vd-loghorizon",
    storageBucket: "archives-vd-loghorizon.firebasestorage.app",
    messagingSenderId: "157250892985",
    appId: "1:157250892985:web:394e7862e87ed11ddf9768",
    measurementId: "G-ETXYZR4FP9"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const appId = "archives-vd-loghorizon";
const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();

const isAuthorizedGoogleUser = (user) => Boolean(
    ADMIN_EMAIL
    && user?.email?.toLowerCase() === ADMIN_EMAIL
    && user.emailVerified
    && user.providerData?.some((provider) => provider.providerId === 'google.com')
);

const getGoogleAuthErrorMessage = (error) => {
    if (error?.code === 'auth/unauthorized-domain') {
        return 'La connexion Google n’est pas disponible depuis cette adresse. Contacte l’administration du site.';
    }
    if (error?.code === 'auth/operation-not-allowed') {
        return 'La connexion Google est désactivée pour le moment.';
    }
    if (error?.code === 'auth/popup-blocked') {
        return 'Le navigateur a bloqué la fenêtre Google. Autorise les fenêtres pop-up pour ce site, puis réessaie.';
    }
    if (error?.code === 'auth/popup-closed-by-user') {
        return 'La fenêtre Google s’est fermée avant la fin de la connexion. Réessaie.';
    }
    if (error?.code === 'auth/network-request-failed') {
        return 'Connexion réseau impossible pendant la connexion Google. Vérifie ta connexion et réessaie.';
    }
    return 'Impossible de se connecter avec Google. Réessaie dans un instant.';
};

// --- CONSTS / UTILS ---
const LATEST_ARCHIVED_SEASON = 's5';
const LEGACY_SEASON = 's3';
const S3_FINAL_RANK = 16;
const S4_FINAL_RANK = 16;

const SEASON_THEMES = {
    s3: {
        id: 's3',
        short: 'S3',
        name: 'Traces des Ancients',
        fullName: 'Saison 3 — Traces des Ancients',
        themeLabel: 'Archéologues & Dinosaures',
        finalRank: S3_FINAL_RANK,
        description: 'Une saison sous le signe de l’archéologie et des dinosaures.',
        icon: Pickaxe,
        guildColor: '#f59e0b',
        primaryText: 'text-season-three',
        secondaryText: 'text-season-three',
        softBg: 'bg-amber-500/10',
        softBorder: 'border-amber-500/30',
        strongBorder: 'border-season-three',
        buttonClass: 'lh-primary',
        secondaryButtonClass: 'lh-filter',
        titleGradient: 'from-amber-400 via-emerald-300 to-transparent',
        panelGradient: 'from-amber-500/10 via-emerald-500/5 to-transparent',
        chipClass: 'bg-amber-500/10 text-season-three border-amber-500/30',
        emptyLabel: 'Aucune VD enregistrée pour Traces des Ancients.',
    },
    s4: {
        id: 's4',
        short: 'S4',
        name: 'Ingénieur de l’éther',
        fullName: 'Saison 4 — Ingénieur de l’éther',
        themeLabel: 'Ingénieurs & Robots',
        finalRank: S4_FINAL_RANK,
        description: 'La guilde passe aux robots et à l’ingénierie de l’éther.',
        icon: Bot,
        guildColor: '#22d3ee',
        primaryText: 'text-season-four',
        secondaryText: 'text-season-four',
        softBg: 'bg-cyan-500/10',
        softBorder: 'border-cyan-500/30',
        strongBorder: 'border-season-four',
        buttonClass: 'lh-primary',
        secondaryButtonClass: 'lh-filter',
        titleGradient: 'from-cyan-400 via-fuchsia-300 to-transparent',
        panelGradient: 'from-cyan-500/10 via-fuchsia-500/5 to-transparent',
        chipClass: 'bg-cyan-500/10 text-season-four border-cyan-500/30',
        emptyLabel: 'Aucune VD enregistrée pour Ingénieur de l’éther.',
    },
    s5: {
        id: 's5',
        short: 'S5',
        name: 'Recette secrète',
        fullName: 'Saison 5 — Recette secrète',
        themeLabel: 'Cuisine',
        finalRank: 14,
        description: 'Les recettes connues de la guilde, leurs ingrédients et leurs effets.',
        icon: CookingPot,
        guildColor: '#f87171',
        primaryText: 'text-season-five',
        secondaryText: 'text-season-five',
        softBg: 'bg-rose-500/10',
        softBorder: 'border-rose-500/30',
        strongBorder: 'border-season-five',
        buttonClass: 'lh-primary',
        secondaryButtonClass: 'lh-filter',
        titleGradient: 'from-rose-400 via-red-300 to-transparent',
        panelGradient: 'from-rose-500/10 via-red-500/5 to-transparent',
        chipClass: 'bg-rose-500/10 text-season-five border-rose-500/30',
        emptyLabel: 'Aucune VD enregistrée pour Recette secrète.',
    }
};

const SEASON_IDS = Object.keys(SEASON_THEMES);

const MEMBER_COLORS = [
    '#f59e0b', '#b675e8', '#10b981', '#ef4444', '#8b5cf6',
    '#ec4899', '#06b6d4', '#f97316', '#14b8a6', '#6366f1',
    '#a855f7', '#d946ef', '#fbbf24', '#2dd4bf', '#fb7185',
    '#818cf8', '#34d399', '#60a5fa', '#f472b6', '#fb923c'
];

const PROFILE_FILTERS = [
    { id: 'all', label: 'Toutes', icon: Layers3 },
    ...SEASON_IDS.map((id) => ({ id, label: SEASON_THEMES[id].short, icon: SEASON_THEMES[id].icon })),
    { id: 'compare', label: 'Comparatif', icon: BarChart3 },
];

const HOF_FILTERS = [
    { id: 'all', label: 'Global' },
    ...[...SEASON_IDS].reverse().map((id) => ({ id, label: SEASON_THEMES[id].short })),
];

const getSeasonConfig = (seasonId) => SEASON_THEMES[seasonId] || SEASON_THEMES[LEGACY_SEASON];
const getSessionSeason = (session = {}) => session.season || LEGACY_SEASON;

const formatDisplayDate = (dateStr) => {
    if (!dateStr) return "";
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
};

const extractSessionSortKey = (session = {}) => {
    if (session?.endDate) return session.endDate;
    const match = session?.id?.match(/(\d{4})_(\d{2})_(\d{2})$/);
    if (match) return `${match[1]}-${match[2]}-${match[3]}`;
    return '0000-00-00';
};

const sortSessionsAsc = (a, b) => extractSessionSortKey(a).localeCompare(extractSessionSortKey(b));
const sortSessionsDesc = (a, b) => extractSessionSortKey(b).localeCompare(extractSessionSortKey(a));

const normalizeName = (str = '') =>
    str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

const getSeasonSessions = (sessionsObj, seasonFilter = 'all') =>
    Object.values(sessionsObj)
        .filter((s) => seasonFilter === 'all' || getSessionSeason(s) === seasonFilter)
        .sort(sortSessionsAsc);

const getSessionInsight = (sessionsObj, seasonFilter = 'all') => {
    const latest = getSeasonSessions(sessionsObj, seasonFilter).at(-1);
    if (!latest) return '';

    const contributors = (latest.members || [])
        .filter((member) => member.value !== undefined && member.value !== null && normalizeName(member.name) !== 'autre')
        .sort((a, b) => b.value - a.value);
    if (!contributors.length) return '';

    const sessionLabel = latest.shortLabel || latest.label || 'la dernière session';
    const [first, second] = contributors;
    if (!second) return `${sessionLabel} : ${first.name} représente ${first.value}% des contributions.`;

    const combinedShare = (first.value + second.value).toFixed(1);
    return `${sessionLabel} : ${first.name} et ${second.name} représentent ${combinedShare}% des contributions.`;
};

const buildGlobalStats = (sessionsObj, seasonFilter = 'all') => {
    const sessions = getSeasonSessions(sessionsObj, seasonFilter);
    const memberTotals = {};

    sessions.forEach((s) => {
        s.members.forEach((m) => {
            if (m.value === undefined || m.value === null) return;
            if (normalizeName(m.name) === 'autre') return;

            const key = normalizeName(m.name);
            if (!memberTotals[key]) {
                memberTotals[key] = {
                    key,
                    name: m.name,
                    totalPct: 0,
                    totalPoints: 0,
                    history: [],
                    seasons: new Set(),
                };
            }

            memberTotals[key].totalPct += m.value;
            memberTotals[key].totalPoints += (m.points || 0);
            memberTotals[key].history.push({
                sessionId: s.id,
                season: getSessionSeason(s),
                seasonLabel: getSeasonConfig(getSessionSeason(s)).fullName,
                label: s.shortLabel || s.label,
                value: m.value,
                points: m.points || 0,
                totalPointsLog: s.totalPointsLog,
                endDate: extractSessionSortKey(s),
            });
            memberTotals[key].seasons.add(getSessionSeason(s));
        });
    });

    const hallOfFame = Object.values(memberTotals)
        .map((m) => ({
            ...m,
            seasons: Array.from(m.seasons),
        }))
        .sort((a, b) => b.totalPct - a.totalPct);

    const records = [];
    sessions.forEach((s) => {
        s.members.forEach((m) => {
            if (m.value === undefined || m.value === null) return;
            if (normalizeName(m.name) === 'autre') return;
            records.push({
                name: m.name,
                value: m.value,
                points: m.points || 0,
                sessionId: s.id,
                season: getSessionSeason(s),
                label: s.shortLabel || s.label,
            });
        });
    });
    records.sort((a, b) => b.value - a.value);

    return {
        memberTotals,
        hallOfFame,
        records,
        sessions,
    };
};

const buildCrossSeasonHallOfFame = (sessionsObj) => ({
    all: buildGlobalStats(sessionsObj, 'all'),
    ...Object.fromEntries(SEASON_IDS.map((seasonId) => [seasonId, buildGlobalStats(sessionsObj, seasonId)])),
});

const getProfileHistory = (player, mode) => {
    if (!player) return [];
    const history = [...player.history].sort((a, b) => a.endDate.localeCompare(b.endDate));

    if (mode === 'all') return history;
    if (SEASON_THEMES[mode]) return history.filter((h) => h.season === mode);

    return history;
};

const getHistoryPoints = (entry) => entry.points || Math.round(((entry.totalPointsLog || 0) * entry.value) / 100);

const getProfileSeasonComparisons = (player) => {
    const sessionsBySeason = player.history.reduce((seasons, entry) => {
        if (!seasons[entry.season]) seasons[entry.season] = [];
        seasons[entry.season].push(entry);
        return seasons;
    }, {});

    return Object.entries(sessionsBySeason)
        .map(([season, history]) => {
            const bestSession = history.reduce((best, entry) => entry.value > best.value ? entry : best);
            return {
                season,
                label: getSeasonConfig(season).short,
                sessionCount: history.length,
                averagePct: history.reduce((sum, entry) => sum + entry.value, 0) / history.length,
                bestSession,
                totalPoints: history.reduce((sum, entry) => sum + getHistoryPoints(entry), 0),
            };
        })
        .sort((a, b) => SEASON_IDS.indexOf(a.season) - SEASON_IDS.indexOf(b.season));
};

const buildWeakContributors = (sessionsObj, lastCount = 5, seasonId = 'all') => {
    const allSessionsDesc = Object.values(sessionsObj)
        .filter((session) => seasonId === 'all' || getSessionSeason(session) === seasonId)
        .sort(sortSessionsDesc);
    if (!allSessionsDesc.length) return null;

    const latestSession = allSessionsDesc[0];
    const latestPlayers = new Set(
        (latestSession.members || [])
            .filter((m) => m.value !== undefined && m.value !== null && normalizeName(m.name) !== 'autre')
            .map((m) => normalizeName(m.name))
    );

    if (!latestPlayers.size) return null;

    const slice = allSessionsDesc.slice(0, lastCount);
    const acc = {};

    slice.forEach((s) => {
        s.members.forEach((m) => {
            if (m.value === undefined || m.value === null) return;
            if (normalizeName(m.name) === 'autre') return;

            const key = normalizeName(m.name);
            if (!latestPlayers.has(key)) return;

            if (!acc[key]) {
                acc[key] = {
                    key,
                    name: m.name,
                    sumPct: 0,
                    sumPoints: 0,
                    count: 0,
                    seasons: new Set(),
                };
            }

            acc[key].sumPct += m.value;
            acc[key].sumPoints += (m.points || 0);
            acc[key].count += 1;
            acc[key].seasons.add(getSessionSeason(s));
        });
    });

    const withStats = Object.values(acc)
        .map((m) => ({
            ...m,
            avgPct: m.sumPct / m.count,
            seasons: Array.from(m.seasons),
        }))
        .sort((a, b) => a.avgPct - b.avgPct)
        .slice(0, 5);

    return {
        latestSession,
        totalSessions: slice.length,
        playersCount: withStats.length,
        bottom5: withStats,
    };
};

// --- UI ---
const Card = ({ children, className = "" }) => (
    <div className={`lh-card bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden ${className}`}>
        {children}
    </div>
);

const SeasonBadge = ({ seasonId, className = "" }) => {
    const theme = getSeasonConfig(seasonId);
    const Icon = theme.icon;

    return (
        <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${theme.chipClass} ${className}`}>
            <Icon className="w-3 h-3" />
            {theme.short}
        </span>
    );
};

const FinalSeasonCard = ({ seasonId, onSelect }) => {
    const theme = getSeasonConfig(seasonId);
    return <li><button type="button" className="lh-season-row" onClick={() => onSelect(seasonId)}>
        <SeasonBadge seasonId={seasonId} />
        <span className="lh-season-name">{theme.name}</span>
        <strong className={theme.primaryText} aria-label={`Place finale ${theme.finalRank}`}>#{theme.finalRank}</strong>
        <ChevronRight size={15} aria-hidden="true" />
    </button></li>;
};

const SeasonTabs = ({ value, onChange, counts }) => {
    const options = [
        { id: 'all', label: 'Toutes', count: counts.all },
        ...[...SEASON_IDS].reverse().map((id) => ({
            id,
            label: SEASON_THEMES[id].short,
            count: counts[id],
        })),
    ];

    return (
        <div className="flex flex-wrap items-center gap-2">
            {options.map((opt) => {
                const isActive = value === opt.id;
                return (
                    <button
                        key={opt.id}
                        aria-pressed={isActive}
                        onClick={() => onChange(opt.id)}
                        className="lh-filter"
                    >
                        {opt.label} <span className="opacity-70">({opt.count})</span>
                    </button>
                );
            })}
        </div>
    );
};

const SmallFilterTabs = ({ items, value, onChange }) => (
    <div className="flex flex-wrap gap-2">
        {items.map((item) => {
            const Icon = item.icon;
            const active = value === item.id;
            return (
                <button
                    key={item.id}
                    aria-pressed={active}
                    onClick={() => onChange(item.id)}
                    className="lh-filter"
                >
                    {Icon && <Icon className="w-3.5 h-3.5" />}
                    {item.label}
                </button>
            );
        })}
    </div>
);

const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
        const data = payload[0].payload;
        return (
            <div className="bg-slate-950/95 border-2 border-accent-ink/40 p-3 rounded-xl shadow-2xl backdrop-blur-md z-50">
                <p className="text-fg font-black uppercase italic tracking-wider text-xs mb-1 flex items-center gap-2">
                    <Zap className="w-3 h-3 text-accent-ink" />
                    {data.name || payload[0].name}
                </p>
                <div className="h-px bg-slate-800 my-2 w-full"></div>
                <p className="text-accent-ink font-mono text-sm font-bold">
                    {payload[0].value?.toLocaleString ? payload[0].value.toLocaleString() : payload[0].value} {payload[0].unit || 'pts'}
                </p>
            </div>
        );
    }
    return null;
};

const PlayerSearch = ({ allMembers, onSelectPlayer, hasStats }) => {
    const [input, setInput] = useState('');
    const [suggestions, setSuggestions] = useState([]);

    const handleChange = (value) => {
        setInput(value);
        if (!value || !hasStats || !allMembers.length) {
            setSuggestions([]);
            return;
        }
        const norm = normalizeName(value);
        const filtered = allMembers
            .filter((m) => normalizeName(m).startsWith(norm))
            .slice(0, 8);
        setSuggestions(filtered);
    };

    const handleSelect = (name) => {
        setInput(name);
        setSuggestions([]);
        onSelectPlayer(name);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!input) return;
        handleSelect(input);
    };

    return (
        <form className="relative" onSubmit={handleSubmit}>
            <input
                type="text"
                aria-label="Rechercher un membre"
                placeholder={hasStats ? "Rechercher un membre..." : "Chargement..."}
                value={input}
                onChange={(e) => handleChange(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-[11px] text-fg outline-none focus:border-accent-ink min-w-[200px]"
                disabled={!hasStats}
            />
            {suggestions.length > 0 && (
                <div className="absolute right-0 mt-1 w-60 bg-slate-900 border border-slate-800 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto">
                    {suggestions.map((name) => (
                        <button
                            key={name}
                            type="button"
                            onClick={() => handleSelect(name)}
                            className="w-full text-left px-3 py-1.5 text-[11px] text-fg hover:bg-slate-800"
                        >
                            {name}
                        </button>
                    ))}
                </div>
            )}
        </form>
    );
};

// --- PAGES ---
const formatScore = (score) => score == null ? '—' : score.toLocaleString('fr-FR');
const formatScoreChange = new Intl.NumberFormat('fr-FR', { signDisplay: 'exceptZero', maximumFractionDigits: 0 });

const getGuildResult = (session) => {
    const guilds = (session.guilds || []).filter(({ points }) => Number.isFinite(points));
    const own = guilds.find(({ name }) => normalizeName(name).replace(/\s+/g, '') === 'loghorizon');
    const score = own?.points ?? (Number.isFinite(session.totalPointsLog) ? session.totalPointsLog : null);
    const place = own && guilds.length > 1 ? 1 + guilds.filter(({ points }) => points > own.points).length : null;
    return { score, place };
};

const HomePage = ({ sessions, selectedSeason, onSeasonChange, sort, onSortChange, onSelectSession, sessionInsight }) => {
    const allSessions = Object.values(sessions).sort(sortSessionsDesc);
    const latest = allSessions[0];
    const latestResult = latest ? getGuildResult(latest) : null;
    const sessionList = allSessions.filter((session) => selectedSeason === 'all' || getSessionSeason(session) === selectedSeason)
        .map((session) => ({ session, ...getGuildResult(session) }));
    if (sort === 'date-asc') sessionList.sort((a, b) => sortSessionsAsc(a.session, b.session));
    if (sort === 'score') sessionList.sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || sortSessionsDesc(a.session, b.session));
    if (sort === 'place') sessionList.sort((a, b) => (a.place ?? Infinity) - (b.place ?? Infinity) || sortSessionsDesc(a.session, b.session));
    const counts = { all: allSessions.length, ...Object.fromEntries(SEASON_IDS.map((id) => [
        id, allSessions.filter((session) => getSessionSeason(session) === id).length,
    ])) };

    const openSeason = (seasonId) => {
        onSeasonChange(seasonId);
        document.getElementById('sessions')?.focus({ preventScroll: true });
        document.getElementById('sessions')?.scrollIntoView({ block: 'start' });
    };

    return <div className="lh-archives lh-page">
        <header className="lh-page-heading lh-archive-heading">
            <div><p className="lh-eyebrow">Journal de guilde</p><h1>Archives <span>VD</span></h1></div>
            <p className="lh-upcoming"><span aria-hidden="true" />Saison 6 à venir</p>
        </header>
        <div className="lh-overview">
            <section className="lh-latest" aria-labelledby="latest-vd">
                <div className="lh-latest-heading">
                    <div><p className="lh-eyebrow">Dernière Bête divine</p><h2 id="latest-vd">{latest?.label || 'Dernière VD'}</h2></div>
                    {latest && <SeasonBadge seasonId={getSessionSeason(latest)} />}
                </div>
                {latest ? <>
                    <dl className="lh-latest-metrics">
                        <div><dt>Score LogHorizon</dt><dd>{formatScore(latestResult.score)}</dd></div>
                        <div><dt>Place parmi les guildes archivées</dt><dd>{latestResult.place == null ? '—' : `#${latestResult.place}`}</dd></div>
                    </dl>
                    <div className="lh-latest-actions">
                        <button id="latest-vd-results" type="button" className="lh-primary" onClick={(event) => onSelectSession(latest.id, event.currentTarget.id)}>Voir les résultats <ChevronRight size={17} /></button>
                        {sessionInsight && <p>{sessionInsight}</p>}
                    </div>
                </> : <p className="mt-5 text-sm text-fg">Aucune session archivée disponible.</p>}
            </section>
            <section className="lh-panel lh-season-history" aria-labelledby="past-seasons">
                <h2 id="past-seasons">Saisons terminées</h2>
                <ul>{[...SEASON_IDS].reverse().filter((id) => SEASON_THEMES[id].finalRank)
                    .map((id) => <FinalSeasonCard key={id} seasonId={id} onSelect={openSeason} />)}</ul>
            </section>
        </div>
        <section id="sessions" tabIndex={-1} className="lh-archive-filter space-y-4" aria-labelledby="session-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 id="session-heading" className="text-2xl font-bold text-fg">{selectedSeason === 'all' ? 'Sessions archivées' : getSeasonConfig(selectedSeason).fullName}</h2>
                    <p className="mt-1 text-sm text-muted">{sessionList.length} {sessionList.length === 1 ? 'session' : 'sessions'}</p>
                </div>
                <SeasonTabs value={selectedSeason} onChange={onSeasonChange} counts={counts} />
            </div>
            <label className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
                Trier les VD
                <select className="lh-input lh-sort" value={sort} onChange={(event) => onSortChange(event.target.value)}>
                    <option value="date-desc">Date · plus récentes</option>
                    <option value="date-asc">Date · plus anciennes</option>
                    <option value="score">Score · du plus élevé</option>
                    <option value="place">Place · de la meilleure</option>
                </select>
            </label>
            {selectedSeason === 's5' && <details className="lh-panel lh-season-event">
                <summary><CookingPot size={20} aria-hidden="true" /><span><strong>Événement « Recette secrète »</strong><small>Les 63 recettes de la saison 5</small></span></summary>
                <div className="lh-season-event-content"><Season5RecipeBook embedded /></div>
            </details>}
            {sessionList.length ? <div className="lh-panel lh-session-table">
                <div className="lh-session-row lh-session-columns" aria-hidden="true">
                    <span>Date</span><span>Saison</span><span>Place archivée</span><span>Score LogHorizon</span><span />
                </div>
                <ul>{sessionList.map(({ session, place, score }) => {
                    return <li key={session.id}>
                        <button id={`archive-vd-${session.id}`} type="button" className="lh-session-row lh-session-entry" onClick={(event) => onSelectSession(session.id, event.currentTarget.id)}>
                            <span className="lh-session-date"><strong>{session.shortLabel || session.label}</strong><small>{session.label}</small></span>
                            <SeasonBadge seasonId={getSessionSeason(session)} />
                            <span className="lh-session-place" aria-label={place == null ? 'Place indisponible' : `Place archivée ${place}`}><small>Place</small>{place == null ? '—' : `#${place}`}</span>
                            <span className="lh-session-score" aria-label={score == null ? 'Score indisponible' : `Score LogHorizon ${formatScore(score)}`}><small>Score</small>{formatScore(score)}</span>
                            <ChevronRight className="lh-session-arrow" size={17} aria-hidden="true" />
                        </button>
                    </li>;
                })}</ul>
            </div> : <p className="lh-panel p-6 text-sm text-fg">Aucune session archivée pour cette sélection.</p>}
        </section>
    </div>;
};

const AdminPage = ({
    onImport,
    sessions,
    onDelete,
    onBack,
    defaultSeason,
    isAdmin,
    adminEmail,
    currentUserEmail,
    adminConfigured,
    onAdminSignIn,
    onAdminSignOut,
    adminSection,
    setAdminSection,
    onCreateReportGuide,
}) => {
    const [authError, setAuthError] = useState('');
    const [authBusy, setAuthBusy] = useState(false);
    const [csvData, setCsvData] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [totalPoints, setTotalPoints] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [vdCountForAnalysis, setVdCountForAnalysis] = useState(5);
    const [seasonId, setSeasonId] = useState(defaultSeason);

    const activeTheme = getSeasonConfig(seasonId);
    const weakContributorAnalysis = useMemo(
        () => buildWeakContributors(sessions, vdCountForAnalysis, seasonId),
        [sessions, vdCountForAnalysis, seasonId]
    );

    if (!isAdmin) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center px-4">
                <Card className="w-full max-w-md space-y-6 p-8">
                    <div className="space-y-3 text-center">
                        <Shield className="mx-auto h-12 w-12 text-rose-ink" />
                        <h2 className="text-xl font-black uppercase italic tracking-widest text-fg">Administration</h2>
                        <p className="text-sm text-muted">Utilise ton compte Google habituel. Aucun compte séparé à créer.</p>
                    </div>

                    {!adminConfigured && (
                        <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-warn-ink">
                            L’accès administrateur n’est pas configuré sur ce déploiement. Renseigne ton adresse Google dans <code>VITE_ADMIN_EMAIL</code>.
                        </p>
                    )}

                    {currentUserEmail && !isAdmin && (
                        <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-warn-ink">
                            Le compte {currentUserEmail} n’a pas accès à l’administration. Choisis l’adresse Google autorisée.
                        </p>
                    )}

                    <div className="space-y-4">
                        <button
                            type="button"
                            disabled={!adminConfigured || authBusy}
                            onClick={async () => {
                                setAuthError('');
                                setAuthBusy(true);
                                try {
                                    await onAdminSignIn();
                                } catch (err) {
                                    console.error('Google sign-in error:', err);
                                    setAuthError(getGoogleAuthErrorMessage(err));
                                } finally {
                                    setAuthBusy(false);
                                }
                            }}
                            className="flex w-full items-center justify-center gap-3 rounded-xl bg-white py-4 font-bold text-zinc-900 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
                                <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-1.9 4.6-4 6v5h6.5c3.8-3.5 6.1-8.6 6.1-14.7Z" />
                                <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.5-5c-1.8 1.2-4.1 2-7 2-5.4 0-10-3.7-11.6-8.6H5.7v5.2A20 20 0 0 0 24 44Z" />
                                <path fill="#FBBC05" d="M12.4 27.6a12 12 0 0 1 0-7.2v-5.2H5.7a20 20 0 0 0 0 17.6l6.7-5.2Z" />
                                <path fill="#EA4335" d="M24 11.8c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.7 15.2l6.7 5.2c1.6-4.9 6.2-8.6 11.6-8.6Z" />
                            </svg>
                            {authBusy ? 'Connexion…' : 'Continuer avec Google'}
                        </button>
                        {authError && <p role="alert" className="text-sm font-semibold text-danger-ink">{authError}</p>}
                    </div>

                    <div className="flex flex-col items-center gap-4">
                        <button type="button" onClick={onBack} className="text-[10px] font-black uppercase text-muted hover:text-fg">
                            Retour
                        </button>
                    </div>
                </Card>
            </div>
        );
    }

    const filteredSessions = Object.values(sessions)
        .filter((s) => getSessionSeason(s) === seasonId)
        .sort(sortSessionsDesc);

    return (
        <div className="py-12 max-w-4xl mx-auto px-4 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                    onClick={onBack}
                    className="flex items-center gap-2 text-muted uppercase font-black text-[10px] hover:text-fg transition-colors"
                >
                    <ChevronLeft className="w-4 h-4" /> Retour
                </button>
                <div className="flex items-center gap-3">
                    {adminEmail && <span className="text-xs text-muted">{adminEmail}</span>}
                    <button
                        onClick={onAdminSignOut}
                        className="flex items-center gap-2 rounded-lg border border-slate-800 px-3 py-2 text-[10px] font-black uppercase text-muted transition-colors hover:border-rose-500/40 hover:text-rose-ink"
                    >
                        <LogOut className="h-3.5 w-3.5" /> Déconnexion
                    </button>
                </div>
            </div>

            <nav aria-label="Sections de l’administration" className="lh-subnav">
                <button type="button" aria-current={adminSection === 'archives' ? 'page' : undefined} onClick={() => setAdminSection('archives')}>Archives VD</button>
                <button type="button" aria-current={adminSection === 'players' ? 'page' : undefined} onClick={() => setAdminSection('players')}>Suivi des joueurs</button>
                <button type="button" aria-current={adminSection === 'reports' ? 'page' : undefined} onClick={() => setAdminSection('reports')}>Questions sans réponse</button>
                <button type="button" aria-current={adminSection === 'attempts' ? 'page' : undefined} onClick={() => setAdminSection('attempts')}>Essais de promotion</button>
            </nav>

            {adminSection === 'players' ? <AdminPlayerProgress db={db} appId={appId} />
                : adminSection === 'reports' ? <AdminCoachFeedback db={db} appId={appId} onCreateGuide={onCreateReportGuide} />
                : adminSection === 'attempts' ? <GuildPromotionStats db={db} appId={appId} admin /> : <>
            <Card className={`p-6 md:p-8 space-y-6 shadow-2xl bg-gradient-to-br ${activeTheme.panelGradient}`}>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <SeasonBadge seasonId={seasonId} />
                            <p className="text-[10px] uppercase tracking-[0.35em] font-black text-muted">
                                Import saisonnier
                            </p>
                        </div>
                        <h1 className="text-3xl font-bold tracking-tight text-fg">Administration des archives</h1>
                        <p className="text-muted text-xs uppercase tracking-widest">
                            {getSeasonConfig(seasonId).fullName} — Thème : {getSeasonConfig(seasonId).themeLabel}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 text-[10px] text-muted">
                        <span className="uppercase font-black">Dernières VD analysées</span>
                        <input
                            type="number"
                            min={1}
                            max={20}
                            value={vdCountForAnalysis}
                            onChange={(e) => setVdCountForAnalysis(Number(e.target.value) || 1)}
                            className="w-16 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-fg outline-none focus:border-accent-ink text-right"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-black text-muted uppercase tracking-widest px-1">Saison</label>
                        <select
                            value={seasonId}
                            onChange={(e) => setSeasonId(e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-fg outline-none text-sm focus:border-accent-ink"
                        >
                            {[...SEASON_IDS].reverse().map((id) => (
                                <option key={id} value={id}>{SEASON_THEMES[id].fullName} — {SEASON_THEMES[id].themeLabel}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-black text-muted uppercase tracking-widest px-1">Date de début</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-fg outline-none text-sm focus:border-accent-ink"
                        />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-black text-muted uppercase tracking-widest px-1">Date de fin</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={e => setEndDate(e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-fg outline-none text-sm focus:border-accent-ink"
                        />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-black text-muted uppercase tracking-widest px-1">Points guilde</label>
                        <input
                            type="number"
                            placeholder="Points Totaux LogHorizon (auto si guild dans CSV)"
                            value={totalPoints}
                            onChange={e => setTotalPoints(e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-fg outline-none text-sm"
                        />
                    </div>
                </div>

                <textarea
                    rows="6"
                    value={csvData}
                    onChange={e => setCsvData(e.target.value)}
                    placeholder={"guild,LogHorizon,1822608\nmember,Buer,150432"}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-fg font-mono text-xs outline-none focus:border-accent-ink"
                ></textarea>

                {error && (
                    <p className="text-danger-ink text-xs font-bold uppercase">{error}</p>
                )}

                {success && (
                    <p className="text-success-ink text-xs font-bold uppercase">{success}</p>
                )}

                <button
                    onClick={async () => {
                        setError("");
                        setSuccess("");

                        if (!startDate || !endDate || !csvData.trim()) {
                            setError("Date de début, date de fin et CSV requis.");
                            return;
                        }

                        const guilds = [];
                        const membersRaw = [];

                        csvData.split('\n').forEach((l) => {
                            const p = l.split(',').map(s => s.trim());
                            if (p.length < 3) return;

                            if (p[0] === 'guild') {
                                guilds.push({ name: p[1], points: parseInt(p[2], 10), color: '#b675e8' });
                            } else if (p[0] === 'member') {
                                const name = p[1];
                                const points = parseInt(p[2], 10);
                                if (normalizeName(name) === 'autre') return;
                                membersRaw.push({ name, points });
                            }
                        });

                        const totalGuildPoints =
                            guilds.find(g => normalizeName(g.name) === 'loghorizon')?.points ||
                            parseInt(totalPoints, 10) ||
                            0;

                        if (!totalGuildPoints) {
                            setError("Impossible de déterminer les points de guilde.");
                            return;
                        }

                        const members = membersRaw
                            .map(m => ({
                                name: m.name,
                                points: m.points,
                                value: parseFloat(((m.points / totalGuildPoints) * 100).toFixed(2)),
                            }))
                            .sort((a, b) => b.points - a.points);

                        const dStart = formatDisplayDate(startDate);
                        const dEnd = formatDisplayDate(endDate);
                        const theme = getSeasonConfig(seasonId);

                        const normalizedGuilds = (guilds.length ? guilds : [{
                            name: 'LogHorizon',
                            points: totalGuildPoints,
                            color: theme.guildColor
                        }]).map((g, index) => ({
                            ...g,
                            color: normalizeName(g.name) === 'loghorizon'
                                ? theme.guildColor
                                : (g.color || (index === 0 ? theme.guildColor : '#9e80b2'))
                        }));

                        const payload = {
                            id: `${seasonId}_session_${endDate.split('-').join('_')}`,
                            season: seasonId,
                            seasonLabel: theme.fullName,
                            startDate,
                            endDate,
                            label: `${dStart} au ${dEnd}`,
                            shortLabel: `VD ${dEnd}`,
                            totalPointsLog: totalGuildPoints,
                            guilds: normalizedGuilds,
                            members,
                        };

                        try {
                            await onImport(payload);
                            setSuccess(`Session ${theme.short} publiée.`);
                            setCsvData("");
                            setTotalPoints("");
                        } catch {
                            setError("Publication refusée. Vérifie les règles Firestore et ton compte administrateur.");
                        }
                    }}
                    className={`w-full ${activeTheme.buttonClass} font-black uppercase py-4 rounded-xl shadow-lg flex items-center justify-center gap-2`}
                >
                    <Plus className="w-5 h-5" /> Publier sur la base
                </button>
            </Card>

            {weakContributorAnalysis && (
                <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <h3 className="text-sm font-black text-fg uppercase tracking-widest">
                                Plus faibles contributeurs
                            </h3>
                            <p className="text-[10px] text-muted uppercase font-black mt-1">
                                Joueurs présents dans la dernière VD enregistrée
                            </p>
                        </div>
                        <span className="text-[10px] text-muted uppercase font-black text-right">
                            {weakContributorAnalysis.totalSessions} VD prises en compte
                        </span>
                    </div>

                    <p className="text-[10px] text-muted uppercase font-black">
                        Dernière VD : {weakContributorAnalysis.latestSession.shortLabel || weakContributorAnalysis.latestSession.label}
                    </p>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-950/50 text-muted text-[9px] font-black uppercase tracking-widest font-mono">
                            <tr>
                                <th className="px-4 py-2">Membre</th>
                                <th className="px-4 py-2">Saisons</th>
                                <th className="px-4 py-2 text-right">Moyenne %</th>
                                <th className="px-4 py-2 text-right">Présence</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/50">
                            {weakContributorAnalysis.bottom5.map((m) => (
                                <tr key={m.key}>
                                    <td className="px-4 py-2 text-fg font-bold uppercase italic">
                                        {m.name}
                                    </td>
                                    <td className="px-4 py-2">
                                        <div className="flex gap-2 flex-wrap">
                                            {m.seasons.map((season) => (
                                                <SeasonBadge key={season} seasonId={season} />
                                            ))}
                                        </div>
                                    </td>
                                    <td className="px-4 py-2 text-right text-accent-ink font-mono">
                                        {m.avgPct.toFixed(2)}%
                                    </td>
                                    <td className="px-4 py-2 text-right text-muted font-mono text-[11px]">
                                        {m.count} / {weakContributorAnalysis.totalSessions} VD
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            <div className="space-y-3">
                {filteredSessions.map(s => (
                    <div key={s.id} className="flex items-center justify-between p-4 bg-slate-900/50 border border-slate-800 rounded-xl">
                        <div className="space-y-1">
                            <p className="text-fg font-bold text-xs">{s.label}</p>
                            <div className="flex items-center gap-2">
                                <SeasonBadge seasonId={getSessionSeason(s)} />
                                <span className="text-muted text-[10px] uppercase tracking-widest font-black">
                                    {extractSessionSortKey(s)}
                                </span>
                            </div>
                        </div>
                        <button onClick={() => onDelete(s.id)} className="text-muted hover:text-danger-ink">
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </div>
                ))}
            </div>
            </>}
        </div>
    );
};

const StatsPage = ({ sessionId, sessions, onBack, onSelectPlayer }) => {
    const data = sessions[sessionId];
    if (!data) return <div className="lh-page space-y-4">
        <button type="button" className="lh-filter" onClick={onBack}><ChevronLeft size={17} /> Retour aux archives</button>
        <p role="status">Cette VD n’est plus disponible.</p>
    </div>;

    const seasonId = getSessionSeason(data);
    const theme = getSeasonConfig(seasonId);
    const { score, place } = getGuildResult(data);
    const sessionDate = extractSessionSortKey(data);
    const previous = getSeasonSessions(sessions, seasonId).findLast((session) => {
        const date = extractSessionSortKey(session);
        return date !== '0000-00-00' && date < sessionDate;
    });
    const previousScore = previous ? getGuildResult(previous).score : null;
    const change = score != null && previousScore != null ? score - previousScore : null;
    const percentChange = change != null && previousScore > 0
        ? (change / previousScore).toLocaleString('fr-FR', { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 1 })
        : null;
    const guilds = data.guilds || [];
    const members = (data.members || []).map((member) => ({
        ...member,
        points: Number.isFinite(member.points) ? member.points
            : score != null && Number.isFinite(member.value) ? Math.round((score * member.value) / 100) : null,
    })).sort((a, b) => (b.points ?? -Infinity) - (a.points ?? -Infinity) || (b.value ?? -Infinity) - (a.value ?? -Infinity));

    return (
        <div className="lh-page space-y-5">
            <button type="button" onClick={onBack} className="lh-filter"><ChevronLeft size={17} /> Retour aux archives</button>

            <header className="lh-page-heading">
                <div>
                    <p className="lh-eyebrow">Bête divine</p>
                    <h1>{data.label || data.shortLabel}</h1>
                </div>
                <SeasonBadge seasonId={seasonId} />
            </header>

            <section className="lh-latest" aria-labelledby="guild-vd-result">
                <h2 id="guild-vd-result" className="text-xl font-bold text-fg">Résultat de LogHorizon</h2>
                <dl className="lh-vd-metrics">
                    <div><dt>Score de la guilde</dt><dd>{formatScore(score)}</dd></div>
                    <div><dt>Place parmi les guildes archivées</dt><dd>{place == null ? '—' : `#${place}`}</dd></div>
                    <div>
                        <dt>Écart avec la VD précédente</dt>
                        <dd className={change > 0 ? 'text-success-ink' : change < 0 ? 'text-danger-ink' : undefined}>
                            {change == null ? '—' : `${formatScoreChange.format(change)} pts`}
                        </dd>
                        {change != null && <small className="text-muted">
                            {percentChange && `${percentChange} · `}VD du {formatDisplayDate(extractSessionSortKey(previous))}
                        </small>}
                    </div>
                </dl>
            </section>

            <section className="lh-panel overflow-hidden" aria-labelledby="vd-contributions">
                <div className="flex flex-wrap items-baseline justify-between gap-2 p-4 md:p-5">
                    <h2 id="vd-contributions" className="text-xl font-bold text-fg">Contributions des membres</h2>
                    <p className="text-sm text-muted">{members.length} {members.length === 1 ? 'membre' : 'membres'}</p>
                </div>
                {members.length ? <div className="overflow-x-auto">
                    <table className="lh-ranking w-full text-left text-sm">
                        <thead className="bg-slate-950/50 text-xs font-semibold text-muted">
                            <tr><th scope="col">Rang</th><th scope="col">Membre</th><th scope="col" className="text-right">Part</th><th scope="col" className="text-right">Points</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {members.map((member, index) => <tr key={member.name}>
                                <td className={index < 3 ? theme.primaryText : 'text-muted'}>{index + 1}</td>
                                <td><button type="button" className="font-semibold text-fg hover:underline" onClick={() => onSelectPlayer?.(member.name)}>{member.name}</button></td>
                                <td className="text-right tabular-nums text-muted">{Number.isFinite(member.value) ? `${member.value.toLocaleString('fr-FR')} %` : '—'}</td>
                                <td className="text-right tabular-nums font-semibold text-fg">{formatScore(member.points)}</td>
                            </tr>)}
                        </tbody>
                    </table>
                </div> : <p className="px-5 pb-5 text-sm text-muted">Aucune contribution archivée pour cette VD.</p>}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="p-6 md:p-8">
                    <h2 className="text-xl font-black text-fg uppercase italic mb-8 flex items-center gap-2">
                        <BarChart3 className={`w-5 h-5 ${theme.primaryText}`} /> Scores des guildes
                    </h2>
                    <div className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                            <BarChart data={guilds} layout="vertical" margin={{ left: -10 }}>
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" stroke="var(--lh-muted)" fontSize={10} width={90} />
                                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.02)' }} />
                                <Bar dataKey="points" radius={[0, 4, 4, 0]} barSize={25}>
                                    {guilds.map((e, i) => (
                                        <Cell key={`c-${i}`} fill={e.color || theme.guildColor} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </Card>

                <Card className="p-6 md:p-8">
                    <h2 className="text-xl font-black text-fg uppercase italic mb-8 flex items-center gap-2">
                        <Zap className={`w-5 h-5 ${theme.primaryText}`} /> Parts des membres
                    </h2>
                    <div className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                            <PieChart>
                                <Pie
                                    data={members}
                                    dataKey="value"
                                    cx="50%"
                                    cy="50%"
                                    outerRadius="80%"
                                    innerRadius="60%"
                                    paddingAngle={2}
                                    label={({ name, percent }) => (percent > 0.08 ? name : '')}
                                >
                                    {members.map((_, i) => (
                                        <Cell
                                            key={`p-${i}`}
                                            fill={MEMBER_COLORS[i % MEMBER_COLORS.length]}
                                            stroke="var(--lh-panel)"
                                            strokeWidth={2}
                                            className="hover:scale-105 transition-transform"
                                        />
                                    ))}
                                </Pie>
                                <Tooltip content={<CustomTooltip unit="%" />} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </Card>
            </div>
        </div>
    );
};

const HallOfFamePage = ({ hallData, onBack, onSelectPlayer, hofFilter, setHofFilter }) => {
    const currentStats = hallData[hofFilter];
    const { hallOfFame, records } = currentStats;
    const top10 = hallOfFame.slice(0, 10);
    const absoluteRecord = records[0];
    const theme = getSeasonConfig(hofFilter === 'all' ? LATEST_ARCHIVED_SEASON : hofFilter);

    return (
        <div className="lh-page space-y-6">
            <button
                onClick={onBack}
                className="flex items-center gap-2 text-muted hover:text-fg uppercase font-black text-[10px] tracking-widest"
            >
                <ChevronLeft className="w-5 h-5" /> Retour
            </button>

            <header className="lh-page-heading">
                <div><h1>Classement des membres</h1>
                    <p className="mt-1 text-sm text-muted">{hofFilter === 'all' ? 'Toutes les saisons' : theme.fullName}</p>
                </div>
                <SmallFilterTabs items={HOF_FILTERS} value={hofFilter} onChange={setHofFilter} />
            </header>

            {absoluteRecord && (
                <Card className="p-5 flex items-center justify-between">
                    <div>
                        <p className="text-[10px] uppercase font-black text-muted tracking-widest">
                            Record absolu
                        </p>
                        <p className="text-2xl font-bold text-fg">
                            {absoluteRecord.name}
                        </p>
                        <p className="text-muted text-xs">
                            {absoluteRecord.value}% sur {absoluteRecord.label}
                        </p>
                    </div>
                    <Crown className={`w-10 h-10 ${theme.primaryText}`} />
                </Card>
            )}

            <Card className="overflow-hidden">
                <div className="p-6 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-fg flex items-center gap-2">
                        <Trophy className={`w-5 h-5 ${theme.primaryText}`} />
                        Top 10 par score cumulé
                    </h2>
                    {hofFilter !== 'all' && <SeasonBadge seasonId={hofFilter} />}
                </div>

                <div className="overflow-x-auto">
                    <table className="lh-ranking w-full text-left">
                        <thead className="bg-slate-950/50 text-muted text-xs font-semibold">
                        <tr>
                            <th className="px-6 py-4">Rang</th>
                            <th className="px-6 py-4">Membre</th>
                            <th className="px-8 py-4 text-right">Points Totaux</th>
                            <th className="px-8 py-4 text-right">Sessions</th>
                            <th className="px-8 py-4">Saisons</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50 text-sm">
                        {top10.map((m, i) => (
                            <tr key={m.key} className="hover:bg-accent-wash transition-colors group">
                                <td className="px-6 py-4">
                                    <span
                                        className={`w-7 h-7 rounded flex items-center justify-center font-bold ${
                                            i < 3 ? 'bg-accent-wash text-accent-ink' : 'bg-slate-800 text-muted'
                                        }`}
                                    >
                                        {i + 1}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-fg font-semibold">
                                    <button type="button" className="text-left hover:text-accent-ink hover:underline" onClick={() => onSelectPlayer?.(m.name)}>{m.name}</button>
                                </td>
                                <td className="px-8 py-4 text-right text-accent-ink tabular-nums font-bold">
                                    {formatScore(m.totalPoints || 0)} pts
                                </td>
                                <td className="px-8 py-4 text-right text-muted font-mono">
                                    {m.history.length}
                                </td>
                                <td className="px-8 py-4">
                                    <div className="flex flex-wrap gap-2">
                                        {m.seasons?.map((season) => (
                                            <SeasonBadge key={season} seasonId={season} />
                                        ))}
                                    </div>
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};

const PlayerProfilePage = ({ playerName, hallData, onBack }) => {
    const globalStats = hallData.all;
    const key = normalizeName(playerName);
    const player = globalStats.memberTotals[key];
    const [profileFilter, setProfileFilter] = useState('all');

    if (!player) return null;

    const seasonComparisons = getProfileSeasonComparisons(player);
    const isCompare = profileFilter === 'compare';
    const filteredHistory = isCompare
        ? [...player.history].sort((a, b) => a.endDate.localeCompare(b.endDate))
        : getProfileHistory(player, profileFilter);
    const chartData = isCompare
        ? seasonComparisons.map((season) => ({
            name: season.label,
            percent: Number(season.averagePct.toFixed(2)),
            estimatedPoints: season.totalPoints,
            season: season.season,
        }))
        : filteredHistory.map((h) => ({
            name: h.label,
            percent: h.value,
            points: h.points,
            estimatedPoints: getHistoryPoints(h),
            season: h.season,
        }));

    const first5 = filteredHistory.slice(-5);
    const trend =
        first5.length >= 2
            ? first5[first5.length - 1].value - first5[0].value
            : 0;

    const totalPoints = filteredHistory.reduce((sum, entry) => sum + getHistoryPoints(entry), 0);
    const averageSeasonPct = seasonComparisons.length
        ? seasonComparisons.reduce((sum, season) => sum + season.averagePct, 0) / seasonComparisons.length
        : 0;
    const bestSeason = [...seasonComparisons].sort((a, b) => b.averagePct - a.averagePct)[0];

    const seasonsPlayed = Array.from(new Set(player.history.map((h) => h.season)));
    const compareEligible = seasonComparisons.length >= 2;
    const visibleFilterItems = PROFILE_FILTERS.filter((filter) => filter.id !== 'compare' || compareEligible);

    return (
        <div className="space-y-8 px-4 py-8 md:px-8">
            <button
                onClick={onBack}
                className="flex items-center gap-2 text-muted hover:text-fg uppercase font-black text-[10px] tracking-widest"
            >
                <ChevronLeft className="w-5 h-5" /> Retour
            </button>

            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                <div className="border-l-4 border-accent-ink pl-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                        {seasonsPlayed.map((season) => (
                            <SeasonBadge key={season} seasonId={season} />
                        ))}
                    </div>
                    <div>
                        <p className="text-[10px] uppercase font-black text-muted tracking-widest mb-2">
                            Profil joueur
                        </p>
                        <h1 className="text-3xl font-bold tracking-tight text-fg">
                            {player.name}
                        </h1>
                    </div>
                    <SmallFilterTabs items={visibleFilterItems} value={profileFilter} onChange={setProfileFilter} />
                </div>

                <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                    <Card className="px-4 py-3">
                        <p className="text-[8px] uppercase font-black text-muted">
                            {isCompare ? 'Saisons comparées' : 'Sessions visibles'}
                        </p>
                        <p className="text-lg font-black text-fg text-right">
                            {isCompare ? seasonComparisons.length : filteredHistory.length}
                        </p>
                    </Card>

                    <Card className="px-4 py-3">
                        <p className="text-[8px] uppercase font-black text-muted">
                            {isCompare ? 'Moyenne par saison' : '% cumulé visible'}
                        </p>
                        <p className="text-lg font-black text-accent-ink text-right">
                            {isCompare
                                ? `${averageSeasonPct.toFixed(1)}%`
                                : `${filteredHistory.reduce((sum, h) => sum + h.value, 0).toFixed(1)}%`}
                        </p>
                    </Card>

                    <Card className="px-4 py-3">
                        <p className="text-[8px] uppercase font-black text-muted">
                            {isCompare ? 'Points cumulés' : 'Points visibles'}
                        </p>
                        <p className="text-lg font-black text-accent-ink text-right">
                            {totalPoints.toLocaleString()}
                        </p>
                    </Card>

                    <Card className="px-4 py-3">
                        <p className="text-[8px] uppercase font-black text-muted">
                            {isCompare ? 'Meilleure moyenne' : 'Tendance 5 dernières'}
                        </p>
                        <p
                            className={`text-lg font-black text-right ${
                                isCompare || trend >= 0 ? 'text-success-ink' : 'text-danger-ink'
                            }`}
                        >
                            {isCompare
                                ? (bestSeason ? `${bestSeason.label} · ${bestSeason.averagePct.toFixed(1)}%` : '—')
                                : `${trend >= 0 ? '+' : ''}${trend.toFixed(1)}%`}
                        </p>
                    </Card>
                </div>
            </div>

            <Card className="p-6 md:p-8">
                <div className="flex items-center justify-between gap-4 mb-6">
                    <h3 className="text-xl font-black text-fg uppercase italic flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-accent-ink" />
                        {isCompare ? 'Comparaison entre les saisons' : 'Progression sur les sessions'}
                    </h3>
                    <div className="text-[10px] uppercase tracking-[0.3em] font-black text-muted">
                        {isCompare
                            ? 'Moyennes par saison'
                            : profileFilter === 'all'
                                ? 'Toutes saisons'
                                : getSeasonConfig(profileFilter).fullName}
                    </div>
                </div>

                <div className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <LineChart data={chartData} margin={{ left: -20 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--lh-line)" />
                            <XAxis dataKey="name" stroke="var(--lh-muted)" fontSize={10} />
                            <YAxis yAxisId="left" stroke="var(--lh-accent-ink)" fontSize={10} />
                            <YAxis yAxisId="right" orientation="right" stroke="var(--lh-rose-ink)" fontSize={10} />
                            <Tooltip
                                content={({ active, payload, label }) => {
                                    if (!active || !payload || !payload.length) return null;
                                    return (
                                        <div className="bg-slate-950/95 border-2 border-accent-ink/50 p-3 rounded-xl shadow-2xl backdrop-blur-md z-50">
                                            <p className="text-fg font-black uppercase italic tracking-wider text-xs mb-1">
                                                {label}
                                            </p>
                                            {payload.map((entry) => (
                                                <p
                                                    key={entry.dataKey}
                                                    className="text-xs text-fg font-mono"
                                                >
                                                    {entry.dataKey === 'percent'
                                                        ? `${isCompare ? 'Moyenne de contribution' : 'Part de la session'} : ${entry.value}%`
                                                        : `${isCompare ? 'Points cumulés' : 'Part du score guilde'} : ${entry.value.toLocaleString()} pts`}
                                                </p>
                                            ))}
                                        </div>
                                    );
                                }}
                            />
                            <Legend />
                            <Line
                                yAxisId="left"
                                type="monotone"
                                dataKey="percent"
                                stroke="var(--lh-accent-ink)"
                                strokeWidth={2}
                                dot={{ r: 3 }}
                                name={isCompare ? 'Contribution moyenne' : '% de la session'}
                            />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="estimatedPoints"
                                stroke="var(--lh-rose-ink)"
                                strokeWidth={2}
                                dot={{ r: 3 }}
                                name={isCompare ? 'Points cumulés' : 'Part du score guilde'}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </Card>

            <Card className="overflow-hidden">
                <div className="p-4 border-b border-slate-800">
                    <p className="text-[10px] uppercase font-black text-muted tracking-widest">
                        {isCompare ? 'Détail par saison' : 'Historique détaillé'}
                    </p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-950/50 text-muted text-[9px] font-black uppercase tracking-widest font-mono">
                        {isCompare ? (
                            <tr>
                                <th className="px-6 py-3">Saison</th>
                                <th className="px-6 py-3 text-right">Sessions</th>
                                <th className="px-6 py-3 text-right">Contribution moyenne</th>
                                <th className="px-6 py-3">Meilleure session</th>
                                <th className="px-6 py-3 text-right">Points cumulés</th>
                            </tr>
                        ) : (
                            <tr>
                                <th className="px-6 py-3">Session</th>
                                <th className="px-6 py-3">Saison</th>
                                <th className="px-6 py-3 text-right">Part (%)</th>
                                <th className="px-6 py-3 text-right">Points réels</th>
                            </tr>
                        )}
                        </thead>
                        <tbody className="divide-y divide-slate-800/50 text-xs">
                        {isCompare ? (
                            seasonComparisons.map((season) => (
                                <tr key={season.season} className="hover:bg-accent-wash">
                                    <td className="px-6 py-3"><SeasonBadge seasonId={season.season} /></td>
                                    <td className="px-6 py-3 text-right text-fg font-mono">{season.sessionCount}</td>
                                    <td className="px-6 py-3 text-right text-accent-ink font-mono">{season.averagePct.toFixed(1)}%</td>
                                    <td className="px-6 py-3 text-fg">
                                        {season.bestSession.label}
                                        <span className="ml-2 text-muted font-mono">{season.bestSession.value}%</span>
                                    </td>
                                    <td className="px-6 py-3 text-right text-muted font-mono">
                                        {season.totalPoints.toLocaleString()} <span className="text-[8px] uppercase opacity-40">Pts</span>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            filteredHistory.map((h) => (
                                <tr key={h.sessionId} className="hover:bg-accent-wash">
                                    <td className="px-6 py-3 text-fg">{h.label}</td>
                                    <td className="px-6 py-3"><SeasonBadge seasonId={h.season} /></td>
                                    <td className="px-6 py-3 text-right text-accent-ink font-mono">{h.value}%</td>
                                    <td className="px-6 py-3 text-right text-muted font-mono">
                                        {getHistoryPoints(h).toLocaleString()} <span className="text-[8px] uppercase opacity-40">Pts</span>
                                    </td>
                                </tr>
                            ))
                        )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};

// --- APP ---
export default function App() {
    const [lightTheme, setLightTheme] = useState(() => document.documentElement.dataset.theme === 'light');
    const [orbitPaused, setOrbitPaused] = useState(() => {
        try {
            return localStorage.getItem('archives-vd-motion') === 'paused';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem('archives-vd-motion', orbitPaused ? 'paused' : 'playing');
        } catch {
            // The setting can still be changed for the current page.
        }
    }, [orbitPaused]);

    useEffect(() => {
        const root = document.documentElement;
        const theme = lightTheme ? 'light' : 'dark';
        root.dataset.theme = theme;
        const canvas = getComputedStyle(root).getPropertyValue('--lh-canvas').trim();
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', canvas);
        try {
            localStorage.setItem('archives-vd-theme', theme);
        } catch {
            // Switching themes works for the current page without storage.
        }
    }, [lightTheme]);

    const [view, setView] = useState('home');
    const [adminSection, setAdminSection] = useState('archives');
    const [reportQuestion, setReportQuestion] = useState('');
    const archivePosition = useRef(null);
    const restoreArchivePosition = useRef(false);
    useEffect(() => {
        if (view === 'home' && restoreArchivePosition.current && archivePosition.current) {
            const { top, buttonId } = archivePosition.current;
            restoreArchivePosition.current = false;
            window.scrollTo({ top, behavior: 'instant' });
            document.getElementById(buttonId)?.focus({ preventScroll: true });
            return;
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
    }, [view]);
    const [previousView, setPreviousView] = useState('home');
    const [selectedId, setSelectedId] = useState(null);
    const [selectedPlayer, setSelectedPlayer] = useState(null);
    const [sessions, setSessions] = useState({});
    const [user, setUser] = useState(null);
    const [dataConnected, setDataConnected] = useState(false);
    const [selectedSeason, setSelectedSeason] = useState(LATEST_ARCHIVED_SEASON);
    const [archiveSort, setArchiveSort] = useState('date-desc');
    const [hofFilter, setHofFilter] = useState('all');
    const [discordAuthError, setDiscordAuthError] = useState('');

    useEffect(() => {
        const params = new URLSearchParams(window.location.hash.slice(1));
        const token = params.get('discord_token');
        const error = params.get('discord_error');
        if (!token && !error) return;
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        queueMicrotask(() => {
            setView('coach');
            if (error) {
                const messages = {
                    missing_role: 'Le rôle Membre est nécessaire pour accéder au coach.',
                    not_member: 'Ton compte Discord ne fait pas partie de LogHorizon.',
                    access_denied: 'Connexion Discord annulée.',
                    invalid_state: 'La tentative de connexion a expiré. Relance-la depuis le coach.',
                    discord_token_exchange_failed: 'La connexion Discord n’a pas abouti. Relance-la depuis le coach.',
                    discord_profile_lookup_failed: 'Impossible de vérifier ton rôle sur le Discord de LogHorizon. Réessaie dans un instant.',
                    firebase_token_signing_failed: 'Impossible de te connecter au coach pour le moment. Réessaie dans un instant.',
                };
                setDiscordAuthError(Object.hasOwn(messages, error) ? messages[error] : 'La connexion Discord a échoué. Réessaie dans un instant.');
                return;
            }
            signInWithCustomToken(auth, token).catch(() => setDiscordAuthError('Impossible de terminer la connexion avec Discord. Réessaie.'));
        });
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, setUser);
        return () => unsubscribe();
    }, []);

    useEffect(() => {
        const unsub = onSnapshot(
            collection(db, 'artifacts', appId, 'public', 'data', 'sessions'),
            (snap) => {
                const d = {};
                snap.forEach(doc => { d[doc.id] = doc.data(); });
                setSessions(d);
                setDataConnected(true);
            },
            (err) => {
                setDataConnected(false);
                console.error("Firestore error:", err);
            }
        );
        return () => unsub();
    }, []);

    const sessionInsight = useMemo(
        () => getSessionInsight(sessions),
        [sessions]
    );

    const allHallData = useMemo(() => {
        if (!sessions || Object.keys(sessions).length === 0) return null;
        return buildCrossSeasonHallOfFame(sessions);
    }, [sessions]);

    const allMembersList = useMemo(() => {
        if (!allHallData?.all) return [];
        return Object.values(allHallData.all.memberTotals).map((m) => m.name);
    }, [allHallData]);

    const isAdmin = isAuthorizedGoogleUser(user);

    const handleAdminSignIn = async () => {
        if (!ADMIN_EMAIL) throw new Error('Admin email is not configured.');
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account', login_hint: ADMIN_EMAIL });
        const credential = await signInWithPopup(auth, provider);
        setUser(credential.user);
    };

    const handleAdminSignOut = async () => {
        await signOut(auth);
        setView('home');
    };

    const handleImport = async (s) => {
        if (!isAdmin) return;
        try {
            await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'sessions', s.id), s);
            setSelectedSeason(s.season || LATEST_ARCHIVED_SEASON);
            setView('home');
        } catch (err) {
            console.error("Import error:", err);
            throw err;
        }
    };

    const handleDelete = async (id) => {
        if (!isAdmin || !window.confirm("Supprimer ?")) return;
        try {
            await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'sessions', id));
        } catch (err) {
            console.error("Delete error:", err);
        }
    };

    const openPlayer = (name) => {
        if (!allHallData?.all) return;
        const key = normalizeName(name);
        if (!allHallData.all.memberTotals[key]) {
            alert("Ce membre n'existe pas encore dans les archives.");
            return;
        }
        setSelectedPlayer(allHallData.all.memberTotals[key].name);
        setPreviousView(view);
        setView('player');
    };

    return (
        <div className="lh-shell" data-view={view}>
            <OrbitBackdrop light={lightTheme} paused={orbitPaused} />
            <header className="lh-top">
                <div className="lh-top-inner">
                    <button type="button" className="lh-brand" onClick={() => setView('home')} aria-label="LogHorizon, accueil des archives">
                        <span className="lh-brand-mark"><Sword size={21} aria-hidden="true" /></span>
                        <span><strong>LogHorizon</strong><small>Slayer Legend</small></span>
                    </button>
                    <nav aria-label="Navigation principale" className="lh-nav">
                        {[
                            ['home', 'Archives', Layers3],
                            ['hall', 'Classement', Trophy],
                            ['coach', 'Coach', Bot],
                        ].map(([id, label, Icon]) => <button key={id} type="button"
                            aria-current={(view === id || (id === 'home' && view === 'stats') || (id === 'hall' && view === 'player')) ? 'page' : undefined}
                            onClick={() => { if (id === 'hall') setPreviousView('home'); if (view !== 'coach') setReportQuestion(''); setView(id); }}>
                            {React.createElement(Icon, { size: 17, 'aria-hidden': true })}<span>{label}</span>
                        </button>)}
                    </nav>
                    <div className="lh-top-tools">
                        <PlayerSearch allMembers={allMembersList} hasStats={!!allHallData?.all} onSelectPlayer={openPlayer} />
                        <button type="button" className="lh-icon-button lh-motion-toggle"
                            aria-label="Mettre l’animation du fond en pause" aria-pressed={orbitPaused}
                            title={orbitPaused ? 'Relancer l’animation du fond' : 'Mettre l’animation du fond en pause'}
                            onClick={() => setOrbitPaused((current) => !current)}>
                            {orbitPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
                        </button>
                        <button type="button" className="lh-icon-button" aria-label="Thème clair" aria-pressed={lightTheme}
                            title={lightTheme ? 'Passer au thème sombre' : 'Passer au thème clair'} onClick={() => setLightTheme((current) => !current)}>
                            {lightTheme ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
                        </button>
                        <button type="button" className="lh-icon-button" aria-label="Administration" title="Administration" aria-current={view === 'admin' ? 'page' : undefined} onClick={() => setView('admin')}><Lock size={17} aria-hidden="true" /></button>
                    </div>
                </div>
            </header>

            <main className="lh-main">
                {view === 'hall' && !allHallData && <div className="lh-panel mx-4 my-8 p-6"><h1 className="text-xl font-bold text-fg">Classement</h1><p role="status" className="mt-2 text-fg">{dataConnected ? 'Aucun résultat à afficher.' : 'Les archives du classement sont indisponibles.'}</p></div>}
                {view === 'coach' && (
                    <CoachPage user={user} isAdmin={isAdmin} onUserChange={setUser} discordAuthError={discordAuthError}
                        reportQuestion={reportQuestion} onBackToReports={() => { setReportQuestion(''); setView('admin'); }} />
                )}

                {view === 'home' && (
                    <HomePage
                        sessions={sessions}
                        selectedSeason={selectedSeason}
                        onSeasonChange={setSelectedSeason}
                        sort={archiveSort}
                        onSortChange={setArchiveSort}
                        onSelectSession={(id, buttonId) => {
                            archivePosition.current = { buttonId, top: window.scrollY };
                            setSelectedId(id);
                            setPreviousView('home');
                            setView('stats');
                        }}
                        sessionInsight={sessionInsight}
                    />
                )}

                {view === 'stats' && (
                    <StatsPage
                        sessionId={selectedId}
                        sessions={sessions}
                        onBack={() => {
                            restoreArchivePosition.current = true;
                            setView('home');
                        }}
                        onSelectPlayer={openPlayer}
                    />
                )}

                {view === 'admin' && (
                    <AdminPage
                        sessions={sessions}
                        onImport={handleImport}
                        onDelete={handleDelete}
                        onBack={() => setView('home')}
                        defaultSeason={LATEST_ARCHIVED_SEASON}
                        isAdmin={isAdmin}
                        adminEmail={user?.email}
                        currentUserEmail={user?.email}
                        adminConfigured={Boolean(ADMIN_EMAIL)}
                        onAdminSignIn={handleAdminSignIn}
                        onAdminSignOut={handleAdminSignOut}
                        adminSection={adminSection}
                        setAdminSection={setAdminSection}
                        onCreateReportGuide={(question) => { setReportQuestion(question); setView('coach'); }}
                    />
                )}

                {view === 'hall' && allHallData && (
                    <HallOfFamePage
                        hallData={allHallData}
                        onBack={() => setView(previousView || 'home')}
                        onSelectPlayer={openPlayer}
                        hofFilter={hofFilter}
                        setHofFilter={setHofFilter}
                    />
                )}

                {view === 'player' && selectedPlayer && allHallData && (
                    <PlayerProfilePage
                        playerName={selectedPlayer}
                        hallData={allHallData}
                        onBack={() => setView(previousView || 'home')}
                    />
                )}
            </main>
        </div>
    );
}
