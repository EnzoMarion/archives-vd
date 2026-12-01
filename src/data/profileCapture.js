const number = '([0-9]{1,3}(?:[ .\\u00a0\\u202f,][0-9]{3})+|[0-9]+)';
const numberFields = {
    stage: 'etape(?: actuelle| maximale| atteinte)?|stage(?: cleared| current)?|niveau d.etape',
    diamonds: 'diamants?|diamonds?',
    emeralds: 'emeraudes?|emeralds?',
};

export const profileLabels = {
    gameName: 'Pseudo',
    promotion: 'Promotion',
    stage: 'Étape',
    diamonds: 'Diamants',
    emeralds: 'Émeraudes',
    equipment: 'Équipement',
    skills: 'Compétences',
    spirits: 'Esprits',
    souls: 'Âmes',
};
export const inventoryFields = ['equipment', 'skills', 'spirits', 'souls'];

const ranks = [
    ['Nox Sombre', 'dark nox|nox sombre'],
    ['Abysses Bleues', 'blue abyss(?:al)?|abysses? bleues?'],
    ['Infinaute', 'infinaut[e]?'],
    ['Warfrost', 'warfrost|guerre de givre'],
    ['Ragnablood', 'ragnablood'],
    ['Dragonos', 'dragonos'],
    ['Métal Démoniaque', 'demon metal|metal demoniaque'],
    ['Black Mithril', 'black mithril|mithril noir'],
    ['Ether', 'ether'],
    ['Adamant', 'adamant'],
    ['Cyclos', 'cyclos'],
    ['Gigarock', 'gigarock'],
    ['Eisenhart', 'eisenhart'],
];

const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const hasWord = (text, name) => new RegExp(`\\b(?:${name})\\b`, 'u').test(text);

export function extractProfileFields(text) {
    const normalized = normalize(text);
    const fields = {};
    for (const [field, labels] of Object.entries(numberFields)) {
        const pattern = new RegExp(`\\b(?:${labels})(?:[ \\t]*\\(facultatif\\))?[ \\t:#.–-]*(?:\\r?\\n[ \\t]*){0,2}${number}(?![\\d.,]|[ \\t]+[0-9]|[ \\t]*[kmbt]\\b)`, 'gi');
        const matches = [...new Set([...normalized.matchAll(pattern)].map((match) => match[1].replace(/\D/g, '')))];
        if (matches.length === 1 && Number.isSafeInteger(Number(matches[0]))) fields[field] = matches[0];
    }
    const names = ranks.filter(([, aliases]) => hasWord(normalized, aliases));
    const labeledRank = normalized.match(/\b(?:promotion actuelle|current promotion|promotion)\b[ \t:：–-]*(?:\r?\n[ \t]*)?([^\r\n]{2,50})/u)?.[1];
    const labeledNames = labeledRank ? ranks.filter(([, aliases]) => hasWord(labeledRank, aliases)) : [];
    if (labeledNames.length === 1) fields.promotion = labeledNames[0][0];
    else if (names.length === 1) fields.promotion = names[0][0];
    const gameName = text.match(/(?:^|\n)[ \t]*(?:pseudo(?: slayer legends?)?|nom du personnage|character name|nickname)[ \t]*(?:[:：][ \t]*|(?:\r?\n[ \t]*){1,2})([^\r\n]{1,32})(?=\r?$|\r?\n)/iu)?.[1]?.trim();
    if (gameName) fields.gameName = gameName;

    if (/\b(?:esprits?|spirits?)\b/u.test(normalized)) {
        const spirits = [['Sala', 'sala'], ['Loar', 'loar'], ['Noah', 'noah'], ['Zappy', 'zappy'], ['Todd', 'todd'], ['Maman', 'maman|mum'], ['Kart', 'kart'], ['Bo', 'bo'], ['Luga', 'lugga?'], ['Herj', 'herj'], ['Radon', 'radon']];
        const visible = spirits.filter(([, alias]) => hasWord(normalized, alias)).map(([name]) => name);
        if (visible.length) fields.spirits = visible.join(', ');
    }
    if (/\b(?:competences?|skills?)\b/u.test(normalized)) {
        const skills = ['Rave', 'Dancing Wave', 'Blizzard', 'Wrath of Gods', 'Strong Current', 'Flowing Blade', 'Speed Sword', 'Meditation', 'Brûlure du guerrier'];
        const exclusions = /\b(?:sauf|manque|manquante?s?|sans|except|missing|locked|verrouillee?s?)\b/u;
        const skillLines = normalized.split(/\r?\n/);
        const visible = skills.filter((skill) => {
            const mentions = skillLines.filter((line) => hasWord(line, normalize(skill)));
            return mentions.length > 0 && mentions.every((line) => !exclusions.test(line));
        });
        if (visible.length) fields.skills = visible.join(', ');
    }
    const equipment = [
        ['Orbe de l’espoir', 'orbe de l.espoir|orb of hope'],
        ['Orbe immortel', 'orbe immortel|immortal orb'],
        ['ORR', 'orr'],
        ['Terra', 'terra'],
        ['Seed', 'seed'],
        ['Nova', 'nova'],
    ];
    const foundEquipment = equipment.flatMap(([name, aliases]) => {
        const match = normalized.match(new RegExp('\\b(?:' + aliases + ')\\b(?:[ \\t:–-]*(?:\\n[ \\t]*)?(?:niveau|level|niv\\.?|lvl\\.?|lv\\.?|vl\\.?)\\s*([1-9][0-9]*))?', 'u'));
        return match ? [match[1] ? name + ' · niv. ' + match[1] : name] : [];
    });
    if (foundEquipment.length) fields.equipment = foundEquipment.join(', ');
    const souls = [...text.matchAll(/(?:^|\r?\n)[ \t]*(?:[âa]mes?|souls?)[ \t]*[:：][ \t]*([^\r\n]{2,100})/giu)]
        .map((match) => match[1].trim()).filter(Boolean);
    if (souls.length) fields.souls = [...new Set(souls)].join(', ');
    return fields;
}
