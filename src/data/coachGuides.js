export const normalizeGuideText = (value = '') => String(value).normalize('NFD')
    .replace(/\p{M}/gu, '').toLocaleLowerCase('fr').trim();

export function matchesPromotion(guide, promotion) {
    return Boolean(promotion && guide.promotion?.split('/')
        .some((name) => normalizeGuideText(name) === normalizeGuideText(promotion)));
}

export function rankGuides(guides, question, profile = {}) {
    const ignored = new Set(['quel', 'quelle', 'quels', 'quelles', 'avec', 'pour', 'comment', 'quoi', 'dois', 'faire', 'dans', 'faut', 'les', 'des', 'mes', 'mon', 'une', 'est']);
    const normalizedQuestion = normalizeGuideText(question);
    const terms = [...new Set(normalizedQuestion.match(/[\p{L}\p{N}]{3,}|\b[ae]\d\b/gu) || [])]
        .filter((term) => !ignored.has(term));
    const asksForNext = /\b(?:prochaine|suivante|passer|promotion)\b/u.test(normalizedQuestion);
    const today = Date.now();
    return guides.filter((guide) => guide.status === 'published').map((guide) => {
        const body = normalizeGuideText([guide.title, guide.category, guide.advice, guide.promotion, guide.nextPromotion, guide.onFailure, guide.prerequisites].join(' '));
        const title = normalizeGuideText(guide.title);
        const matches = terms.filter((term) => body.includes(term)).length;
        const titleMatches = terms.filter((term) => title.includes(term)).length;
        const currentPromotion = matchesPromotion(guide, profile.promotion);
        const promotionFallback = asksForNext && currentPromotion && guide.category === 'Promotions / étapes';
        const sourceDate = Date.parse(guide.date) || 0;
        const ageInDays = (today - sourceDate) / 86400000;
        const freshness = ageInDays >= 0 && ageInDays <= 180 ? (ageInDays <= 90 ? 2 : 1) : 0;
        return {
            guide, sourceDate,
            relevant: matches > 0 || promotionFallback,
            score: matches * 3 + titleMatches * 2 + Number(currentPromotion) * 2 + freshness,
        };
    }).filter(({ relevant }) => relevant)
        .sort((a, b) => compareGuideSources(a.guide, b.guide) || b.score - a.score ||
            b.sourceDate - a.sourceDate || (a.guide.priority ?? Infinity) - (b.guide.priority ?? Infinity))
        .slice(0, 4).map(({ guide }) => guide);
}
export const DISCORD_SOURCES = [
    { id: '1467507513816518741', name: 'LogHorizon', label: 'Guilde LogHorizon', comparison: false },
    { id: '1477658589777625219', name: 'Slayer Legend s2', label: 'Communauté S2', comparison: false },
    { id: '1340999685841748039', name: 'Slayer Legends FR', label: 'Communauté S1 · comparaison', comparison: true },
];

export function guideSource(guide) {
    return DISCORD_SOURCES.find((source) => guide.serverId ? guide.serverId === source.id : guide.server === source.name);
}

export function compareGuideSources(a, b) {
    return Number(Boolean(guideSource(a)?.comparison)) - Number(Boolean(guideSource(b)?.comparison));
}
