import { useEffect, useState } from 'react';
import { deleteDoc, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { coachReportsRef } from '../data/coachFeedback.js';

const reportDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

export default function AdminCoachFeedback({ db, appId, onCreateGuide }) {
    const [reports, setReports] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [deleteError, setDeleteError] = useState('');
    const [deleting, setDeleting] = useState(null);

    useEffect(() => onSnapshot(query(coachReportsRef(db, appId), orderBy('createdAt', 'desc')), (snapshot) => {
        setReports(snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id })));
        setLoadError(false);
    }, () => setLoadError(true)), [db, appId]);

    const removeReport = async (id) => {
        if (deleting || !window.confirm('Supprimer ce signalement ?')) return;
        setDeleting(id);
        setDeleteError('');
        try {
            await deleteDoc(doc(coachReportsRef(db, appId), id));
        } catch {
            setDeleteError('Impossible de supprimer ce signalement. Réessaie dans un instant.');
        } finally {
            setDeleting(null);
        }
    };

    return <section aria-labelledby="coach-reports-heading" className="space-y-5">
        <header className="lh-page-heading">
            <h1 id="coach-reports-heading">Questions sans réponse</h1>
        </header>
        {deleteError && <p role="alert" className="text-sm text-danger-ink">{deleteError}</p>}
        {loadError ? <p role="alert" className="lh-panel p-5 text-danger-ink">Impossible de charger les signalements. Réessaie en actualisant la page.</p>
            : reports === null ? <p role="status" className="lh-panel p-5 text-muted">Chargement des signalements…</p>
            : !reports.length ? <p className="lh-panel p-5 text-muted">Aucune question signalée pour le moment.</p>
            : <ul className="grid gap-3">
                {reports.map(({ id, question, createdAt }) => <li key={id} className="lh-panel grid min-w-0 gap-3 p-4">
                    <p className="whitespace-pre-wrap break-words text-sm text-fg">{question}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        {createdAt && <time className="text-xs text-muted" dateTime={createdAt.toDate().toISOString()}>{reportDate.format(createdAt.toDate())}</time>}
                        <div className="flex flex-wrap gap-2">
                            <button type="button" className="lh-filter min-h-11" onClick={() => onCreateGuide(question)}>Créer une fiche</button>
                            <button type="button" className="lh-filter min-h-11 disabled:opacity-50" disabled={Boolean(deleting)} onClick={() => void removeReport(id)}>
                                {deleting === id ? 'Suppression…' : 'Supprimer'}
                            </button>
                        </div>
                    </div>
                </li>)}
            </ul>}
    </section>;
}
