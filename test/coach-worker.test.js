import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { generateKeyPairSync, sign } from 'node:crypto';
import test from 'node:test';
import { handleCoach } from '../coach-worker.js';

const origin = 'https://archives-vd.vercel.app';
const workerUrl = 'https://example.workers.dev/coach';
const allowed = new Set([origin]);

test('requires a permitted origin and authentication for coach requests', async () => {
    const env = { COACH_AI_ENABLED: 'true', COACH_LIMIT: { limit() {} }, AI: { run() {} } };
    const request = (method, from) => new Request(workerUrl, { method, headers: { Origin: from } });
    assert.equal((await handleCoach(request('OPTIONS', 'https://unrelated.example'), env, allowed)).status, 403);
    assert.equal((await handleCoach(request('OPTIONS', origin), env, allowed)).status, 204);
    assert.deepEqual(await (await handleCoach(request('GET', origin), env, allowed)).json(), { available: true, conversation: 4 });
    assert.equal((await handleCoach(request('POST', origin), env, allowed)).status, 401);
});

test('authenticates, scopes the evidence and declines unsupported topics before calling the model', async (context) => {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const now = Math.floor(Date.now() / 1000);
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const header = encode({ alg: 'RS256', kid: 'local-test-key' });
    const claims = encode({
        aud: 'archives-vd-loghorizon', iss: 'https://securetoken.google.com/archives-vd-loghorizon',
        sub: 'discord:local-test', exp: now + 60, iat: now - 1, auth_time: now - 1,
        discordMember: true, discordVerifiedUntil: (now + 60) * 1000,
    });
    const message = `${header}.${claims}`;
    const token = `${message}.${sign('sha256', Buffer.from(message), privateKey).toString('base64url')}`;

    const document = (id, fields) => ({ document: { name: `coachGuides/${id}`, fields: Object.fromEntries(
        Object.entries({ status: 'published', server: 'Slayer Legend s2', ...fields }).map(([name, value]) => [name, { stringValue: value }]),
    ) } });
    context.mock.method(globalThis, 'fetch', async (url) => {
        if (url.includes('/jwk/')) {
            return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'local-test-key' }] });
        }
        return Response.json([
            document('abysses', { title: 'Abysses Bleues : gérer le chronomètre', advice: 'Ramasse la conque après chaque vague.', category: 'Compétences' }),
            document('diamants', { title: 'Diamants pour Terra à Nox Sombre', advice: 'Si Terra manque, privilégie la classe.', category: 'Diamants' }),
            document('reliques', { title: 'Reliques après Ragnablood', advice: 'La route vise le niveau 100.', category: 'Diamants' }),
        ]);
    });

    let prompt;
    let completion = 'Voir le conseil de la fiche [1].';
    const env = { COACH_AI_ENABLED: 'true', COACH_LIMIT: { limit: async () => ({ success: true }) }, AI: {
        run: async (_name, options) => {
            prompt = JSON.parse(options.messages.at(-1).content);
            return { response: completion };
        },
    } };
    const post = (body) => handleCoach(new Request(workerUrl, {
        method: 'POST',
        headers: { Origin: origin, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    }), env, allowed);

    assert.equal((await post({ question: 'Où mettre mes diamants ?', consent: false })).status, 400);
    const gap = await (await post({ question: 'Quel build pour réussir la promotion Sardonyx ?', consent: true })).json();
    assert.deepEqual(gap.sourceIds, []);
    assert.equal(prompt, undefined);
    const specialization = await (await post({ question: 'Quelle spécialisation de compétence pour le boss ?', consent: true })).json();
    assert.deepEqual(specialization.sourceIds, ['system-skill-specialization']);
    assert.equal(prompt.fiches[0].origine, 'Viltho');
    assert.equal(prompt.fiches[0].statut, 'community');

    const history = [
        { question: 'Je suis Nox Sombre, où mettre mes diamants pour Terra ?', answer: 'Commence par vérifier ta classe.', sourceIds: ['diamants'] },
        { question: 'Reformule en une phrase.', answer: 'Débloque Terra si elle te manque.', sourceIds: ['diamants'] },
    ];
    const reply = await (await post({ question: 'Et si Terra est déjà obtenue ?', history, consent: true, gameName: 'privé',
        inventory: { diamonds: '2100', equipment: 'Terra et ORR', gameName: 'privé' } })).json();
    assert.deepEqual(prompt.historique, history.map(({ question, answer }) => ({ question, answer })));
    assert.equal(prompt.gameName, undefined);
    assert.deepEqual(prompt.inventaire, { diamonds: '2100', equipment: 'Terra et ORR' });
    assert.equal(reply.sourceIds[0], 'diamants');
    assert.match(reply.answer, /\[1\]/);

    const reliques = await (await post({ question: 'Je viens de passer Ragnablood, je vise quel niveau pour les reliques ?', consent: true })).json();
    assert.equal(reliques.sourceIds[0], 'reliques');
    completion = 'Cette citation ne correspond à aucune fiche [99].';
    const badCitation = await (await post({ question: 'Comment gérer le chronomètre à Abysses Bleues ?', consent: true })).json();
    assert.equal(badCitation.answer, '');
    assert.equal(badCitation.sourceIds[0], 'abysses');
    completion = 'Un conseil sourcé [1].\n\nUne autre affirmation sans source.';
    assert.equal((await (await post({ question: 'Comment gérer le chronomètre à Abysses Bleues ?', consent: true })).json()).answer, '');
    completion = 'Ramasse la conque après chaque vague [1].\n\nQUESTION: Tu meurs avant la fin ?';
    const withFollowUp = await (await post({ question: 'Comment gérer le chronomètre à Abysses Bleues ?', consent: true })).json();
    assert.equal(withFollowUp.answer, 'Ramasse la conque après chaque vague [1].\n\nTu meurs avant la fin ?');
});
