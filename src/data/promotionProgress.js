import { guideSource, matchesPromotion, normalizeGuideText } from './coachGuides.js';
import { selectCoachContext } from './coachConversation.js';

export const promotionNames = {
    bronze: 'Bronze', iron: 'Fer', silver: 'Argent', gold: 'Or', mithril: 'Mithril',
    orichalcum: 'Orichalcum', arcanite: 'Arcanite', adamant: 'Adamant', ether: 'Éther',
    'mithril-noir': 'Mithril noir', 'metal-demoniaque': 'Métal démoniaque', dragonos: 'Dragonos',
    ragnablood: 'Ragnablood', warfrost: 'Guerre de givre', 'nox-sombre': 'Nox Sombre',
    'abysses-bleues': 'Abysses Bleues', infinaute: 'Infinaute', cyclos: 'Cyclos',
    'canin-ancien': 'Canin Ancien', gigarock: 'Gigarock', eisenhardt: 'Eisenhardt',
    'foret-elden': 'Forêt d’Elden', 'poussiere-de-diamant': 'Poussière de Diamant',
    blitzgold: 'Blitzgold', aurorite: 'Aurorite', 'crimson-knight': 'Crimson Knight',
};

const aliases = {
    iron: 'iron|fer', silver: 'silver|argent', gold: 'gold|or', 'mithril-noir': 'black mythril|black mithril|mithril noir',
    'metal-demoniaque': 'demon metal|metal demoniaque', warfrost: 'warfrost|guerre de givre',
    'nox-sombre': 'dark nox|nox sombre', 'abysses-bleues': 'blue abyssal|blue abyss|abysses bleues',
    infinaute: 'infinaut|infinaute', 'canin-ancien': 'ancient canine|canin ancien',
    'foret-elden': "foret d'elden|eldenwood", 'poussiere-de-diamant': 'diamond dust|diadust|poussiere de diamant',
    eisenhardt: 'eisenhardt|eisenhart', blitzgold: 'blitzgold|blitz gold', 'crimson-knight': 'crimson knight|chevalier ecarlate',
};
export const promotionKey = (name = '') => {
    const text = normalizeGuideText(name).replaceAll('’', "'");
    return Object.keys(promotionNames).find((key) => text === normalizeGuideText(promotionNames[key]).replaceAll('’', "'") ||
        aliases[key]?.split('|').includes(text)) ?? '';
};

export const stageBand = (stage) => Math.floor(Number(stage) / 25) * 25;
export const attemptLabels = { won: 'J’ai réussi', died: 'Je suis mort', timed: 'Temps écoulé' };
export const unsigned = (value) => /^\d{1,15}$/.test(String(value ?? '').trim()) ? Number(value) : null;

export function getPromotionPlan(guides, profile, attempts = []) {
    const current = guides.filter((guide) => guide.status === 'published' && !guideSource(guide)?.comparison &&
        matchesPromotion(guide, profile.promotion));
    const milestone = current.filter((guide) => guide.nextPromotion && guide.category === 'Promotions / étapes')
        .sort((a, b) => Number(Boolean(b.stageTarget)) - Number(Boolean(a.stageTarget)) || (a.priority ?? 99) - (b.priority ?? 99))[0];
    const candidates = [
        ['diamonds', 'diamants', 'Diamants'],
        ['emeralds', 'émeraudes', 'Émeraudes'],
    ].flatMap(([field, label, category]) => {
        const stock = unsigned(profile[field]);
        const guide = current.find((item) => item.category === category);
        return stock !== null && guide ? [{ stock, label, guide }] : [];
    });
    const budget = candidates.find(({ stock }) => stock > 0) ?? candidates[0];
    const promotion = promotionKey(milestone?.nextPromotion);
    const latest = attempts.find((attempt) => attempt.promotion === promotion);
    return { milestone, budget, latest };
}

export function attemptAdvice(guides, attempt) {
    const label = promotionNames[attempt.promotion];
    if (attempt.outcome === 'won') return { text: 'Mets ta promotion à jour pour voir la suite de ton parcours.' };
    const specific = guides.find((guide) => guide.status === 'published' && !guideSource(guide)?.comparison &&
        promotionKey(guide.nextPromotion) === attempt.promotion && guide.onFailure);
    if (attempt.outcome === 'died') {
        const guide = selectCoachContext(guides, 'Je manque de PV. Comment répartir mon or entre PV et ATK ?')
            .find((item) => item.id === 'system-gold-stats');
        return { text: 'Au prochain essai, change uniquement un élément de survie et note à quel moment tu meurs.', guide,
            question: `Je meurs en tentant ${label}. Quel seul changement de survie tester au prochain essai ?` };
    }
    return { text: specific?.onFailure || 'Garde la même configuration et note les PV du boss quand le temps s’écoule. Ce résultat aidera le coach à cibler le prochain changement.',
        guide: specific, question: `Le temps s’écoule en tentant ${label}. Quel seul changement tester au prochain essai ?` };
}
