import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { captureKinds, captureLabels, extractDiagnosisFields, fieldsByKind } from '../data/coachCapture.js';

export default function CaptureDiagnosis({ ref, onDismiss, onDiagnose, onApply, onAttempt, allowAi, busy, sharingNotice }) {
    const input = useRef(null);
    const running = useRef(false);
    const [image, setImage] = useState(null);
    const [kind, setKind] = useState('equipment');
    const [values, setValues] = useState({});
    const [guessed, setGuessed] = useState({});
    const [reading, setReading] = useState(false);
    const [approved, setApproved] = useState(false);
    const [message, setMessage] = useState('');
    useEffect(() => () => { if (image) URL.revokeObjectURL(image); }, [image]);

    const read = async (file) => {
        if (running.current || busy) return;
        if (!file || !/^image\/(png|jpeg|webp)$/iu.test(file.type) || file.size > 10 * 1024 * 1024) {
            setMessage('Choisis une image PNG, JPEG ou WebP de 10 Mo maximum.');
            return;
        }
        running.current = true;
        setReading(true);
        setApproved(false);
        setImage(URL.createObjectURL(file));
        setMessage('Lecture de la capture…');
        setValues({});
        setGuessed({});
        try {
            const { readProfileCaptures } = await import('../data/readProfileCaptures.js');
            const { kind: screen, ...found } = await readProfileCaptures([file], () => {}, extractDiagnosisFields);
            setKind(screen?.[0] ?? 'equipment');
            setGuessed(found);
            setValues(Object.fromEntries(Object.entries(found).map(([field, entries]) => [field, entries.length === 1 ? entries[0] : ''])));
            setMessage(Object.keys(found).length ? 'Vérifie les valeurs reconnues avant de continuer.' : 'Aucune valeur lisible. Tu peux compléter les champs à la main.');
        } catch {
            setMessage('Impossible de lire la capture automatiquement. Tu peux compléter les champs à la main.');
        } finally {
            running.current = false;
            setReading(false);
        }
    };
    useImperativeHandle(ref, () => ({
        choose: () => input.current?.click(),
        paste(event) {
            const file = [...(event.clipboardData?.files ?? [])].find((item) => item.type.startsWith('image/'))
                ?? [...(event.clipboardData?.items ?? [])].find((item) => item.type.startsWith('image/'))?.getAsFile();
            if (!file) return false;
            event.preventDefault();
            void read(file);
            return true;
        },
    }));

    const chosen = Object.fromEntries(fieldsByKind[kind].filter((key) => values[key]?.trim()).map((key) => [key, values[key].trim()]));
    const hasValues = Object.keys(chosen).length > 0;
    return <section className="lh-panel p-4" aria-label="Vérifier une capture">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-fg">Capture du jeu</h3>
            <button type="button" className="lh-filter min-h-11" disabled={reading || busy} onClick={() => input.current?.click()}><ImagePlus size={16} aria-hidden="true" /> Choisir une image</button>
        </div>
        <input ref={input} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
            const file = event.target.files?.[0]; event.target.value = ''; if (file) void read(file);
        }} />
        {message && <p role="status" className="mt-2 text-sm text-muted">{message}</p>}
        {image && <>
            <div className="mt-3 flex items-start gap-3">
                <img src={image} alt="Capture à vérifier" className="h-28 w-20 rounded-lg object-contain" />
                <label className="grid gap-1 text-sm text-fg">Type d’écran
                    <select className="lh-input" disabled={reading} value={kind} onChange={(event) => setKind(event.target.value)}>
                        {Object.entries(captureKinds).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                </label>
            </div>
            <fieldset disabled={reading || busy} className="mt-3 grid gap-2 sm:grid-cols-2">
                {fieldsByKind[kind].map((key) => <label key={key} className="grid gap-1 text-sm text-fg">{captureLabels[key]}
                    <input className="lh-input" maxLength={220} value={values[key] ?? ''} placeholder={guessed[key]?.length > 1 ? 'À vérifier' : 'Non détecté'} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} />
                </label>)}
            </fieldset>
            <p className="mt-3 text-xs text-muted">L’image reste sur ton appareil.</p>
            {allowAi && <label className="mt-2 flex gap-2 text-sm text-fg"><input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} /> Envoyer les valeurs ci-dessus à l’IA pour ce diagnostic</label>}
            {kind === 'equipment' && sharingNotice && <p className="mt-2 text-xs text-muted">{sharingNotice}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="lh-primary" disabled={busy || reading || !hasValues} onClick={() => onDiagnose(kind, chosen, allowAi && approved)}>Lancer le diagnostic</button>
                {kind === 'equipment' && <button type="button" className="lh-filter" disabled={busy || reading || !hasValues} onClick={() => void onApply(chosen)}>{sharingNotice ? 'Enregistrer et partager avec l’admin' : 'Enregistrer dans mon profil'}</button>}
                {kind === 'boss' && <button type="button" className="lh-filter" disabled={busy || reading} onClick={() => onAttempt(chosen)}>Préparer le compte rendu du combat</button>}
                <button type="button" className="lh-filter" disabled={reading || busy} onClick={onDismiss}>Retirer la capture</button>
            </div>
        </>}
    </section>;
}
