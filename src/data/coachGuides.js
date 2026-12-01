export const normalizeGuideText = (value = '') => String(value).normalize('NFD')
    .replace(/\p{M}/gu, '').toLocaleLowerCase('fr').trim();

export function matchesPromotion(guide, promotion) {
    return Boolean(promotion && guide.promotion?.split('/')
        .some((name) => normalizeGuideText(name) === normalizeGuideText(promotion)));
}

const ignored = new Set('quel quelle quels quelles avec pour comment quand quoi dois faire dans faut les des mes mon ton une est que qui cette suis deja peux peut pas oui non ou jai vais lui eux cela tres plus juste apres avant serais serait veux pourquoi bonjour merci maintenant plutot entre conseille conseillez mot passe viens vaut temp demain'.split(' '));
const aliases = { diams: 'diamant', diamond: 'diamant', diamonds: 'diamant', emerald: 'emeraude', emeralds: 'emeraude', farm: 'farm', farmer: 'farm', farming: 'farm', fami: 'familier', familiers: 'familier' };
const shortTerms = /^(?:bo|hi|ku|na|s[12]|m1|[ae]\d)$/u;
const words = (value) => [...new Set((normalizeGuideText(value).match(/[a-z0-9]+/g) || [])
    .map((term) => aliases[term] ?? (term.length > 3 && !term.endsWith('ss') ? term.replace(/s$/, '') : term))
    .filter((term) => !ignored.has(term) && (term.length >= 3 || shortTerms.test(term))))];

export function rankGuides(guides, question, profile = {}, { limit = 4, preferS1 = false, context = '' } = {}) {
    const normalizedQuestion = normalizeGuideText(question);
    const terms = words(question);
    const previousTerms = words(context).filter((term) => !terms.includes(term));
    const asksForNext = /\b(?:prochaine|suivante|passer|promotion)\b/u.test(normalizedQuestion);
    const today = Date.now();
    return guides.filter((guide) => guide.status === 'published').map((guide) => {
        const keyWords = new Set(words([guide.title, guide.category, guide.tags, guide.nextPromotion].join(' ')));
        const body = new Set([...keyWords, ...words([guide.advice, guide.promotion, guide.onFailure, guide.prerequisites, guide.conditions, guide.exceptions].join(' '))]);
        const matches = terms.filter((term) => body.has(term)).length;
        const titleMatches = terms.filter((term) => keyWords.has(term)).length;
        const contextMatches = previousTerms.filter((term) => body.has(term)).length;
        const currentPromotion = matchesPromotion(guide, profile.promotion);
        const promotionFallback = asksForNext && currentPromotion && guide.category === 'Promotions / étapes';
        const sourceDate = Date.parse(guide.date) || 0;
        const ageInDays = (today - sourceDate) / 86400000;
        const freshness = ageInDays >= 0 && ageInDays <= 180 ? (ageInDays <= 90 ? 2 : 1) : 0;
        return {
            guide, sourceDate,
            relevant: matches > 0 || contextMatches > 0 || promotionFallback,
            score: matches * 4 + titleMatches * 3 + Math.min(contextMatches, 5) * 2 + Number(currentPromotion) * 3 + freshness,
        };
    }).filter(({ relevant }) => relevant)
        .sort((a, b) => b.score - a.score || (preferS1 ? -1 : 1) * compareGuideSources(a.guide, b.guide) ||
            b.sourceDate - a.sourceDate || (a.guide.priority ?? Infinity) - (b.guide.priority ?? Infinity))
        .slice(0, limit).map(({ guide }) => guide);
}
export const DISCORD_SOURCES = [
    { id: '1467507513816518741', name: 'LogHorizon', label: 'Guilde LogHorizon', comparison: false },
    { id: '1477658589777625219', name: 'Slayer Legend s2', label: 'Communauté S2', comparison: false },
    { id: '1340999685841748039', name: 'Slayer Legends FR', label: 'Communauté S1 · comparaison', comparison: true },
];

export const GUIDE_PUBLICATIONS = [
    { id: 'gear2', name: 'GEAR2', label: 'Notes officielles de GEAR2', type: 'official' },
    { id: 'viltho', name: 'Viltho', label: 'Données et mesures communautaires', type: 'community' },
    { id: 'gori', name: 'ゴリなっぴ', label: 'Retour de joueur', type: 'opinion' },
    { id: 'slayer-wiki', name: 'Slayer Legend Wiki', label: 'Données communautaires du jeu', type: 'community' },
    { id: 'reddit-slayer', name: 'r/SlayerLegend', label: 'Retour d’un joueur sur Reddit', type: 'opinion' },
];

export function guideSource(guide) {
    if (guide.publicationId) {
        const publication = GUIDE_PUBLICATIONS.find(({ id }) => id === guide.publicationId);
        return publication && { ...publication, comparison: guide.comparisonOnly === true };
    }
    return DISCORD_SOURCES.find((source) => guide.serverId ? guide.serverId === source.id : guide.server === source.name);
}

export function withSystemGuides(discordGuides, systemGuides) {
    return [...new Map([...discordGuides.filter((guide) => !guide.publicationId && guideSource(guide)), ...systemGuides]
        .map((guide) => [guide.id, guide])).values()];
}

export function compareGuideSources(a, b) {
    return Number(Boolean(guideSource(a)?.comparison)) - Number(Boolean(guideSource(b)?.comparison));
}
