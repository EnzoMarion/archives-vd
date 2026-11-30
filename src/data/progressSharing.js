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

export function updatePlayerProgress(db, appId, uid, changes) {
    const profileRef = playerProgressRef(db, appId, uid);
    const shareRef = sharedProgressRef(db, appId, uid);
    return runTransaction(db, async (transaction) => {
        const [profile, share] = await Promise.all([transaction.get(profileRef), transaction.get(shareRef)]);
        const updatedAt = serverTimestamp();
        transaction.set(profileRef, { ...changes, updatedAt }, { merge: true });
        if (share.exists()) {
            transaction.set(shareRef, { ...sharedFields({ ...profile.data(), ...changes }), updatedAt });
        }
        return share.exists();
    });
}

export function enableProgressSharing(db, appId, uid) {
    const profileRef = playerProgressRef(db, appId, uid);
    const shareRef = sharedProgressRef(db, appId, uid);
    return runTransaction(db, async (transaction) => {
        const profile = await transaction.get(profileRef);
        const fields = sharedFields(profile.data() ?? {});
        if (!Object.values(fields).some(Boolean)) return false;
        transaction.set(shareRef, { ...fields, updatedAt: serverTimestamp() });
        return true;
    });
}
