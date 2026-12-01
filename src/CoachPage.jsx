import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { initializeApp } from 'firebase/app';
import { deleteUser, getAuth, getIdTokenResult, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
    collection, deleteDoc, doc, getFirestore, limit, onSnapshot, orderBy, query,
    serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { BookOpen, Bot, ChevronDown, CircleHelp, ImagePlus, LockKeyhole, Plus, Save, ShieldCheck, Trash2, UserRound, X } from 'lucide-react';
import { compareGuideSources, DISCORD_SOURCES, GUIDE_PUBLICATIONS, guideSource, matchesPromotion, normalizeGuideText, withSystemGuides } from './data/coachGuides.js';
import { systemGuides } from './data/coachSystemGuides.js';
import { buildGuideReply, coachHistoryAnswerLimit, coachHistoryLimit, coachInventoryLimits, coachQuestionLimit, selectCoachContext } from './data/coachConversation.js';
import { coachReportsRef } from './data/coachFeedback.js';
import { inventoryFields, profileLabels } from './data/profileCapture.js';
import { playerProgressRef, progressFields, sharedProgressRef, updatePlayerProgress } from './data/progressSharing.js';
import ProfileCapture from './components/ProfileCapture.jsx';
import CaptureDiagnosis from './components/CaptureDiagnosis.jsx';
import { GuildPromotionStats, PriorityPlan, PromotionAttempts } from './components/PromotionProgress.jsx';
import { captureObservation, captureQuestion } from './data/coachCapture.js';
import { attemptsRef, deletePromotionAttempts } from './data/promotionAttempts.js';
import { getPromotionPlan } from './data/promotionProgress.js';

// App.jsx n’est pas forcément exécuté avant ce module : initialise/récupère
// la même instance Firebase sans déclencher app/no-app au chargement.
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
const auth = getAuth(app);
const db = getFirestore(app);
const appId = 'archives-vd-loghorizon';
const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();
const coachEndpoint = import.meta.env.VITE_DISCORD_AUTH_URL
    ? `${import.meta.env.VITE_DISCORD_AUTH_URL.replace(/\/+$/, '')}/coach`
    : '';
const categories = ['Promotions / étapes', 'Progression', 'Diamants', 'Émeraudes', 'Équipement', 'Compétences', 'Esprits', 'Âmes', 'Armes', 'Compagnons', 'Donjons', 'Événements'];
const serverOptions = DISCORD_SOURCES.map(({ name }) => name);

const blankProgress = Object.fromEntries(progressFields.map((field) => [field, '']));
const starterQuestions = ['Quelle est ma prochaine promotion ?', 'Quoi améliorer en premier ?', 'Où dépenser mes diamants ?'];
function followUpQuestions(turn) {
    const text = normalizeGuideText(turn.answer);
    if (/\bterra\b/u.test(text)) return ['Et si j’ai déjà Terra ?', 'Quoi faire avant de dépenser ?'];
    if (turn.sources.some((guide) => guide?.nextPromotion)) return ['Et si je meurs avant la fin ?', 'Et si le temps s’écoule ?'];
    if (turn.sources.length) return ['Quel seul changement tester ?', 'Qu’est-ce qui changerait ce conseil ?'];
    return [];
}

function SourceBadge({ type, publication }) {
    const labels = { official: 'Officiel du jeu', community: 'Guide communautaire', opinion: 'Avis individuel' };
    const styles = {
        official: 'border-accent-ink/30 bg-accent-wash text-accent-ink',
        community: 'border-accent-ink/30 bg-accent-wash text-accent-ink',
        opinion: 'border-amber-400/30 bg-amber-400/10 text-warn-ink',
    };
    const label = publication && type === 'official' ? 'Source officielle' : labels[type] || labels.opinion;
    return <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${styles[type] || styles.opinion}`}>{label}</span>;
}

function AdviceCard({ guide, conflicts, stage }) {
    const source = guideSource(guide);
    const stageText = String(stage ?? '').trim();
    const distance = /^\d+$/.test(stageText) && guide.stageTarget ? guide.stageTarget - Number(stageText) : null;
    const [staleBefore] = useState(() => Date.now() - 180 * 86400000);
    const stale = guide.date && Date.parse(guide.date) < staleBefore;
    return <article className="rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-sm text-fg">
        <div className="flex flex-wrap items-center gap-2">
            <SourceBadge type={source?.type || guide.sourceType} publication={Boolean(guide.publicationId)} />
            {source && <span className={source.comparison ? 'text-xs text-warn-ink' : 'text-xs text-accent-ink'}>{source.label}</span>}
        </div>
        <h3 className="mt-2 font-bold text-fg">{guide.title}</h3>
        <p className="mt-2 whitespace-pre-wrap">{guide.advice}</p>
        {guide.nextPromotion && <p className="mt-2">Prochaine promotion · {guide.nextPromotion}</p>}
        {guide.recommendedStage && <p>Étape conseillée · {guide.recommendedStage}</p>}
        {distance !== null && !source?.comparison && <p>{distance > 0 ? `Il te reste ${distance} étapes avant l’étape conseillée.` : 'Tu as atteint l’étape conseillée.'}</p>}
        {guide.conditions && <p>Conditions : {guide.conditions}</p>}
        {guide.prerequisites && <p>Prérequis : {guide.prerequisites}</p>}
        {guide.cost && <p>Coût indiqué : {guide.cost}</p>}
        {guide.onFailure && <p>En cas d’échec : {guide.onFailure}</p>}
        {guide.exceptions && <p className="mt-2 text-muted">{guide.exceptions}</p>}
        {conflicts.get(guide.conflictGroup) > 1 && <p className="mt-2 text-warn-ink">D’autres guides conseillent une approche différente.</p>}
        <p className="mt-3 text-xs text-muted">{[source?.name, guide.channel, guide.author, guide.date || 'Date non renseignée'].filter(Boolean).join(' · ')}</p>
        {guide.role && <p className="text-xs text-muted">Rôle affiché : {guide.role}</p>}
        {guide.reference && <p className="break-words text-xs text-muted">Messages : {guide.reference}</p>}
        {guide.corroboration && <p className="mt-1 break-words text-xs text-muted">{guide.corroboration}</p>}
        {stale && <p className="text-xs text-warn-ink">Source ancienne, à revérifier sur la version actuelle.</p>}
    </article>;
}

function Field({ label, value, onChange, placeholder = '', type = 'text' }) {
    return <label className="grid gap-1.5 text-xs text-muted"><span>{label}</span><input type={type} value={value || ''} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-fg placeholder:text-muted" /></label>;
}

function MissingAnswerReport({ status, onSend }) {
    return <div className="mt-3 border-t border-slate-800 pt-3">
        {status === 'sent'
            ? <p role="status" className="text-sm text-accent-ink">Signalement envoyé. Merci !</p>
            : <>
                <button type="button" disabled={status === 'sending'} onClick={onSend} className="lh-filter min-h-11 disabled:opacity-50">
                    {status === 'sending' ? 'Envoi en cours…' : 'Signaler une réponse manquante'}
                </button>
                <p className="mt-1 text-xs text-muted">L’administrateur recevra cette question.</p>
                {status === 'failed' && <p role="alert" className="mt-1 text-sm text-danger-ink">L’envoi a échoué. Tu peux réessayer.</p>}
            </>}
    </div>;
}

function KnowledgeEditor({ guide, reportQuestion, onSave, onCancel }) {
    const [form, setForm] = useState(() => {
        const defaults = {
            title: '', category: categories[0], advice: '', conditions: '', prerequisites: '', exceptions: '', cost: '',
            sourceType: 'community', server: guide ? guideSource(guide)?.name || serverOptions[0] : serverOptions[0], channel: '', author: '', role: '', date: '', reference: '',
            status: reportQuestion ? 'draft' : 'published', confidence: 'moyenne', reviewedAt: '', conflictGroup: '',
            promotion: '', nextPromotion: '', recommendedStage: '', priority: '', onFailure: '',
        };
        return Object.fromEntries(Object.entries(defaults).map(([field, value]) => [field, guide?.[field] ?? value]));
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
    const submit = async (event) => {
        event.preventDefault();
        if (form.status === 'published' && (!form.channel.trim() || !form.date || !(form.reference.trim() || form.author.trim()))) {
            setError('Pour publier, indique le salon, la date et l’auteur ou la référence du message.');
            return;
        }
        setSaving(true);
        setError('');
        try {
            await onSave({ ...form, title: form.title.trim(), advice: form.advice.trim() });
        } catch {
            setError('Impossible d’enregistrer la fiche. Réessaie dans un instant.');
        } finally {
            setSaving(false);
        }
    };
    return <form onSubmit={submit} className="grid gap-4 rounded-2xl border border-accent-ink/20 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between"><h3 className="font-bold text-fg">{guide ? 'Modifier la fiche' : 'Nouvelle fiche'}</h3><button type="button" aria-label="Fermer" onClick={onCancel} className="rounded-lg p-2 text-muted hover:bg-slate-800"><X size={16} /></button></div>
        {reportQuestion && <aside className="rounded-xl border border-slate-700 p-3 text-sm text-muted">
            <p className="font-semibold text-fg">Question signalée</p>
            <p className="mt-1 whitespace-pre-wrap break-words">{reportQuestion}</p>
        </aside>}
        <div className="grid gap-3 md:grid-cols-2"><Field label="Titre" value={form.title} onChange={(v) => update('title', v)} /><label className="grid gap-1.5 text-xs text-muted">Catégorie<select value={form.category} onChange={(e) => update('category', e.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-fg">{categories.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <label className="grid gap-1.5 text-xs text-muted">Conseil (reprendre fidèlement la source)<textarea required rows={3} value={form.advice} onChange={(e) => update('advice', e.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-fg" /></label>
        <div className="grid gap-3 md:grid-cols-2"><Field label="Conditions de progression" value={form.conditions} onChange={(v) => update('conditions', v)} placeholder="Inconnu si non indiqué" /><Field label="Prérequis" value={form.prerequisites} onChange={(v) => update('prerequisites', v)} /><Field label="Exceptions / nuances" value={form.exceptions} onChange={(v) => update('exceptions', v)} /><Field label="Coût indiqué par la source" value={form.cost} onChange={(v) => update('cost', v)} placeholder="Non précisé" /></div>
        <div className="grid gap-3 md:grid-cols-3"><label className="grid gap-1.5 text-xs text-muted">Nature<select value={form.sourceType} onChange={(e) => update('sourceType', e.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-fg"><option value="official">Officiel du jeu</option><option value="community">Guide communautaire</option><option value="opinion">Avis individuel</option></select></label><label className="grid gap-1.5 text-xs text-muted">Serveur<select value={form.server} onChange={(e) => update('server', e.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-fg">{serverOptions.map((item) => <option key={item}>{item}</option>)}</select></label><Field label="Salon" value={form.channel} onChange={(v) => update('channel', v)} /></div>
        <div className="grid gap-3 md:grid-cols-3"><Field label="Auteur" value={form.author} onChange={(v) => update('author', v)} /><Field label="Rôle Discord observé" value={form.role} onChange={(v) => update('role', v)} placeholder="Rôle important / inconnu" /><Field label="Date du message" type="date" value={form.date} onChange={(v) => update('date', v)} /><Field label="Référence du message" value={form.reference} onChange={(v) => update('reference', v)} placeholder="Identifiant Discord si disponible" /></div>
        <div className="grid gap-3 md:grid-cols-3"><label className="grid gap-1.5 text-xs text-muted">Confiance<select value={form.confidence} onChange={(e) => update('confidence', e.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-fg"><option>faible</option><option>moyenne</option><option>élevée</option></select></label><Field label="Révisée le" type="date" value={form.reviewedAt} onChange={(v) => update('reviewedAt', v)} /><Field label="Groupe de désaccord (facultatif)" value={form.conflictGroup} onChange={(v) => update('conflictGroup', v)} /></div>
        <div className="grid gap-3 md:grid-cols-3">
            <Field label="Promotion actuelle (alias séparés par /)" value={form.promotion} onChange={(v) => update('promotion', v)} />
            <Field label="Promotion suivante" value={form.nextPromotion} onChange={(v) => update('nextPromotion', v)} />
            <Field label="Étape conseillée par la source" value={form.recommendedStage} onChange={(v) => update('recommendedStage', v)} />
            <Field label="Priorité (1 = première)" type="number" value={form.priority} onChange={(v) => update('priority', v)} />
            <Field label="Si la tentative échoue" value={form.onFailure} onChange={(v) => update('onFailure', v)} />
        </div>
        <label className="flex items-center gap-2 text-xs text-fg"><input type="checkbox" checked={form.status === 'published'} onChange={(e) => update('status', e.target.checked ? 'published' : 'draft')} />Publier cette fiche (visible aux joueurs)</label>
        {error && <p role="alert" className="text-sm text-danger-ink">{error}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className="rounded-xl px-4 py-2 text-sm text-muted">Annuler</button><button disabled={saving || !form.title.trim() || !form.advice.trim()} className="inline-flex items-center gap-2 rounded-xl bg-accent-fill px-4 py-2 text-sm font-black text-on-accent disabled:opacity-50"><Save size={15} />{saving ? 'Enregistrement…' : form.status === 'draft' ? 'Enregistrer le brouillon' : 'Enregistrer et publier'}</button></div>
    </form>;
}

export default function CoachPage({ user, isAdmin, onUserChange, discordAuthError, reportQuestion, onBackToReports }) {
    const [section, setSection] = useState(isAdmin && reportQuestion ? 'resources' : 'progress');
    const [progress, setProgress] = useState(blankProgress);
    const [discordClaims, setDiscordClaims] = useState(null);
    const [knowledge, setKnowledge] = useState([]);
    const [filter, setFilter] = useState('Toutes');
    const [sourceFilter, setSourceFilter] = useState('');
    const [guideSearch, setGuideSearch] = useState('');
    const [editing, setEditing] = useState(isAdmin && reportQuestion ? {} : null);
    const editorAnchor = useRef(null);
    const [message, setMessage] = useState('');
    const [question, setQuestion] = useState('');
    const [aiVersion, setAiVersion] = useState(0);
    const aiAvailable = aiVersion > 0;
    const [aiConsent, setAiConsent] = useState(false);
    const [aiUseProgress, setAiUseProgress] = useState(false);
    const [aiUseInventory, setAiUseInventory] = useState(false);
    const [aiBusy, setAiBusy] = useState(false);
    const [aiTurns, setAiTurns] = useState([]);
    const aiRequest = useRef(null);
    const composer = useRef(null);
    const conversation = useRef(null);
    const [draft, setDraft] = useState({});
    const [loadedProfile, setLoadedProfile] = useState(null);
    const [sharing, setSharing] = useState(null);
    const [busy, setBusy] = useState(false);
    const coachCapture = useRef(null);
    const [showCapture, setShowCapture] = useState(false);
    const [captureRevision, setCaptureRevision] = useState(0);
    const [attemptSeed, setAttemptSeed] = useState(null);
    const [attemptHistory, setAttemptHistory] = useState(null);
    const uid = user?.uid;
    const sharingEnabled = sharing?.enabled === true && sharing.uid === uid;
    const sharingNotice = isAdmin ? '' : 'Ton pseudo de jeu, ta progression, tes ressources et ton inventaire seront visibles par l’administrateur.';
    const canShareExistingProfile = !isAdmin && sharing?.enabled === false && sharing.uid === uid &&
        progressFields.some((field) => String(progress[field] ?? '').trim());

    useEffect(() => {
        if (editing && section === 'resources') editorAnchor.current?.focus();
    }, [editing, section]);

    useEffect(() => {
        if (section === 'ask' && conversation.current) conversation.current.scrollTop = conversation.current.scrollHeight;
    }, [section, aiTurns, aiBusy]);

    useEffect(() => {
        setDraft({});
        setLoadedProfile(null);
        if (!uid) { setProgress(blankProgress); return undefined; }
        return onSnapshot(playerProgressRef(db, appId, uid), (snapshot) => {
            setProgress({ ...blankProgress, ...(snapshot.exists() ? snapshot.data() : {}) });
            setLoadedProfile(uid);
        }, () => setMessage('Impossible de charger ton profil. Réessaie en actualisant la page.'));
    }, [uid]);

    useEffect(() => {
        if (!uid || isAdmin) return undefined;
        return onSnapshot(sharedProgressRef(db, appId, uid), { includeMetadataChanges: true }, (snapshot) => {
            if (!snapshot.metadata.hasPendingWrites) setSharing({ uid, enabled: snapshot.exists() });
        }, () => setSharing({ uid, unavailable: true }));
    }, [uid, isAdmin]);

    useEffect(() => {
        if (!user) { setDiscordClaims(null); return; }
        let active = true;
        getIdTokenResult(user).then((result) => { if (active) setDiscordClaims(result.claims); }).catch(() => { if (active) setDiscordClaims(null); });
        return () => { active = false; };
    }, [user]);

    useEffect(() => {
        setAiTurns([]);
        setAiConsent(false);
        setAiUseProgress(false);
        setAiUseInventory(false);
        setShowCapture(false);
        setCaptureRevision((revision) => revision + 1);
        setAttemptSeed(null);
        setAiBusy(false);
        setQuestion('');
        return () => aiRequest.current?.abort();
    }, [uid]);

    useEffect(() => {
        if (section !== 'ask' || !coachEndpoint) return undefined;
        const controller = new AbortController();
        fetch(coachEndpoint, { signal: controller.signal })
            .then((response) => response.ok ? response.json() : null)
            .then((config) => setAiVersion(config?.available === true ? Number(config.conversation) || 1 : 0))
            .catch(() => { if (!controller.signal.aborted) setAiVersion(0); });
        return () => controller.abort();
    }, [section]);

    useEffect(() => {
        if (!isAdmin && !(discordClaims?.discordMember && Date.now() < discordClaims.discordVerifiedUntil)) { setKnowledge([]); return undefined; }
        const guides = collection(db, 'artifacts', appId, 'public', 'data', 'coachGuides');
        const guidesQuery = isAdmin ? query(guides, orderBy('updatedAt', 'desc')) : query(guides, where('status', '==', 'published'));
        return onSnapshot(guidesQuery, (snapshot) => {
            setKnowledge(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
        }, (error) => console.error('Guides indisponibles:', error));
    }, [isAdmin, discordClaims]);

    const allGuides = useMemo(() => withSystemGuides(knowledge, systemGuides), [knowledge]);
    const visibleKnowledge = useMemo(() => {
        const terms = normalizeGuideText(guideSearch).split(/\s+/u).filter(Boolean);
        return allGuides.filter((item) => {
            if ((!isAdmin && item.status !== 'published') || (filter !== 'Toutes' && item.category !== filter) ||
                (sourceFilter && guideSource(item)?.id !== sourceFilter)) return false;
            const text = normalizeGuideText([item.title, item.category, item.promotion, item.nextPromotion, item.tags, item.advice].join(' '));
            return terms.every((term) => text.includes(term));
        }).sort(compareGuideSources);
    }, [allGuides, isAdmin, filter, sourceFilter, guideSearch]);
    const progressionGuides = allGuides.filter((guide) => guide.status === 'published' && matchesPromotion(guide, progress.promotion))
        .sort((a, b) => compareGuideSources(a, b) || (Number(a.priority) || Infinity) - (Number(b.priority) || Infinity));
    const conflicts = useMemo(() => {
        const groups = new Map();
        knowledge.filter((item) => item.status === 'published' && item.conflictGroup).forEach((item) => groups.set(item.conflictGroup, (groups.get(item.conflictGroup) || 0) + 1));
        return groups;
    }, [knowledge]);
    const isVerifiedMember = isAdmin || Boolean(discordClaims?.discordMember && Date.now() < discordClaims.discordVerifiedUntil);
    useEffect(() => {
        if (!uid || !isVerifiedMember) return undefined;
        return onSnapshot(query(attemptsRef(db, appId, uid), orderBy('createdAt', 'desc'), limit(30)), (snapshot) => {
            setAttemptHistory({ uid, items: snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })) });
        }, () => setAttemptHistory({ uid, items: [], failed: true }));
    }, [isVerifiedMember, uid]);
    const attempts = attemptHistory?.uid === uid ? attemptHistory?.items ?? [] : [];
    const plan = getPromotionPlan(allGuides, progress, attempts);

    const login = async () => {
        if (!ADMIN_EMAIL) { setMessage('Compte administrateur non configuré.'); return; }
        const provider = new GoogleAuthProvider();
        try {
            const result = await signInWithPopup(auth, provider);
            if (result.user.email?.toLowerCase() !== ADMIN_EMAIL || !result.user.emailVerified) { await signOut(auth); setMessage('Google est réservé au compte administrateur.'); return; }
            onUserChange?.(result.user);
        } catch { setMessage('Connexion Google impossible. Réessaie.'); }
    };
    const loginDiscord = () => {
        const base = import.meta.env.VITE_DISCORD_AUTH_URL;
        if (!base) { setMessage('La connexion Discord est indisponible pour le moment.'); return; }
        const url = new URL(`${base.replace(/\/$/, '')}/login`);
        url.searchParams.set('return_origin', window.location.origin);
        window.location.assign(url.href);
    };
    const deleteAccount = async () => {
        if (!window.confirm('Supprimer définitivement ta progression et ton compte de connexion ?')) return;
        try {
            await deletePromotionAttempts(db, appId, uid);
            const batch = writeBatch(db);
            batch.delete(playerProgressRef(db, appId, uid));
            batch.delete(sharedProgressRef(db, appId, uid));
            await batch.commit();
            await deleteUser(auth.currentUser);
            setMessage('Compte et progression supprimés.');
        } catch { setMessage('Suppression impossible ici. Contacte l’administrateur pour terminer la demande.'); }
    };
    const persistProgress = async (changes) => {
        if (!uid || loadedProfile !== uid || !isVerifiedMember || busy) return false;
        if (['stage', 'diamonds', 'emeralds'].some((key) => changes[key] && (!/^\d+$/.test(changes[key]) || !Number.isSafeInteger(Number(changes[key]))))) {
            setMessage('Étape, diamants et émeraudes doivent être des nombres entiers positifs ou nuls.');
            return false;
        }
        setBusy(true); setMessage('');
        try {
            const shared = await updatePlayerProgress(db, appId, uid, changes, { shareOnSave: !isAdmin });
            setDraft((previous) => Object.fromEntries(Object.entries(previous).filter(([key]) => !(key in changes))));
            setMessage(shared ? 'Progression enregistrée et partagée avec l’administrateur.' : 'Progression enregistrée dans ton espace privé.');
            return true;
        } catch {
            setMessage('Impossible d’enregistrer ta progression. Réessaie dans un instant.');
            return false;
        } finally {
            setBusy(false);
        }
    };
    const stopSharing = async () => {
        if (!uid || busy) return;
        setBusy(true);
        setMessage('');
        try {
            await deleteDoc(sharedProgressRef(db, appId, uid));
            setMessage('Partage arrêté. Ta progression reste dans ton espace privé.');
        } catch {
            setMessage('Impossible de modifier le partage. Réessaie dans un instant.');
        } finally {
            setBusy(false);
        }
    };
    const saveGuide = async (data) => {
        if (!isAdmin) throw new Error('Compte administrateur requis.');
        const guides = collection(db, 'artifacts', appId, 'public', 'data', 'coachGuides');
        const source = guideSource(data);
        if (!source) throw new Error('Choisis un serveur Discord.');
        const stage = String(data.recommendedStage ?? '').trim();
        const stageChanged = stage !== String(editing.recommendedStage ?? '').trim();
        const stageNumber = stage.match(/^(?:(?:vers|environ|étape)\s+)?(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)$/iu)?.[1];
        const target = stageNumber ? Number(stageNumber.replace(/\s/gu, '')) : null;
        const fields = {
            ...data, serverId: source.id, updatedAt: serverTimestamp(),
            ...(stageChanged ? { stageTarget: Number.isSafeInteger(target) && target > 0 ? target : null } : {}),
        };
        if (editing.id) {
            await updateDoc(doc(guides, editing.id), fields);
        } else {
            await setDoc(doc(guides), { ...fields, createdBy: user?.email || '', createdAt: serverTimestamp() });
        }
        setEditing(null);
        setMessage(data.status === 'draft' ? 'Brouillon enregistré.' : 'Fiche publiée.');
    };
    const removeGuide = async (guide) => {
        if (!isAdmin || !window.confirm(`Supprimer « ${guide.title} » ?`)) return;
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'coachGuides', guide.id));
    };

    const importGuides = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || !isAdmin) return;
        setBusy(true);
        try {
            if (file.size > 250000) throw new Error('Le fichier est trop volumineux.');
            const entries = JSON.parse(await file.text());
            if (!Array.isArray(entries) || entries.length < 1 || entries.length > 100 ||
                entries.some((entry) => !entry || !/^[a-z0-9-]{1,80}$/.test(entry.id) ||
                    guideSource(entry)?.name !== entry.server || !serverOptions.includes(entry.server) || !categories.includes(entry.category) ||
                    !['community', 'opinion'].includes(entry.sourceType) ||
                    ![entry.title, entry.advice, entry.channel, entry.reference].every((value) => typeof value === 'string' && value.trim())) ||
                new Set(entries.map(({ id }) => id)).size !== entries.length) {
                throw new Error('Le fichier ne contient pas un lot valide de fiches Discord.');
            }
            const batch = writeBatch(db);
            const guides = collection(db, 'artifacts', appId, 'public', 'data', 'coachGuides');
            for (const { id, ...guide } of entries) {
                batch.set(doc(guides, id), { ...guide, serverId: guideSource(guide).id, status: 'published', updatedAt: serverTimestamp() });
            }
            await batch.commit();
            setMessage(`${entries.length} fiches Discord publiées.`);
        } catch (error) {
            setMessage(`Import impossible : ${error.message}`);
        } finally {
            setBusy(false);
        }
    };

    const askCoach = async (value, { capture, approved } = {}) => {
        const currentQuestion = capture ? captureQuestion(capture.kind, capture.values, value) : value.trim();
        if (!currentQuestion || aiRequest.current) return;
        const toContext = ({ question: asked, answer, sources }) => ({
            question: asked,
            answer: answer.slice(0, coachHistoryAnswerLimit),
            sourceIds: sources.map((guide) => guide?.id ?? null),
        });
        const recentTurns = aiTurns.slice(-coachHistoryLimit);
        const history = recentTurns.map(toContext);
        const sharedHistory = recentTurns.filter((turn) => turn.usedAi && !turn.sharedCapture &&
            (aiUseProgress || !turn.sharedProgress) && (aiUseInventory || !turn.sharedInventory)).map(toContext);
        const useAi = aiAvailable && aiConsent && (!capture || approved);
        const localProfile = capture?.kind === 'equipment' ? { ...progress, ...capture.values } : progress;
        const lookupQuestion = capture?.kind === 'equipment' && !value.trim() ? starterQuestions[1] : currentQuestion;
        const hits = selectCoachContext(allGuides, lookupQuestion, history, localProfile);
        const saveReply = (reply) => {
            const reportId = reply.missingAnswer && !capture ? doc(coachReportsRef(db, appId)).id : null;
            setAiTurns((turns) => [...turns, { question: currentQuestion, ...reply, reportId }]);
            setQuestion('');
        };
        const replyFromGuide = () => {
            const reply = buildGuideReply(lookupQuestion, hits, localProfile);
            const observation = capture && captureObservation(capture.kind, capture.values);
            saveReply(observation ? { ...reply, answer: [observation, reply.sources.length ? reply.answer : ''].filter(Boolean).join('\n\n'), missingAnswer: false } : reply);
        };
        setMessage('');
        const serverProfile = capture?.kind === 'equipment' && approved ? capture.values : aiUseProgress ? progress : {};
        const serverHits = useAi && selectCoachContext(allGuides, lookupQuestion, sharedHistory, serverProfile);
        if (!serverHits || !serverHits.length || (aiVersion < 3 && serverHits[0]?.publicationId)) {
            replyFromGuide();
            composer.current?.focus();
            return;
        }

        const controller = new AbortController();
        const shareInventory = aiUseInventory && aiVersion >= 4;
        const inventory = shareInventory ? Object.fromEntries(Object.entries(coachInventoryLimits).flatMap(([field, limit]) => {
            const value = String(progress[field] ?? '').trim().slice(0, limit);
            return value ? [[field, value]] : [];
        })) : undefined;
        aiRequest.current = controller;
        setQuestion(currentQuestion);
        setAiBusy(true);
        try {
            const token = await user.getIdToken();
            const response = await fetch(coachEndpoint, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                    consent: true,
                    question: currentQuestion,
                    ...(aiVersion >= 2 ? { history: sharedHistory } : { previousQuestion: sharedHistory.at(-1)?.question }),
                    ...(Object.keys(serverProfile).length ? { promotion: serverProfile.promotion, stage: String(serverProfile.stage ?? '') } : {}),
                    ...(shareInventory ? { inventory } : {}),
                }),
            });
            if (!response.ok) throw new Error('Coach indisponible');
            const result = await response.json();
            if (controller.signal.aborted) return;
            const sources = (result.sourceIds ?? []).map((id) => allGuides.find((guide) => guide.status === 'published' && guide.id === id));
            const hasSource = [...(result.answer?.matchAll(/\[(\d+)\]/g) ?? [])].some((match) => sources[Number(match[1]) - 1]);
            const asksForDetail = aiVersion >= 3 && !sources.length && /^[^\n?]{8,240}\?$/u.test(result.answer);
            if (!result.answer || (!hasSource && !asksForDetail)) {
                replyFromGuide();
                return;
            }
            saveReply({ answer: result.answer, sources, usedAi: true, sharedProgress: aiUseProgress, sharedInventory: shareInventory, sharedCapture: Boolean(capture) });
        } catch {
            if (!controller.signal.aborted) replyFromGuide();
        } finally {
            if (aiRequest.current === controller) {
                aiRequest.current = null;
                setAiBusy(false);
                composer.current?.focus();
            }
        }
    };

    const dismissCapture = () => { setShowCapture(false); setCaptureRevision((revision) => revision + 1); };

    const reportMissingAnswer = async ({ reportId, question: asked, reportStatus }) => {
        if (!reportId || reportStatus === 'sending' || reportStatus === 'sent' || !isVerifiedMember) return;
        const updateStatus = (status) => setAiTurns((turns) => turns.map((turn) =>
            turn.reportId === reportId && turn.reportStatus !== 'sent' ? { ...turn, reportStatus: status } : turn));
        updateStatus('sending');
        try {
            await setDoc(doc(coachReportsRef(db, appId), reportId), { question: asked, createdAt: serverTimestamp() });
            updateStatus('sent');
        } catch {
            updateStatus('failed');
        }
    };

    const tabs = [
        ['progress', 'Ma progression', UserRound], ['next', 'Prochaine promotion', ShieldCheck], ['resources', 'Ressources & guides', BookOpen], ['ask', 'Demander au coach', Bot],
    ];

    if (!user) return <div className="mx-auto max-w-xl px-4 py-16 text-center"><div className="rounded-3xl border border-accent-ink/20 bg-slate-900/70 p-8"><LockKeyhole className="mx-auto mb-4 text-accent-ink" size={30} /><h1 className="text-2xl font-black text-fg">Coach réservé aux membres LogHorizon</h1><p className="my-3 text-sm leading-6 text-muted">Discord vérifie ton rôle « Membre » dans LogHorizon. Seuls ton identifiant, ton pseudo et ton avatar Discord sont utilisés ; aucun message ni adresse e-mail Discord n’est demandé.</p><div className="grid gap-3"><button onClick={loginDiscord} disabled={!import.meta.env.VITE_DISCORD_AUTH_URL} className="rounded-xl bg-accent-fill px-5 py-3 text-sm font-black text-on-accent disabled:opacity-40">Continuer avec Discord</button><button onClick={login} className="rounded-xl border border-slate-700 px-5 py-3 text-sm font-bold text-fg">Google · administration seulement</button></div>{!import.meta.env.VITE_DISCORD_AUTH_URL && <p className="mt-3 text-xs text-warn-ink">La connexion Discord est indisponible pour le moment.</p>}{discordAuthError && <p role="alert" className="mt-3 text-sm text-rose-ink">{discordAuthError}</p>}{message && <p role="alert" className="mt-3 text-sm text-rose-ink">{message}</p>}<p className="mt-5 text-xs text-muted">La session de membre expire après 7 jours. Tu peux supprimer ton profil depuis le coach.</p></div></div>;

    if (!isVerifiedMember) return <div className="mx-auto max-w-xl px-4 py-16 text-center"><div className="rounded-3xl border border-amber-400/20 bg-slate-900/70 p-8"><LockKeyhole className="mx-auto mb-4 text-warn-ink" size={30} /><h1 className="text-2xl font-black text-fg">Vérification Discord requise</h1><p className="my-3 text-sm leading-6 text-muted">Le rôle « Membre » doit être vérifié sur LogHorizon. La vérification expire après 7 jours.</p><button onClick={loginDiscord} className="rounded-xl bg-accent-fill px-4 py-2 text-sm font-bold text-on-accent">Vérifier avec Discord</button><button onClick={() => signOut(auth)} className="ml-3 text-xs text-muted">Déconnexion</button>{sharingEnabled && <button type="button" disabled={busy} onClick={stopSharing} className="lh-filter mt-4">Arrêter le partage</button>}{message && <p role="status" className="mt-3 text-sm text-fg">{message}</p>}<button type="button" onClick={deleteAccount} className="mt-4 block w-full text-xs text-rose-ink">Supprimer mon compte et ma progression</button></div></div>;

    return <div className="lh-coach lh-page">
        <header className="lh-page-heading mb-6">
            <h1>Coach de progression</h1>
            <div className="flex items-center gap-2">{discordClaims?.discordAvatar && <img src={discordClaims.discordAvatar} alt="Avatar Discord" className="h-9 w-9 rounded-full" />}<span className="max-w-44 truncate text-xs text-muted">{isAdmin ? user.email : discordClaims?.discordName}</span><button onClick={() => signOut(auth)} className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-fg">Déconnexion</button></div>
        </header>
        <nav aria-label="Sections du coach" className="lh-subnav mb-6">{tabs.map(([id, label, Icon]) => <button key={id} aria-current={section === id ? 'page' : undefined} onClick={() => { setSection(id); setMessage(''); }}>{createElement(Icon, { size: 17, 'aria-hidden': true })}{label}</button>)}</nav>
        {message && <div role="status" className="mb-5 whitespace-pre-line rounded-xl border border-accent-ink/20 bg-accent-wash p-4 text-sm text-accent-ink">{message}</div>}

        {(section === 'progress' || section === 'next') && <div className={section === 'progress' ? 'lh-coach-board' : 'mx-auto max-w-3xl'}>
            {section === 'progress' && <section key={uid} className="lh-panel lh-coach-panel grid gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2>Ta progression</h2>
                    {progress.gameName && <p className="break-all text-sm text-accent-ink">{progress.gameName}</p>}
                </div>
                <dl className="lh-profile-stats">
                    {['promotion', 'stage', 'diamonds', 'emeralds'].map((key) => <div key={key}>
                        <dt>{profileLabels[key]}</dt>
                        <dd>{progress[key] ? key !== 'promotion' && /^\d+$/.test(progress[key]) ? Number(progress[key]).toLocaleString('fr-FR') : progress[key] : '—'}</dd>
                    </div>)}
                </dl>
                {loadedProfile === uid ? <ProfileCapture progress={progress} saving={busy} onApply={persistProgress} sharingNotice={sharingNotice} /> : <p role="status" className="text-sm text-fg">Chargement de ton profil…</p>}
                {inventoryFields.some((key) => progress[key]) && <dl className="profile-inventory">
                    {inventoryFields.filter((key) => progress[key]).map((key) => <div key={key}>
                        <dt className="text-sm font-semibold text-fg">{profileLabels[key]}</dt>
                        <dd className="mt-1 whitespace-pre-line break-words text-sm text-fg">{progress[key]}</dd>
                    </div>)}
                </dl>}
                <details className="rounded-xl border border-slate-700 bg-slate-950/40 p-4">
                    <summary className="cursor-pointer py-2 text-sm font-bold text-fg">Modifier ma progression à la main</summary>
                    <form className="mt-3 grid gap-3" onSubmit={(event) => { event.preventDefault(); void persistProgress(draft); }}>
                        <fieldset disabled={busy || loadedProfile !== uid} className="grid gap-3 sm:grid-cols-2">
                            {['gameName', 'promotion', 'stage', 'diamonds', 'emeralds'].map((key) => <Field key={key} label={profileLabels[key]} value={draft[key] ?? progress[key]} type={['stage', 'diamonds', 'emeralds'].includes(key) ? 'number' : 'text'} onChange={(value) => setDraft((previous) => ({ ...previous, [key]: value }))} />)}
                            {inventoryFields.map((key) => <label key={key} className="grid gap-1.5 text-sm text-fg">
                                {profileLabels[key]}
                                <textarea rows={3} value={draft[key] ?? progress[key] ?? ''} onChange={(event) => setDraft((previous) => ({ ...previous, [key]: event.target.value }))}
                                    className="resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-fg" />
                            </label>)}
                        </fieldset>
                        {sharingNotice && <p id="manual-sharing-notice" className="text-sm text-muted">{sharingNotice}</p>}
                        <button disabled={busy || loadedProfile !== uid || (!Object.keys(draft).length && !canShareExistingProfile)}
                            className="lh-primary justify-self-start" aria-describedby={sharingNotice ? 'manual-sharing-notice' : undefined}>
                            <Save size={15} />{isAdmin ? 'Enregistrer les modifications' : 'Enregistrer et partager avec l’admin'}
                        </button>
                    </form>
                </details>
                {!isAdmin && <section className="rounded-xl border border-slate-800 bg-slate-950/40 p-4" aria-labelledby="share-progress">
                    <h3 id="share-progress" className="flex items-center gap-2 font-semibold text-fg"><LockKeyhole size={16} /> Partage avec l’administration</h3>
                    {sharing?.uid === uid && sharing.unavailable ? <p className="mt-2 text-sm text-muted">Impossible de vérifier qui peut voir ton profil. Réessaie en actualisant la page.</p>
                        : sharing?.uid !== uid ? <p role="status" className="mt-2 text-sm text-muted">Vérification du partage…</p>
                        : <div className="mt-3 flex flex-wrap items-center gap-3">
                            <span className="text-sm font-semibold text-fg">{sharingEnabled ? 'Partage activé' : 'Profil visible par toi seul'}</span>
                            {sharingEnabled && <button type="button" disabled={busy} className="lh-filter disabled:opacity-50"
                                onClick={stopSharing}>Arrêter le partage</button>}
                        </div>}
                </section>}
                {!isAdmin && <button type="button" onClick={deleteAccount} className="min-h-11 justify-self-start text-xs text-rose-ink">Supprimer mon compte et ma progression</button>}
            </section>}
            <aside className="lh-panel lh-coach-panel">
                <div className="mb-4 flex items-center gap-3"><ShieldCheck className="text-accent-ink" /><h2>{section === 'progress' ? 'Tes trois priorités' : 'Étapes conseillées'}</h2></div>
                <div className="grid gap-3">
                    {section === 'progress' ? <PriorityPlan plan={plan} guides={allGuides} profile={progress} />
                        : progressionGuides.map((guide) => <AdviceCard key={guide.id} guide={guide} conflicts={conflicts} stage={progress.stage} />)}
                    {section === 'next' && !progressionGuides.length && <p className="text-sm text-fg"><CircleHelp size={15} className="mb-2 text-accent-ink" />Ajoute ta promotion ou pose une question au coach.</p>}
                    {section === 'next' && <>
                        <GuildPromotionStats db={db} appId={appId} milestone={plan.milestone} />
                        {loadedProfile === uid ? <PromotionAttempts key={attemptSeed?.id ?? plan.milestone?.id ?? uid}
                            db={db} appId={appId} uid={uid} attempts={attempts} guides={allGuides} profile={progress}
                            milestone={plan.milestone} seed={attemptSeed?.values}
                            onCapture={() => { setSection('ask'); setShowCapture(true); requestAnimationFrame(() => composer.current?.focus()); }}
                            onAsk={(prompt) => { setQuestion(prompt); setSection('ask'); }} /> : <p role="status">Chargement de ton profil…</p>}
                        {attemptHistory?.uid === uid && attemptHistory?.failed && <p className="text-sm text-muted">Ton historique de tentatives est momentanément indisponible.</p>}
                    </>}
                </div>
                {section === 'progress'
                    ? <button onClick={() => setSection('next')} className="lh-filter mt-4">Voir la promotion et noter un essai <ChevronDown size={14} className="-rotate-90" /></button>
                    : <button onClick={() => { setSection('resources'); setFilter('Promotions / étapes'); setSourceFilter(''); setGuideSearch(''); }} className="lh-filter mt-4">Voir les fiches de promotion <ChevronDown size={14} className="-rotate-90" /></button>}
            </aside>
        </div>}

        {section === 'resources' && <div>
            <div className="mb-4 grid max-w-2xl gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs text-fg">
                    Rechercher un guide
                    <input type="search" value={guideSearch} onChange={(event) => setGuideSearch(event.target.value)} placeholder="Ex. orbe noire" className="lh-input" />
                </label>
                <label className="grid gap-1 text-xs text-fg">
                    Source
                    <select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-fg">
                        <option value="">Toutes les sources</option>
                        <optgroup label="Discord">{DISCORD_SOURCES.map((source) => <option key={source.id} value={source.id}>{source.label}</option>)}</optgroup>
                        <optgroup label="Publications">{GUIDE_PUBLICATIONS.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}</optgroup>
                    </select>
                </label>
            </div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black text-fg">Guides du jeu</h2><p className="mt-1 text-xs text-muted">{visibleKnowledge.length} {visibleKnowledge.length === 1 ? 'guide' : 'guides'}{isAdmin ? ' · brouillons compris' : ''}</p></div>{isAdmin && <button onClick={() => setEditing({})} className="inline-flex items-center gap-2 rounded-xl bg-accent-fill px-4 py-2.5 text-xs font-black text-fg"><Plus size={15} />Ajouter une fiche</button>}</div>
            <div className="mb-5 flex gap-2 overflow-x-auto pb-1"><button onClick={() => setFilter('Toutes')} className={`shrink-0 rounded-full px-3 py-1.5 text-xs ${filter === 'Toutes' ? 'bg-accent-wash text-accent-ink' : 'bg-slate-900 text-muted'}`}>Toutes</button>{categories.map((category) => <button key={category} onClick={() => setFilter(category)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs ${filter === category ? 'bg-accent-wash text-accent-ink' : 'bg-slate-900 text-muted'}`}>{category}</button>)}</div>
            {isAdmin && reportQuestion && <button type="button" className="lh-filter mb-4" onClick={onBackToReports}>Retour aux signalements</button>}
            {isAdmin && editing && <div className="mb-5" ref={editorAnchor} tabIndex={-1}><KnowledgeEditor key={editing.id || 'new'}
                guide={editing.id ? editing : null} reportQuestion={editing.id ? '' : reportQuestion}
                onSave={saveGuide} onCancel={() => setEditing(null)} /></div>}
            {isAdmin && <label className="mb-4 inline-block cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-xs text-fg">Importer les fiches Discord (JSON)<input type="file" accept=".json,application/json" onChange={importGuides} disabled={busy} className="sr-only" /></label>}
            {visibleKnowledge.length ? <div className="grid gap-4 md:grid-cols-2">{visibleKnowledge.map((guide) => <div key={guide.id}>
                <AdviceCard guide={guide} conflicts={conflicts} stage={progress.stage} />
                {isAdmin && !guide.publicationId && <div className="flex justify-between px-2 py-2 text-xs text-muted">
                    <span>{guide.status === 'draft' ? 'Brouillon' : 'Publié'}</span>
                    <div className="flex flex-wrap gap-3">
                        <button type="button" onClick={() => setEditing(guide)} className="font-semibold text-accent-ink">Modifier</button>
                        <button type="button" onClick={() => removeGuide(guide)} className="inline-flex items-center gap-1 text-rose-ink"><Trash2 size={12} />Supprimer</button>
                    </div>
                </div>}
            </div>)}</div> : <p className="rounded-xl border border-slate-800 p-5 text-sm text-fg">Aucun guide ne correspond. Essaie un autre mot ou change de filtre.</p>}
        </div>}

        {section === 'ask' && <div className="mx-auto grid max-w-4xl gap-4">
            <section className="lh-panel lh-chat" onPaste={(event) => {
                if (coachCapture.current?.paste(event)) setShowCapture(true);
            }}>
                <header className="lh-chat-heading">
                    <span className="lh-chat-mark"><Bot aria-hidden="true" size={23} /></span>
                    <div className="min-w-0">
                        <h2 className="text-xl font-bold text-fg">Demander au coach</h2>
                        <p className="mt-1 text-sm text-muted">Dis-moi ce que tu as déjà ou ce qui te bloque.</p>
                    </div>
                    {progress.promotion && <p className="lh-chat-rank">{progress.promotion}{progress.stage ? ` · Étape ${progress.stage}` : ''}</p>}
                </header>
                <div className="lh-chat-body">
                {aiTurns.length > 0 && <button type="button" className="mb-4 text-sm text-muted underline"
                    onClick={() => { setAiTurns([]); setQuestion(''); setMessage(''); composer.current?.focus(); }}
                    disabled={aiBusy}>Nouvelle discussion</button>}
                {!aiTurns.length && !aiBusy && <div className="mb-4 flex flex-wrap gap-2" aria-label="Exemples de questions">
                    {starterQuestions.map((example) => <button key={example} type="button" className="lh-filter min-h-11"
                        onClick={() => void askCoach(example)}>{example}</button>)}
                </div>}
                <div ref={conversation} role="log" aria-label="Conversation avec le coach" className="lh-conversation mb-4 grid gap-4">
                    {aiTurns.map(({ question: asked, answer, sources, reportId, reportStatus, usedAi }, index) => <article key={`${index}-${asked}`} className="grid gap-2 text-sm text-fg">
                        <h3 className="max-w-[90%] justify-self-end whitespace-pre-wrap break-words rounded-2xl bg-accent-wash px-4 py-2 font-semibold text-fg">{asked}</h3>
                        <div className="lh-chat-reply">
                        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-accent-ink"><Bot size={14} aria-hidden="true" />
                            {usedAi ? 'Coach IA' : sources.length ? 'Conseil des guides' : 'Coach'}
                        </p>
                        <p className="whitespace-pre-wrap break-words leading-6">{answer.split(/(\[\d+\])/g).map((part, partIndex) => {
                            const citation = /^\[(\d+)\]$/.exec(part);
                            if (!citation || !sources[Number(citation[1]) - 1]) return part;
                            const id = `coach-source-${index}-${citation[1]}`;
                            return <button key={partIndex} type="button" className="inline rounded bg-accent-wash px-1 text-xs font-bold text-accent-ink"
                                aria-label={`Ouvrir la fiche ${citation[1]}`} onClick={() => {
                                    const source = document.getElementById(id);
                                    if (source) { source.open = true; source.querySelector('summary')?.focus(); }
                                }}>{part}</button>;
                        })}</p>
                        {sources.map((guide, number) => guide && answer.includes(`[${number + 1}]`) && <details key={guide.id} id={`coach-source-${index}-${number + 1}`} className="mt-2">
                            <summary className="cursor-pointer text-accent-ink">[{number + 1}] {guide.title}</summary>
                            <AdviceCard guide={guide} conflicts={conflicts} stage={progress.stage} />
                        </details>)}
                        {reportId && <MissingAnswerReport status={reportStatus}
                            onSend={() => void reportMissingAnswer({ reportId, question: asked, reportStatus })} />}
                        </div>
                    </article>)}
                    {aiBusy && <article className="grid gap-2 text-sm text-fg">
                        <p className="max-w-[90%] justify-self-end whitespace-pre-wrap break-words rounded-2xl bg-accent-wash px-4 py-2 font-semibold">{question.trim()}</p>
                        <p className="text-muted">Le coach consulte les fiches…</p>
                    </article>}
                </div>
                {aiTurns.length > 0 && !aiBusy && <div className="mb-3 flex flex-wrap gap-2" aria-label="Relances proposées">
                    {followUpQuestions(aiTurns.at(-1)).map((prompt) => <button key={prompt} type="button" className="lh-filter min-h-11" onClick={() => void askCoach(prompt)}>{prompt}</button>)}
                </div>}
                <div hidden={!showCapture} className="mb-3">
                    <CaptureDiagnosis key={captureRevision} ref={coachCapture} busy={busy || aiBusy} allowAi={aiAvailable && aiConsent} sharingNotice={sharingNotice}
                        onDismiss={dismissCapture} onApply={persistProgress}
                        onDiagnose={(kind, values, approved) => { void askCoach(question, { capture: { kind, values }, approved }); dismissCapture(); }}
                        onAttempt={(values) => { setAttemptSeed({ id: crypto.randomUUID(), values }); dismissCapture(); setSection('next'); }} />
                </div>
                <form onSubmit={(event) => { event.preventDefault(); void askCoach(question); }} className="grid gap-3">
                    <div className="lh-chat-composer grid gap-2">
                    <label className="grid gap-1.5 text-sm font-semibold text-fg">Ta question
                        <textarea ref={composer} required rows={3} maxLength={aiVersion === 1 && aiConsent ? 600 : coachQuestionLimit} readOnly={aiBusy} value={question} onChange={(event) => setQuestion(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                                    event.preventDefault();
                                    if (question.trim() && !aiBusy) event.currentTarget.form?.requestSubmit();
                                }
                            }}
                            placeholder="Ex. Quoi améliorer en premier ?" className="lh-input" />
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                        <button type="button" className="lh-filter min-h-11" disabled={aiBusy || busy} onClick={() => {
                            setShowCapture(true);
                            coachCapture.current?.choose();
                        }}><ImagePlus size={16} aria-hidden="true" /> Capture</button>
                        <button disabled={!question.trim() || aiBusy} className="lh-primary">{aiBusy ? 'Réponse en cours…' : 'Envoyer'}</button>
                        {aiBusy && <button type="button" className="text-sm text-accent-ink underline" onClick={() => aiRequest.current?.abort()}>Arrêter</button>}
                    </div>
                    </div>
                    {aiAvailable && <div className="grid gap-2 border-t border-slate-800 pt-3 text-sm text-fg">
                        <label className="flex items-start gap-2">
                            <input type="checkbox" className="mt-1" checked={aiConsent} onChange={(event) => setAiConsent(event.target.checked)} disabled={aiBusy} aria-describedby="coach-ai-explanation" />
                            <span>Autoriser l’IA à répondre</span>
                        </label>
                        <p id="coach-ai-explanation" className="text-xs text-muted">Si tu coches cette case, tes messages récents peuvent être envoyés à Cloudflare pour préparer la réponse.</p>
                        {aiConsent && <label className="flex items-start gap-2">
                            <input type="checkbox" className="mt-1" checked={aiUseProgress} onChange={(event) => setAiUseProgress(event.target.checked)} disabled={aiBusy} />
                            <span>Partager aussi ma promotion et mon étape avec l’IA</span>
                        </label>}
                        {aiConsent && aiVersion >= 4 && <label className="flex items-start gap-2">
                            <input type="checkbox" className="mt-1" checked={aiUseInventory} onChange={(event) => setAiUseInventory(event.target.checked)} disabled={aiBusy} />
                            <span>Partager aussi mes ressources et mon équipement enregistrés</span>
                        </label>}
                        <details className="text-xs text-muted">
                            <summary className="min-h-8 cursor-pointer py-1 text-fg">Que reçoit l’IA ?</summary>
                            <p>Cloudflare reçoit ta question{aiVersion >= 2 ? ' et jusqu’à quatre échanges précédents avec l’IA' : ' et, s’il y en a une, ta question précédente envoyée à l’IA'}. L’option équipement ajoute tes ressources, tes compétences, tes esprits et tes âmes enregistrés. Tes images restent sur ton appareil. La discussion s’efface quand tu quittes le coach ou commences une nouvelle discussion.</p>
                        </details>
                    </div>}
                </form>
                </div>
            </section>
        </div>}
    </div>;
}
