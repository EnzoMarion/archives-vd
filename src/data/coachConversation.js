import { compareGuideSources, guideSource, matchesPromotion, normalizeGuideText, rankGuides } from './coachGuides.js';

export const coachHistoryLimit = 4;
export const coachQuestionLimit = 1000;
export const coachHistoryAnswerLimit = 1100;
export const coachInventoryLimits = { diamonds: 24, emeralds: 24, equipment: 540, skills: 540, spirits: 540, souls: 540 };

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
    [/\b(?:rave)\b.*\b(?:enregistre|stocke|fonctionne|libere|secondes?)\b|\b(?:enregistre|fonctionne)\b.*\brave\b/u, /\brave\b/u],
    [/\b(?:mpw|vagues? de (?:4|18)|(?:4|18) monstres? par vague)\b/u, /\b(?:mpw|vagues? de (?:4|18))\b/u],
    [/\b(?:mana|regeneration|recuperation de mp)\b.*\bluna\b|\bluna\b.*\b(?:mana|regeneration|recuperation de mp)\b/u, /\b(?:mana|regeneration)\b/u],
];

const promotionQuestion = /\b(?:repere|tenter|reussir|promotion|comment passer|pour passer)\b/u;
const nextPromotionQuestion = /\b(?:prochaines?|suivantes?) (?:promos?|promotions?)\b|\b(?:promo|promotion) suivante\b/u;
const failedAttemptQuestion = /^(?:et\s+)?(?:si j['’]?(?:echoue|ai echoue)|si je (?:rate|perds|meurs)|j['’]ai (?:echoue|rate)|que faire si je (?:rate|perds|meurs))[\s!.?]*$/u;
const fightProblem = /\b(?:je meurs|je me fais tuer|je manque de (?:pv|vie|survie|degats|temps)|le chronometre|le temps s.ecoule|je tiens jusqu.a la fin)\b/u;
const generalProgressQuestion = /^(?:(?:avec mon profil|a mon (?:etape|niveau)),?\s*)?(?:je (?:fais|monte|ameliore|priorise) quoi|quoi (?:faire|monter|ameliorer|prioriser)|qu.est.ce que je (?:monte|fais|dois faire|dois monter)|que dois-je (?:faire|monter|ameliorer)|comment (?:avancer|progresser)|par quoi (?:commencer|je commence))(?:(?:\s|[,.;!?])+(?:maintenant|en premier|en priorite|avec mon profil|a mon (?:etape|niveau)|pour avancer|pour progresser))*[\s?.!]*$/u;

const isGeneralProgress = (text) => generalProgressQuestion.test(text);

function sortPromotionGuides(a, b) {
    return Number(Boolean(b.nextPromotion)) - Number(Boolean(a.nextPromotion)) ||
        compareGuideSources(a, b) || (Number(a.priority) || Infinity) - (Number(b.priority) || Infinity);
}

function comparisonGuides(eligible, primary) {
    if (!primary || guideSource(primary)?.comparison) return [];
    return eligible.filter((candidate) => guideSource(candidate)?.comparison &&
        ((primary.nextPromotion && normalizeGuideText(candidate.nextPromotion ?? '') === normalizeGuideText(primary.nextPromotion)) ||
         (primary.conflictGroup && primary.conflictGroup === candidate.conflictGroup)));
}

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
    if (failedAttemptQuestion.test(text)) {
        const previousGuide = eligible.find((guide) => last?.sourceIds?.includes(guide.id) && guide.nextPromotion);
        if (previousGuide) return [previousGuide];
    }
    const promotionText = ` ${text.replace(/[^a-z0-9 ]+/g, ' ')} `;
    const promotionTargets = promotionQuestion.test(text) ? eligible.filter((guide) => {
        const target = normalizeGuideText(guide.nextPromotion || '').replace(/[^a-z0-9 ]+/g, ' ');
        return target && promotionText.includes(` ${target} `);
    }) : [];
    const askForNewPromotion = /\b(?:reussir|tenter|passer)\s+(?:la\s+)?(?:promotion\s+)(?:[a-z]+\s+){0,3}[a-z]+[\s?.!]*$/u.test(text);
    const explicitTopics = specialisedTopics.filter(([pattern]) => pattern.test(text));
    if (followUp && fightProblem.test(text) && !promotionTargets.length && !directCurrencies.length && !explicitTopics.length) {
        const previous = last?.sourceIds?.flatMap((id) => eligible.filter((guide) => guide.id === id && guide.nextPromotion))[0];
        if (previous) {
            const combat = eligible.find((guide) => guide.id !== previous.id && guide.onFailure && guide.promotion === previous.promotion);
            const stats = eligible.find((guide) => guide.id === 'system-gold-stats');
            return [previous, combat, stats, comparisonGuides(eligible, previous)[0]].filter(Boolean);
        }
    }
    const requiredTopics = explicitTopics.length ? explicitTopics : specialisedTopics.filter(([pattern]) => pattern.test(normalizeGuideText(context)));
    const topicGuides = requiredTopics.length ? eligible.filter((guide) =>
        requiredTopics.some(([, pattern]) => pattern.test(normalizeGuideText([guide.title, guide.tags].join(' '))))) : eligible;
    if (!requiredTopics.length && !categories.length && !promotionTargets.length &&
        (nextPromotionQuestion.test(text) || isGeneralProgress(text))) {
        const progression = eligible.filter((guide) => matchesPromotion(guide, profile.promotion) &&
            (guide.category === 'Promotions / étapes' || (!nextPromotionQuestion.test(text) && guide.category === 'Diamants')))
            .sort(sortPromotionGuides).slice(0, 4);
        const comparison = comparisonGuides(eligible, progression[0]).find((guide) => !progression.includes(guide));
        return comparison ? [...progression, comparison] : progression;
    }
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
    const alternative = comparisonGuides(scope, ranking[0])[0];
    return [...new Map([referenced, ...ranking.slice(0, 4), alternative, ...sameTopicS1, ...ranking.slice(4, 5)].filter(Boolean)
        .map((guide) => [guide.id, guide])).values()].slice(0, 6);
}

export function buildGuideReply(question, guides, profile = {}) {
    const text = normalizeGuideText(question);
    if (/^(?:salut|bonjour|coucou|hello|yo)(?: coach)?[\s!.]*$/u.test(text)) {
        return { answer: 'Salut ! Tu veux qu’on regarde ta prochaine promotion, quoi améliorer ou où dépenser tes ressources ?', sources: [] };
    }
    if (/^(?:ok )?merci(?: beaucoup)?[\s!.]*$/u.test(text)) {
        return { answer: 'Avec plaisir ! Dis-moi ce qui te bloque si tu veux qu’on regarde la suite.', sources: [] };
    }

    const [mainGuide] = guides;
    if (!mainGuide) {
        const needsPromotion = !profile.promotion && (nextPromotionQuestion.test(text) || isGeneralProgress(text));
        const answer = needsPromotion
            ? 'Tu es à quelle promotion et à quelle étape ? Tu peux aussi les ajouter dans « Ma progression ».'
            : 'Je n’ai pas encore de conseil précis pour ça. Quel boss, objet ou écran du jeu veux-tu qu’on regarde ?';
        return { answer, sources: [], missingAnswer: !needsPromotion };
    }
    if (failedAttemptQuestion.test(text) && mainGuide.nextPromotion) {
        return mainGuide.onFailure
            ? { answer: `${mainGuide.onFailure} [1]`, sources: [mainGuide] }
            : { answer: 'Tu meurs avant la fin ou tu arrives au bout du temps sans battre le boss ?', sources: [] };
    }

    const next = matchesPromotion(mainGuide, profile.promotion) && mainGuide.nextPromotion;
    const stage = String(profile.stage ?? '').trim();
    const target = Number(mainGuide.stageTarget);
    const stageContext = next && /^\d+$/.test(stage) && Number.isSafeInteger(target) && target > 0;
    const introduction = stageContext
        ? `À l’étape ${stage}, ${target > Number(stage) ? `tu es à ${target - Number(stage)} étapes du repère conseillé pour ${next}` : `tu as atteint le repère conseillé pour ${next}`}. [1]`
        : '';
    const related = isGeneralProgress(text) && guides.find((guide) => guide.category === 'Diamants' && guide.id !== mainGuide.id);
    const alternate = comparisonGuides(guides, mainGuide).find((guide) => guide.recommendedStage &&
        guide.recommendedStage !== mainGuide.recommendedStage);
    const sources = [mainGuide, related, alternate].filter(Boolean);
    return {
        answer: [
            introduction,
            `${mainGuide.advice} [1]`,
            mainGuide.conditions && `${mainGuide.conditions} [1]`,
            mainGuide.onFailure && `${mainGuide.onFailure} [1]`,
            mainGuide.exceptions && `${mainGuide.exceptions} [1]`,
            related && `${related.advice} [2]`,
            alternate && `${alternate.advice} [${sources.length}]`,
        ].filter(Boolean).join('\n\n'),
        sources,
    };
}
