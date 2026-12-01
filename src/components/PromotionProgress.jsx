import { useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, query, where } from 'firebase/firestore';
import { attemptsRef, promotionBandsRef, savePromotionAttempt } from '../data/promotionAttempts.js';
import { attemptAdvice, attemptLabels, promotionKey, promotionNames, stageBand, unsigned } from '../data/promotionProgress.js';

function GuideText({ guide }) {
    if (!guide) return null;
    return <p className="mt-1 text-xs text-muted">{[guide.title, guide.server || guide.channel, guide.date].filter(Boolean).join(' · ')}</p>;
}

export function PriorityPlan({ plan, guides, profile }) {
    const { milestone, budget, latest } = plan;
    const advice = latest && latest.outcome !== 'won' ? attemptAdvice(guides, latest) : null;
    const stage = unsigned(profile.stage);
    const gap = stage !== null && milestone?.stageTarget > 0 ? milestone.stageTarget - stage : null;
    const now = advice?.text || (budget?.stock > 0 ? budget.guide.advice : milestone?.advice);
    const number = (amount) => amount.toLocaleString('fr-FR');
    return <section className="grid gap-3" aria-label="Tes trois priorités">
        <article className="lh-panel p-4">
            <h3 className="font-bold text-fg">À faire maintenant</h3>
            <p className="mt-1 text-sm text-fg">{now || 'Renseigne ta promotion, ton étape et tes ressources pour obtenir un plan adapté.'}</p>
            {advice ? <p className="mt-1 text-xs text-muted">Ce choix tient compte de ta dernière tentative.</p>
                : budget?.stock > 0 ? <p className="mt-1 text-xs text-muted">Tu as indiqué {number(budget.stock)} {budget.label}. Vérifie que l’objectif du guide te manque encore.</p>
                    : milestone && <p className="mt-1 text-xs text-muted">Ce guide correspond à ta promotion actuelle.</p>}
            <GuideText guide={advice?.guide || (!advice && (budget?.stock > 0 ? budget.guide : milestone))} />
        </article>
        <article className="lh-panel p-4">
            <h3 className="font-bold text-fg">Dépense à repousser</h3>
            <p className="mt-1 text-sm text-fg">{budget
                ? `Garde tes ${budget.label} pour l’objectif retenu dans le guide avant une autre série d’achats. Si tu as déjà atteint cet objectif ou si l’écran indique un coût différent, demande un nouvel arbitrage.`
                : 'Relève le prix de l’amélioration qui te tente et ton stock actuel avant de dépenser. Tu peux envoyer l’écran au coach.'}</p>
            <GuideText guide={budget?.guide} />
        </article>
        <article className="lh-panel p-4">
            <h3 className="font-bold text-fg">Prochain palier</h3>
            <p className="mt-1 text-sm text-fg">{milestone ? `${milestone.nextPromotion}${milestone.recommendedStage ? ` · ${milestone.recommendedStage}` : ''}.`
                : 'Ajoute une promotion connue pour voir le prochain palier documenté.'}</p>
            {gap !== null && <p className="mt-1 text-xs text-muted">{gap > 0 ? `Il te reste ${gap} étapes avant le repère du guide.` : 'Tu as atteint le repère du guide.'} Une tentative en jeu permet de l’affiner.</p>}
            {latest && <p className="mt-1 text-xs text-muted">Dernier essai enregistré à l’étape {latest.stage} · {attemptLabels[latest.outcome]}</p>}
            <GuideText guide={milestone} />
        </article>
    </section>;
}

export function PromotionAttempts({ db, appId, uid, attempts, guides, profile, milestone, seed, onAsk, onCapture }) {
    const [target, setTarget] = useState(promotionKey(seed?.boss ?? milestone?.nextPromotion));
    const [stage, setStage] = useState(String(unsigned(seed?.stage ?? profile.stage) ?? ''));
    const [outcome, setOutcome] = useState('');
    const [share, setShare] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [latest, setLatest] = useState(null);
    const pending = useRef(null);
    const submit = async (event) => {
        event.preventDefault();
        if (saving || !target || !outcome) return;
        const key = [target, stage, outcome, share].join('|');
        if (pending.current?.key !== key) pending.current = { key, id: doc(attemptsRef(db, appId, uid)).id };
        setSaving(true);
        setMessage('');
        try {
            await savePromotionAttempt(db, appId, uid, { promotion: target, outcome, stage, share, bossHp: seed?.bossHp, timeLeft: seed?.timeLeft }, pending.current.id);
            setLatest({ promotion: target, outcome, stage });
            pending.current = null;
            setOutcome('');
            setShare(false);
            setMessage('Tentative enregistrée.');
        } catch (error) {
            setMessage(error?.message === 'Choisis une promotion, un résultat et une étape valide.'
                ? error.message : 'Impossible d’enregistrer la tentative. Réessaie dans un instant.');
        } finally {
            setSaving(false);
        }
    };
    const result = latest && attemptAdvice(guides, latest);
    return <section className="lh-panel p-4" aria-label="Tentatives de promotion">
        <h3 className="font-bold text-fg">Mes tentatives de promotion</h3>
        <form className="mt-3 grid gap-3" onSubmit={(event) => void submit(event)}>
            <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">Promotion tentée
                    <select className="lh-input" required value={target} onChange={(event) => setTarget(event.target.value)}><option value="">Choisir</option>
                        {Object.entries(promotionNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                    </select>
                </label>
                <label className="grid gap-1 text-sm">Mon étape lors de l’essai
                    <input className="lh-input" required type="number" min="1" max="9999" value={stage} onChange={(event) => setStage(event.target.value)} />
                </label>
            </div>
            <fieldset disabled={saving}><legend className="text-sm">Résultat</legend><div className="mt-2 flex flex-wrap gap-2">
                {Object.entries(attemptLabels).map(([id, name]) => <button key={id} type="button" className="lh-filter min-h-11" aria-pressed={outcome === id} onClick={() => setOutcome(id)}>{name}</button>)}
            </div></fieldset>
            <button type="button" className="lh-filter justify-self-start" onClick={onCapture}>Lire une capture du résultat</button>
            {seed && (seed.bossHp || seed.timeLeft) && <p className="text-xs text-muted">{[seed.bossHp && `PV du boss : ${seed.bossHp}`, seed.timeLeft && `Temps restant : ${seed.timeLeft}`].filter(Boolean).join(' · ')}</p>}
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={share} disabled={saving} onChange={(event) => setShare(event.target.checked)} />
                Ajouter ce résultat aux statistiques de la guilde. Le total est classé par promotion et par tranche de 25 étapes, sans pseudo. Une fois ajouté au total, il n’en est plus retiré.
            </label>
            <button disabled={saving || !outcome || !target} className="lh-primary justify-self-start">{saving ? 'Enregistrement…' : 'Enregistrer la tentative'}</button>
        </form>
        {message && <p role="status" className="mt-3 text-sm text-accent-ink">{message}</p>}
        {result && <aside className="mt-3 rounded-xl bg-accent-wash p-3 text-sm">
            <h4 className="font-bold">À tester ensuite</h4><p>{result.text}</p><GuideText guide={result.guide} />
            {result.question && <button className="lh-filter mt-2" onClick={() => onAsk(seed?.bossHp ? `${result.question} Il restait ${seed.bossHp} au boss.` : result.question)}>En parler au coach</button>}
        </aside>}
        {attempts.length > 0 && <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold">Mes derniers essais</summary>
            <ul className="mt-2 grid gap-2 text-sm">{attempts.map((item) => <li key={item.id}>
                {promotionNames[item.promotion]} · étape {item.stage} · {attemptLabels[item.outcome]}{item.bossHp ? ` · ${item.bossHp} au boss` : ''}{item.shared ? ' · compté pour la guilde' : ''}
            </li>)}</ul>
        </details>}
    </section>;
}

export function GuildPromotionStats({ db, appId, milestone, admin = false }) {
    const [rows, setRows] = useState(null);
    const [error, setError] = useState(false);
    const key = promotionKey(milestone?.nextPromotion);
    useEffect(() => {
        if (!admin && !key) return undefined;
        const collection = promotionBandsRef(db, appId);
        const source = admin ? collection : query(collection, where('total', '>=', 3));
        return onSnapshot(source, (snapshot) => {
            setRows(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
            setError(false);
        }, () => setError(true));
    }, [db, appId, admin, key]);
    if (!admin && !key) return null;
    const goal = milestone?.stageTarget ? stageBand(milestone.stageTarget) : null;
    const visible = (rows ?? []).filter((row) => admin || (row.promotion === key && (goal === null || Math.abs(Number(row.band) - goal) <= 25)))
        .sort((a, b) => promotionNames[a.promotion].localeCompare(promotionNames[b.promotion], 'fr') || Number(a.band) - Number(b.band));
    return <section className="lh-panel p-4" aria-label="Résultats de guilde">
        <h3 className="font-bold">Tentatives de LogHorizon</h3>
        {!admin && milestone?.recommendedStage && <p className="mt-1 text-sm">Repère du guide {milestone.recommendedStage}</p>}
        <p className="mt-1 text-xs text-muted">Tentatives déclarées volontairement, regroupées par promotion et par tranche de 25 étapes.</p>
        {error ? <p className="mt-2 text-sm text-muted">Résultats momentanément indisponibles.</p>
            : rows === null ? <p role="status" className="mt-2 text-sm text-muted">Chargement…</p>
            : visible.length === 0 ? <p className="mt-2 text-sm text-muted">{admin ? 'Aucune tentative partagée.' : 'Il faut au moins trois tentatives dans une tranche pour afficher ses résultats.'}</p>
            : <ul className="mt-3 grid gap-2 text-sm">
                {visible.map(({ id, promotion, band, total, won, died, timed }) => <li key={id} className="rounded-lg bg-slate-950 p-3">
                    <strong>{promotionNames[promotion]} · étapes {Math.max(1, Number(band))} à {Number(band) + 24}</strong>
                    <p className="mt-1">{won} réussies sur {total} · {died} morts · {timed} temps écoulés</p>
                </li>)}
            </ul>}
    </section>;
}
