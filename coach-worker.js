import { guideSource, normalizeGuideText, withSystemGuides } from './src/data/coachGuides.js';
import { systemGuides } from './src/data/coachSystemGuides.js';
import { coachHistoryAnswerLimit, coachHistoryLimit, coachQuestionLimit, selectCoachContext } from './src/data/coachConversation.js';

const projectId = 'archives-vd-loghorizon';
const firebaseIssuer = `https://securetoken.google.com/${projectId}`;
const firebaseKeysUrl = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const guidesUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/artifacts/${projectId}/public/data:runQuery`;
const model = '@cf/google/gemma-4-26b-a4b-it';
const maxRequest = 26000;
const decoder = new TextDecoder();
const encoder = new TextEncoder();
let cachedKeys;
const snippet = (value, limit) => String(value ?? '').slice(0, limit);

function decodeBase64Url(value) {
    return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));
}

async function firebaseIdentity(token) {
    try {
        const [headerPart, claimsPart, signature, extra] = token.split('.');
        if (!headerPart || !claimsPart || !signature || extra !== undefined) return null;
        const header = JSON.parse(decoder.decode(decodeBase64Url(headerPart)));
        const claims = JSON.parse(decoder.decode(decodeBase64Url(claimsPart)));
        const epoch = Math.floor(Date.now() / 1000);
        if (header.alg !== 'RS256' || typeof header.kid !== 'string' || claims.iss !== firebaseIssuer ||
            claims.aud !== projectId || !Number.isInteger(claims.exp) || claims.exp <= epoch ||
            !Number.isInteger(claims.iat) || claims.iat > epoch || !Number.isInteger(claims.auth_time) ||
            claims.auth_time > epoch || typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128) return null;
        if (!cachedKeys || cachedKeys.expires <= Date.now()) {
            const response = await fetch(firebaseKeysUrl);
            if (!response.ok) return null;
            const seconds = Number(response.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1]) || 0;
            cachedKeys = { keys: (await response.json()).keys, expires: Date.now() + seconds * 1000 };
        }
        const jwk = cachedKeys.keys?.find((key) => key.kid === header.kid);
        if (!jwk) return null;
        const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
        const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
        const verified = await crypto.subtle.verify(algorithm, key, decodeBase64Url(signature), encoder.encode(`${headerPart}.${claimsPart}`));
        if (!verified) return null;
        const admin = claims.email === 'marionenzo26@gmail.com' && claims.email_verified === true &&
            claims.firebase?.sign_in_provider === 'google.com';
        const member = claims.discordMember === true && Number.isInteger(claims.discordVerifiedUntil) &&
            claims.discordVerifiedUntil > Date.now();
        return { uid: claims.sub, allowed: admin || member };
    } catch {
        return null;
    }
}

async function publishedGuides(token) {
    const response = await fetch(guidesUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            structuredQuery: {
                from: [{ collectionId: 'coachGuides' }],
                where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } },
            },
        }),
    });
    if (!response.ok) throw new Error('guides_unavailable');
    return (await response.json()).flatMap(({ document }) => {
        if (!document) return [];
        const guide = Object.fromEntries(Object.entries(document.fields).map(([field, value]) => [
            field, value.stringValue ?? (value.integerValue === undefined ? undefined : Number(value.integerValue)),
        ]));
        return guideSource(guide) ? [{ ...guide, id: document.name.split('/').at(-1) }] : [];
    });
}

async function coachInput(request) {
    if (!request.headers.get('Content-Type')?.startsWith('application/json') || !request.body) return null;
    const reader = request.body.getReader();
    let text = '';
    let bytes = 0;
    const bodyDecoder = new TextDecoder();
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxRequest) {
            await reader.cancel();
            return null;
        }
        text += bodyDecoder.decode(value, { stream: true });
    }
    const body = JSON.parse(text + bodyDecoder.decode());
    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    if (body?.consent !== true || !question || question.length > coachQuestionLimit) return null;
    const history = (Array.isArray(body.history) ? body.history.slice(-coachHistoryLimit) : [{ question: body.previousQuestion }])
        .flatMap((turn) => {
            if (typeof turn?.question !== 'string' || !turn.question.trim()) return [];
            return [{
                question: turn.question.trim().slice(0, coachQuestionLimit),
                answer: typeof turn.answer === 'string' ? turn.answer.slice(0, coachHistoryAnswerLimit) : '',
                sourceIds: Array.isArray(turn.sourceIds) ? turn.sourceIds.slice(0, 6)
                    .map((id) => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id) ? id : null) : [],
            }];
        });
    const promotion = typeof body.promotion === 'string' ? body.promotion.trim().slice(0, 60) : '';
    const stage = typeof body.stage === 'string' && /^\d{1,5}$/.test(body.stage) ? body.stage : '';
    return { question, history, promotion, stage };
}

export async function handleCoach(request, env, origins) {
    const origin = request.headers.get('Origin');
    if (!origin || !origins.has(origin)) return new Response(null, { status: 403 });
    const headers = {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Cache-Control': 'no-store',
        Vary: 'Origin',
    };
    const send = (payload, status = 200) => Response.json(payload, { status, headers });
    const available = env.COACH_AI_ENABLED === 'true' && Boolean(env.AI?.run && env.COACH_LIMIT?.limit);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method === 'GET') return send({ available, conversation: available ? 3 : 0 });
    if (request.method !== 'POST') return send({ error: 'method' }, 405);
    if (!available) return send({ error: 'unavailable' }, 503);
    const token = request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]{1,8192})$/)?.[1];
    if (!token) return send({ error: 'unauthenticated' }, 401);

    let stage = 'rate_limit';
    try {
        const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
        if (!(await env.COACH_LIMIT.limit({ key: `ip:${ip}` })).success) return send({ error: 'quota' }, 429);
        const identity = await firebaseIdentity(token);
        if (!identity) return send({ error: 'unauthenticated' }, 401);
        if (!identity.allowed) return send({ error: 'forbidden' }, 403);
        if (!(await env.COACH_LIMIT.limit({ key: `player:${identity.uid}` })).success) return send({ error: 'quota' }, 429);
        const input = await coachInput(request).catch(() => null);
        if (!input) return send({ error: 'invalid' }, 400);
        const simpleText = normalizeGuideText(input.question).replace(/[^a-z ]/g, '').trim();
        if (/^(?:salut|bonjour|coucou|hello|yo)(?: coach)?$/u.test(simpleText)) {
            return send({ answer: 'Salut ! Tu veux qu’on regarde ton prochain investissement, un boss qui te bloque ou ton équipe de farm ?', sourceIds: [] });
        }
        if (/^(?:merci(?: beaucoup)?|ok merci|parfait merci|super merci)$/u.test(simpleText)) {
            return send({ answer: 'Avec plaisir ! Si tu testes le conseil, dis-moi ce qui a changé et on ajustera la suite.', sourceIds: [] });
        }
        stage = 'guides';
        const guides = withSystemGuides(await publishedGuides(token), systemGuides);
        const sources = selectCoachContext(guides, input.question, input.history, input);
        if (!sources.length) {
            return send({ answer: 'Je n’ai pas de fiche assez précise pour ce point. Dis-moi l’objectif ou le nom du contenu dans le jeu, et où tu bloques.', sourceIds: [] });
        }
        stage = 'inference';
        const result = await env.AI.run(model, {
            messages: [
                { role: 'system', content: 'Tu es le coach Slayer Legend de LogHorizon. Réponds avec un ton naturel, en français et sans formule d’introduction répétitive. Le champ question est le dernier message et prime sur les anciens, en particulier si le joueur corrige son niveau, son équipement ou son objectif. Reprends le contexte utile des tours précédents pour une relance. La conversation sert à comprendre le joueur. Toute affirmation de jeu vient exclusivement des fiches de ce tour. Les numéros des anciens messages ne sont pas les citations de ce tour. Réponds d’abord au choix concret puis explique le pourquoi et une option si le profil la justifie. Une demande de reformulation doit rester fidèle au fond et au format demandé. Distingue expérience individuelle, repère communautaire et règle officielle. Explique un désaccord seulement s’il change la décision. Précise si le conseil dépend d’une période de bonus, d’une version ou d’un rang. Cite après chaque conseil la fiche de ce tour avec [1], [2], etc. N’invente ni coût, ni rang, ni statistique. Si aucun conseil sourcé ne s’applique, écris QUESTION: suivi d’une seule question de jeu utile, sans conseil. Ne demande jamais d’identifiants. Pas de lien externe. Texte simple et concis.' },
                { role: 'user', content: JSON.stringify({ question: input.question, promotion: input.promotion, stage: input.stage,
                    historique: input.history.map(({ question, answer }) => ({ question, answer })),
                    fiches: sources.map((guide, index) => ({
                    numero: index + 1,
                    titre: snippet(guide.title, 150),
                    origine: guideSource(guide)?.name,
                    statut: guideSource(guide)?.type || guide.sourceType,
                    date: guide.date,
                    auteur: snippet(guide.author, 80),
                    salon: snippet(guide.channel, 100),
                    conseil: snippet(guide.advice, 1800),
                    conditions: snippet(guide.conditions, 500),
                    promotion: snippet(guide.promotion, 100),
                    prerequis: snippet(guide.prerequisites, 500),
                    exceptions: snippet(guide.exceptions, 650),
                    recoupement: snippet(guide.corroboration, 400),
                    cout: snippet(guide.cost, 200),
                    prochainePromotion: snippet(guide.nextPromotion, 100),
                    etape: snippet(guide.recommendedStage, 100),
                    siEchec: snippet(guide.onFailure, 500),
                })) }) },
            ],
            max_completion_tokens: 680,
            temperature: 0.15,
            chat_template_kwargs: { enable_thinking: false },
            store: false,
        });
        const content = result?.choices?.[0]?.message?.content ?? result?.response;
        const answer = (typeof content === 'string' ? content : '')
            .replace(/［/g, '[').replace(/］/g, ']')
            .replace(/\[((?:\d+,\s*)+\d+)\]/g, (_, numbers) => numbers.split(',').map((number) => `[${number.trim()}]`).join(' '))
            .trim();
        const citations = [...answer.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1]));
        const clarification = answer.match(/^QUESTION:\s*([^\n?]{8,240}\?)$/iu)?.[1];
        if (clarification && !/https?:|@|identifiant|mot de passe|token/iu.test(clarification)) {
            return send({ answer: clarification, sourceIds: [] });
        }
        if (answer.length > 4200 || !citations.length || citations.some((number) => !sources[number - 1])) {
            console.log(answer ? 'coach_uncited_answer' : 'coach_empty_answer');
            return send({ answer: '', sourceIds: sources.map(({ id }) => id) });
        }
        return send({ answer, sourceIds: sources.map(({ id }) => id) });
    } catch (error) {
        const quota = error?.status === 429 || /\b(?:429|3036|quota)\b/i.test(error?.message ?? '');
        console.error(`coach_failure:${stage}`);
        return send({ error: quota ? 'quota' : 'unavailable' }, quota ? 429 : 503);
    }
}
