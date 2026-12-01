import assert from 'node:assert/strict';
import test from 'node:test';
import { selectCoachContext } from '../src/data/coachConversation.js';

const makeGuide = (id, info) => ({ id, status: 'published', server: 'Slayer Legend s2', ...info });
const guides = [
    makeGuide('metal', { title: 'Métal démoniaque', nextPromotion: 'Métal démoniaque', category: 'Promotions / étapes' }),
    makeGuide('familiers', { title: 'Après Métal démoniaque : familiers', advice: 'Vise le trio Hi, Ku et Na.', category: 'Diamants' }),
    makeGuide('ragnablood', { title: 'Ragnablood', nextPromotion: 'Ragnablood', category: 'Promotions / étapes' }),
    makeGuide('reliques', { title: 'Reliques après Ragnablood', advice: 'Vise le niveau 100.', category: 'Diamants' }),
    makeGuide('farm', { title: 'Comparer le temps de farm', advice: 'Refais un test demain si le bonus change.', category: 'Équipement' }),
    makeGuide('boss', { title: 'Gigarock : quel build pour le boss ?', advice: 'Utilise Éclair rouge sur le bouclier.', nextPromotion: 'Gigarock', category: 'Promotions / étapes' }),
    makeGuide('orbe', { title: 'Obtenir un accessoire mythique', advice: 'Pense à l’orbe noire quand tu progresses.', category: 'Équipement' }),
];

test('a promotion achieved by the player is context, not the next boss they are asking about', () => {
    assert.equal(selectCoachContext(guides, 'Je viens de passer Métal démoniaque. Quel objectif pour Hi, Ku et Na ?')[0]?.id, 'familiers');
    assert.equal(selectCoachContext(guides, 'Je viens de passer Ragnablood, je vise quel niveau pour les reliques ?')[0]?.id, 'reliques');
    assert.equal(selectCoachContext(guides, 'Comment passer Gigarock si je bloque au bouclier ?')[0]?.id, 'boss');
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
