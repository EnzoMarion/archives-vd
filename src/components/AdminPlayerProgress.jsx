import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { compareGuideSources, guideSource, matchesPromotion, normalizeGuideText } from '../data/coachGuides.js';
import { inventoryFields, profileLabels } from '../data/profileCapture.js';
import { sharedProgressCollection } from '../data/progressSharing.js';

const stages = new Intl.NumberFormat('fr-FR');
const lastSync = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
const displayValue = (value) => !value ? '—' : /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? stages.format(Number(value)) : value;
const stageNumber = (value) => /^\d+$/.test(value) ? Number(value) : -1;
const playerName = (player) => player.gameName || 'Joueur sans pseudo';

export default function AdminPlayerProgress({ db, appId }) {
    const [players, setPlayers] = useState(null);
    const [guides, setGuides] = useState([]);
    const [error, setError] = useState(false);
    const [search, setSearch] = useState('');
    const [promotion, setPromotion] = useState('');
    const [sort, setSort] = useState('recent');
    const [selectedId, setSelectedId] = useState(null);

    useEffect(() => onSnapshot(query(sharedProgressCollection(db, appId), orderBy('updatedAt', 'desc')), (snapshot) => {
        setPlayers(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
        setError(false);
    }, () => {
        setPlayers(null);
        setError(true);
    }), [db, appId]);

    useEffect(() => onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'coachGuides'), where('status', '==', 'published')), (snapshot) => {
        setGuides(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })).filter(guideSource)
            .sort((a, b) => compareGuideSources(a, b) || (Number(a.priority) || Infinity) - (Number(b.priority) || Infinity)));
    }, () => setGuides([])), [db, appId]);

    const promotions = useMemo(() => [...new Set((players ?? []).map((player) => player.promotion).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'fr')), [players]);
    const results = useMemo(() => {
        const term = normalizeGuideText(search);
        const filtered = (players ?? []).filter((player) => (!promotion || player.promotion === promotion)
            && normalizeGuideText(`${playerName(player)} ${player.promotion ?? ''}`).includes(term));
        if (sort === 'stage') filtered.sort((a, b) => stageNumber(b.stage) - stageNumber(a.stage));
        if (sort === 'name') filtered.sort((a, b) => playerName(a).localeCompare(playerName(b), 'fr'));
        return filtered;
    }, [players, search, promotion, sort]);
    const player = results.find((entry) => entry.id === selectedId);
    const guide = player ? guides.find((entry) => !guideSource(entry).comparison && matchesPromotion(entry, player.promotion)) : undefined;
    const stage = player ? stageNumber(player.stage) : -1;
    const gap = stage >= 0 && guide?.stageTarget > 0 ? Number(guide.stageTarget) - stage : null;

    return <section aria-labelledby="player-progress-heading" className="space-y-5">
        <header className="lh-page-heading">
            <div>
                <h1 id="player-progress-heading">Suivi des joueurs</h1>
                <p className="mt-2 text-sm text-muted">Progression déclarée par les membres qui ont activé le partage.</p>
            </div>
            {players && <p className="text-sm font-semibold text-fg">{players.length} {players.length === 1 ? 'profil partagé' : 'profils partagés'}</p>}
        </header>
        {error ? <p role="alert" className="lh-panel p-5 text-danger-ink">Impossible de charger le suivi. Vérifie ta connexion administrateur.</p>
            : players === null ? <p role="status" className="lh-panel p-5 text-muted">Chargement des profils partagés…</p>
            : players.length === 0 ? <p className="lh-panel p-5 text-muted">Les profils apparaîtront ici lorsque des membres activeront le partage dans leur coach.</p>
            : <>
                <div className="lh-panel grid gap-3 p-4 sm:grid-cols-3">
                    <label className="grid gap-1 text-sm text-muted">Rechercher
                        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pseudo ou promotion" className="lh-input" />
                    </label>
                    <label className="grid gap-1 text-sm text-muted">Promotion
                        <select value={promotion} onChange={(event) => setPromotion(event.target.value)} className="lh-input">
                            <option value="">Toutes</option>
                            {promotions.map((name) => <option key={name}>{name}</option>)}
                        </select>
                    </label>
                    <label className="grid gap-1 text-sm text-muted">Trier par
                        <select value={sort} onChange={(event) => setSort(event.target.value)} className="lh-input">
                            <option value="recent">Dernière mise à jour</option>
                            <option value="stage">Étape la plus élevée</option>
                            <option value="name">Pseudo</option>
                        </select>
                    </label>
                </div>

                <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                    {results.length ? <ul aria-label="Joueurs correspondant aux filtres" className="lh-panel divide-y divide-slate-800">
                        {results.map((entry) => <li key={entry.id}>
                            <button type="button" onClick={() => setSelectedId(entry.id)} aria-pressed={entry.id === player?.id}
                                className="flex min-h-14 w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-accent-wash aria-pressed:bg-accent-wash">
                                <span className="min-w-0 flex-1 break-words">
                                    <strong className="block text-fg">{playerName(entry)}</strong>
                                    <small className="text-muted">{entry.promotion || 'Promotion non renseignée'}</small>
                                </span>
                                <span className="text-right text-sm tabular-nums text-accent-ink">{entry.stage ? `Étape ${displayValue(entry.stage)}` : '—'}</span>
                                <ChevronRight className="shrink-0 text-muted" size={16} aria-hidden="true" />
                            </button>
                        </li>)}
                    </ul> : <p className="lh-panel p-5 text-muted">Aucun joueur ne correspond aux filtres.</p>}

                    {player ? <article className="lh-panel min-w-0 space-y-4 p-4 sm:p-5" aria-labelledby="selected-player-progress">
                        <header>
                            <h2 id="selected-player-progress" className="break-words text-xl font-bold text-fg">{playerName(player)}</h2>
                            {player.updatedAt && <p className="mt-1 text-sm text-muted">Synchronisé le {lastSync.format(player.updatedAt.toDate())}</p>}
                        </header>
                        <dl className="lh-profile-stats">
                            {['promotion', 'stage', 'diamonds', 'emeralds'].map((field) => <div key={field}>
                                <dt>{profileLabels[field]}</dt>
                                <dd>{field === 'promotion' ? player.promotion || '—' : displayValue(player[field])}</dd>
                            </div>)}
                        </dl>
                        {inventoryFields.some((field) => player[field]) && <dl className="profile-inventory">
                            {inventoryFields.filter((field) => player[field]).map((field) => <div key={field}>
                                <dt className="text-sm font-semibold text-fg">{profileLabels[field]}</dt>
                                <dd className="mt-1 whitespace-pre-line break-words text-sm text-muted">{player[field]}</dd>
                            </div>)}
                        </dl>}
                        {guide && <section className="space-y-2 border-t border-slate-800 pt-4">
                            <h3 className="flex items-center gap-2 font-semibold text-fg"><ShieldCheck size={16} /> Fiche liée à la promotion</h3>
                            <p className="break-words text-sm font-semibold text-accent-ink">{guide.title}</p>
                            {gap !== null && <p className="text-sm text-fg">{gap > 0 ? `${stages.format(gap)} étapes avant le repère du guide` : 'Repère d’étape du guide atteint'}</p>}
                            <p className="whitespace-pre-line break-words text-sm text-muted">{guide.advice}</p>
                            <p className="text-xs text-muted">{guideSource(guide).label}{guide.channel ? ` · ${guide.channel}` : ''}</p>
                        </section>}
                    </article> : results.length > 0 && <p className="lh-panel p-5 text-sm text-muted">Sélectionne un joueur pour consulter son profil.</p>}
                </div>
            </>}
    </section>;
}
