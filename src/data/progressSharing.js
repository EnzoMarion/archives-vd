import { collection, doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { profileLabels } from './profileCapture.js';

export const progressFields = Object.keys(profileLabels);

export const playerProgressRef = (db, appId, uid) =>
    doc(db, 'artifacts', appId, 'private', 'players', uid, 'data', 'progress', 'current');

export const sharedProgressCollection = (db, appId) =>
    collection(db, 'artifacts', appId, 'private', 'sharedProgress', 'players');

export const sharedProgressRef = (db, appId, uid) =>
    doc(sharedProgressCollection(db, appId), uid);

function sharedFields(progress) {
    return Object.fromEntries(progressFields.flatMap((field) => {
        const value = progress[field];
        if (typeof value !== 'string' && typeof value !== 'number') return [];
        return [[field, String(value).trim().slice(0, 4000)]];
    }));
}

export function updatePlayerProgress(db, appId, uid, changes, { shareOnSave = false } = {}) {
    const profileRef = playerProgressRef(db, appId, uid);
    const shareRef = sharedProgressRef(db, appId, uid);
    return runTransaction(db, async (transaction) => {
        const [profile, share] = await Promise.all([transaction.get(profileRef), transaction.get(shareRef)]);
        const updatedAt = serverTimestamp();
        transaction.set(profileRef, { ...changes, updatedAt }, { merge: true });
        if (!shareOnSave && !share.exists()) return false;
        const fields = sharedFields({ ...profile.data(), ...changes });
        if (Object.values(fields).some(Boolean)) {
            transaction.set(shareRef, { ...fields, updatedAt });
            return true;
        }
        if (share.exists()) transaction.delete(shareRef);
        return false;
    });
}
