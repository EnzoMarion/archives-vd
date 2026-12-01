import { extractProfileFields, profileLabels } from './profileCapture.js';
import { promotionKey, promotionNames, unsigned } from './promotionProgress.js';

export const captureLabels = { ...profileLabels, boss: 'Boss ou promotion tentée', bossHp: 'PV restants du boss',
    timeLeft: 'Temps restant', offers: 'Objets et prix visibles' };
export const captureKinds = { equipment: 'Progression ou inventaire', boss: 'Boss ou tentative de promotion', shop: 'Boutique ou échange' };
export const fieldsByKind = {
    equipment: ['promotion', 'stage', 'diamonds', 'emeralds', 'equipment', 'skills', 'spirits', 'souls'],
    boss: ['boss', 'stage', 'bossHp', 'timeLeft', 'equipment'],
    shop: ['diamonds', 'emeralds', 'offers'],
};

export function extractDiagnosisFields(text) {
    const profile = extractProfileFields(text);
    delete profile.gameName;
    const normalized = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const boss = text.match(/(?:^|\n)\s*(?:boss|promotion tentee|promotion tentée|promotion trial)\s*[:：]\s*([^\r\n]{2,55})/iu)?.[1]?.trim();
    const bossHp = normalized.match(/(?:pv|hp) (?:restants? (?:du boss|de l.ennemi)|remaining)\s*[:：]?\s*(\d{1,3}(?:[.,]\d{1,2})?\s*%)/u)?.[1];
    const timeLeft = normalized.match(/(?:temps restant|time left)\s*[:：]?\s*(\d{1,2}:\d{2}|\d{1,3}\s*s\b)/u)?.[1];
    const offers = text.split(/\r?\n/u).filter((line) => /(?:prix|co[uû]t|price)\s*[:：]/iu.test(line)).slice(0, 3)
        .map((line) => line.trim().slice(0, 100)).join(' · ');
    const kind = /\b(?:boutique|shop|echanger|exchange)\b/u.test(normalized) ? 'shop'
        : boss || bossHp || timeLeft || /\b(?:echec|defeat|victory|victoire)\b/u.test(normalized) ? 'boss' : 'equipment';
    const target = promotionNames[promotionKey(boss ?? profile.promotion)];
    return {
        ...profile, kind,
        ...(kind === 'boss' && (boss || target) ? { boss: target || boss } : {}),
        ...(bossHp ? { bossHp } : {}),
        ...(timeLeft ? { timeLeft } : {}),
        ...(offers ? { offers } : {}),
    };
}

export function captureQuestion(kind, values, question = '') {
    const facts = fieldsByKind[kind].flatMap((key) => {
        const value = values[key]?.trim();
        return value ? [`${captureLabels[key]} = ${value.slice(0, 120)}`] : [];
    }).join(' · ').slice(0, 460);
    const task = kind === 'shop' ? 'Quel achat prioriser dans cette boutique d’événement et lequel repousser ?'
        : kind === 'boss' ? values.boss ? `Quel seul changement tester pour tenter la promotion ${values.boss.slice(0, 55)} ?`
            : 'Quel seul changement tester contre le boss de ma capture ?'
            : 'Avec cet équipement, quelle amélioration prioriser ?';
    return `${(question.trim() || task).slice(0, 460)}${facts ? `\nValeurs de ma capture vérifiées : ${facts}` : ''}`;
}

export function captureObservation(kind, values) {
    if (kind === 'boss' && /^(?:0{1,2}:00|0+\s*s)$/iu.test(values.timeLeft ?? '') && Number.parseFloat(values.bossHp) > 0) {
        return 'Le temps est à zéro et il reste des PV au boss. Pour le prochain essai, garde ta défense actuelle et teste une seule modification dans ta rotation de dégâts.';
    }
    if (kind !== 'shop') return '';
    const offers = [...String(values.offers ?? '').matchAll(/(?:prix|co[uû]t|price)\s*[:：]\s*([0-9][0-9 \u00a0\u202f]{0,15})\s*(diamants?|[éèe]meraudes?)/giu)];
    for (const [, amount, currency] of offers) {
        const price = unsigned(amount.replace(/\s/gu, ''));
        const field = /^d/iu.test(currency) ? 'diamonds' : 'emeralds';
        const stock = unsigned(values[field]);
        if (price !== null && stock !== null && price > stock) {
            return `Repousse le lot à ${price.toLocaleString('fr-FR')} ${currency.toLowerCase()}. Il te manque ${(price - stock).toLocaleString('fr-FR')} d’après les valeurs que tu as confirmées.`;
        }
    }
    return '';
}
