import { collection } from 'firebase/firestore';

export function coachReportsRef(db, appId) {
    return collection(db, 'artifacts', appId, 'private', 'coachFeedback', 'reports');
}
