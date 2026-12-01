import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGuideReply, selectCoachContext } from '../src/data/coachConversation.js';
import { guideSource, withSystemGuides } from '../src/data/coachGuides.js';
import { systemGuides } from '../src/data/coachSystemGuides.js';

const makeGuide = (id, info) => ({ id, status: 'published', server: 'Slayer Legend s2', ...info });
const guides = [
    makeGuide('metal', { title: 'Métal démoniaque', nextPromotion: 'Métal démoniaque', category: 'Promotions / étapes' }),
    makeGuide('familiers', { title: 'Après Métal démoniaque : familiers', advice: 'Vise le trio Hi, Ku et Na.', category: 'Diamants' }),
    makeGuide('ragnablood', { title: 'Ragnablood', nextPromotion: 'Ragnablood', category: 'Promotions / étapes' }),
    makeGuide('reliques', { title: 'Reliques après Ragnablood', advice: 'Vise le niveau 100.', category: 'Diamants' }),
    makeGuide('farm', { title: 'Comparer le temps de farm', advice: 'Refais un test demain si le bonus change.', category: 'Équipement' }),
    makeGuide('boss', { title: 'Gigarock : quel build pour le boss ?', advice: 'Utilise Éclair rouge sur le bouclier.', nextPromotion: 'Gigarock', category: 'Promotions / étapes' }),
    makeGuide('orbe', { title: 'Obtenir un accessoire mythique', advice: 'Pense à l’orbe noire quand tu progresses.', category: 'Équipement' }),
    makeGuide('orr', { title: 'ORR et doublons M1 : en garder pour Nova ou les constellations', category: 'Armes' }),
];

test('a promotion achieved by the player is context, not the next boss they are asking about', () => {
    assert.equal(selectCoachContext(guides, 'Je viens de passer Métal démoniaque. Quel objectif pour Hi, Ku et Na ?')[0]?.id, 'familiers');
    assert.equal(selectCoachContext(guides, 'Je viens de passer Ragnablood, je vise quel niveau pour les reliques ?')[0]?.id, 'reliques');
    assert.equal(selectCoachContext(guides, 'Comment passer Gigarock si je bloque au bouclier ?')[0]?.id, 'boss');
});

test('uses the saved promotion for short questions and answers from a guide without the model', () => {
    const profile = { promotion: 'Nox Sombre', stage: '947' };
    const milestone = makeGuide('abysses', {
        title: 'Abysses Bleues', category: 'Promotions / étapes', promotion: 'Nox Sombre / Dark Nox',
        nextPromotion: 'Abysses Bleues', stageTarget: 955, advice: 'Vise l’étape 955.',
        onFailure: 'Regarde si tu manques de temps ou de survie.',
    });
    const diamonds = makeGuide('terra', {
        title: 'Diamants pour Terra', promotion: 'Nox Sombre', category: 'Diamants', advice: 'Vise Terra si elle te manque.',
    });
    const catalog = [...guides, milestone, diamonds];
    for (const question of ['Quelle est ma prochaine promotion ?', 'c’est quoi la prochaine promo ?', 'Quoi faire ?', 'Que dois-je améliorer en priorité ?']) {
        const hits = selectCoachContext(catalog, question, [], profile);
        assert.equal(hits[0]?.id, milestone.id, question);
        assert.match(buildGuideReply(question, hits, profile).answer, /8 étapes.*Abysses Bleues.*\[1\]/);
    }
    const question = 'Quoi améliorer en premier ?';
    const answer = buildGuideReply(question, selectCoachContext(catalog, question, [], profile), profile);
    assert.match(answer.answer, /Vise Terra si elle te manque\. \[2\]/);
    assert.deepEqual(answer.sources.map(({ id }) => id), ['abysses', 'terra']);
    const followUp = 'Et si je rate ?';
    const history = [{ question, sourceIds: ['abysses', 'terra'] }];
    const related = selectCoachContext(catalog, followUp, history, profile);
    assert.equal(buildGuideReply(followUp, related, profile).answer, 'Regarde si tu manques de temps ou de survie. [1]');
    assert.match(buildGuideReply('Quoi faire ?', []).answer, /quelle promotion/);
    assert.match(buildGuideReply('Je bloque', [], profile).answer, /Quel boss, objet ou écran/);
    assert.match(buildGuideReply('Salut !', []).answer, /^Salut/);
});

test('only offers reporting when a question has no matching guide', () => {
    const profile = { promotion: 'Nox Sombre', stage: '947' };
    assert.equal(buildGuideReply('Quel bonus dans le nouveau mode ?', [], profile).missingAnswer, true);
    assert.ok(!buildGuideReply('Quelle est ma prochaine promotion ?', []).missingAnswer);
    assert.ok(!buildGuideReply('Salut !', []).missingAnswer);
    assert.ok(!buildGuideReply('Et si je rate ?', [guides[0]], profile).missingAnswer);
    assert.ok(!buildGuideReply('Où mettre mes diamants ?', [{ advice: 'Vise Terra.' }], profile).missingAnswer);
});

test('finds the dedicated sourced guide for each of the 17 audited gaps', () => {
    const catalog = withSystemGuides(guides, systemGuides);
    const cases = [
        ['gold-stats', 'Comment répartir mon or entre ATK, PV et dégâts critiques ?'],
        ['growth', 'Dans quel ordre attribuer mes points de croissance ?'],
        ['dice', 'Dans quel ordre optimiser mes dés et les options de promotion ?'],
        ['training-diary', 'Quelles statistiques monter avec les surpoints du journal entraînement ?'],
        ['latent-power', 'Comment répartir mon pouvoir latent au Sanctuaire de la flamme ?'],
        ['black-orb-resonance', 'Comment investir dans la résonance élémentaire de mon Black Orb ?'],
        ['companion-equipment', 'Quel équipement de compagnon améliorer avec 4 000 émeraudes ?'],
        ['skill-specialization', 'Quelle page de spécialisation de compétence choisir pour boss ?'],
        ['beast-awakening', 'Quelles bêtes éveiller après avoir rempli la collection ?'],
        ['spacetime-rift', 'Quel build pour la Fissure dimensionnelle ?'],
        ['cyclic-forest', 'Comment progresser dans la Forêt de la Circulation et gérer les cristaux ?'],
        ['mine-training-cave', 'Comment répartir mes plumes entre la Mine et la Grotte d’entraînement ?'],
        ['dragon-valley', 'Quel build changer pour la Vallée du Dragon et la bête divine ?'],
        ['astrology', 'Quel bonus astrologique viser à la Place ?'],
        ['constellation-nova', 'Quel nœud de constellation monter après Nova ?'],
        ['event-shop', 'Que vaut le coup dans la boutique de l’événement saisonnier de décembre ?'],
        ['crimson-knight', 'Quel build et quel niveau pour réussir la promotion Crimson Knight ?'],
    ];
    assert.equal(new Set(systemGuides.map(({ id }) => id)).size, systemGuides.length);
    for (const [id, question] of cases) {
        const [guide] = selectCoachContext(catalog, question);
        assert.equal(guide?.id, `system-${id}`, question);
        assert.ok(guide.advice && guide.channel && guide.date && guideSource(guide)?.type, id);
    }

    const history = [{ question: 'Comment investir dans la résonance de l’orbe noire ?', sourceIds: ['system-black-orb-resonance'] }];
    assert.equal(selectCoachContext(catalog, 'Et si je suis presque au prochain seuil ?', history)[0]?.id, 'system-black-orb-resonance');
    assert.equal(selectCoachContext(catalog, 'Tu peux préciser la source 1 ?', history)[0]?.id, 'system-black-orb-resonance');
    assert.equal(selectCoachContext(catalog, 'ORR 750, je garde mes armes M1 pour Nova ou pour les constellations ?')[0]?.id, 'orr');
    assert.deepEqual(selectCoachContext(catalog, 'Un billet de train pour Lisbonne ?'), []);
});

test('keeps the original guild route and an independent comparison for the same promotion', () => {
    const mithril = makeGuide('mithril', {
        title: 'Mithril, repère S2', category: 'Promotions / étapes',
        promotion: 'Or / Gold', nextPromotion: 'Mithril', recommendedStage: 'Vers 160',
        advice: 'Vise environ 160.',
    });
    const catalog = withSystemGuides([mithril], systemGuides);
    const question = 'Quelle est ma prochaine promotion ?';
    const hits = selectCoachContext(catalog, question, [], { promotion: 'Or' });
    assert.deepEqual(hits.map(({ id }) => id), ['mithril', 'system-mithril-comparison']);
    const reply = buildGuideReply(question, hits, { promotion: 'Or' });
    assert.match(reply.answer, /160.*\[1\]/);
    assert.match(reply.answer, /145.*\[2\]/);
    const history = [{ question, sourceIds: hits.map(({ id }) => id) }];
    const followUp = selectCoachContext(catalog, 'Et si je meurs avant la fin ?', history, { promotion: 'Or' });
    assert.deepEqual(followUp.map(({ id }) => id), ['mithril', 'system-gold-stats', 'system-mithril-comparison']);
    for (const [question, id] of [
        ['Rave stocke combien de secondes ?', 'system-rave-window'],
        ['Je veux farmer les cubes. Vagues de 4 ou 18 ?', 'system-farm-wave-size'],
        ['Ma Luna ne rend pas assez de mana, que vérifier ?', 'system-early-mana'],
    ]) {
        assert.equal(selectCoachContext(catalog, question)[0]?.id, id, question);
    }
});

test('requires a focused source for specialised content and new promotion fights', () => {
    for (const question of [
        'Comment investir dans la résonance élémentaire de mon Black Orb ?',
        'Quel build pour la Fissure dimensionnelle ?',
        'Quel bonus astrologique viser à la Place ?',
        'Quel build et quel niveau pour réussir la promotion Crimson Knight ?',
        'Quel temps à Lisbonne demain ?',
    ]) {
        assert.deepEqual(selectCoachContext(guides, question), [], question);
    }

    const resonance = makeGuide('resonance', { title: 'Orbe noire : résonance', category: 'Équipement' });
    assert.equal(selectCoachContext([...guides, resonance], 'Comment investir dans la résonance élémentaire de mon Black Orb ?')[0]?.id, 'resonance');
});
