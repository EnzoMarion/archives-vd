import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowRight, Check, ImagePlus, LockKeyhole, ScanLine, X } from 'lucide-react';
import { inventoryFields, profileLabels } from '../data/profileCapture.js';

function CaptureThumbnail({ file, index }) {
    const image = useRef(null);
    useEffect(() => {
        const preview = URL.createObjectURL(file);
        image.current.src = preview;
        return () => URL.revokeObjectURL(preview);
    }, [file]);
    return <img ref={image} alt={`Capture ${index + 1}`} loading="lazy" className="h-20 w-16 shrink-0 rounded-lg border border-slate-700 object-contain" />;
}

function prepareSuggestions(detections, profile) {
    return Object.fromEntries(Object.entries(detections).map(([key, values]) => {
        if (!inventoryFields.includes(key)) return [key, values.length === 1 ? values[0] : ''];
        const current = String(profile[key] ?? '');
        const entries = [...new Set(values.flatMap((value) => value.split(', ')))];
        const additions = entries.filter((entry) => !current.toLocaleLowerCase('fr').includes(entry.toLocaleLowerCase('fr')));
        return [key, [current, ...additions].filter(Boolean).join(', ')];
    }));
}

export default function ProfileCapture({ ref, progress, onApply, saving, sharingNotice }) {
    const [files, setFiles] = useState([]);
    const [detections, setDetections] = useState({});
    const [suggestions, setSuggestions] = useState({});
    const [reading, setReading] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [status, setStatus] = useState('');
    const input = useRef(null);
    const scanning = useRef(false);

    const read = async (selection) => {
        if (scanning.current || saving) return;
        const chosen = Array.from(selection);
        const images = chosen.filter((file) => /^image\/(png|jpeg|webp)$/i.test(file.type) && file.size <= 10 * 1024 * 1024);
        if (!images.length) {
            setStatus('Formats pris en charge · PNG, JPEG et WebP, jusqu’à 10 Mo par image.');
            return;
        }
        scanning.current = true;
        setReading(true);
        setStatus('Préparation des captures…');
        try {
            const { readProfileCaptures } = await import('../data/readProfileCaptures.js');
            const found = await readProfileCaptures(images, (index) => setStatus(`Lecture de l’image ${index} sur ${images.length}…`));
            const merged = { ...detections };
            for (const [key, variants] of Object.entries(found)) {
                merged[key] = [...new Set([...(merged[key] ?? []), ...variants])];
            }
            const proposed = prepareSuggestions(merged, progress);
            setFiles((previous) => [...previous, ...images]);
            setDetections(merged);
            setSuggestions((previous) => {
                const priorDefaults = prepareSuggestions(detections, progress);
                return Object.fromEntries(Object.entries(proposed).map(([key, value]) => [
                    key, key in previous && previous[key] !== priorDefaults[key] ? previous[key] : value,
                ]));
            });
            const count = Object.keys(found).length;
            const result = count ? 'Vérifie ou corrige les informations trouvées ci-dessous.' : 'Je n’ai rien pu lire. Essaie une capture où les chiffres ou les noms sont bien visibles.';
            setStatus(result + (images.length < chosen.length ? ' Certaines images ont été ignorées. Utilise des PNG, JPEG ou WebP de 10 Mo maximum.' : ''));
        } catch {
            setStatus('Impossible de lire la capture. Essaie une autre image ou modifie ta progression à la main.');
        } finally {
            scanning.current = false;
            setReading(false);
        }
    };

    const clear = () => {
        setFiles([]);
        setDetections({});
        setSuggestions({});
        setStatus('');
    };
    const paste = (event) => {
        const images = [...(event.clipboardData?.items ?? [])].filter((item) => item.kind === 'file').map((item) => item.getAsFile()).filter(Boolean);
        const selection = images.length ? images : Array.from(event.clipboardData?.files ?? []);
        if (!selection.length) return false;
        event.preventDefault();
        void read(selection);
        return true;
    };
    useImperativeHandle(ref, () => ({ paste }));
    const changes = Object.fromEntries(Object.entries(suggestions).filter(([key, value]) =>
        value.trim() && value.trim() !== String(progress[key] ?? '').trim()).map(([key, value]) => [key, value.trim()]));

    return <section className="capture-panel" aria-labelledby="capture-heading">
        <div className={`capture-drop ${dragging ? 'capture-drop-active' : ''}`} tabIndex={0}
            onPaste={paste}
            onDragOver={(event) => { event.preventDefault(); if (!reading && !saving) setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); void read(event.dataTransfer.files); }}>
            <div className="capture-icon"><ScanLine size={25} aria-hidden="true" /></div>
            <div className="min-w-0">
                <h3 id="capture-heading" className="text-base font-bold text-fg">Captures du jeu</h3>
                <p className="mt-1 text-sm text-fg">Colle avec <kbd>Ctrl</kbd> + <kbd>V</kbd> ou glisse tes images ici.</p>
            </div>
            <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(event) => {
                void read(event.target.files);
                event.target.value = '';
            }} />
            <button type="button" disabled={reading || saving} onClick={() => input.current?.click()} className="lh-primary">
                <ImagePlus size={17} />{reading ? 'Analyse en cours…' : files.length ? 'Ajouter des captures' : 'Importer mes captures'}
            </button>
        </div>
        <p className="mt-3 flex items-center gap-2 text-xs text-muted"><LockKeyhole size={14} /> Tes images restent sur ton appareil. Le site enregistre les informations que tu confirmes.</p>
        {status && <p role="status" className="mt-3 text-sm text-accent-ink">{status}</p>}
        {files.length > 0 && <div className="mt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm text-fg">
                <span>{files.length} {files.length === 1 ? 'capture' : 'captures'}</span>
                <button type="button" disabled={reading || saving} onClick={clear} className="inline-flex min-h-10 items-center gap-1 underline disabled:opacity-50"><X size={14} /> Retirer les captures</button>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-2">{files.map((file, index) => <CaptureThumbnail key={`${file.name}-${index}`} file={file} index={index} />)}</div>
        </div>}
        {Object.keys(suggestions).length > 0 && <fieldset disabled={saving || reading} className="capture-review">
            <legend className="text-base font-bold text-fg">Changements à confirmer</legend>
            <div>
                {Object.entries(suggestions).map(([key, value]) => {
                    const conflicting = !inventoryFields.includes(key) && detections[key].length > 1;
                    const updateValue = (value) => setSuggestions((previous) => ({ ...previous, [key]: value }));
                    return <div key={key} className="capture-change min-w-0 text-sm text-fg">
                        <label className="grid gap-2">
                            <span className="font-semibold">{profileLabels[key]}{value.trim() && !changes[key] && <small className="ml-2 font-normal text-muted">Inchangé</small>}</span>
                            <span className="capture-change-values">
                                <span aria-label="Valeur enregistrée">{progress[key] || '—'}</span>
                                <ArrowRight size={15} aria-hidden="true" />
                                <input aria-label={`${profileLabels[key]} proposée`} value={value} onChange={(event) => updateValue(event.target.value)}
                                    inputMode={['stage', 'diamonds', 'emeralds'].includes(key) ? 'numeric' : undefined}
                                    placeholder={conflicting ? 'Choisir une valeur' : 'Conserver'} className="lh-input" />
                            </span>
                        </label>
                        {conflicting && <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label={`Valeurs détectées pour ${profileLabels[key]}`}>
                            {detections[key].map((variant) => <button key={variant} type="button" aria-pressed={value === variant}
                                onClick={() => updateValue(variant)} className="min-h-9 rounded-lg border border-amber-400/35 px-2 text-xs text-warn-ink aria-pressed:bg-amber-400/20">{variant}</button>)}
                        </div>}
                    </div>;
                })}
            </div>
            {sharingNotice && <p id="capture-sharing-notice" className="mt-4 text-sm text-muted">{sharingNotice}</p>}
            <button type="button" disabled={!Object.keys(changes).length} className="lh-primary mt-3"
                aria-describedby={sharingNotice ? 'capture-sharing-notice' : undefined} onClick={async () => {
                if (await onApply(changes)) {
                    clear();
                    setStatus('Profil mis à jour.');
                }
            }}><Check size={17} />{saving ? 'Enregistrement…' : sharingNotice ? 'Enregistrer et partager avec l’admin' : 'Mettre à jour mon profil'}</button>
        </fieldset>}
    </section>;
}
