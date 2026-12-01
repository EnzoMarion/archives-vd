import { guideSource, normalizeGuideText, rankGuides } from './coachGuides.js';

export const coachHistoryLimit = 4;
export const coachQuestionLimit = 1000;
export const coachHistoryAnswerLimit = 1100;

const currencies = [
    [/\b(?:diamants?|diams?|diamonds?)\b/u, 'Diamants'],
    [/\b(?:emeraudes?|emeralds?)\b/u, 'Émeraudes'],
];

export function selectCoachContext(guides, question, history = [], profile = {}) {
    const text = normalizeGuideText(question);
    const directCurrencies = /\bpoussiere de diamants?\b/u.test(text) ? [] :
        currencies.filter(([pattern]) => pattern.test(text)).map(([, category]) => category);
    const newTopic = /\b(?:promotion|boss|farm|farming|build)\b/u.test(text);
    const comparison = /\b(?:s1|comparaison|comparer|divergence|desaccord)\b/u.test(text);
    const requestedCitation = text.match(/(?:source|fiche|reference)\s*(?:n[°o]\s*)?\[?(\d)\]?/u);
    const followUp = Boolean(requestedCitation) || /^\s*(?:et\b|alors\b|du coup\b|dans ce cas\b|pourquoi\b|donc\b|non\b|si j[’']|j[’']ai deja\b|j[’']ai finalement\b)/u.test(text) ||
        /\b(?:ca|celle la|lequel|les mettre|les depenser|plus simple|plus court|explique|precise|reformule|tu me disais|pardon|rectification)\b/u.test(text);
    const last = history.at(-1);
    const prior = followUp && !newTopic && !directCurrencies.length ? history.slice(-2) : [];
    // Earlier questions supply search terms. The model also sees the turns to resolve corrections and references.
    const context = prior.map(({ question: asked }) => asked).join(' ');
    const inheritedCurrencies = currencies.filter(([pattern]) => pattern.test(normalizeGuideText(context))).map(([, category]) => category);
    const categories = directCurrencies.length ? directCurrencies : inheritedCurrencies;
    const eligible = guides.filter((guide) => guide.status === 'published' && guideSource(guide));
    const promotionText = ` ${text.replace(/[^a-z0-9 ]+/g, ' ')} `;
    const promotionTargets = /\b(?:promotion|repere|passer|tenter)\b/u.test(text) ? eligible.filter((guide) => {
        const target = normalizeGuideText(guide.nextPromotion || '').replace(/[^a-z0-9 ]+/g, ' ');
        return target && promotionText.includes(` ${target} `);
    }) : [];
    const scope = categories.length ? eligible.filter((guide) => categories.includes(guide.category)) :
        promotionTargets.length ? eligible.filter((guide) => promotionTargets.some((target) =>
            target.nextPromotion === guide.nextPromotion || (target.promotion && target.promotion === guide.promotion))) :
            eligible;
    const ranking = rankGuides(scope, question, profile, { limit: 6, context, preferS1: /\bs1\b/u.test(text) });
    const referenceId = requestedCitation ? last?.sourceIds?.[Number(requestedCitation[1]) - 1] : '';
    const referenced = eligible.find(({ id }) => id === referenceId);
    const sameTopicS1 = comparison || /\b(?:zappy|kart)\b/u.test(text)
        ? rankGuides(scope.filter((guide) => guideSource(guide).comparison && guide.category === ranking[0]?.category),
            question, profile, { limit: 1, context })
        : [];
    return [...new Map([referenced, ...ranking.slice(0, 4), ...sameTopicS1, ...ranking.slice(4, 5)].filter(Boolean)
        .map((guide) => [guide.id, guide])).values()].slice(0, 6);
}
