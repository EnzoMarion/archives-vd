import assert from 'node:assert/strict';
import test from 'node:test';
import { captureObservation, captureQuestion, extractDiagnosisFields } from '../src/data/coachCapture.js';
import { attemptAdvice, getPromotionPlan, promotionKey, stageBand } from '../src/data/promotionProgress.js';
import { systemGuides } from '../src/data/coachSystemGuides.js';

test('prepares editable game evidence from profile, boss and shop text', () => {
    const equipment = extractDiagnosisFields('Promotion actuelle : Nox Sombre\nÉtape : 947\nORR niveau 700\nPseudo : caché');
    assert.equal(equipment.kind, 'equipment');
    assert.equal(equipment.stage, '947');
    assert.equal(equipment.equipment, 'ORR · niv. 700');
    assert.ok(!('gameName' in equipment));
    const boss = extractDiagnosisFields('Boss : Abysses Bleues\nPV restants du boss : 18%\nTemps restant : 00:00');
    assert.equal(boss.kind, 'boss');
    assert.equal(boss.boss, 'Abysses Bleues');
    assert.match(captureObservation('boss', boss), /temps est à zéro/);
    assert.doesNotMatch(captureQuestion('boss', { ...boss, gameName: 'caché' }), /caché/);
    const shop = extractDiagnosisFields('Boutique\nÉmeraudes : 800\nCoffre bleu — Prix : 1 200 émeraudes');
    assert.equal(shop.kind, 'shop');
    assert.match(captureObservation('shop', shop), /400/);
    assert.equal(captureObservation('shop', { ...shop, emeralds: '1500' }), '');
});

test('grounds the next milestone and budget in the current promotion and own attempt', () => {
    const base = { status: 'published', server: 'Slayer Legend s2', promotion: 'Nox Sombre / Dark Nox' };
    const milestone = { ...base, title: 'Abysses Bleues', nextPromotion: 'Abysses Bleues', stageTarget: 955, category: 'Promotions / étapes' };
    const budget = { ...base, title: 'Diamants pour Terra', advice: 'Vise Terra si elle te manque.', category: 'Diamants' };
    const attempt = { promotion: 'abysses-bleues', stage: 947, outcome: 'died' };
    const plan = getPromotionPlan([milestone, budget], { promotion: 'Dark Nox', stage: '947', diamonds: '2100' }, [attempt]);
    assert.equal(plan.milestone.stageTarget, 955);
    assert.equal(plan.budget.stock, 2100);
    assert.equal(plan.latest, attempt);
    assert.match(attemptAdvice(systemGuides, attempt).text, /un élément de survie/);
    assert.equal(promotionKey('Blue Abyssal'), 'abysses-bleues');
    assert.equal(stageBand(947), 925);
});
