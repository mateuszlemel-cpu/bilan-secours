// Contenu du bilan guidé et catalogue des gestes.
// say : formulation utilisée dans la transmission.

const yesNo = ['Non', 'Oui'];
const lower = (prefix) => (v) => `${prefix}${v.toLowerCase()}`;

export const STEPS = [
  {
    id: 'circ', tab: 'Circ.', title: 'Bilan circonstanciel',
    hint: 'Que s’est-il passé ? Reste-t-il un danger ? Combien de victimes ?',
    fields: [
      { k: 'motif', label: 'Motif', type: 'choice', options: ['Malaise', 'Traumatisme', 'Détresse respiratoire', 'Douleur thoracique', 'Perte de connaissance', 'Accident de la route', 'Brûlure', 'Intoxication', 'Autre'] },
      { k: 'circonstances', label: 'Circonstances', type: 'area' },
      { k: 'lieu', label: 'Lieu précis', type: 'text' },
      { k: 'dangers', label: 'Dangers persistants', type: 'text' },
      { k: 'nbVictimes', label: 'Nombre de victimes', type: 'text', inputmode: 'numeric' },
      { k: 'renforts', label: 'Renforts demandés', type: 'multi', options: ['Sapeurs-pompiers', 'SMUR', 'Police / Gendarmerie', 'Secouristes'] },
    ],
  },
  {
    id: 'x', tab: 'X', title: 'X · Hémorragie massive',
    hint: 'Saignement abondant visible ou imbibant les vêtements ?',
    fields: [
      { k: 'hemorragie', label: 'Hémorragie massive', type: 'choice', options: yesNo, alert: ['Oui'], say: { Non: 'pas d’hémorragie massive', Oui: 'HÉMORRAGIE MASSIVE' } },
      { k: 'siege', label: 'Siège', type: 'text', say: (v) => `siège : ${v}` },
    ],
    gestures: ['compression', 'pansement', 'garrot'],
  },
  {
    id: 'a', tab: 'A', title: 'A · Voies aériennes',
    hint: 'La bouche est-elle libre ? La victime parle-t-elle ? Trauma : maintenir la tête.',
    fields: [
      { k: 'vas', label: 'Voies aériennes', type: 'choice', options: ['Libres', 'Obstruction partielle', 'Obstruction totale'], alert: ['Obstruction partielle', 'Obstruction totale'], say: { Libres: 'voies aériennes libres', 'Obstruction partielle': 'obstruction partielle', 'Obstruction totale': 'OBSTRUCTION TOTALE' } },
      { k: 'rachis', label: 'Suspicion de trauma du rachis', type: 'choice', options: yesNo, say: { Non: 'pas de suspicion rachis', Oui: 'suspicion de trauma du rachis' } },
      { k: 'detail', label: 'Précisions', type: 'text', say: (v) => v },
    ],
    gestures: ['lva', 'desobstruction', 'aspiration', 'canule', 'tete'],
  },
  {
    id: 'b', tab: 'B', title: 'B · Respiration',
    hint: 'Fréquence, amplitude, régularité, symétrie. Compter sur 1 minute.',
    fields: [
      { k: 'ventilation', label: 'Ventilation', type: 'choice', options: ['Présente', 'Gasps', 'Absente'], alert: ['Gasps', 'Absente'], say: { Présente: 'ventilation présente', Gasps: 'GASPS', Absente: 'VENTILATION ABSENTE' } },
      { k: 'amplitude', label: 'Amplitude', type: 'choice', options: ['Normale', 'Superficielle', 'Ample'], say: lower('amplitude ') },
      { k: 'regularite', label: 'Régularité', type: 'choice', options: ['Régulière', 'Irrégulière', 'Pauses'], say: { Régulière: 'régulière', Irrégulière: 'irrégulière', Pauses: 'avec pauses' } },
      { k: 'symetrie', label: 'Symétrie', type: 'choice', options: ['Symétrique', 'Asymétrique'], say: lower('') },
      { k: 'signes', label: 'Signes de détresse', type: 'multi', options: ['Parole difficile', 'Tirage', 'Sueurs', 'Cyanose', 'Sifflements', 'Ronflements', 'Gargouillements', 'Battement des ailes du nez'], say: lower('') },
    ],
    measures: ['fr', 'spo2'],
    gestures: ['o2', 'insufflations', 'demi_assise', 'rcp'],
  },
  {
    id: 'c', tab: 'C', title: 'C · Circulation',
    hint: 'Pouls radial, sinon carotidien. Peau : température, humidité, couleur. Palper thorax, abdomen, bassin, cuisses.',
    fields: [
      { k: 'pouls', label: 'Pouls', type: 'choice', options: ['Radial perçu', 'Carotidien seul', 'Absent'], alert: ['Carotidien seul', 'Absent'], say: { 'Radial perçu': 'pouls radial perçu', 'Carotidien seul': 'pouls carotidien SEUL', Absent: 'PAS DE POULS' } },
      { k: 'amplitude', label: 'Qualité', type: 'choice', options: ['Bien frappé', 'Filant'], say: lower('') },
      { k: 'regularite', label: 'Régularité', type: 'choice', options: ['Régulier', 'Irrégulier'], say: lower('') },
      { k: 'peau', label: 'Peau', type: 'multi', options: ['Normale', 'Pâleur', 'Marbrures', 'Sueurs', 'Extrémités froides', 'Cyanose', 'Rougeur'], say: lower('peau : ') },
      { k: 'boites', label: 'Douleur / suspicion d’hémorragie interne', type: 'multi', options: ['Thorax', 'Abdomen', 'Bassin', 'Cuisses'], say: lower('douleur ou suspicion : ') },
    ],
    measures: ['fc', 'pas', 'pad', 'trc'],
    gestures: ['allongee', 'rcp', 'dae', 'choc'],
  },
  {
    id: 'd', tab: 'D', title: 'D · Neurologique',
    hint: 'AVPU, Glasgow, pupilles, motricité et sensibilité des 4 membres, FAST, glycémie.',
    fields: [
      { k: 'avpu', label: 'Conscience (AVPU)', type: 'choice', options: ['Alerte', 'Voix', 'Douleur', 'Aucune'], alert: ['Douleur', 'Aucune'], say: { Alerte: 'consciente, alerte', Voix: 'réagit à la voix', Douleur: 'RÉAGIT À LA DOULEUR SEULEMENT', Aucune: 'AUCUNE RÉACTION' } },
      { k: 'pc', label: 'Perte de connaissance initiale', type: 'choice', options: ['Non', 'Oui', 'Inconnue'], say: { Non: 'pas de perte de connaissance', Oui: 'perte de connaissance initiale', Inconnue: 'perte de connaissance inconnue' } },
      { k: 'orientation', label: 'Orientation', type: 'choice', options: ['Orientée', 'Désorientée'], say: lower('') },
      { k: 'pupilles', label: 'Pupilles', type: 'multi', options: ['Symétriques', 'Asymétriques', 'Réactives', 'Non réactives', 'Myosis', 'Mydriase'], say: lower('pupilles : ') },
      { k: 'motricite', label: 'Motricité', type: 'choice', options: ['Normale', 'Déficit'], say: lower('motricité : ') },
      { k: 'sensibilite', label: 'Sensibilité', type: 'choice', options: ['Normale', 'Anormale'], say: lower('sensibilité : ') },
      { k: 'face', label: 'F · Visage paralysé', type: 'choice', options: yesNo, alert: ['Oui'], say: { Non: 'visage symétrique', Oui: 'PARALYSIE FACIALE' } },
      { k: 'bras', label: 'A · Déficit d’un membre', type: 'choice', options: yesNo, alert: ['Oui'], say: { Non: 'pas de déficit moteur des bras', Oui: 'DÉFICIT MOTEUR' } },
      { k: 'parole', label: 'S · Trouble de la parole', type: 'choice', options: yesNo, alert: ['Oui'], say: { Non: 'parole normale', Oui: 'TROUBLE DE LA PAROLE' } },
      { k: 'debut', label: 'T · Heure de début des signes', type: 'text', say: (v) => `début des signes : ${v}` },
    ],
    measures: ['gcs', 'gly'],
    gestures: ['pls', 'resucrage'],
  },
  {
    id: 'e', tab: 'E', title: 'E · Exposition',
    hint: 'Découvrir pour chercher les lésions, puis protéger du froid ou de la chaleur.',
    fields: [
      { k: 'lesions', label: 'Lésions visibles', type: 'area', say: (v) => v },
      { k: 'environnement', label: 'Environnement', type: 'multi', options: ['Froid', 'Chaleur', 'Humidité', 'Produit toxique'], say: lower('exposition : ') },
    ],
    measures: ['temp'],
    gestures: ['couverture', 'brulure', 'emballage', 'immo', 'collier'],
  },
  {
    id: 'comp', tab: 'Compl.', title: 'Bilan complémentaire',
    hint: 'Plainte, antécédents, traitements, allergies, puis analyse de la douleur (OPQRST) et examen de la tête aux pieds.',
    fields: [
      { k: 'plainte', label: 'Plainte principale / signes', type: 'area' },
      { k: 'antecedents', label: 'Antécédents (maladies, hospitalisations)', type: 'area' },
      { k: 'traitements', label: 'Traitements', type: 'area' },
      { k: 'allergies', label: 'Allergies', type: 'text' },
      { k: 'repas', label: 'Dernier repas', type: 'text' },
      { k: 'o', label: 'O · Début (quand, comment)', type: 'text' },
      { k: 'p', label: 'P · Provoqué / soulagé par', type: 'text' },
      { k: 'q', label: 'Q · Qualité de la douleur', type: 'multi', options: ['Serrement', 'Brûlure', 'Coup de poignard', 'Pesanteur', 'Crampe', 'Pulsatile'] },
      { k: 'r', label: 'R · Région / irradiation', type: 'text' },
      { k: 't', label: 'T · Durée / évolution', type: 'text' },
      { k: 'examen', label: 'Examen de la tête aux pieds', type: 'area' },
    ],
    measures: ['eva'],
  },
];

export const GESTURES = [
  {
    group: 'Hémorragie',
    items: [
      { id: 'compression', label: 'Compression directe' },
      { id: 'pansement', label: 'Pansement compressif' },
      { id: 'garrot', label: 'Garrot', ongoing: true, ask: 'Sur quel membre ?', options: ['Bras droit', 'Bras gauche', 'Cuisse droite', 'Cuisse gauche'] },
    ],
  },
  {
    group: 'Voies aériennes et respiration',
    items: [
      { id: 'lva', label: 'LVA' },
      { id: 'desobstruction', label: 'Désobstruction' },
      { id: 'aspiration', label: 'Aspiration' },
      { id: 'canule', label: 'Canule' },
      { id: 'o2', label: 'O₂', ongoing: true, exclusive: true, ask: 'Débit et interface', options: ['15 L/min au MHC', '12 L/min au MHC', '9 L/min au MHC', '15 L/min à l’insufflateur'], custom: true },
      { id: 'insufflations', label: 'Insufflations' },
    ],
  },
  {
    group: 'Arrêt cardiaque',
    items: [
      { id: 'rcp', label: 'RCP', ongoing: true, exclusive: true },
      { id: 'dae', label: 'DAE posé' },
      { id: 'choc', label: 'Choc délivré' },
      { id: 'pas_choc', label: 'Choc non conseillé' },
      { id: 'racs', label: 'Reprise de circulation', ends: 'rcp' },
    ],
  },
  {
    group: 'Position, trauma, protection',
    items: [
      { id: 'pls', label: 'PLS' },
      { id: 'demi_assise', label: 'Demi-assise' },
      { id: 'allongee', label: 'Position allongée' },
      { id: 'tete', label: 'Maintien tête' },
      { id: 'collier', label: 'Collier cervical' },
      { id: 'immo', label: 'Immobilisation', ask: 'Quoi ?', options: ['Membre supérieur', 'Membre inférieur', 'Bassin', 'Corps entier (MID)'], custom: true },
      { id: 'couverture', label: 'Protection thermique' },
      { id: 'brulure', label: 'Refroidissement brûlure' },
      { id: 'emballage', label: 'Pansement' },
      { id: 'resucrage', label: 'Resucrage' },
      { id: 'medicament', label: 'Aide prise médicament', ask: 'Quel médicament ?', options: [], custom: true },
      { id: 'autre', label: 'Autre geste', ask: 'Quel geste ?', options: [], custom: true },
    ],
  },
];

export const gesture = (id) => GESTURES.flatMap((g) => g.items).find((i) => i.id === id);

// Suivi de l'intervention : reporté dans le PDF, pas dans la transmission au 15.
export const TIMES = [['arrivee', 'Arrivée sur les lieux'], ['appel15', 'Appel au 15'], ['depart', 'Départ']];
export const OUTCOMES = ['Transportée', 'Laissée sur place', 'Refus de prise en charge'];
export const TRANSPORTERS = ['Sapeurs-pompiers', 'SMUR', 'Ambulance privée', 'Secouristes'];
