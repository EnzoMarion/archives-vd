import { guideSource, normalizeGuideText, rankGuides } from './coachGuides.js';

export const coachHistoryLimit = 4;
export const coachQuestionLimit = 1000;
export const coachHistoryAnswerLimit = 1100;

const currencies = [
    [/\b(?:diamants?|diams?|diamonds?)\b/u, 'Diamants'],
    [/\b(?:emeraudes?|emeralds?)\b/u, 'Émeraudes'],
];

// These mechanics need a dedicated source. A passing mention in another guide is insufficient.
const specialisedTopics = [
    [/\b(?:atk|attaque|pv|degats? critiques?|statistiques? de combat|death strike|frappe mortelle)\b.*\b(?:or|gold)\b|\b(?:or|gold)\b.*\b(?:atk|attaque|pv|degats? critiques?|statistiques?|death strike|frappe mortelle)\b/u, /\b(?:statistiques? de combat|or et statistiques|combat stats)\b/u],
    [/\b(?:points? de croissance|growth points?)\b/u, /\b(?:points? de croissance|growth points?)\b/u],
    [/\b(?:journal (?:d['’ ]?)?entrainement|surpoints?|training diary)\b/u, /\b(?:journal (?:d['’ ]?)?entrainement|surpoints?|training diary)\b/u],
    [/\b(?:des? (?:et|pour les) options? de promotion|options? de promotion|promotion options)\b/u, /\b(?:options? de promotion|promotion options)\b/u],
    [/\b(?:pouvoir latent|latent power)\b/u, /\b(?:pouvoir latent|latent power)\b/u],
    [/\b(?:resonance|heritage)\b.*\b(?:orbe noire|black orb)\b|\b(?:orbe noire|black orb)\b.*\b(?:resonance|heritage)\b/u, /\b(?:orbe noire|black orb)\b.*\b(?:resonance|heritage)\b|\b(?:resonance|heritage)\b.*\b(?:orbe noire|black orb)\b/u],
    [/\b(?:equipement d(?:es?|['’])\s*(?:un\s+)?compagnons?|compagnons?.*equipements?|companion equipment|lien d['’]amitie)\b/u, /\b(?:equipement des? compagnons?|companion equipment)\b/u],
    [/\b(?:specialisation (?:des? )?competences?|skill specialization|maitrise (?:des? )?competences?|skill mastery)\b/u, /\b(?:specialisation des? competences?|skill specialization)\b/u],
    [/\bbetes?\b.*\b(?:eveil\w*|anciens?)\b|\b(?:eveil\w*|anciens?)\b.*\bbetes?\b/u, /\bbetes?\b.*\b(?:eveil\w*|anciens?)\b|\b(?:eveil\w*|anciens?)\b.*\bbetes?\b/u],
    [/\b(?:fissure dimensionnelle|spacetime (?:rift|fracture)|dimensional rift|fragment de l.espace-temps)\b/u, /\b(?:fissure dimensionnelle|spacetime (?:rift|fracture)|fragment de l.espace-temps)\b/u],
    [/\b(?:foret cyclique|foret de (?:la )?circulation|(?:cyclic forest|forest of circulation))\b/u, /\b(?:foret cyclique|foret de la circulation|cyclic forest)\b/u],
    [/\b(?:mines?|grotte d.entrainement|training cave)\b/u, /\b(?:mine|grotte d.entrainement|training cave)\b/u],
    [/\b(?:vallee du dragon|bete divine|dragon valley)\b/u, /\b(?:vallee du dragon|bete divine|dragon valley)\b/u],
    [/\b(?:astrologi(?:e|que)s?|astrology)\b/u, /\b(?:astrologi(?:e|que)s?|astrology)\b/u],
    [/\b(?:noeuds?|nœuds?|signes?|etoiles?|remplir|completer)\b.*\bconstellations?\b|\bconstellation de lumiere\b/u, /\bconstellations?\b/u],
    [/\b(?:boutique|shop)\b.*\b(?:evenement|event)\b|\b(?:evenement|event)\b.*\b(?:boutique|shop)\b/u, /\b(?:boutique|shop)\b.*\b(?:evenement|event)\b|\b(?:evenement|event)\b.*\b(?:boutique|shop)\b/u],
];

const promotionQuestion = /\b(?:repere|tenter|reussir|promotion|comment passer|pour passer)\b/u;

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
    const promotionTargets = promotionQuestion.test(text) ? eligible.filter((guide) => {
        const target = normalizeGuideText(guide.nextPromotion || '').replace(/[^a-z0-9 ]+/g, ' ');
        return target && promotionText.includes(` ${target} `);
    }) : [];
    const askForNewPromotion = /\b(?:reussir|tenter|passer)\s+(?:la\s+)?(?:promotion\s+)(?:[a-z]+\s+){0,3}[a-z]+[\s?.!]*$/u.test(text);
    const explicitTopics = specialisedTopics.filter(([pattern]) => pattern.test(text));
    const requiredTopics = explicitTopics.length ? explicitTopics : specialisedTopics.filter(([pattern]) => pattern.test(normalizeGuideText(context)));
    const topicGuides = requiredTopics.length ? eligible.filter((guide) =>
        requiredTopics.some(([, pattern]) => pattern.test(normalizeGuideText([guide.title, guide.tags].join(' '))))) : eligible;
    const scope = explicitTopics.length ? topicGuides : categories.length ? topicGuides.filter((guide) => categories.includes(guide.category)) :
        promotionTargets.length ? eligible.filter((guide) => promotionTargets.some((target) =>
            target.nextPromotion === guide.nextPromotion || (target.promotion && target.promotion === guide.promotion))) :
            askForNewPromotion ? [] : topicGuides;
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
