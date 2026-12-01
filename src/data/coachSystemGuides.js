const progression = ['viltho', 'Enhance, Growth, Promotion and Classes', '2026-09-14'];
const daily = ['gori', 'Choses à faire chaque jour', '2026-11-04'];
const patch = (version, date) => ['gear2', `Notes de la version ${version}`, date];
const novemberUpdate = 'Annonce du GM du 19/11/2026, relayée par Bisonbeast22 dans r/SlayerLegend · avis Naver nº 305529.';
const card = (id, category, title, tags, [publicationId, channel, date], advice, details = {}) => ({
    id: `system-${id}`, category, title, tags, publicationId, channel, date, advice,
    status: 'published', ...details,
});

export const systemGuides = [
    card('gold-stats', 'Progression', 'Or et statistiques de combat', 'gold atk attaque pv crit death strike', progression,
        'Si tu survis mais manques de dégâts, compare le prix du prochain palier d’ATK à celui des critiques. Vérifie d’abord ton taux critique si Frappe mortelle (Death Strike) est encore verrouillée. Une fois débloquée, distingue sa chance de déclenchement de ses dégâts. Mets une partie de l’or dans les PV ou la récupération si tu meurs avant la fin du combat.', {
            conditions: 'Un palier d’ATK peut valoir davantage que des niveaux intermédiaires. Si Frappe mortelle est au plafond, regarde les épreuves de Connaissances croissantes.',
            exceptions: 'Le plafond et les coûts évoluent avec les mises à jour. Pour chiffrer ton prochain achat, il faut les niveaux et les prix affichés dans ton onglet Amélioration.',
        }),
    card('growth', 'Progression', 'Points de croissance selon ton objectif', 'growth points str cri luk acc précision dodge', progression,
        'Pour pousser les étapes, commence par FOR/STR, puis compare les dégâts critiques quand tes critiques sont réguliers. Si tes coups ratent, teste la précision (ACC). Si tu meurs avant le chronomètre, regarde les PV et la récupération. Pour un parcours de farm que tu réussis déjà vite, la chance (LUK) augmente l’or des monstres.', {
            conditions: 'Le journal relève les plafonds. Le pouvoir latent modifie la valeur de FOR, PV, récupération, critique et chance. Vérifie ces deux écrans avant de payer une réinitialisation.',
            exceptions: 'La priorité dépend des coups ratés, de la survie et du rendement. La source ne fixe pas de seuil de précision par promotion.',
        }),
    card('dice', 'Progression', 'Dés et options de promotion selon le preset', 'promotion options dice rolls or exp boss ether', progression,
        'Garde une page ATK pour les boss, une page Or des monstres pour le farm que tu nettoies déjà vite et une page EXP quand le niveau est ton objectif. Commence par les pages que tu utilises vraiment. Vérifie quelles lignes bénéficient de tes tenues avant de relancer des dés, car certaines tenues multiplient la valeur de la ligne.', {
            conditions: 'Les options du Slayer et celles des compagnons s’optimisent séparément. Si ton preset Or ralentit le nettoyage, compare le revenu sur la même durée avec le preset ATK.',
            corroboration: 'Slayer Legend Wiki · Stats et options des compagnons. Le wiki documente aussi le déblocage de l’option de tirage maximal après Éther pour les compagnons.',
        }),
    card('training-diary', 'Progression', 'Journal d’entraînement et surpoints', 'training diary sepir over points surpoints', progression,
        'Ouvre le journal à partir du niveau 400 du personnage, puis vérifie la prochaine tranche de 100 niveaux. Avec tes surpoints, relève d’abord le plafond d’une statistique que tu as remplie et dont tu as besoin. Pour un manque de dégâts, commence par FOR. Si tu meurs vite en promotion, traite la survie avant d’ajouter des dégâts.', {
            conditions: 'Une session validée auprès de Sepir rapporte 20 surpoints selon le wiki. Regarde aussi l’entraînement au mannequin pour l’EXP.',
            exceptions: 'Après avoir relevé un plafond, vérifie si tu as des points de croissance à attribuer. L’annonce de juillet mentionne aussi une extension avancée du journal. Les règles de base ci-dessus concernent le journal initial.',
            corroboration: 'Slayer Legend Wiki · Training Diary · 21/12/2025. ゴリなっぴ · Entraînement · 04/11/2026. Annonce du GM du 23/07/2026, relayée sur r/SlayerLegend · avis Naver nº 295228.',
        }),
    card('latent-power', 'Progression', 'Pouvoir latent et éveil après Dragonos', 'latent power sanctuaire flamme dragon spark reroll', daily,
        'Avant Dragonos, travaille d’abord un résultat équilibré entre attaque et critique si ton objectif est le combat. La routine de ゴリなっぴ recommande cet équilibre, puis la chance pour le surplus. Après Dragonos, l’éveil utilise les Étincelles de dragon du repaire de la flamme. Choisis l’allumage unitaire si tu veux avancer sans perdre de progrès.', {
            conditions: 'Le wiki décrit l’allumage unitaire comme garanti et le tirage aléatoire comme susceptible de faire perdre des améliorations. Le reset avancé permet de garder l’ancien résultat, avec un coût supérieur.',
            exceptions: 'Vérifie le prix affiché et tes lignes actuelles avant une relance. L’annonce de fin novembre prévoit une extension de l’éveil. Le plafond de l’ancienne version ne suffit donc plus pour planifier les derniers paliers.',
            corroboration: `Slayer Legend Wiki · Latent Power. ${novemberUpdate}`,
        }),
    card('black-orb-resonance', 'Équipement', 'Orbe noire : résonance et bonus élémentaires', 'black orb resonance blorb mana noir borb', ['viltho', 'Weapons, accessories, relics and spirits', '2026-09-14'],
        'À partir du niveau 16 de l’orbe noire, additionne les niveaux des quatre accessoires de l’orbe. Viltho documente un premier seuil de résonance à 50 niveaux cumulés pour ATK/PV et un seuil à 72 pour l’amplification des éléments. Si tu es proche du prochain seuil, regarde le coût total pour l’atteindre avant de relancer les lignes élémentaires.', {
            conditions: 'L’éveil des lignes et les bonus de concordance élémentaire sont des mécaniques séparées de la résonance. Contrôle l’aperçu du prochain bonus dans ton jeu.',
            exceptions: 'Sans les quatre niveaux actuels et les coûts visibles, impossible de dire quelle pièce acheter en premier.',
        }),
    card('companion-equipment', 'Compagnons', 'Équipement des compagnons : améliorer ou éveiller', 'equipement de compagnon companion equipment lien amitié bond friendship arme classe', ['gori', 'Équipement des compagnons et Lien d’amitié', '2026-11-09'],
        'Choisis d’abord le passif que tu veux renforcer pour ton usage actuel, puis regarde quelle arme ou classe permet de le renforcer via le Lien d’amitié. Monte la pièce jusqu’au prochain éveil que tu peux réellement payer. Vérifie tes doublons avant de les consommer : au premier éveil observé, l’arme demande un Légendaire 1 et la classe un C15. Les demandes augmentent aux éveils suivants.', {
            cost: 'Premier éveil observé par ゴリなっぴ : 3 000 émeraudes et 10 000 pierres d’attribut, plus l’arme L1 ou la classe C15 selon la pièce.',
            conditions: 'Le Lien d’amitié et l’éveil des pièces sont deux écrans différents. Regarde les emplacements et les passifs compatibles avant de dépenser des matériaux.',
            corroboration: 'GEAR2 · Notes de la version 700.0.7. LogHorizon · échanges du 05/11/2026 sur renforcement et éveil · messages 1567910956300898407 et 1567910988370415708.',
        }),
    card('skill-specialization', 'Compétences', 'Spécialisation des compétences : boss et farm', 'specialisation de competence skill specialization maitrise mastery proficiency', ['viltho', 'Skills: power, Mastery, Refinement and Proficiency', '2026-09-14'],
        'Si tu parles de l’arbre de Maîtrise, complète la page précédente pour ouvrir la suivante. Pour un boss, compare d’abord un nœud qui renforce une compétence réellement utilisée dans ta rotation, ou un bonus général disponible. Pour le farm, chronomètre ton nettoyage avec ta compétence de zone habituelle avant de décider si elle mérite des points.', {
            conditions: 'Si ton écran dit Affinage, Proficiency ou propose des presets de combat, indique le libellé et la page. Ces systèmes n’ont pas le même effet sur tes compétences.',
            exceptions: 'Le guide de Viltho précède l’extension d’octobre 2026. Vérifie les nouvelles pages et leurs coûts dans le jeu.',
            corroboration: 'GEAR2 · Notes de la version 700.0.4. Slayer Legends FR (S1) · annonces de mise à jour · message 1557751771865288764.',
        }),
    card('beast-awakening', 'Compagnons', 'Bêtes : choisir le prochain éveil', 'beast awakening affinité monture bête éveil avancé', ['viltho', 'Companions and beasts', '2026-09-14'],
        'Si ta collection est déjà complète, regarde d’abord la monture utilisée dans le contenu qui te bloque. Compare son effet en selle et les conditions de son talent à l’effet de possession, qui compte aussi pour tes bêtes non montées. Priorise un éveil si le nouveau plafond d’affinité débloque un gain que tu peux atteindre.', {
            conditions: 'Les Golems ont un talent spécifique à la Fissure. Un Draco dépend d’une condition liée aux cumuls en combat. Vérifie que le talent se déclenche avec ta rotation.',
            exceptions: 'Les coûts et doublons dépendent de la bête et de l’éveil choisi. Garde-les tant que l’aperçu du prochain palier ne confirme pas ton besoin.',
        }),
    card('spacetime-rift', 'Donjons', 'Fissure dimensionnelle : donjon et événement', 'spacetime rift fracture fragment de l’espace-temps dimensional rift cubes', daily,
        'Pour le donjon régulier de la Fissure, compare d’abord ton score en auto au même niveau de difficulté. Après une promotion, vérifie le palier disponible avec la flèche de droite. Si tu meurs tôt, teste de la survie. Si tu tiens jusqu’au bout, compare une rotation monocible et mesure les cubes ou le score sur le même boss.', {
            conditions: 'Pour l’événement saison 2 annoncé en version 700.1.0, ouvre la Fissure depuis la Place et vérifie le rang d’entrée affiché. L’annonce préparatoire situe l’accès autour de la promotion Or.',
            exceptions: 'Un joueur a montré une esquive manuelle avec Dancing Waves sur le boss évolué d’août 2026. Avant de reprendre cette rotation en saison 2, compare le nom du boss et l’attaque qui tue.',
            corroboration: `GEAR2 · Notes de la version 700.1.0. ${novemberUpdate} Démonstration Dancing Waves · r/SlayerLegend · 25/08/2026.`,
        }),
    card('cyclic-forest', 'Donjons', 'Forêt cyclique : toucher plusieurs dépôts de cristaux', 'foret de circulation cyclic forest mana crystal cristaux', daily,
        'Fais les tentatives de la Forêt pour récupérer des cristaux de mana, puis pousse les étages quand tu peux détruire davantage de dépôts dans le temps imparti. Si tu rates plusieurs dépôts encore intacts, teste un sort de déplacement ou de zone et regarde combien de dépôts il touche par lancement.', {
            conditions: 'Pour comparer deux builds, garde le même étage. Sépare le manque de dégâts par dépôt du problème de déplacement entre les dépôts.',
            exceptions: 'L’espacement des dépôts a fait l’objet d’un ajustement relayé en octobre. Revalide les anciens placements de sorts sur le terrain actuel.',
            corroboration: 'Slayer Legend Wiki · Stage Milestones. Slayer Legends FR (S1) · annonces de mise à jour · message 1557751771865288764.',
        }),
    card('mine-training-cave', 'Donjons', 'Mine et Grotte d’entraînement : où mettre les plumes', 'mine training cave plumes blanches xp or', daily,
        'Utilise les entrées de la Grotte si tu vises l’EXP ou les drops de classe. Garde tes plumes supplémentaires pour la Mine si ton besoin est l’or et que tu peux nettoyer les vagues rapidement pendant des bonus actifs. Pour choisir un étage de Mine, mesure l’or gagné par plume sur un étage que tu nettoies de façon régulière.', {
            conditions: 'Avant d’utiliser plusieurs plumes, fais un premier passage avec un preset adapté et vérifie les limites, le coût d’entrée et les bonus affichés.',
            exceptions: 'Les joueurs publient des nombres d’entrées différents. Utilise le compteur du jeu et distingue les entrées ordinaires des entrées supplémentaires.',
            corroboration: 'r/SlayerLegend · 260 white feathers · mesure de farm publiée le 11/07/2026. Slayer Legend Wiki · Stage Milestones.',
        }),
    card('dragon-valley', 'Événements', 'Vallée du Dragon et bête divine : préparer une tentative', 'dragon valley vd bête divine saison recettes', patch('700.0.2', '2026-09-04'),
        'Commence par le numéro de la saison et le nom du boss dans le jeu. Pour choisir un build, lance deux essais avec la même nourriture, les mêmes buffs de guilde et les mêmes conditions. Change un seul élément entre les essais et relève le score, la phase atteinte et si tu meurs ou arrives au chronomètre.', {
            exceptions: 'L’annonce de novembre fixe la fin prévue de la saison 5 au 30 novembre. Les recettes publiques retrouvées datent de cette saison. Pour la saison 6, il faut des recettes ou des essais de cette édition avant de conseiller un build ou un plat précis.',
            corroboration: `${novemberUpdate} r/SlayerLegend · Dragon Valley Season 5 – Hidden Recipe – Recipe Megathread · 09/09/2026.`,
        }),
    card('astrology', 'Événements', 'Astrologie de la Place : quand utiliser un bonus', 'square astrology fortune horoscope astrologique', daily,
        'Regarde le résultat du jour à la Place, puis lis son effet et sa durée dans le jeu. S’il donne un bonus exploitable pour ton objectif, garde ta session de farm ou ta tentative pour la période indiquée. Si l’écran indique aucun effet, poursuis tes activités avec les bonus déjà actifs.', {
            exceptions: 'La routine de joueur confirme qu’un tirage peut ne rien donner. Les sources consultées ne donnent pas un tableau complet des effets, de leur durée ni de leurs probabilités.',
            corroboration: 'GEAR2 · Notes de la version 600.9.4, 13/08/2026. Slayer Legends FR (S1) · annonces de mise à jour · message 1537561490046062672.',
        }),
    card('constellation-nova', 'Progression', 'Constellation de Lumière : quoi remplir après Nova', 'constellation noeud nœud nova classe etoile signes advanced', progression,
        'Après avoir obtenu Nova, regarde d’abord quel signe est le plus proche d’être rempli. Pour les emplacements que tu peux compléter, privilégie les étoiles qui correspondent à la taille et à l’élément du slot. Un signe complet active un bonus lié à son énergie ; une étoile concordante apporte davantage d’énergie.', {
            conditions: 'Si tu hésites entre deux signes, compare les étoiles que tu possèdes, les slots qui restent et le bonus affiché une fois le signe complété.',
            exceptions: 'Sans ta grille ni ton stock d’étoiles, aucun ordre universel des signes ni coût total vérifié.',
        }),
    card('event-shop', 'Événements', 'Boutique d’événement : quoi vérifier avant un achat', 'event shop boutique décembre starlight corridor bingo dreamland échange', patch('700.1.0', '2026-11-26'),
        'Identifie l’événement affiché dans ton jeu. Pour Starlight Corridor, l’annonce de fin novembre décrit des missions quotidiennes qui alimentent le bingo et un passe basé sur les lignes terminées. Regarde d’abord si tes jetons permettent d’atteindre la prochaine ligne et sa récompense. S’il s’agit d’une boutique d’échange, relève les prix et les monnaies en jeu, puis compare les lots qui débloquent ton objectif actuel.', {
            exceptions: 'Dreamland, décrit en octobre, utilisait des dépenses de boutique pour le passe. Pour décembre, les lots, les prix et les dates de fin restent à confirmer en jeu.',
            corroboration: `${novemberUpdate} Annonce préparatoire Dreamland du 29/10/2026, relayée sur r/SlayerLegend · avis Naver nº 304164.`,
        }),
    card('crimson-knight', 'Promotions / étapes', 'Crimson Knight : diagnostiquer la tentative', 'promotion crimson knight chevalier écarlate boss chrono phase', patch('700.0.4', '2026-10-15'),
        'GEAR2 confirme Crimson Knight dans les notes d’octobre. Fais un essai à partir de ton preset de promotion et relève la phase atteinte, les PV du boss et le temps restant lorsque tu échoues. Si la tentative s’arrête sur une attaque alors qu’il reste du temps, isole cette attaque avant d’acheter des dégâts. Si tu tiens jusqu’au chronomètre, mesure plutôt les dégâts par phase.', {
            nextPromotion: 'Crimson Knight',
            exceptions: 'L’étape ~1920 dans la note désigne les nouvelles régions. Une étape recommandée, une rotation et un build de victoire comparable restent à confirmer.',
        }),
    card('mithril-comparison', 'Promotions / étapes', 'Mithril : comparer les repères 145 et 160', 'mithril essai repere simulateur promotion', ['viltho', 'Promotion fights: how the simulator works', '2026-09-14'],
        'Le simulateur de Viltho utilise l’étape 145, avec une fourchette de 135 à 155 pour estimer le combat. Le tableau S2 conseille plutôt l’étape 160. Si l’épreuve est ouverte, fais une tentative pour mesurer les PV qui restent au boss et regarde si le temps ou la survie te bloque. Les deux valeurs sont des estimations communautaires.', {
            nextPromotion: 'Mithril', recommendedStage: '145 dans le simulateur',
            comparisonOnly: true, conflictGroup: 'mithril-stage',
            corroboration: 'Slayer Legend s2 · reco-promotion · Melkiore · message 1477996045790347325.',
        }),
    card('farm-wave-size', 'Progression', 'Farm : choisir des vagues de 4 ou de 18 monstres', 'or xp drop équipement farm mpw cubes pierres équipement en ligne', ['slayer-wiki', 'Stage Rewards & Scaling', '2026-08-28'],
        'Pour l’or ou l’EXP en ligne, essaie d’abord une étape à petites vagues que tu nettoies vite. Pour les cubes, pierres et équipements, essaie des vagues de 18 si tu les nettoies assez rapidement. L’or et l’EXP sont répartis sur la vague. Le butin d’équipement se joue à chaque monstre.', {
            conditions: 'Compare le gain par minute à bonus, durée et équipement identiques. Lis la taille de vague dans le jeu. Le numéro de l’étape à lui seul ne suffit pas.',
            corroboration: 'r/SlayerLegend · Farming help · 05/06/2026, témoignage en ligne. Slayer Legend s2 · help-chat · échanges du 30/11/2026 sur les chronos.',
        }),
    card('rave-window', 'Compétences', 'Rave : choisir les dégâts à enregistrer', 'rave rotation colere de dieu wrath of gods burst timing competence', ['viltho', 'Skills: power, Mastery, Refinement and Proficiency', '2026-09-14'],
        'Rave enregistre les dégâts pendant cinq secondes. Place cette fenêtre sur une phase où le boss peut prendre tes gros dégâts et où tes bonus sont actifs. Déclenche ensuite la libération. Le temps de recharge commence à la libération dans les mesures de Viltho.', {
            conditions: 'Garde la rotation du guide de ta promotion si le combat impose un bouclier, des vagues ou une transition. Si tu rates la fenêtre, essaie le déclenchement manuel.',
            corroboration: 'Viltho · Promotion fights: how the simulator works. Les fiches S2 Abysses Bleues et Eisenhardt décrivent des contraintes de combat propres à ces épreuves.',
        }),
    card('owned-bonuses', 'Équipement', 'Armes et accessoires : bonus quand tu possèdes la pièce', 'arme accessoire equipement bonus possession cube orr upgrade equipé non équipé', ['viltho', 'Weapons, accessories, relics and spirits', '2026-09-14'],
        'Dans les données de Viltho, une arme ou un accessoire possédé contribue même s’il reste dans l’inventaire. La pièce portée ajoute son effet d’équipement. Après avoir vérifié ta pièce principale, compare le gain et le coût du prochain niveau de tes pièces en réserve avant d’y mettre des cubes.', {
            conditions: 'Les armes contribuent à l’attaque. Les accessoires contribuent aux PV et à la récupération dans ce système. Vérifie le résumé des bonus avant de dépenser.',
        }),
    card('early-mana', 'Compagnons', 'Début de jeu : vérifier la récupération de mana', 'luna mana mp regal regeneration or mithril sort auto compagnon', ['reddit-slayer', 'Pls help me after Mithril promotion', '2026-11-27'],
        'Si tes sorts cessent de partir alors qu’ils sont prêts, regarde si tu épuises ton mana. Un joueur recommande de tester la récupération de mana de Luna en début de jeu dans ce cas. Compare un passage avec et sans ce changement sur la même étape avant d’ajouter des points.', {
            author: 'PneuMotives', conditions: 'Si ton mana reste plein pendant le combat, vérifie plutôt les dégâts et le temps de recharge de tes sorts.',
            corroboration: 'Viltho · Companions and beasts · Mana Dope, passif de Luna. UI Guide de Slayer Legend Wiki · presets et lancement automatique.',
        }),
    card('familiar-altar', 'Compétences', 'Autel de mana : quels familiers comptent ?', 'autel de mana mana altar hi ku na familier etoiles', ['viltho', 'Skills: power, Mastery, Refinement and Proficiency', '2026-09-14'],
        'Sépare tes trois familiers équipés en combat des six familiers les plus étoilés qui alimentent l’Autel. Si tu veux faire monter l’Autel, regarde quel prochain gain d’étoile fera bouger le total des six. Si tu veux un effet de combat précis, regarde le talent du familier équipé. Les effets spéciaux sont documentés à 11 étoiles.', {
            conditions: 'Avant d’utiliser un doublon, compare le rang de tes six meilleurs familiers et le prochain palier de l’Autel visible dans le jeu.',
            corroboration: 'Viltho · Promotion fights: how the simulator works. r/SlayerLegend · Quick question about Familiars & the Mana Altar.',
        }),
    card('soul-weapon-choice', 'Âmes', 'Arme d’âme : comparer les couleurs avant de fabriquer', 'arme ame soul weapon hope dream espoir reve vert rouge bleu forge', ['reddit-slayer', 'Soul weapon question', '2026-09-28'],
        'Pour choisir la prochaine arme d’âme, compare deux candidates avec tes âmes actuelles. Calcule le temps de farm avec tes gains réels et regarde ensuite le gain de dégâts une fois équipée, avec la gravure et le passif de couleur disponibles. Une arme qui prend moins de jours peut être un meilleur prochain achat même si une autre donne plus de dégâts au total.', {
            conditions: 'Garde ton stock initial dans la comparaison. Un calcul qui part de zéro peut donner un autre choix. Pour te proposer une arme précise, il faut l’arme actuelle, les deux candidates et le stock par couleur.',
            corroboration: 'r/SlayerLegend · explication de l’auteur du Master Optimiser, 28/09/2026. Viltho · Weapons, accessories, relics and spirits, section Soul weapons, 14/09/2026.',
        }),
    card('soul-weapon-completion', 'Âmes', 'Arme d’âme : gravure complétée et passif de couleur', 'gravure ame completion plaque casting miho luna ellie soul engraving', ['viltho', 'Weapons, accessories, relics and spirits', '2026-09-14'],
        'Une plaque de gravure complétée donne un bonus distinct des effets individuels des gemmes. Vérifie le résumé de l’arme équipée et le bonus de complétion après une amélioration. Viltho associe Ellie au vert, Miho au rouge et Luna au bleu pour ce bonus.', {
            conditions: 'Compare le résumé de ton personnage avec la même arme d’âme équipée. Le passif de couleur et les dégâts d’attaque de l’arme ne s’affichent pas forcément au même endroit.',
            corroboration: 'r/SlayerLegend · Weapon Soul Engraving · 29/09/2026, échanges avec captures avant et après.',
        }),
    card('memory-tree', 'Progression', 'Arbre de mémoire : débloquer le prochain nœud', 'arbre de memoire memory tree seed noeud breakthrough classe', progression,
        'L’Arbre de mémoire s’ouvre avec Seed, au douzième éveil de la classe finale selon Viltho. Ouvre d’abord le détail du bonus visé et regarde ce qui te bloque : niveau de l’arbre, nœud principal ou nœud précédent. Pour choisir une dépense, compare le prochain bonus accessible dans le mode que tu joues.', {
            conditions: 'La Constellation de lumière arrive avec Nova. Si tu cherches une étoile ou un signe après Nova, utilise la fiche Constellation.',
        }),
];
