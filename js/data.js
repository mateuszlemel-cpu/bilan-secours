// Contenu du bilan guidé et catalogue des gestes.
// say : formulation utilisée dans la transmission.

const yesNo = ['Non', 'Oui'];
const lower = (prefix) => (v) => `${prefix}${v.toLowerCase()}`;

// Signes de détresse : « Aucun signe » exclut les autres ; tout autre signe alerte.
export const NONE = 'Aucun signe';
const signs = (groups) => ({
  k: 'signes', label: 'Signes de détresse', type: 'multi', none: NONE, alertAny: true, unit: 'signes', groups,
  say: (v) => (v === NONE ? 'pas de signe de détresse' : `signes : ${v.toLowerCase()}`),
});

export function isAlert(field, value) {
  if (Array.isArray(value)) return !!field.alertAny && value.some((v) => v !== field.none);
  return !!field.alert?.includes(value);
}

// legacy : plus affiché dans le formulaire, mais toujours transmis pour les anciennes fiches.
export const STEPS = [
  {
    id: 'circ', letter: '4S', short: 'Circ.', title: 'Circonstanciel',
    hint: 'Sécurité, scène, situation : que s’est-il passé, combien de victimes ?',
    fields: [
      { k: 'motif', label: 'Motif', type: 'choice', options: ['Malaise', 'Traumatisme', 'Détresse respiratoire', 'Douleur thoracique', 'Perte de connaissance', 'Accident de la route', 'Plaie', 'Brûlure', 'Intoxication', 'Autre'] },
      { k: 'securite', label: 'Danger persistant', type: 'multi', none: 'Aucun danger', options: ['Aucun danger', 'Supprimé', 'Balisé', 'Dégagement d’urgence'], say: (v) => v.toLowerCase() },
      { k: 'dangers', label: 'Nature du danger', type: 'text' },
      { k: 'lieu', label: 'Scène, lieu / accès', type: 'text' },
      { k: 'circonstances', label: 'Que s’est-il passé ?', type: 'area' },
      { k: 'nbVictimes', label: 'Nombre de victimes', type: 'text', inputmode: 'numeric' },
      { k: 'categories', label: 'Victimes par catégorie', type: 'counts', options: [['impliques', 'Impliqués'], ['ur', 'UR'], ['ua', 'UA'], ['dcd', 'Décédés']] },
      { k: 'renforts', label: 'Renforts', type: 'multi', none: 'Moyens suffisants', options: ['Moyens suffisants', 'Sapeurs-pompiers', 'SMUR', 'Police / Gendarmerie', 'Secouristes'] },
    ],
  },
  {
    id: 'x', letter: 'X', short: 'Hémor.', title: 'X · Hémorragie',
    hint: 'Saignement abondant visible ou imbibant les vêtements ?',
    fields: [
      { k: 'hemorragie', label: 'Hémorragie massive', type: 'choice', options: yesNo, alert: ['Oui'], say: { Non: 'pas d’hémorragie massive', Oui: 'HÉMORRAGIE MASSIVE' } },
      { k: 'siege', label: 'Siège', type: 'text', say: (v) => `siège : ${v}` },
    ],
    gestures: ['compression', 'pansement', 'garrot', 'imbibe', 'stop_hemo', 'allongee', 'couverture'],
  },
  {
    id: 'a', letter: 'A', short: 'Voies', title: 'A · Voies aériennes',
    hint: 'La bouche est-elle libre ? La victime parle-t-elle ? Trauma : maintenir la tête.',
    fields: [
      { k: 'vas', label: 'Voies aériennes', type: 'choice', options: ['Libres', 'Obstruction partielle', 'Obstruction totale'], alert: ['Obstruction partielle', 'Obstruction totale'], say: { Libres: 'voies aériennes libres', 'Obstruction partielle': 'obstruction partielle', 'Obstruction totale': 'OBSTRUCTION TOTALE' } },
      { k: 'rachis', label: 'Suspicion de trauma du rachis', type: 'choice', options: yesNo, say: { Non: 'pas de suspicion rachis', Oui: 'suspicion de trauma du rachis' } },
      { k: 'detail', label: 'Précisions', type: 'text', say: (v) => v },
    ],
    gestures: ['lva', 'bascule', 'aspiration', 'tapes', 'compr_abdo', 'retournement', 'casque', 'canule', 'tete'],
  },
  {
    id: 'b', letter: 'B', short: 'Resp.', title: 'B · Respiration',
    hint: 'Fréquence, amplitude, régularité, symétrie. Compter sur 1 minute.',
    fields: [
      { k: 'ventilation', label: 'Ventilation', type: 'choice', options: ['Présente', 'Gasps', 'Absente'], alert: ['Gasps', 'Absente'], say: { Présente: 'ventilation présente', Gasps: 'GASPS', Absente: 'VENTILATION ABSENTE' } },
      signs([
        ['Visuel', ['Cyanose', 'Tirage', 'Efforts pour respirer', 'Sueurs', 'Se tient la poitrine', 'Cherche à s’asseoir', 'Œdème face / cou']],
        ['Bruits', ['Sifflements', 'Gargouillements', 'Bruit à l’inspiration', 'Ronflements']],
        ['Parole, attitude', ['Parole difficile', 'Confusion', 'Somnolence', 'Anxiété', 'Agitation']],
        ['Enfant', ['Battement des ailes du nez', 'Creusement du sternum']],
      ]),
      { k: 'amplitude', label: 'Amplitude', type: 'choice', options: ['Normale', 'Superficielle', 'Ample'], say: lower('amplitude ') },
      { k: 'regularite', label: 'Régularité', type: 'choice', options: ['Régulière', 'Irrégulière', 'Pauses'], say: { Régulière: 'régulière', Irrégulière: 'irrégulière', Pauses: 'avec pauses' } },
      { k: 'symetrie', label: 'Symétrie', type: 'choice', options: ['Symétrique', 'Asymétrique'], say: lower('') },
    ],
    measures: ['fr', 'spo2'],
    gestures: ['o2', 'insufflations', 'aspiration', 'demi_assise', 'rcp'],
  },
  {
    id: 'c', letter: 'C', short: 'Circu.', title: 'C · Circulation',
    hint: 'Pouls radial, sinon carotidien. Peau : température, humidité, couleur. Palper thorax, abdomen, bassin, cuisses.',
    fields: [
      { k: 'pouls', label: 'Pouls', type: 'choice', options: ['Radial perçu', 'Carotidien seul', 'Absent'], alert: ['Carotidien seul', 'Absent'], say: { 'Radial perçu': 'pouls radial perçu', 'Carotidien seul': 'pouls carotidien SEUL', Absent: 'PAS DE POULS' } },
      signs([
        ['Parole, attitude', ['Soif', 'Agitation', 'Angoisse de mort', 'Vertiges', 'Ne tient pas assis / debout']],
        ['Visuel', ['Marbrures au-dessus des genoux']],
      ]),
      { k: 'peau', label: 'Peau', type: 'multi', none: 'Normale', options: ['Normale', 'Pâleur', 'Marbrures', 'Sueurs', 'Extrémités froides', 'Cyanose', 'Rougeur'], say: lower('peau : ') },
      { k: 'amplitude', label: 'Qualité du pouls', type: 'choice', options: ['Bien frappé', 'Filant'], say: lower('') },
      { k: 'regularite', label: 'Régularité', type: 'choice', options: ['Régulier', 'Irrégulier'], say: lower('') },
      { k: 'site', label: 'Pouls pris en', type: 'choice', options: ['Radial', 'Carotidien', 'Huméral', 'Fémoral'], say: lower('pris en ') },
      { k: 'boites', label: 'Douleur / suspicion d’hémorragie interne', type: 'multi', options: ['Thorax', 'Abdomen', 'Bassin', 'Cuisses'], say: lower('douleur ou suspicion : ') },
      { k: 'paHabituelle', label: 'Tension systolique habituelle (alerte si chute > 30 %)', type: 'usualPa' },
    ],
    measures: ['fc', 'pas', 'pad', 'trc'],
    gestures: ['allongee', 'jambes', 'rcp', 'dae', 'choc', 'pas_choc', 'racs'],
  },
  {
    id: 'd', letter: 'D', short: 'Neuro', title: 'D · Neurologique',
    hint: 'Conscience, Glasgow, pupilles, les 4 membres, FAST, glycémie.',
    glasgow: true,
    fields: [
      { k: 'avpu', label: 'Conscience (AVPU)', type: 'choice', options: ['Alerte', 'Voix', 'Douleur', 'Aucune'], alert: ['Douleur', 'Aucune'], say: { Alerte: 'consciente, alerte', Voix: 'réagit à la voix', Douleur: 'RÉAGIT À LA DOULEUR SEULEMENT', Aucune: 'AUCUNE RÉACTION' } },
      { k: 'pc', label: 'Perte de connaissance initiale', type: 'choice', options: ['Non', 'Oui', 'Inconnue'], say: { Non: 'pas de perte de connaissance', Oui: 'perte de connaissance initiale', Inconnue: 'perte de connaissance inconnue' } },
      signs([['', ['Convulsions', 'Somnolence', 'Paralysie', 'Amnésie de l’événement']]]),
      { k: 'orientation', label: 'Orientation', type: 'choice', options: ['Orientée', 'Désorientée'], say: lower('') },
      { k: 'pupilles', label: 'Pupilles', type: 'multi', options: ['Symétriques', 'Asymétriques', 'Réactives', 'Non réactives', 'Myosis', 'Mydriase', 'Anomalie à gauche', 'Anomalie à droite'], say: lower('pupilles : ') },
      {
        k: 'membres', label: 'Membres en déficit (côtés de la victime)', type: 'multi', none: 'Aucun déficit', alertAny: true, unit: 'déficits', layout: 'limbs',
        options: ['Aucun déficit', 'Main D', 'Main G', 'Bras D', 'Bras G', 'Jambe D', 'Jambe G', 'Pied D', 'Pied G'],
        say: (v) => (v === 'Aucun déficit' ? 'sensimotricité normale' : `DÉFICIT : ${v}`),
      },
      { k: 'motricite', legacy: true, label: 'Motricité', type: 'choice', options: ['Normale', 'Déficit'], say: lower('motricité : ') },
      { k: 'sensibilite', legacy: true, label: 'Sensibilité', type: 'choice', options: ['Normale', 'Anormale'], say: lower('sensibilité : ') },
      { k: 'face', label: 'F · Visage paralysé', type: 'choice', options: yesNo, alert: ['Oui'], say: { Non: 'visage symétrique', Oui: 'PARALYSIE FACIALE' } },
      { k: 'bras', label: 'A · Déficit d’un membre', type: 'choice', options: yesNo, alert: ['Oui'], say: { Non: 'pas de déficit moteur des bras', Oui: 'DÉFICIT MOTEUR' } },
      { k: 'parole', label: 'S · Trouble de la parole', type: 'choice', options: yesNo, alert: ['Oui'], say: { Non: 'parole normale', Oui: 'TROUBLE DE LA PAROLE' } },
      { k: 'debut', label: 'T · Heure de début des signes', type: 'text', say: (v) => `début des signes : ${v}` },
    ],
    measures: ['gcs', 'gly'],
    gestures: ['pls', 'resucrage', 'naloxone'],
  },
  {
    id: 'e', letter: 'E', short: 'Expo.', title: 'E · Exposition',
    hint: 'Découvrir pour chercher les lésions, puis protéger du froid ou de la chaleur.',
    fields: [
      { k: 'lesions', label: 'Lésions visibles', type: 'area', say: (v) => v },
      { k: 'environnement', label: 'Environnement', type: 'multi', options: ['Froid', 'Chaleur', 'Humidité', 'Produit toxique'], say: lower('exposition : ') },
      { k: 'intox', label: 'Intoxication', type: 'multi', options: ['Ingestion', 'Inhalation', 'Injection', 'Projection'], say: lower('intoxication : ') },
      { k: 'produit', label: 'Produit / substance', type: 'text', say: (v) => `produit : ${v}` },
      { k: 'tempSite', label: 'Température prise', type: 'choice', options: ['Tympanique', 'Axillaire', 'Buccale'], say: lower('température ') },
    ],
    measures: ['temp'],
    gestures: ['couverture', 'brulure', 'rincage', 'emballage', 'desinfection', 'immo', 'echarpe', 'attelle', 'matelas', 'act', 'collier', 'plan_dur', 'realignement'],
  },
  {
    id: 'comp', letter: '+', short: 'Compl.', title: 'Complémentaire',
    hint: 'AMPLE pour l’histoire, puis SOPQRST pour la plainte et examen de la tête aux pieds.',
    fields: [
      { k: 'allergies', label: 'A · Allergies', type: 'text' },
      { k: 'traitements', label: 'M · Médicaments', type: 'area' },
      { k: 'ordonnance', label: 'Ordonnance récupérée', type: 'choice', options: ['Oui', 'Non'], say: { Oui: 'oui', Non: 'non' } },
      { k: 'antecedents', label: 'P · Passé médical (antécédents, hospitalisations)', type: 'area' },
      { k: 'diabete', label: 'Diabète', type: 'choice', options: ['Non diabétique', 'Diabétique', 'Insulino-dépendant'] },
      { k: 'repas', label: 'L · Dernier repas', type: 'text' },
      { k: 'evenements', label: 'E · Événements avant la situation', type: 'area' },
      { k: 'plainte', label: 'S · Plainte / trauma', type: 'area' },
      { k: 'o', label: 'O · Début (quand, comment)', type: 'text' },
      { k: 'p', label: 'P · Provoqué / soulagé par', type: 'text' },
      { k: 'q', label: 'Q · Qualité de la douleur', type: 'multi', options: ['Serrement', 'Brûlure', 'Coup de poignard', 'Pesanteur', 'Crampe', 'Pulsatile'] },
      { k: 'r', label: 'R · Région / irradiation', type: 'text' },
      { k: 't', label: 'T · Durée / évolution', type: 'text' },
      { k: 'mecanisme', label: 'Traumatisme : précisions, mécanisme', type: 'area' },
      { k: 'examen', label: 'Examen de la tête aux pieds', type: 'area' },
    ],
    measures: ['eva'],
  },
];

export const GCS = [
  ['gcsE', 'Ouverture des yeux', [[4, 'Spontanée'], [3, 'À la demande'], [2, 'À la douleur'], [1, 'Aucune']]],
  ['gcsV', 'Réponse verbale', [[5, 'Orientée'], [4, 'Confuse'], [3, 'Inappropriée'], [2, 'Incompréhensible'], [1, 'Aucune']]],
  ['gcsM', 'Réponse motrice', [[6, 'À la demande'], [5, 'Orientée à la douleur'], [4, 'Évitement non adapté'], [3, 'Décortication'], [2, 'Décérébration'], [1, 'Aucune']]],
];

export const GESTURES = [
  {
    group: 'Hémorragie', tone: 'x',
    items: [
      { id: 'compression', label: 'Compression directe' },
      { id: 'pansement', label: 'Pansement compressif' },
      { id: 'garrot', label: 'Garrot', ongoing: true, ask: 'Sur quel membre ?', options: ['Bras droit', 'Bras gauche', 'Cuisse droite', 'Cuisse gauche'] },
      { id: 'imbibe', label: 'Pansement imbibé' },
      { id: 'stop_hemo', label: 'Hémorragie arrêtée' },
    ],
  },
  {
    group: 'Voies aériennes et respiration', tone: 'a',
    items: [
      { id: 'lva', label: 'LVA' },
      { id: 'bascule', label: 'Bascule tête, menton' },
      { id: 'aspiration', label: 'Aspiration' },
      { id: 'canule', label: 'Canule' },
      { id: 'tapes', label: 'Tapes dans le dos' },
      { id: 'compr_abdo', label: 'Compressions abdo. / thorac.' },
      { id: 'desobstruction', label: 'Désobstruction' },
      { id: 'retournement', label: 'Retournement' },
      { id: 'casque', label: 'Retrait casque' },
      { id: 'o2', label: 'O₂', ongoing: true, exclusive: true, ask: 'Débit et interface', options: ['15 L/min au MHC', '12 L/min au MHC', '9 L/min au MHC', '15 L/min à l’insufflateur'], custom: true },
      { id: 'insufflations', label: 'Insufflations' },
    ],
  },
  {
    group: 'Arrêt cardiaque', tone: 'c',
    items: [
      { id: 'rcp', label: 'RCP', ongoing: true, exclusive: true },
      { id: 'dae', label: 'DAE posé' },
      { id: 'choc', label: 'Choc délivré' },
      { id: 'pas_choc', label: 'Choc non conseillé' },
      { id: 'racs', label: 'Reprise de circulation', ends: 'rcp' },
    ],
  },
  {
    group: 'Position et protection', tone: 'd',
    items: [
      { id: 'pls', label: 'PLS' },
      { id: 'demi_assise', label: 'Demi-assise' },
      { id: 'assise', label: 'Position assise' },
      { id: 'allongee', label: 'Position allongée' },
      { id: 'jambes', label: 'Jambes relevées' },
      { id: 'tete', label: 'Maintien tête' },
      { id: 'couverture', label: 'Protection thermique' },
    ],
  },
  {
    group: 'Trauma, plaies, brûlures', tone: 'circ',
    items: [
      { id: 'collier', label: 'Collier cervical' },
      { id: 'immo', label: 'Immobilisation', ask: 'Quoi ?', options: ['Membre supérieur', 'Membre inférieur', 'Bassin', 'Corps entier (MID)'], custom: true },
      { id: 'echarpe', label: 'Écharpe' },
      { id: 'attelle', label: 'Attelle' },
      { id: 'matelas', label: 'Matelas à dépression' },
      { id: 'act', label: 'ACT' },
      { id: 'plan_dur', label: 'Plan dur' },
      { id: 'realignement', label: 'Réalignement' },
      { id: 'emballage', label: 'Pansement' },
      { id: 'desinfection', label: 'Désinfection' },
      { id: 'brulure', label: 'Refroidissement brûlure' },
      { id: 'rincage', label: 'Rinçage' },
    ],
  },
  {
    group: 'Malaise, intoxication, autre', tone: 'e',
    items: [
      { id: 'resucrage', label: 'Resucrage' },
      { id: 'medicament', label: 'Aide prise médicament', ask: 'Quel médicament ?', options: [], custom: true },
      { id: 'naloxone', label: 'Naloxone nasale' },
      { id: 'autre', label: 'Autre geste', ask: 'Quel geste ?', options: [], custom: true },
    ],
  },
];

export const gesture = (id) => GESTURES.flatMap((g) => g.items).find((i) => i.id === id);

// Suivi de l'intervention : reporté dans le PDF, pas dans la transmission au 15.
export const TIMES = [
  ['departEquipe', 'Départ équipe'], ['arrivee', 'Sur les lieux'], ['appel15', 'Transmis au 15'],
  ['deplace', 'Vers le poste'], ['renfortsH', 'Renforts arrivés'], ['medicalisation', 'Médicalisation'],
  ['depart', 'Évacuation'], ['hopital', 'Arrivée hôpital'], ['fin', 'Fin d’intervention'],
];
export const OUTCOMES = ['Transportée', 'Laissée sur place', 'Refus de prise en charge', 'Décédée'];
export const TRANSPORTERS = ['Sapeurs-pompiers', 'SMUR', 'Ambulance privée', 'Secouristes', 'Police / Gendarmerie'];
export const REFUSALS = ['La prise en charge', 'Le transport à l’hôpital'];

// [clé, libellé, type de saisie]
export const DISPATCH = [['dispositif', 'Dispositif'], ['equipe', 'Équipe'], ['fiche', 'Fiche n°'], ['motifDepart', 'Motif de départ'], ['adresseInter', 'Adresse d’intervention']];
export const IDENTITY = [
  ['nomNaissance', 'Nom de naissance'], ['naissance', 'Né(e) le', 'date'], ['lieuNaissance', 'Né(e) à'], ['dossard', 'Dossard n°'],
  ['adresse', 'Adresse'], ['cp', 'Code postal', 'numeric'], ['ville', 'Ville'], ['tel', 'Téléphone', 'tel'], ['prevenir', 'Qui prévenir ?'],
];
export const CLOSING = [['responsable', 'Responsable de l’intervention'], ['iao', 'IAO à l’hôpital'], ['materiel', 'Matériel à récupérer']];
