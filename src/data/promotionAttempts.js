import { collection, doc, getDocs, increment, serverTimestamp, writeBatch } from 'firebase/firestore';
import { attemptLabels, promotionNames, stageBand, unsigned } from './promotionProgress.js';

export const attemptsRef = (db, appId, uid) =>
    collection(db, 'artifacts', appId, 'private', 'players', uid, 'data', 'attempts');
export const promotionBandsRef = (db, appId) =>
    collection(db, 'artifacts', appId, 'private', 'promotionResults', 'bands');

export function savePromotionAttempt(db, appId, uid, { promotion, stage: input, outcome, share, bossHp, timeLeft }, id) {
    const stage = unsigned(input);
    if (!Object.hasOwn(promotionNames, promotion) || !Object.hasOwn(attemptLabels, outcome) || stage === null || stage < 1 || stage > 9999) {
        throw new Error('Choisis une promotion, un résultat et une étape valide.');
    }
    const privateRef = doc(attemptsRef(db, appId, uid), id);
    const band = String(stageBand(stage));
    const batch = writeBatch(db);
    const context = {
        ...(/^\d{1,3}([.,]\d{1,2})? ?%$/u.test(bossHp ?? '') ? { bossHp } : {}),
        ...(/^(\d{1,2}:\d{2}|\d{1,3} ?s)$/u.test(timeLeft ?? '') ? { timeLeft } : {}),
    };
    batch.set(privateRef, { promotion, stage, outcome, band, shared: share === true, createdAt: serverTimestamp(), ...context });
    if (share === true) {
        batch.set(doc(promotionBandsRef(db, appId), `${promotion}~${band}`), {
            promotion, band, total: increment(1),
            won: increment(Number(outcome === 'won')), died: increment(Number(outcome === 'died')), timed: increment(Number(outcome === 'timed')),
            lastAttempt: privateRef.id,
        }, { merge: true });
    }
    return batch.commit();
}

export async function deletePromotionAttempts(db, appId, uid) {
    const snapshot = await getDocs(attemptsRef(db, appId, uid));
    for (let first = 0; first < snapshot.docs.length; first += 400) {
        const batch = writeBatch(db);
        snapshot.docs.slice(first, first + 400).forEach(({ ref }) => batch.delete(ref));
        await batch.commit();
    }
}
