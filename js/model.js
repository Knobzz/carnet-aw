/* Modèle : identité des exercices, copie programme -> séance, volume, colonne PRÉCÉDENT. */
(function (A) {
  'use strict';

  /* Le type « échauffement » a été retiré : il n'était pas employé, et il
     gonflait le volume de travail sans qu'on puisse l'en sortir. Les séries
     qui le portaient deviennent normales à la lecture — voir migrer(). */
  var TYPES_SERIE = {
    normale:    { lettre: '',  nom: 'Normale' },
    degressive: { lettre: 'Dg', nom: 'Dégressive' },   /* « D » est deja le bras droit */
    echec:      { lettre: 'E', nom: "À l'échec" }
  };
  var ORDRE_TYPES = ['normale', 'degressive', 'echec'];

  /* `typeCharge` ne dit plus qu'une chose : COMMENT se lit la charge. Il disait
     aussi, pour la valeur 'duree', quelles colonnes afficher — en detournant la
     colonne REPS en secondes. Deux questions dans un seul champ : un exercice
     isometrique ne pouvait pas se passer de la colonne charge, et un exercice
     en kilos ne pouvait pas porter de duree. Ce qui s'affiche est maintenant
     dit par `colonnes`, juste en dessous. */
  var TYPES_CHARGE = [
    { id: 'kg',          nom: 'Kilos',            unite: 'kg', labelCharge: 'Charge', modeCharge: 'decimal', tonnage: true },
    /* « NIVEAU (GRIPPER) » EST PARTI de la liste le 2026-10-31, decision de
       MB. Les seances qui le portent gardent leur type : c'est le CHOIX qui
       disparait de l'ecran, pas la valeur. */
    { id: 'elastique',   nom: 'Élastique',        unite: '',   labelCharge: 'Bande',  modeCharge: 'text',    tonnage: false },
    { id: 'poids_corps', nom: 'Poids du corps',   unite: 'kg', labelCharge: 'Lest',   modeCharge: 'decimal', tonnage: false }
  ];
  /* LU, PLUS PROPOSE : les seances d'avant le 31/10 le portent encore, et un gripper
     de niveau 2 fait dix fois devenait 20 kg souleves. */
  var TYPE_NIVEAU = { id: 'niveau', nom: 'Niveau (gripper)', unite: '', labelCharge: 'Niveau', modeCharge: 'text', tonnage: false };

  /* Ce que la ligne de serie AFFICHE. Trois colonnes au plus : a 320 px, la
     quatrieme passerait sous 45 px avec la colonne PRECEDENT, et on ne lirait
     plus rien. Un isometrique n'affiche que DUREE ; le defaut reste charge+reps.

     L'ordre de ce tableau est l'ordre a l'ecran, toujours : la colonne charge
     ne doit pas changer de place d'un exercice a l'autre. */
  /* Chaque colonne sait OU elle lit, OU elle ecrit, comment elle s'appelle et
     quel clavier elle demande. La seance et l'editeur de programme batissent
     tous deux leurs champs a partir d'ici : les nommer un par un dans chaque
     vue dupliquait le code et rendait l'ajout d'une colonne impossible sans
     rouvrir les deux. L'entete de la colonne charge depend du type de charge
     — « Charge », « Niveau », « Bande », « Lest » — d'ou les fonctions. */
  var COLONNES = [
    { id: 'charge', nom: 'Charge', reel: 'chargeReel', cible: 'chargeCible',
      label: function (tc) { return tc.labelCharge; },
      mode: function (tc) { return tc.modeCharge; },
      aide: 'Ce qui est soulevé.' },
    { id: 'reps', nom: 'Reps', reel: 'repsReel', cible: 'repsCible',
      label: function () { return 'Reps'; },
      mode: function () { return 'numeric'; },
      aide: 'Le nombre de répétitions.' },
    /* En SECONDES : le clavier numerique du telephone n'offre pas de « : ».
       secondes() lit quand meme « 1:30 », pour un carnet tape ailleurs, mais
       ce n'est pas ce qu'on demande ici. */
    { id: 'duree', nom: 'Durée', reel: 'dureeReel', cible: 'dureeCible',
      label: function () { return 'Sec'; },
      mode: function () { return 'numeric'; },
      aide: 'Le temps sous tension de la série, en secondes.' }
  ];
  var COLONNES_DEFAUT = ['charge', 'reps'];

  function colonne(id) {
    for (var i = 0; i < COLONNES.length; i++) if (COLONNES[i].id === id) return COLONNES[i];
    return COLONNES[0];
  }

  /* Les colonnes d'un exercice, remises dans l'ordre canonique et jamais vides :
     un exercice sans aucune colonne n'aurait plus rien a saisir. */
  function colonnes(exo) {
    var voulues = (exo && exo.colonnes) || null;
    if (!voulues || !voulues.length) return COLONNES_DEFAUT.slice();
    var l = [];
    COLONNES.forEach(function (c) { if (voulues.indexOf(c.id) >= 0) l.push(c.id); });
    return l.length ? l : COLONNES_DEFAUT.slice();
  }
  function aColonne(exo, id) { return colonnes(exo).indexOf(id) >= 0; }

  /* Le tonnage est charge x reps : sans les DEUX colonnes, il n'y a rien a
     multiplier. C'est ce qui fait qu'un isometrique ne pese rien tout seul,
     sans qu'on ait eu a l'ecrire quelque part — et c'est aussi pourquoi la
     migration des anciens `typeCharge: 'duree'` ne deplace aucun chiffre. */
  function peutPeser(exo) {
    return typeCharge(exo && exo.typeCharge).tonnage
        && aColonne(exo, 'charge') && aColonne(exo, 'reps');
  }

  /* Les mouvements du bras de fer. La cle de stockage reste `forces` sur
     l'exercice : renommer le champ casserait les carnets deja saisis, et
     l'affichage seul avait besoin de changer. Ranges par axe — ce qui pousse,
     puis ce que fait la main. */
  /* SIX MOUVEMENTS, ET RIEN DE PLUS SUR AUCUN. MB, 28/10 : « pour le side
     pressure, il fait parti des memes categories que rising, pronation,
     back pressure etc etc ».

     J'avais pose sur la side pressure un champ `horsStyle` portant une
     phrase — « une finition, pas un style : elle termine les matchs de hook
     comme de toproll ». Il a vecu une heure. Deux raisons de le retirer :
     MB ne veut pas d'une phrase la ou les autres n'ont qu'un chiffre, et un
     champ qu'aucun ecran ne lit se croit vivant.

     CE QUE LA PHRASE DISAIT RESTE SOURCE, dans le commentaire de STYLES_AW,
     ou elle explique la TABLE — sa vraie place. VOA : « Side pressure […]
     it finishes most hook matches and many toproll matches ». */
  var FORCES = [
    { id: 'rising',        nom: 'Rising' },
    { id: 'back_pressure', nom: 'Back pressure' },
    { id: 'side_pressure', nom: 'Side pressure' },
    { id: 'supination',    nom: 'Supination' },
    { id: 'cupping',       nom: 'Cupping' },
    { id: 'pronation',     nom: 'Pronation' }
  ];

  /* Structures anatomiques qu'un exercice charge. Les cinq premieres sont
     EXACTEMENT les zones de douleur : c'est ce qui permet a Suivi de croiser
     « quand ai-je charge lourd le medial » avec « quand le medial a fait mal ».
     Les deux dernieres n'ont pas de douleur correspondante, et c'est assume. */
  var STRUCTURES = [
    { id: 'poignet',       nom: 'Poignet' },
    { id: 'coude_medial',  nom: 'Coude médial' },
    { id: 'coude_lateral', nom: 'Coude latéral' },
    { id: 'avant_bras',    nom: 'Avant-bras' },
    { id: 'epaule',        nom: 'Épaule' },
    { id: 'main_doigts',   nom: 'Main et doigts' },
    { id: 'biceps',        nom: 'Biceps' }
  ];

  /* ---------- le cote ----------

     Le bras de fer est asymetrique, et une epicondylite est d'UN cote. Sans
     cette information, « coude medial 4/10 » ne dit pas quel coude, et le
     recoupement 72 h croise la douleur d'un bras avec la charge de l'autre :
     il repond alors a cote de la question qu'on lui pose.

     `null` veut dire NON RENSEIGNE, et n'est jamais remplace par une valeur
     par defaut — meme principe que l'intensite d'une douleur. Un carnet
     ecrit avant se relit entier, avec des cotes inconnus plutot qu'inventes.

     « Les deux » n'est pas un troisieme cote : c'est une charge qui porte sur
     les deux, et elle compte des deux cotes. */
  var COTES = [
    { id: 'droit',  nom: 'Droit',     court: 'D' },
    { id: 'gauche', nom: 'Gauche',    court: 'G' },
    { id: 'deux',   nom: 'Les deux',  court: 'G+D' }
  ];
  var COTE_INCONNU = 'inconnu';

  function coteValide(id) {
    for (var i = 0; i < COTES.length; i++) if (COTES[i].id === id) return id;
    return null;
  }
  function nomCote(id) {
    for (var i = 0; i < COTES.length; i++) if (COTES[i].id === id) return COTES[i].nom;
    return 'Côté non renseigné';
  }
  function courtCote(id) {
    for (var i = 0; i < COTES.length; i++) if (COTES[i].id === id) return COTES[i].court;
    return '';
  }
  /* Quels cotes une charge portee « a droite », « a gauche » ou « des deux »
     sollicite reellement. Un cote inconnu ne couvre rien : on ne devine pas. */
  function cotesCouverts(cote) {
    if (cote === 'deux') return ['droit', 'gauche'];
    if (cote === 'droit' || cote === 'gauche') return [cote];
    return [];
  }

  /* ---------- les deux bras (1.96.0) ----------

     DEUX EXERCICES, PAS UN CHAMP NEUF. Le gauche et le droit restent deux
     exercices de la seance, chacun avec son `cote` : l'historique, PRECEDENT,
     les douleurs et une version anterieure du carnet les lisent deja. C'est
     l'ECRAN qui les reunit, quand ils se suivent.

     `separe: true` est la seule cle neuve : « Séparer les deux bras » doit
     tenir au rechargement et dans le programme. Absente partout ailleurs. */
  function autreBras(c) { return c === 'droit' ? 'gauche' : c === 'gauche' ? 'droit' : null; }

  /* Le meme mouvement, l'autre bras, saisi de la meme facon. */
  function sontJumeaux(a, b) {
    return !!a && !!b && a !== b && !!slug(a.nom) && slug(a.nom) === slug(b.nom)
      && !!autreBras(a.cote) && autreBras(a.cote) === b.cote
      && (a.typeCharge || 'kg') === (b.typeCharge || 'kg')
      && colonnes(a).join() === colonnes(b).join();
  }
  /* L'autre bras de CET exercice : le sien s'ils sont reunis, sinon le plus
     proche qui soit libre. Jamais celui d'une autre paire. */
  function jumeauDe(exos, exo) {
    var groupes = groupesBras(exos), moi = (exos || []).indexOf(exo);
    var g = groupes.filter(function (x) { return x.indexOf(exo) >= 0; })[0];
    if (g && g.length === 2) return g[0] === exo ? g[1] : g[0];
    return groupes.filter(function (x) { return x.length === 1 && sontJumeaux(exo, x[0]); })
      .map(function (x) { return x[0]; })
      .sort(function (a, b) { return Math.abs(exos.indexOf(a) - moi) - Math.abs(exos.indexOf(b) - moi); })[0] || null;
  }
  /* [[curl gauche, curl droit], [rowing], …] : l'ordre de la liste est garde. */
  function groupesBras(exos) {
    var r = [];
    for (var i = 0; i < (exos || []).length; i++) {
      var a = exos[i], b = exos[i + 1];
      if (sontJumeaux(a, b) && !a.separe && !b.separe) { r.push([a, b]); i += 1; }
      else r.push([a]);
    }
    return r;
  }
  function gaucheDAbord(groupe) {
    return groupe.slice().sort(function (a, b) {
      return (a.cote === 'droit' ? 1 : 0) - (b.cote === 'droit' ? 1 : 0);
    });
  }

  /* UN EXERCICE EN DEVIENT DEUX. `cote` : le bras que porte deja `exo`.
     L'AUTRE BRAS N'HERITE PAS DE LA CHARGE quand le premier etait deja celui
     d'un seul bras : proposer 30 kg au gauche parce que le droit les fait
     serait un chiffre faux, et suivi. */
  function dedoublerBras(exos, exo, cote, fabrique) {
    var seul = !!autreBras(exo.cote);
    exo.cote = seul ? exo.cote : (autreBras(cote) ? cote : 'gauche');
    delete exo.separe;
    var c = fabrique(exo);
    c.cote = autreBras(exo.cote);
    if (seul) c.series.forEach(function (s) { s.chargeCible = ''; });
    exos.splice(exos.indexOf(exo) + 1, 0, c);
    renumeroter(exos);
    return c;
  }
  /* L'INVERSE : les deux n'en font plus qu'un, a deux mains. `garde` donne ses
     series ; l'appelant a verifie que l'autre n'a rien de note. */
  function fusionnerBras(exos, garde, autre) {
    exos.splice(exos.indexOf(autre), 1);
    garde.cote = null;
    delete garde.separe;
    renumeroter(exos);
    return garde;
  }
  /* Ce qu'une fiche vient de changer sur un bras, reporte sur l'autre — et SEULEMENT
     ca. `avant` : chaque cle, en JSON.

     CE QUI DIFFERAIT DEJA NE S'ECRASE PAS : « Coude fragile », note au droit seul,
     disparaissait des qu'on ecrivait une consigne au gauche. Rend ces cles-la ;
     `force` les copie, une fois la question posee. */
  function copierChangements(avant, de, vers, fabrique, force) {
    var neuf = fabrique(de), propres = [];
    function rien(j) { return j === undefined || ['null', '""', '[]', '{}'].indexOf(j) >= 0 ? '' : j; }
    Object.keys(neuf).forEach(function (k) {
      if (['id', 'ordre', 'cote', 'series', 'separe'].indexOf(k) >= 0 || JSON.stringify(de[k]) === avant[k]) return;
      /* Le nom, la charge et les colonnes font la paire : jamais differents. */
      if (!force && ['nom', 'slug', 'typeCharge', 'colonnes'].indexOf(k) < 0
          && rien(JSON.stringify(vers[k])) !== rien(avant[k])) { propres.push(k); return; }
      vers[k] = neuf[k];
    });
    return propres;
  }
  /* DEUX BRAS REUNIS LE RESTENT quand la liste bouge autour d'eux. Un bras seul,
     pose juste au-dessus d'une paire, lui prenait le sien. */
  function garderPaires(exos, groupesAvant) {
    groupesAvant.forEach(function (g) {
      if (g.length !== 2 || exos.indexOf(g[0]) < 0 || exos.indexOf(g[1]) < 0) return;
      groupesBras(exos).forEach(function (n) {
        if (n.length !== 2 || (n.indexOf(g[0]) >= 0) === (n.indexOf(g[1]) >= 0)) return;
        n.forEach(function (x) { if (g.indexOf(x) < 0) x.separe = true; });
      });
    });
  }
  function photoExercice(exo) {
    var p = {};
    Object.keys(exo).forEach(function (k) { p[k] = JSON.stringify(exo[k]); });
    return p;
  }
  function serieNotee(s) { return !!(s.faite || s.chargeReel || s.repsReel || s.dureeReel); }
  /* La derniere fois, etait-ce un bras puis l'autre ? Pour le PROPOSER au
     prochain ajout du meme exercice, jamais pour le decider. */
  function faitParBras(etat, s) {
    var l = s ? toutesSeancesTriees(etat) : [];
    for (var i = 0; i < l.length; i++) {
      var x = (l[i].exercices || []).filter(function (e) { return e.slug === s; });
      if (x.length) return x.some(function (e) { return e.cote === 'gauche'; }) && x.some(function (e) { return e.cote === 'droit'; });
    }
    return false;
  }
  function separerBras(groupe) { groupe.forEach(function (x) { x.separe = true; }); }
  function reunirBras(exos, exo) {
    var j = jumeauDe(exos, exo);
    if (!j) return false;
    delete exo.separe; delete j.separe;
    exos.splice(exos.indexOf(j), 1);
    exos.splice(exos.indexOf(exo) + 1, 0, j);
    renumeroter(exos);
    return true;
  }
  /* « Curl pronation, gauche » */
  function nomAvecBras(x) {
    return (x.nom || '(sans nom)') + (coteValide(x.cote) ? ', ' + nomCote(x.cote).toLowerCase() : '');
  }

  /* ---------- la prise ----------

     LA PRISE SE DEFINIT SUR LE POUCE, pas sur pousser ou serrer. Corrige le
     2026-10-23 : « si je fais une traction prise ouverte ou prise fermee, je
     ne vais pas POUSSER ma traction que je sache ? » MB avait raison. Les
     deux textes d'aide disaient « main ouverte, on pousse » et « doigts
     refermes, on serre » — une definition ecrite pour une poignee qu'on
     POUSSE, alors que ce champ existe sur TOUS les exercices. Elle cassait
     des que l'exercice tire.

     Les noms, eux, etaient justes : « le pouce est enroule autour de la
     barre : ce positionnement est appele prise FERMEE ; en prise OUVERTE ou
     fausse le pouce ne s'enroule pas ». Seuls les libelles mentaient.

     LES DEUX TRAVAILLENT, et c'est la correction de fond. Une prise ouverte
     SERRE quand meme : les doigts tiennent la barre sans le pouce. Elle ne
     proposait rien du tout, ce qui n'etait coherent qu'avec l'ancienne
     definition.

     Il existe une TROISIEME prise que le carnet n'a pas : la prise CROCHET
     (hook grip), ou le pouce est coince SOUS les doigts. Signalee a MB, pas
     ajoutee de ma propre initiative.

     Comme le cote : `null` veut dire non renseigne, et ne devient jamais une
     valeur par defaut. */
  var PRISES = [
    { id: 'ouverte', nom: 'Ouverte', quoi: 'le pouce ne s’enroule pas — dite aussi fausse' },
    { id: 'fermee',  nom: 'Fermée',  quoi: 'le pouce s’enroule autour, face aux doigts' }
  ];

  function priseValide(id) {
    for (var i = 0; i < PRISES.length; i++) if (PRISES[i].id === id) return id;
    return null;
  }
  function nomPrise(id) {
    for (var i = 0; i < PRISES.length; i++) if (PRISES[i].id === id) return PRISES[i].nom;
    return 'Prise non renseignée';
  }

  /* ---------- les muscles ----------

     Les STRUCTURES disent ce qui encaisse (poignet, coude medial…) : c'est le
     vocabulaire de la douleur. Les MUSCLES disent ce qui tire. Les deux sont
     portes par l'exercice, et c'est leur croisement qui rend la carte lisible.

     `medial: true` marque les muscles de la MASSE FLEXO-PRONATRICE : rond
     pronateur, flechisseur radial du carpe, long palmaire, flechisseur
     superficiel des doigts et flechisseur ulnaire du carpe partagent UN SEUL
     tendon d'origine, sur l'epicondyle medial. Leur surmenage est exactement
     ce qu'on appelle epicondylite mediale. C'est ce qui relie la carte a la
     douleur, et ce n'est pas une opinion : c'est de l'anatomie.

     `lateral: true` fait la meme chose pour l'origine des extenseurs.

     Le carre pronateur (distal) et le brachio-radial (crete supracondylaire)
     ne portent AUCUNE des deux marques : les mettre avec les autres aurait
     ete plus simple a lire et faux. */
  var MUSCLES = [
    /* --- épaule et torse ---
       Separes le 2026-10-22, apres mesure : sur les 21 mots d'exercice du
       carnet qui touchent cette zone, AUCUN n'allume les deux cotes.
       « elevation laterale » et « shoulder press » vont a l'epaule,
       « developpe », « tirage », « traction » au torse. Fondus en une
       region, un tirage et une elevation laterale rendaient la meme ligne.
       La coupe est anatomique : scapulo-humeral d'un cote (deltoide,
       grand rond, subscapulaire, coraco-brachial), thoraco-humeral de
       l'autre (grand pectoral, grand dorsal).

       Le torse s'est coupe en deux le 2026-10-23, sur la meme mesure et
       pour une raison de plus : les douze mots qui le touchent se partagent
       SIX contre SIX sans aucun recouvrement — « developpe », « bench »,
       « pec » d'un cote, « tirage », « rowing », « traction », « lat » de
       l'autre — et les deux muscles ne sont pas sur la meme FACE. Fondus,
       ils etaient peints de la meme couleur de face et de dos, ce qui
       affirmait a l'ecran une equivalence qui n'existe pas. */
    { id: 'grand_pectoral', nom: 'Grand pectoral', court: 'Pectoral', aussi: 'pectoral',
      latin: 'Pectoralis major', image: 'icones/muscle-grand_pectoral.png', groupe: 'torse_av',
      quoi: 'ramène le bras vers soi', articulation: 'epaule' },
    { id: 'grand_dorsal', nom: 'Grand dorsal', court: 'Dorsal', aussi: 'dorsal',
      latin: 'Latissimus dorsi', image: 'icones/muscle-grand_dorsal.png', groupe: 'torse_ar',
      quoi: 'tire le bras vers l’arrière et le bas', articulation: 'epaule' },
    /* L'auxiliaire du grand dorsal : meme action sur l'humerus, et les deux
       sont nommes ensemble aussi bien par l'etude EMG — parmi les rotateurs
       internes agissant pendant le sport — que par les competiteurs, qui les
       donnent prioritaires pour tirer la main de l'adversaire vers soi. */
    { id: 'grand_rond', nom: 'Grand rond', court: 'Grand rond',
      latin: 'Teres major', image: 'icones/muscle-grand_rond.png', groupe: 'epaule',
      quoi: 'ramène le bras vers l’arrière et le tourne vers l’intérieur',
      articulation: 'epaule' },
    /* LE TRENTE-SEPTIEME, ajoute le 2026-10-26. Il manquait depuis le
       debut, et c'est une traction qui l'a fait entrer : la prise LARGE
       n'avait aucune liste propre sans lui, parce que la seule difference
       mesuree de cette prise porte sur le trapeze.

       UN SEUL TRAPEZE, PAS TROIS, et c'est une limite assumee : la gravure
       de Gray teinte le muscle ENTIER, et les mesures parlent du faisceau
       MOYEN (prise large) et du faisceau INFERIEUR (prise pronee). Le
       carnet ne sait pas les separer — meme limite que les deux chefs du
       biceps, et elle est ecrite partout ou elle compte. */
    { id: 'trapeze', nom: 'Trapèze', court: 'Trapèze', aussi: 'traps',
      latin: 'Trapezius', image: 'icones/muscle-trapeze.png', groupe: 'torse_ar',
      quoi: 'rapproche les omoplates et hausse les épaules',
      articulation: 'epaule' },
    { id: 'deltoide', nom: 'Deltoïde', court: 'Deltoïde',
      latin: 'Deltoideus', image: 'icones/muscle-deltoide.png', groupe: 'epaule',
      quoi: 'élève le bras et tient l’épaule', articulation: 'epaule' },
    { id: 'coraco_brachial', nom: 'Coraco-brachial', court: 'Coraco-brach.',
      latin: 'Coracobrachialis', image: 'icones/muscle-coraco_brachial.png', groupe: 'epaule',
      quoi: 'amène le bras vers l’avant et vers soi', articulation: 'epaule', profond: true },
    { id: 'subscapulaire', nom: 'Subscapulaire', court: 'Subscapulaire',
      aussi: 'sous-scapulaire',
      latin: 'Subscapularis', image: 'icones/muscle-subscapulaire.png',
      groupe: 'epaule', quoi: 'tourne le bras vers l’intérieur',
      articulation: 'epaule', profond: true },

    /* ---- LA COIFFE DES ROTATEURS SE COMPLÈTE, le 2026-10-29 ----

       Le carnet portait DEUX rotateurs internes de l'épaule — le
       subscapulaire et le grand rond — et pas un seul EXTERNE. Le lot des
       épaules l'a rendu visible : le mouvement « rotation externe
       d'épaule » n'avait aucun moteur à nommer, et une fiche l'aurait donc
       décrit avec des muscles qui font l'inverse du geste.

       Les `quoi` traduisent leur citation Kenhub, qui vit dans
       `revue/catalogue.js` et s'y vérifie. */
    { id: 'supra_epineux', nom: 'Supra-épineux', court: 'Supra-épineux',
      aussi: 'sus-épineux',
      latin: 'Supraspinatus', image: 'icones/muscle-supra_epineux.png',
      groupe: 'epaule', quoi: 'amorce l’écartement du bras et cale la tête de l’humérus',
      articulation: 'epaule', profond: true },
    { id: 'infra_epineux', nom: 'Infra-épineux', court: 'Infra-épineux',
      aussi: 'sous-épineux',
      latin: 'Infraspinatus', image: 'icones/muscle-infra_epineux.png',
      groupe: 'epaule', quoi: 'tourne le bras vers l’extérieur',
      articulation: 'epaule' },
    { id: 'petit_rond', nom: 'Petit rond', court: 'Petit rond',
      latin: 'Teres minor', image: 'icones/muscle-petit_rond.png',
      groupe: 'epaule',
      quoi: 'tourne le bras vers l’extérieur, avec l’infra-épineux',
      articulation: 'epaule', profond: true },
    /* UNE SEULE ENTREE POUR LE MAJEUR ET LE MINEUR, et c'est la SOURCE qui
       le dicte : Kenhub leur donne UNE action commune, et ne les separe que
       sur les origines et insertions. Meme traitement que les flechisseurs
       des doigts (superficiel et profond) et les extenseurs du pouce. */
    { id: 'rhomboides', nom: 'Rhomboïdes', court: 'Rhomboïdes',
      aussi: 'rhomboïde',
      latin: 'Rhomboidei', image: 'icones/muscle-rhomboides.png',
      groupe: 'torse_ar',
      quoi: 'rapprochent l’omoplate de la colonne', articulation: 'epaule',
      profond: true },

    /* --- bras --- */
    { id: 'biceps', nom: 'Biceps brachial', court: 'Biceps', aussi: 'biceps',
      latin: 'Biceps brachii', image: 'icones/muscle-biceps.png', groupe: 'bras_av',
      quoi: 'fléchit le coude et supine', articulation: 'coude' },
    { id: 'brachial', nom: 'Brachial', court: 'Brachial', aussi: 'brachial antérieur',
      latin: 'Brachialis', image: 'icones/muscle-brachial.png', groupe: 'bras_av',
      quoi: 'fléchit le coude, quelle que soit la prise',
      articulation: 'coude', profond: true },
    { id: 'triceps', nom: 'Triceps brachial', court: 'Triceps', aussi: 'triceps',
      latin: 'Triceps brachii', image: 'icones/muscle-triceps.png', groupe: 'bras_ar',
      quoi: 'tend le coude', articulation: 'coude' },
    { id: 'ancone', nom: 'Anconé', court: 'Anconé',
      latin: 'Anconeus', image: 'icones/muscle-ancone.png', groupe: 'bras_ar',
      quoi: 'assiste l’extension et tient le coude', articulation: 'coude' },

    /* --- avant-bras, face antérieure : la masse flexo-pronatrice --- */
    { id: 'rond_pronateur', nom: 'Rond pronateur', court: 'Rond pronat.',
      latin: 'Pronator teres', image: 'icones/muscle-rond_pronateur.png', groupe: 'avant_bras_av',
      quoi: 'tourne la paume vers le bas',
      articulation: 'avant_bras', medial: true },
    { id: 'fcr', nom: 'Fléchisseur radial du carpe', court: 'Fléch. radial',
      aussi: 'grand palmaire', latin: 'Flexor carpi radialis', image: 'icones/muscle-fcr.png',
      groupe: 'avant_bras_av',
      quoi: 'plie le poignet, côté pouce', articulation: 'poignet', medial: true },
    { id: 'long_palmaire', nom: 'Long palmaire', court: 'Long palmaire',
      aussi: 'petit palmaire', latin: 'Palmaris longus', image: 'icones/muscle-long_palmaire.png',
      groupe: 'avant_bras_av',
      quoi: 'plie faiblement le poignet — absent chez une personne sur six',
      articulation: 'poignet', medial: true },
    { id: 'fcu', nom: 'Fléchisseur ulnaire du carpe', court: 'Fléch. ulnaire',
      aussi: 'cubital antérieur', latin: 'Flexor carpi ulnaris', image: 'icones/muscle-fcu.png',
      groupe: 'avant_bras_av',
      quoi: 'plie le poignet, côté auriculaire', articulation: 'poignet', medial: true },
    { id: 'flechisseurs_doigts', nom: 'Fléchisseurs des doigts', court: 'Fléch. doigts',
      latin: 'Flexor digitorum superficialis et profundus', image: 'icones/muscle-flechisseurs_doigts.png',
      groupe: 'main', quoi: 'serrent la main', articulation: 'doigts', medial: true },
    { id: 'carre_pronateur', nom: 'Carré pronateur', court: 'Carré pronat.',
      latin: 'Pronator quadratus', image: 'icones/muscle-carre_pronateur.png', groupe: 'avant_bras_av',
      quoi: 'tourne l’avant-bras, près du poignet',
      articulation: 'avant_bras', profond: true },

    /* --- avant-bras, face postérieure --- */
    { id: 'brachio_radial', nom: 'Brachio-radial', court: 'Brachio-radial',
      aussi: 'long supinateur', latin: 'Brachioradialis', image: 'icones/muscle-brachio_radial.png',
      groupe: 'avant_bras_ar',
      quoi: 'fléchit le coude, prise marteau', articulation: 'coude' },
    { id: 'ecrl', nom: 'Long extenseur radial du carpe', court: 'Long ext. radial',
      aussi: '1er radial', latin: 'Extensor carpi radialis longus', image: 'icones/muscle-ecrl.png',
      groupe: 'avant_bras_ar',
      quoi: 'relève le poignet, côté pouce', articulation: 'poignet', lateral: true },
    { id: 'ecrb', nom: 'Court extenseur radial du carpe', court: 'Court ext. radial',
      aussi: '2e radial', latin: 'Extensor carpi radialis brevis', image: 'icones/muscle-ecrb.png',
      groupe: 'avant_bras_ar', quoi: 'relève le poignet',
      articulation: 'poignet', lateral: true },
    { id: 'ecu', nom: 'Extenseur ulnaire du carpe', court: 'Ext. ulnaire',
      aussi: 'cubital postérieur', latin: 'Extensor carpi ulnaris', image: 'icones/muscle-ecu.png',
      groupe: 'avant_bras_ar',
      quoi: 'relève le poignet, côté auriculaire', articulation: 'poignet', lateral: true },
    { id: 'extenseurs_doigts', nom: 'Extenseurs des doigts', court: 'Ext. doigts',
      latin: 'Extensor digitorum', image: 'icones/muscle-extenseurs_doigts.png',
      groupe: 'avant_bras_ar', quoi: 'ouvrent la main', articulation: 'doigts', lateral: true },
    { id: 'extenseur_petit_doigt', nom: 'Extenseur du petit doigt', court: 'Ext. auriculaire',
      latin: 'Extensor digiti minimi', image: 'icones/muscle-extenseur_petit_doigt.png',
      groupe: 'avant_bras_ar', quoi: 'ouvre l’auriculaire', articulation: 'doigts', lateral: true },
    { id: 'extenseurs_pouce', nom: 'Extenseurs du pouce', court: 'Ext. pouce',
      latin: 'Extensor pollicis longus et brevis', image: 'icones/muscle-extenseurs_pouce.png',
      groupe: 'avant_bras_ar', quoi: 'ouvrent et écartent le pouce', articulation: 'pouce' },
    { id: 'supinateur', nom: 'Supinateur', court: 'Supinateur',
      latin: 'Supinator', image: 'icones/muscle-supinateur.png', groupe: 'avant_bras_ar',
      quoi: 'tourne la paume vers le haut', articulation: 'avant_bras',
      lateral: true, profond: true },
    /* --- avant-bras profond : ce qui commande le pouce et l'index ---
       Ces trois-la naissent du radius, de l'ulna ou de la membrane
       interosseuse — PAS d'un epicondyle. Ils ne portent donc ni `medial` ni
       `lateral`, comme le carre pronateur et le brachio-radial : les ranger
       avec les autres serait plus simple a lire et ferait accuser la mauvaise
       insertion. */
    { id: 'long_abducteur_pouce', nom: 'Long abducteur du pouce', court: 'Long abd. pouce',
      latin: 'Abductor pollicis longus', image: 'icones/muscle-long_abducteur_pouce.png',
      groupe: 'avant_bras_ar', quoi: 'écarte le pouce de la paume, et le tire vers l’arrière',
      articulation: 'pouce', profond: true },
    { id: 'long_flechisseur_pouce', nom: 'Long fléchisseur du pouce', court: 'Long fléch. pouce',
      aussi: 'long fléchisseur propre du pouce',
      latin: 'Flexor pollicis longus', image: 'icones/muscle-long_flechisseur_pouce.png',
      groupe: 'avant_bras_av', quoi: 'plie le bout du pouce — c’est lui qui écrase',
      articulation: 'pouce', profond: true },
    { id: 'extenseur_index', nom: 'Extenseur de l’index', court: 'Ext. index',
      latin: 'Extensor indicis', image: 'icones/muscle-extenseur_index.png',
      groupe: 'avant_bras_ar', quoi: 'ouvre l’index, seul',
      articulation: 'doigts', profond: true },

    /* --- la main : le thenar, l'hypothenar, les lombricaux ---
       Mesure trouvee, et elle borne ce qu'on peut dire : les EXTRINSEQUES
       font la force d'une prise de force, les intrinseques assistent (JBJS
       1970, 115 sujets). Le thenar y est employe dans toutes les formes SAUF
       la « hook grip » — attention au faux ami : cette « hook grip » est la
       prise a quatre doigts sans pouce du chirurgien de la main, PAS le hook
       du bras de fer. Les deux n'ont que le nom en commun, et les confondre
       ferait dire a l'etude ce qu'elle ne dit pas. */
    { id: 'court_abducteur_pouce', nom: 'Court abducteur du pouce', court: 'Court abd. pouce',
      latin: 'Abductor pollicis brevis', image: 'icones/muscle-court_abducteur_pouce.png',
      intrinseque: true, groupe: 'main', quoi: 'écarte le pouce de la paume', articulation: 'pouce' },
    { id: 'court_flechisseur_pouce', nom: 'Court fléchisseur du pouce', court: 'Court fléch. pouce',
      latin: 'Flexor pollicis brevis', image: 'icones/muscle-court_flechisseur_pouce.png',
      intrinseque: true, groupe: 'main', quoi: 'plie la base du pouce', articulation: 'pouce' },
    { id: 'opposant_pouce', nom: 'Opposant du pouce', court: 'Opp. pouce',
      latin: 'Opponens pollicis', image: 'icones/muscle-opposant_pouce.png',
      intrinseque: true, groupe: 'main', quoi: 'amène le pouce en face des autres doigts',
      articulation: 'pouce', profond: true },
    { id: 'adducteur_pouce', nom: 'Adducteur du pouce', court: 'Add. pouce',
      latin: 'Adductor pollicis', image: 'icones/muscle-adducteur_pouce.png',
      intrinseque: true, groupe: 'main', quoi: 'serre le pouce contre l’index — la pince qui tient',
      articulation: 'pouce', profond: true },
    { id: 'abducteur_auriculaire', nom: 'Abducteur de l’auriculaire', court: 'Abd. auriculaire',
      latin: 'Abductor digiti minimi', image: 'icones/muscle-abducteur_auriculaire.png',
      intrinseque: true, groupe: 'main', quoi: 'écarte le petit doigt', articulation: 'doigts' },
    { id: 'court_flechisseur_auriculaire', nom: 'Court fléchisseur de l’auriculaire',
      court: 'Fléch. auriculaire',
      latin: 'Flexor digiti minimi brevis', image: 'icones/muscle-court_flechisseur_auriculaire.png',
      intrinseque: true, groupe: 'main', quoi: 'plie la base du petit doigt', articulation: 'doigts' },
    { id: 'opposant_auriculaire', nom: 'Opposant de l’auriculaire', court: 'Opp. auriculaire',
      latin: 'Opponens digiti minimi', image: 'icones/muscle-opposant_auriculaire.png',
      intrinseque: true, groupe: 'main', quoi: 'creuse la paume du côté du petit doigt',
      articulation: 'doigts', profond: true },
    { id: 'court_palmaire', nom: 'Court palmaire', court: 'Court palmaire',
      aussi: 'palmaire cutané',
      latin: 'Palmaris brevis', image: 'icones/muscle-court_palmaire.png',
      intrinseque: true, groupe: 'main', quoi: 'plisse la peau de la paume et l’empêche de glisser',
      articulation: 'doigts' },
    /* Les lombricaux ne sont PAS employes dans une prise de force — c'est le
       resultat explicite de l'etude de 1970, quatrieme excepte. On les garde
       parce qu'ils existent et qu'ils tiennent les doigts, pas parce qu'ils
       serrent : c'est pour ca qu'ils n'entrent pas dans la prise fermee. */
    { id: 'lombricaux', nom: 'Lombricaux', court: 'Lombricaux',
      latin: 'Lumbricales', image: 'icones/muscle-lombricaux.png',
      intrinseque: true, groupe: 'main', quoi: 'plient les doigts à leur base en tendant le bout',
      articulation: 'doigts', profond: true }
  ];

  /* Ce que chaque muscle MOBILISE. C'est la question qu'on se pose vraiment
     devant un programme — « qu'est-ce que je fais travailler » — et à
     laquelle ni l'insertion ni la region ne repondent. */
  var ARTICULATIONS = [
    { id: 'epaule',     nom: 'Épaule' },
    { id: 'coude',      nom: 'Coude' },
    { id: 'avant_bras', nom: 'Rotation de l’avant-bras' },
    { id: 'poignet',    nom: 'Poignet' },
    { id: 'doigts',     nom: 'Doigts' },
    { id: 'pouce',      nom: 'Pouce' }
  ];

  function nomArticulation(id) {
    for (var i = 0; i < ARTICULATIONS.length; i++) if (ARTICULATIONS[i].id === id) return ARTICULATIONS[i].nom;
    return '';
  }


  /* Les regions du schema. Treize muscles sur un bras de 290 px seraient
     illisibles : le dessin montre SIX regions, et les chiffres exacts se
     lisent en barres en dessous. Le visuel sert le coup d'oeil, pas la
     precision — c'est la division du travail entre les deux. */
  /* ---------- les planches de Gray ----------

     Henry Gray, « Anatomy of the Human Body », 1918 : domaine public, et
     c'est ce qui compte ici. Une planche trouvée au hasard sur le web aurait
     une licence invérifiable sur une app publiée.

     Elles ne REMPLACENT pas le schéma : une image matricielle ne se teinte
     pas muscle par muscle, donc elle ne peut pas porter la charge. Elles
     répondent à l'autre question — « à quoi ça ressemble, et où est-ce » —
     que des bandes de couleur ne répondront jamais.

     Elles ne sont pas pré-chargées : le service worker les met en cache à la
     première consultation. Tant qu'on ne les ouvre pas, elles ne coûtent rien
     à l'installation.

     `fichier` est vérifié par le banc contre le dépôt : une planche nommée
     mais absente donnerait une image cassée, et personne ne le verrait
     avant le téléphone. */
  /* Il y a eu ici les planches generales de l'atlas, avec un schema dessine
     a la main par-dessus, puis des polygones cliquables. Les deux ont echoue
     a suivre les contours reels, et les planches ne servaient plus que de
     repli. Elles sont parties avec : chaque muscle a SON image. */

  /* L'illustration d'UN muscle : le membre entier, avec celui-là en rouge.

     C'est ce que le decoupage essayait de fabriquer, et n'y arrivait pas :
     ici la forme est juste par construction, puisque c'est la planche
     elle-meme qui porte la teinte. Les vingt-deux en ont une.

     Le banc verifie que chaque fichier annonce existe vraiment, et qu'il
     n'en manque aucun : un muscle ajoute au carnet sans son image serait un
     nom sans visage. */
  function imageDuMuscle(id) {
    var m = muscle(id);
    return (m && m.image) || null;
  }

  /* LA VIGNETTE D'UN MUSCLE — 104 px, pour les endroits qui n'affichent
     pas la planche en grand.

     MESURE DU 04/11 : les planches pleines font ~108 Ko piece, et l'ecran
     « Le dictionnaire du carnet » en affichait jusqu'a 15 distinctes pour
     une seule recherche — 1,73 Mo, sur un telephone, pour des images
     rendues en 52 px. Les vignettes pesent 198 Ko AU TOTAL.

     LE CHEMIN SE DERIVE DE `image`, il ne se recopie pas : 41 chemins
     ecrits a cote seraient 41 chances de les desynchroniser. Les fichiers
     sont produits par `outils/vignettes-muscles.py`, a rejouer quand une
     planche change.

     Elle rend `null` quand le muscle n'a pas de planche — l'appelant
     retombe alors sur rien, jamais sur une image cassee. */
  function vignetteDuMuscle(id) {
    var img = imageDuMuscle(id);
    return img ? img.replace('icones/', 'icones/vignettes/') : null;
  }

  /* Les muscles qui n'ont pas encore leur illustration propre. Les nommer
     vaut mieux que les laisser se fondre dans le lot : c'est ce qui reste
     a trouver. */
  function musclesSansImage() {
    return MUSCLES.filter(function (m) { return !m.image; })
                  .map(function (m) { return m.id; });
  }

  /* Les noms sont ceux qu'on emploie en salle, pas ceux d'une planche.
     Deux d'entre eux sont EXACTS et non approches — `torse_av` ne tient que
     le grand pectoral, `torse_ar` que le grand dorsal.

     Les six autres portent le mot du SPORT — flechisseurs, extenseurs,
     pronateurs, supinateurs, grip — et non celui d'une planche. Chacun
     designe le muscle ou la fonction dominante, et l'ecran DIT au toucher
     ce que la region contient vraiment : un nom court qui escamote ce qu'il
     recouvre est pire qu'un nom abstrait.

     Deux a surveiller : « Triceps » tient aussi l'ancone, qui ne se
     travaille jamais seul ; « Biceps » tient aussi le BRACHIAL, qui est le
     plus fort flechisseur du coude des deux et porte son propre mot dans le
     carnet. Le toucher les nomme — c'est la seule raison pour laquelle le
     nom court est tenable. */
  var REGIONS_MUSCLE = [
    { id: 'epaule',         nom: 'Épaules' },
    { id: 'torse_av',       nom: 'Pectoraux' },
    { id: 'torse_ar',       nom: 'Dorsaux' },
    { id: 'bras_av',        nom: 'Biceps' },
    { id: 'bras_ar',        nom: 'Triceps' },
    { id: 'avant_bras_av',  nom: 'Fléchisseurs et pronateurs' },
    { id: 'avant_bras_ar',  nom: 'Extenseurs et supinateurs' },
    { id: 'main',           nom: 'Grip' }
  ];

  /* LES SIX GROUPES DU DICTIONNAIRE.

     MB, 29/10 : « On reste simple : Epaules / Dos / Pectoraux / Biceps /
     Triceps / Avant bras. Là ya trop. »

     CE N'EST PAS UN SECOND VOCABULAIRE : c'est un REGROUPEMENT des huit
     du Suivi. Dos = Dorsaux ; Avant-bras = fléchisseurs + extenseurs +
     grip. Le Suivi garde ses huit, qui disent où ça tire ; le dictionnaire
     en montre six, qui disent où ranger un mouvement.

     UN MOUVEMENT N'EN A QU'UN, et c'est sa fiche qui le porte — « le muscle
     le plus travaillé prime », dit MB. Le déduire de ses muscles ne marche
     pas : mesuré le 29/10, 30 fiches sur 62 ont des muscles `moteur` dans
     PLUSIEURS groupes. Le développé couché en a un dans chacun des trois.
     Ce qui manquait n'était pas une mesure, c'était une décision.

     LES 62 SONT VALIDÉS par MB le 29/10, liste entière sous les yeux, les
     30 arbitrages marqués comme tels : « Tout est bon ». Le plus surprenant
     — le haussement d'épaules dans DOS, son seul moteur étant le trapèze —
     lui a été nommé à part. Un lot futur qui veut déplacer un rangement
     rouvre une décision PRISE ; il ne comble pas un trou. */
  var GROUPES_DICO = [
    { id: 'epaules',    nom: 'Épaules' },
    { id: 'dos',        nom: 'Dos' },
    { id: 'pectoraux',  nom: 'Pectoraux' },
    { id: 'biceps',     nom: 'Biceps' },
    { id: 'triceps',    nom: 'Triceps' },
    { id: 'avant_bras', nom: 'Avant-bras' }
  ];

  /* Ce que chaque region recouvre, en toutes lettres. Derive des MUSCLES —
     jamais d'une liste ecrite a cote, qui se perimerait des qu'un muscle
     change de groupe. */
  function musclesDeLaRegion(id) {
    return MUSCLES.filter(function (m) { return m.groupe === id; })
                  .map(function (m) { return m.court || m.nom; });
  }

  /* Ce qu'un mouvement fait travailler — PROPOSÉ, jamais impose.

     `source` dit d'ou vient la proposition, et l'ecran l'affiche :
       'anatomie'   le mouvement EST une action articulaire, et les muscles
                    qui la produisent sont du manuel. Cupping = flexion du
                    poignet ; pronation et supination = rotation de l'avant-bras.
       'a_verifier' le mouvement est une DIRECTION DE POUSSEE, pas une action
                    articulaire. Ce qui suit vient d'une seule etude EMG sur
                    le bras de fer.
       'terrain'    ce que disent les competiteurs, les entraineurs et les
                    federations. Il n'existe qu'UNE etude EMG sur ce sport,
                    NOMMEE depuis le 28/10 : de Oliveira Silva et al.,
                    J Electromyogr Kinesiol 2009;19(6):e448-57, dix sujets,
                    40 % et 80 % de la charge volontaire maximale. Elle
                    conclut que « PM and FCU muscles participate as agonists
                    whereas BB and PT seem to perform secondary functions ».
                    Le carnet l'invoquait trois fois sans la nommer, et le
                    lien pointait vers l'AUTRE source :
                    refuser cette parole reviendrait a refuser presque tout
                    ce qui s'en sait. Elle ne vaut pas de l'anatomie de
                    manuel, et c'est pour ca qu'elle a son niveau a elle.

     Toute entree qui n'est pas 'anatomie' porte `dit` et `lien` : QUI
     l'affirme, et OU on peut le verifier. Un avis anonyme est un avis qu'on
     ne peut pas contredire — et l'ecran affiche le nom, pas juste « a
     verifier ».

     Rien n'est ecrit sur l'exercice sans un geste : la proposition remplit
     les cases, l'utilisateur garde la main. */
  var MUSCLES_PAR_MOUVEMENT = {
    /* Le LONG FLECHISSEUR DU POUCE entre le 2026-10-23, sur la planche de
       revue et la decision de MB. La page du flechisseur PROFOND des doigts
       enumere les flechisseurs du poignet : « aiding the flexor carpi
       ulnaris, flexor carpi radialis, palmaris longus, flexor digitorum
       superficialis and flexor pollicis longus muscles to flex the hand at
       the wrist joint » (Kenhub). Le carnet en tenait quatre sur six. */
    cupping:       { source: 'anatomie',   muscles: ['fcu', 'fcr', 'long_palmaire',
                                                     'flechisseurs_doigts',
                                                     'long_flechisseur_pouce'] },
    pronation:     { source: 'anatomie',   muscles: ['rond_pronateur', 'carre_pronateur'] },
    supination:    { source: 'anatomie',   muscles: ['supinateur', 'biceps'] },
    /* TROIS SOURCES DANS UNE ENTREE, et il faut savoir laquelle dit quoi.

       LES QUATRE PREMIERS viennent de l'etude EMG ; LA MAIN vient de
       Larratt, qui decrit le POUCE COMME UN LEVIER et parle de monter
       « par les doigts ». Les abducteurs du pouce restent dehors : ils
       l'ECARTENT, et ce n'est pas le geste.

       LES TROIS DERNIERS — ecrl, ecrb, fcr — ENTRENT LE 28/10, et ils
       viennent de l'ANATOMIE. MB avait vu le trou le 23/10 : « la force
       Rising ne contient aucun deviateur du poignet alors que le sport
       appelle rising la deviation radiale ». Il avait raison, et les deux
       sources le disent :

         VOA  « Rising (riser) — LIFTING YOUR WRIST UP TOWARDS THE THUMB
                SIDE to get on top of the hand. The base of the toproll. »
         Kenhub « [ECRL et ECRB] Their main function is the extension and
                ABDUCTION (RADIAL DEVIATION) of the wrist joint. » et
                « [FCR] […] wrist flexion and wrist ABDUCTION (radial
                deviation) […] in synergy with extensor carpi radialis
                longus and brevis, a balanced hand abduction. »

       `source` RESTE 'terrain', SON MAILLON LE PLUS FAIBLE. Les trois
       derniers sont de l'anatomie, les huit autres non : une entree ne
       porte qu'un niveau, et c'est le plus bas qui doit s'afficher. Meme
       traitement que `back_pressure`, qui melange deja deux sources.

       PAS DE SEPTIEME MOT POUR LE POSTING — MB, 28/10 : « ce n'est ni plus
       ni moins que du rising ce que tu me decris, pas besoin d'un nouveau
       mot a rajouter ». C'est ce que `MOTS_FORCE.rising` fait depuis
       toujours en portant « rising », « riser » ET « posting » : sa
       decision confirme ce choix.

       IMPACT MESURE, plus etroit que ce que j'avais annonce a MB : un
       exercice dont le mouvement est coche SANS nom porteur passe de 8 a
       11 muscles proposes. Les regions ne bougent PAS — le brachio-radial
       est deja dans l'avant-bras posterieur — et aucune remarque ne change.
       J'avais ecrit le contraire ; la mesure m'a corrige. */
    rising:        { source: 'terrain',
                     dit: 'Devon Larratt et une étude EMG pour les huit premiers, '
                        + 'Kenhub pour les trois déviateurs radiaux',
                     lien: 'https://podcasts.happyscribe.com/the-joe-rogan-experience/2510-devon-larratt',
                     muscles: ['biceps', 'brachial', 'brachio_radial', 'deltoide',
                               'flechisseurs_doigts', 'long_flechisseur_pouce',
                               'court_flechisseur_pouce', 'adducteur_pouce',
                               'ecrl', 'ecrb', 'fcr'] },
    /* DEUX sources, et elles ne disent pas la meme chose. L'etude EMG nomme
       le grand pectoral en premier ; Voice of Armwrestling ne le nomme pas
       et ajoute le brachio-radial et le deltoide posterieur. On garde les
       deux plutot que d'arbitrer en silence — et l'ecran dit que deux
       sources parlent.

       Le subscapulaire vient de l'etude, qui le nomme parmi les rotateurs
       internes agissant sur l'humerus pendant le sport. */
    back_pressure: { source: 'terrain',
                     dit: 'Voice of Armwrestling, et de Oliveira Silva et al., '
                        + 'J Electromyogr Kinesiol 2009 — EMG sur bras de fer '
                        + 'simulé, 10 sujets',
                     lien: 'https://doi.org/10.1016/j.jelekin.2008.09.014',
                     muscles: ['grand_pectoral', 'grand_dorsal', 'grand_rond',
                               'subscapulaire', 'deltoide', 'biceps',
                               'brachio_radial'] },
    /* « L'epaule et le torse delivrent la pression et PROTEGENT L'HUMERUS » :
       c'est exactement le role du subscapulaire, rotateur interne principal,
       que l'etude nomme parmi ceux qui agissent sur l'humerus pendant le
       sport. Le grand dorsal, l'autre gros rotateur interne, reste dehors :
       aucune source ne le rattache a la pression laterale. */
    side_pressure: { source: 'terrain',
                     dit: 'Voice of Armwrestling, et de Oliveira Silva et al., '
                        + 'J Electromyogr Kinesiol 2009 — EMG sur bras de fer '
                        + 'simulé, 10 sujets',
                     lien: 'https://doi.org/10.1016/j.jelekin.2008.09.014',
                     muscles: ['grand_pectoral', 'subscapulaire', 'deltoide', 'fcu'] }
  };

  /* ---------- LES MOTS D'UN MOUVEMENT ----------

     Choix de MB le 2026-10-28 : les mouvements se DEDUISENT du nom, comme
     les muscles. Sans ca, le suivi de technique reste vide — la case
     Mouvements est facultative, et personne ne reprend 200 fiches.

     POURQUOI UNE TABLE A PART, et non une deduction depuis les muscles :
     les muscles du RISING contiennent biceps, brachial et deltoide. Un curl
     ordinaire les propose tous les trois — il se lirait comme un rising,
     ce qu'il n'est pas. L'inference muscles -> mouvement est fausse dans ce
     sens ; seuls les mots du geste le disent.

     « PRESS » N'Y EST PAS, ET C'EST MESURE : le mot est pris par « bench
     press », « overhead press » et « close grip bench press », trois
     entrees livrees. Un mot qui designe trois exercices de musculation ne
     peut pas designer un style de bras de fer.

     LE PRESS SE LIT QUAND MEME, depuis le 28/10 : non par son nom, mais par
     sa SIDE PRESSURE, qui n'appartient plus qu'a lui — voir STYLES_AW. Les
     mots de `side_pressure` ci-dessous sont donc aussi ceux qui le rendent
     visible.

     MESURE AVANT ECRITURE, sur les 42 entrees du dictionnaire : 14 portent
     un mouvement, et les 28 autres n'en portent aucun a tort. */
  var MOTS_FORCE = {
    pronation:     ['pronation', 'pronateur', 'pronator', 'pronat',
                    'toproll', 'top roll', 'curl zottman', 'zottman'],
    supination:    ['supination', 'supinateur', 'supinator', 'supinat',
                    'hook'],
    cupping:       ['cupping', 'cup', 'wrist curl', 'flexion poignet',
                    'flechisseur poignet', 'tenue en cup',
                    'tenue de poignet ferme'],
    rising:        ['rising', 'riser', 'posting'],
    back_pressure: ['back pressure', 'pression arriere', 'tirage arriere'],
    side_pressure: ['side pressure', 'presse de cote', 'pression laterale']
  };

  /* « Poignee de hook » est un OUTIL, pas un geste. Ce qui suit un mot de
     materiel ne se lit pas comme un mouvement — meme raison que le « PAS
     grip tout court » des muscles : un mot present dans un nom de materiel
     ne designe pas le geste. Mesure : sans cette garde, « Wrist curl avec
     poignee de hook » proposait SUPINATION. */
  var MOTS_MATERIEL_NOM = /(^| )(poignee|handle|manchon|prise)( de| du)? [a-z0-9]+/g;

  /* Les mouvements qu'un NOM d'exercice porte. Rien n'est ecrit sur
     l'exercice : c'est une LECTURE, refaite a chaque affichage. */
  function motsDeMouvementDuTexte(nom) {
    var s = slug(nom);
    if (!s) return [];
    /* Un geste INVERSE n'est plus le geste nomme : l'extension du poignet
       n'est pas du cupping, et aucun mouvement du carnet ne la porte. Le
       dictionnaire en contient un, « Wrist curl inverse », et sans cette
       ligne il comptait comme du cupping. */
    var inverse = MARQUEURS_INVERSION.some(function (k) {
      return new RegExp(motifDuMot(k)).test(s);
    });
    if (inverse) return [];
    /* UNE POSITION TENUE N'EST PAS UN GESTE : « wrist curl en pronation » comptait
       en toproll ET en hook. Meme regle que `musclesDuNom`. */
    var tenue = false;
    MARQUEURS_POSITION.forEach(function (k) {
      if (s.indexOf(k) < 0) return;
      tenue = true;
      s = s.replace(new RegExp(motifDuMot(k), 'g'), ' ');
    });
    s = s.replace(MOTS_MATERIEL_NOM, ' ');

    var out = [];
    Object.keys(MOTS_FORCE).forEach(function (id) {
      var trouve = false;
      MOTS_FORCE[id].forEach(function (mot) {
        if (trouve) return;
        if (tenue && GESTES_INVERSES[slug(mot)]) return;
        if (new RegExp(motifDuMot(mot)).test(s)) { out.push(id); trouve = true; }
      });
    });
    return out;
  }

  /* ---- UNE ECRITURE HERITE DU MOUVEMENT DE SA FICHE ----

     MB, 28/10 : « corrige-les ». QUATRE ecritures du dictionnaire ne se
     lisaient pas comme le mouvement de leur fiche, donc « Ton style » ne
     les comptait pas :

       « Déviation radiale », « Inclinaison radiale », « Radial deviation »
         — la fiche « Rising » lit `rising`, elles ne lisaient rien, parce
           qu'aucun mot de MOTS_FORCE.rising n'y figure ;
       « Poignée de pronation » — la fiche « Pronation » lit `pronation`,
           elle butait sur MOTS_MATERIEL_NOM, le garde-fou qui empêche
           « Wrist curl avec poignée de hook » de se lire comme une
           supination. Juste en général, faux ici : ce nom-là EST l'outil.

     ON NE RECOPIE PAS LE DICTIONNAIRE DANS MOTS_FORCE, ce qui aurait été le
     chemin bête — il aurait fallu y écrire les quatre noms à la main. On lit
     la FICHE : si le nom est une écriture d'une fiche livrée, on lit le
     mouvement de son NOM PRINCIPAL. Dérivé, donc une écriture ajoutée demain
     hérite sans qu'on y pense.

     MESURE AVANT ÉCRITURE, sur les 156 écritures : 25 lisent déjà un
     mouvement, 4 en gagnent un — exactement les quatre —, 127 n'ont rien à
     gagner puisque leur fiche n'en porte pas, et ZÉRO est divergente. C'est
     ce dernier chiffre qui autorise le correctif : la reprise ne tire que
     sur le VIDE, et il n'y a aucune lecture à écraser.

     TROIS BORNES, POSÉES EXPRÈS :
       — LE DICTIONNAIRE LIVRÉ SEULEMENT. Une fiche personnelle porte les
         mots de MB ; son nom principal est celui qu'il a écrit, donc il n'y
         a rien à hériter. Et `forcesDuNom` garde son unique argument :
         passer l'état en ferait une lecture qui dépend du carnet.
       — UN SEUL NIVEAU, sans repasser par la reprise : sinon une fiche dont
         le nom principal ne lit rien relancerait la recherche sur elle-même.
       — CORRESPONDANCE EXACTE. `ficheLivree` compare des slugs entiers :
         « Déviation radiale lourde » n'est pas une écriture et n'hérite de
         rien. Deviner sur une correspondance partielle rendrait la lecture
         imprévisible. */
  function forcesDuNom(nom) {
    var direct = motsDeMouvementDuTexte(nom);
    if (direct.length) return direct;
    var f = ficheLivree(nom);
    if (!f || slug(f.nom) === slug(nom)) return direct;
    return motsDeMouvementDuTexte(f.nom);
  }

  /* CE QUE L'UTILISATEUR A COCHE GAGNE. La deduction ne sert que la ou la
     case est vide : une liste cochee a la main est une decision, pas une
     lecture, et on ne la complete pas en douce. */
  function forcesDeLExercice(ex) {
    if (!ex) return [];
    if ((ex.forces || []).length) return ex.forces.slice();
    return forcesDuNom(ex.nom);
  }

  /* Ce qu'un NOM d'exercice dit deja. « Curl biceps prise ouverte » contient
     le mot biceps : le proposer n'invente rien, ca relit ce qui a ete ecrit.
     C'est la troisieme source de proposition, apres les mouvements et la
     prise, et la seule qui ne demande AUCUNE case cochee.

     Les mots sont volontairement discriminants. « Poulie » ne dit rien d'un
     muscle, « curl » tout seul non plus — un curl marteau, un curl pronateur
     et un wrist curl ne travaillent pas la meme chose. On ne propose que sur
     un mot qui designe sans ambiguite. */
  var MOTS_MUSCLE = {
    biceps:              ['biceps', 'supination', 'supinat',
                          'curl biceps', 'curl halteres', 'curl barre',
                          'curl barre ez', 'curl ez', 'curl debout',
                          'curl a la poulie', 'cable curl',
                          'curl incline', 'incline curl',
                          'spider curl', 'curl araignee', 'drag curl',
                          'curl 21', 'bayesian curl',
                          'curl a la sangle',
                          'curl concentre', 'concentration curl',
                          'curl concentration',
                          'preacher curl', 'curl pupitre',
                          'curl larry scott', 'curl au pupitre',
                          'hammer curl', 'curl marteau',
                          'curl prise neutre', 'curl marteau halteres',
                          'curl zottman', 'zottman curl',
                          'curl larratt', 'larratt curl',
                          'tenue de coude', 'tenue isometrique de coude',
                          'hold de coude', 'flexion de coude isometrique',
                          'isometrie de coude',
                          'curl inverse', 'reverse curl',
                          'curl en pronation',
                          'reverse barbell curl', 'reverse ez curl',
                          'reverse cable curl', 'curl rising', 'rising curl', 'rising cable curl',
                          'curl pronation a la poulie', 'pronation cable curl',
                          'pronation curl', 'pronation curl a la poulie',
                          'hook a la poulie', 'cable hook', 'hook a la sangle',
                          'traction', 'tractions', 'pull up', 'pull ups',
                          'chin up', 'traction pronation',
                          'traction supination', 'wide grip pull up',
                          'traction prise large', 'traction prise serree',
                          'traction prise neutre', 'traction neutre',
                          'traction prise ouverte', 'traction prise fermee',
                          'rowing', 'tirage horizontal', 'rowing barre',
                          'rowing haltere', 'rowing buste penche',
                          'tirage vertical', 'lat pulldown',
                          'tirage poulie haute', 'tirage nuque'],
    triceps:             ['triceps', 'extension coude', 'dips',
                          'developpe', 'bench press', 'overhead press',
                          'shoulder press', 'close grip',
                          'incline bench press',
                          'close grip bench press',
                          'pompes', 'pompe', 'push up', 'push ups',
                          'diamond push up', 'wide push up',
                          'dips prise large', 'dips pectoraux',
                          'dips buste penche', 'chest dips',
                          'dips pecs',
                          'extension triceps', 'pushdown', 'barre au front',
                          'extension a la poulie', 'skull crusher',
                          'extension nuque', 'kickback',
                          'triceps poulie', 'extension haltere',
                          'extension au dessus de la tete',
                          'triceps corde',
                          'back pressure a la poulie', 'tirage arriere',
                          'back pressure', 'pression arriere'],
    brachial:            ['brachial',
                          'curl biceps', 'curl halteres', 'curl barre',
                          'curl barre ez', 'curl ez', 'curl debout',
                          'curl a la poulie', 'cable curl',
                          'curl incline', 'incline curl',
                          'spider curl', 'curl araignee', 'drag curl',
                          'curl 21', 'bayesian curl',
                          'curl a la sangle',
                          'curl concentre', 'concentration curl',
                          'curl concentration',
                          'preacher curl', 'curl pupitre',
                          'curl larry scott', 'curl au pupitre',
                          'hammer curl', 'curl marteau',
                          'curl prise neutre', 'curl marteau halteres',
                          'curl zottman', 'zottman curl',
                          'curl larratt', 'larratt curl',
                          'tenue de coude', 'tenue isometrique de coude',
                          'hold de coude', 'flexion de coude isometrique',
                          'isometrie de coude',
                          'curl inverse', 'reverse curl',
                          'curl en pronation',
                          'reverse barbell curl', 'reverse ez curl',
                          'reverse cable curl', 'curl rising', 'rising curl', 'rising cable curl',
                          'curl pronation a la poulie', 'pronation cable curl',
                          'pronation curl', 'pronation curl a la poulie',
                          /* « brachio radial » ne le contient pas */
                          'hook a la poulie', 'cable hook', 'hook a la sangle',
                          'traction', 'tractions', 'pull up', 'pull ups',
                          'chin up', 'traction pronation',
                          'traction supination', 'wide grip pull up',
                          'traction prise large', 'traction prise serree',
                          'traction prise neutre', 'traction neutre',
                          'traction prise ouverte', 'traction prise fermee',
                          'rowing', 'tirage horizontal', 'rowing barre',
                          'rowing haltere', 'rowing buste penche',
                          'tirage vertical', 'lat pulldown',
                          'tirage poulie haute', 'tirage nuque'],
    /* « long supinateur » est le nom classique du BRACHIO-RADIAL, pas du
       supinateur : les confondre enverrait la charge au mauvais muscle. */
    brachio_radial:      ['brachio radial', 'brachioradial', 'long supinateur',
                          'curl biceps', 'curl halteres', 'curl barre',
                          'curl barre ez', 'curl ez', 'curl debout',
                          'curl a la poulie', 'cable curl',
                          'curl incline', 'incline curl',
                          'spider curl', 'curl araignee', 'drag curl',
                          'curl 21', 'bayesian curl',
                          'curl a la sangle',
                          'curl concentre', 'concentration curl',
                          'curl concentration',
                          'preacher curl', 'curl pupitre',
                          'curl larry scott', 'curl au pupitre',
                          'hammer curl', 'curl marteau',
                          'curl prise neutre', 'curl marteau halteres',
                          'curl zottman', 'zottman curl',
                          'curl larratt', 'larratt curl',
                          'tenue de coude', 'tenue isometrique de coude',
                          'hold de coude', 'flexion de coude isometrique',
                          'isometrie de coude',
                          'curl inverse', 'reverse curl',
                          'curl en pronation',
                          'reverse barbell curl', 'reverse ez curl',
                          'reverse cable curl',
                          'marteau', 'hammer',
                          'traction', 'tractions', 'pull up', 'pull ups',
                          'chin up', 'chin ups',
                          'traction prise serree', 'traction neutre',
                          'traction prise neutre',
                          'neutral grip pull up',
                          'curl rising', 'rising curl', 'rising cable curl',
                          'curl pronation a la poulie', 'pronation cable curl',
                          'pronation curl', 'pronation curl a la poulie'],
    rond_pronateur:      ['pronation', 'pronateur', 'pronator', 'pronat',
                          'curl zottman', 'zottman curl',
                          'extension poignet',
                          'toproll a la poulie', 'cable toproll',
                          'toproll a la sangle'],
    carre_pronateur:     ['curl zottman', 'zottman curl',
                          'pronation', 'pronateur', 'pronator', 'pronat',
                          'toproll a la poulie', 'cable toproll',
                          'toproll a la sangle'],
    /* Le HOOK se tient en SUPINATION — tranche par MB le 2026-10-23,
       contre un article de 2026 qui le decrit en pronation. Cet article est
       une etude de REEDUCATION sur onze athletes avec une epicondylite :
       sa pronation decrit vraisemblablement la charge en torsion qui les a
       blesses, pas le geste voulu. MB hooke ; la page web, non. */
    supinateur:          ['supination', 'supinateur', 'supinator', 'supinat',
                          'curl zottman', 'zottman curl',
                          'hook a la poulie', 'cable hook', 'hook a la sangle'],
    fcu:                 ['cupping', 'cup', 'wrist curl', 'flexion poignet',
                          'flechisseur poignet', 'cubital anterieur',
                          'tenue de poignet ferme',
                          'hook a la poulie', 'cable hook', 'hook a la sangle'],
    fcr:                 ['cupping', 'cup', 'wrist curl', 'flexion poignet',
                          'flechisseur poignet', 'grand palmaire',
                          'tenue de poignet ferme',
                                                    'toproll a la poulie', 'cable toproll',
                          'toproll a la sangle',
                          'hook a la poulie', 'cable hook', 'hook a la sangle'],
    /* PAS « grip » tout court : « Titan Grip » et « Fat grip » sont des
       OUTILS, et le banc l'a attrape. Un mot qui apparait dans un nom de
       materiel ne designe pas un muscle. */
    /* PAS « doigts » tout seul : le mot ne dit pas dans quel SENS ils
       travaillent, et « ecartement des doigts » proposait les flechisseurs
       alors que des doigts qui s'ecartent sont tenus par les extenseurs.
       Meme raison que « grip » : un mot qui designe les deux ne designe
       aucun des deux. */
    /* Les FLECHISSEURS DES DOIGTS sont au deuxieme rang, et le choix a ete
       soumis a MB avec ce que chaque option coute. Kenhub ne les met pas au
       tableau d'actions du poignet, mais le texte dit « flexor digitorum
       superficialis aids the flexion of the wrist ». Une aide, pas un
       moteur.

       La regle de MB en 1.23.2 refusait a la source « le nom » les
       affirmations de second rang. Il a tranche l'inverse ici (option B),
       pour une raison plus forte : la table anatomique du carnet les
       affirme DEJA pour le cupping, et laisser la lecture dire autre chose
       que la table pour le meme geste est exactement le defaut corrige
       trois fois ce jour-la. Un controle mesure maintenant cet accord. */
    flechisseurs_doigts: ['gripper', 'pince', 'serrage', 'pinch', 'serrer',
                          'flexion doigts', 'fermeture main',
                          'cupping', 'cup', 'wrist curl', 'flexion poignet',
                          'flechisseur poignet',
                          'gripper', 'hand gripper', 'serrage', 'serrer',
                          'fermeture main', 'poignee a ressort',
                          'serrage de poing', 'tenue barre',
                          'tenue a la barre', 'dead hang', 'suspension',
                          'barre fixe tenue', 'farmer walk',
                          'marche du fermier',
                          'finger curl', 'rouleau de doigts', 'finger rolling',
                          'enroulement des doigts',
                                                    'toproll a la poulie', 'cable toproll',
                          'toproll a la sangle',
                          'hook a la poulie', 'cable hook', 'hook a la sangle',
                          'tenue de poignet ferme'],
    /* Un exercice de PINCE est d'abord un exercice de pouce : c'est lui qui
       s'oppose aux doigts, et sans lui il n'y a pas de pince du tout. Les
       mots viennent du nom que l'utilisateur a ecrit — la source la moins
       contestable des quatre — et pas d'une mesure sur le bras de fer. */
    adducteur_pouce:     ['pince', 'pinch', 'serrage', 'gripper', 'serrer',
                          'adducteur du pouce', 'adducteur pouce',
                          'gripper', 'hand gripper', 'serrage', 'serrer',
                          'fermeture main', 'poignee a ressort',
                          'serrage de poing', 'tenue barre',
                          'tenue a la barre', 'dead hang', 'suspension',
                          'barre fixe tenue', 'farmer walk',
                          'marche du fermier'],
    court_flechisseur_pouce: ['pince', 'pinch', 'serrage', 'gripper', 'serrer',
                          'gripper', 'hand gripper', 'serrage', 'serrer',
                          'fermeture main', 'poignee a ressort',
                          'serrage de poing', 'tenue barre',
                          'tenue a la barre', 'dead hang', 'suspension',
                          'barre fixe tenue', 'farmer walk',
                          'marche du fermier'],
    long_flechisseur_pouce:  ['pince', 'pinch', 'serrage', 'gripper', 'serrer',
                              'long flechisseur du pouce', 'flechisseur du pouce',
                              'cupping', 'cup', 'wrist curl', 'flexion poignet',
                              'flechisseur poignet',
                                                    'hook a la poulie', 'cable hook', 'hook a la sangle',
                          'tenue de poignet ferme',
                          'gripper', 'hand gripper', 'serrage', 'serrer',
                          'fermeture main', 'poignee a ressort',
                          'serrage de poing', 'tenue barre',
                          'tenue a la barre', 'dead hang', 'suspension',
                          'barre fixe tenue', 'farmer walk',
                          'marche du fermier'],
    opposant_pouce:      ['pince', 'pinch', 'opposant du pouce', 'opposition du pouce',
                          'opposant pouce'],
    ecrl:                ['extension poignet', 'reverse curl', 'reverse wrist', '1er radial',
                                                    'toproll a la poulie', 'cable toproll',
                          'toproll a la sangle'],
    ecrb:                ['extension poignet', 'reverse curl', 'reverse wrist', '2e radial', '2eme radial',
                                                    'toproll a la poulie', 'cable toproll',
                          'toproll a la sangle'],
    ecu:                 ['cubital posterieur', 'extenseur ulnaire',
                          'extension poignet', 'reverse wrist'],
    extenseurs_doigts:   ['extenseur doigts', 'extension doigts',
                          'ecartement doigts',
                          'extension poignet', 'reverse wrist',
                          'ouverture main', 'ouverture doigts', 'extensor band',
                          'extenseurs a elastique',
                          'elastique autour des doigts'],
    extenseur_petit_doigt: ['petit doigt', 'auriculaire',
                          'ouverture main', 'ouverture doigts', 'extensor band',
                          'extenseurs a elastique',
                          'elastique autour des doigts'],
    abducteur_auriculaire: ['petit doigt', 'auriculaire',
                          'ouverture main', 'ouverture doigts', 'extensor band',
                          'extenseurs a elastique',
                          'elastique autour des doigts'],
    court_flechisseur_auriculaire: ['petit doigt', 'auriculaire',
                          'gripper', 'hand gripper', 'serrage', 'serrer',
                          'fermeture main', 'poignee a ressort',
                          'serrage de poing', 'tenue barre',
                          'tenue a la barre', 'dead hang', 'suspension',
                          'barre fixe tenue', 'farmer walk',
                          'marche du fermier',
                          'finger curl', 'rouleau de doigts', 'finger rolling',
                          'enroulement des doigts'],
    opposant_auriculaire:  ['petit doigt', 'auriculaire'],
    extenseurs_pouce:    ['pouce', 'thumb',
                          'ouverture main', 'ouverture doigts', 'extensor band',
                          'extenseurs a elastique',
                          'elastique autour des doigts'],
    /* « pouce » et « thumb » designent le groupe qui l'OUVRE : les mots de la
       pince, plus haut, couvrent l'autre sens. Un meme mot pour les six
       muscles du pouce noierait la proposition au lieu de l'aider. */
    long_abducteur_pouce: ['pouce', 'thumb', 'long abducteur'],
    court_abducteur_pouce:['pouce', 'thumb', 'court abducteur',
                          'ouverture main', 'ouverture doigts', 'extensor band',
                          'extenseurs a elastique',
                          'elastique autour des doigts'],
    /* LES MOTS DE LA COIFFE. « rotation externe » et « rotation interne »
       sont les deux seuls mots qui designent sans ambiguite : « coiffe » et
       « rotateurs » amenent les quatre, ce qui est juste mais large, donc
       reserve aux noms qui le disent explicitement. */
    supra_epineux:       ['supra epineux', 'sus epineux', 'supraspinatus',
                          'coiffe des rotateurs', 'coiffe'],
    infra_epineux:       ['infra epineux', 'sous epineux', 'infraspinatus',
                          'rotation externe', 'rotations externes',
                          'rotateurs externes', 'external rotation',
                          'coiffe des rotateurs', 'coiffe'],
    petit_rond:          ['petit rond', 'teres minor',
                          'rotation externe', 'rotations externes',
                          'rotateurs externes', 'external rotation',
                          'coiffe des rotateurs', 'coiffe'],
    rhomboides:          ['rhomboides', 'rhomboide', 'rhomboid',
                          'rapprocher les omoplates', 'retraction scapulaire',
                          'face pull'],
    trapeze:             ['trapeze', 'traps', 'traction', 'tractions',
                          'pull up', 'pull ups',
                          'traction prise large', 'wide grip pull up',
                          'traction large', 'wide pull up'],
    deltoide:            ['deltoide', 'epaule', 'elevation laterale', 'shoulder press',
                          'lateral raise', 'elevations laterales',
                          'developpe', 'bench press', 'overhead press',
                          'shoulder press', 'close grip',
                          'incline bench press',
                          'close grip bench press',
                          'pompes', 'pompe', 'push up', 'push ups',
                          'diamond push up', 'wide push up',
                          'dips prise large', 'dips pectoraux',
                          'dips buste penche', 'chest dips',
                          'dips pecs',
                          'dips prise serree', 'dips triceps',
                          'dips buste droit', 'triceps dips',
                          'dips verticaux',
                          'side pressure a la poulie', 'presse de cote',
                          'side pressure'],
    /* « pouce » tout seul reste aux extenseurs du pouce, ou il etait deja :
       six muscles du pouce qui repondraient tous au meme mot noieraient la
       proposition au lieu de l'aider. On ne propose que sur un mot qui
       designe sans ambiguite. */
    extenseur_index:       ['extenseur index', 'extenseur de l index', 'index',
                          'ouverture main', 'ouverture doigts', 'extensor band',
                          'extenseurs a elastique',
                          'elastique autour des doigts'],
    lombricaux:            ['lombricaux', 'lombrical',
                          'gripper', 'hand gripper', 'serrage', 'serrer',
                          'fermeture main', 'poignee a ressort',
                          'serrage de poing', 'tenue barre',
                          'tenue a la barre', 'dead hang', 'suspension',
                          'barre fixe tenue', 'farmer walk',
                          'marche du fermier',
                          'ouverture main', 'ouverture doigts', 'extensor band',
                          'extenseurs a elastique',
                          'elastique autour des doigts'],
    court_palmaire:        ['court palmaire'],
    /* « rotation interne » entre le 29/10, en meme temps que les mots de la
       rotation externe : les poser d'un seul cote laissait l'autre tomber
       sur « Deltoide » par le mot « epaule » — le defaut que ce lot ferme. */
    subscapulaire:         ['rotation interne', 'rotations internes',
                          'rotateurs internes', 'internal rotation',
                          'subscapulaire', 'sous scapulaire',
                          'side pressure a la poulie', 'presse de cote',
                          'side pressure'],
    coraco_brachial:     ['coraco',
                          'side pressure a la poulie', 'presse de cote',
                          'side pressure'],
    ancone:              ['ancone',
                          'dips prise serree', 'dips triceps',
                          'dips buste droit', 'triceps dips',
                          'dips verticaux',
                          'extension triceps', 'pushdown', 'barre au front',
                          'extension a la poulie', 'skull crusher',
                          'extension nuque', 'kickback',
                          'triceps poulie', 'extension haltere',
                          'extension au dessus de la tete',
                          'triceps corde'],
    /* MB, 2026-10-23 : « un wrist curl ne fait pas travailler QUE les
       flechisseurs pronateurs, nan ? » Il avait raison, et le carnet se
       contredisait pour la QUATRIEME fois de la journee : le mouvement
       « cupping » proposait DEJA quatre muscles la ou la lecture du nom
       n'en donnait que deux.

       Le LONG PALMAIRE est un flechisseur du poignet de plein droit —
       Kenhub, revu le 2023-11-03, tableau d'actions : « Wrist joint: Wrist
       flexion ». Il etait visible, non coche, entre les deux autres. */
    long_palmaire:       ['petit palmaire', 'long palmaire',
                          'cupping', 'cup', 'wrist curl', 'flexion poignet',
                          'flechisseur poignet',
                          'tenue de poignet ferme',
                          'hook a la poulie', 'cable hook', 'hook a la sangle'],
    /* « press » est garde pour « bench press » et « shoulder press », qui
       sont des mots entiers. Il ne s'allume plus dans « pression » depuis
       que les mots se lisent entiers. « pectoraux » est ajoute : le pluriel
       francais est irregulier, et le `s?` ne le couvre pas. */
    grand_pectoral:      ['pectoral', 'pectoraux', 'pec', 'developpe', 'bench', 'press',
                          'traction', 'tractions', 'pull up', 'pull ups',
                          'chin up', 'chin ups',
                          'traction supinee', 'traction prise supinee',
                          'developpe', 'bench press', 'overhead press',
                          'shoulder press', 'close grip',
                          'incline bench press',
                          'close grip bench press',
                          'pompes', 'pompe', 'push up', 'push ups',
                          'diamond push up', 'wide push up',
                          'dips prise large', 'dips pectoraux',
                          'dips buste penche', 'chest dips',
                          'dips pecs',
                          'side pressure a la poulie', 'presse de cote',
                          'side pressure',
                          'back pressure a la poulie', 'tirage arriere',
                          'back pressure', 'pression arriere'],
    grand_dorsal:        ['dorsal', 'tirage', 'rowing', 'traction', 'pull up', 'lat',
                          'traction', 'tractions', 'pull up', 'pull ups',
                          'chin up', 'traction pronation',
                          'traction supination', 'wide grip pull up',
                          'traction prise large', 'traction prise serree',
                          'traction prise neutre', 'traction neutre',
                          'traction prise ouverte', 'traction prise fermee',
                          'rowing', 'tirage horizontal', 'rowing barre',
                          'rowing haltere', 'rowing buste penche',
                          'tirage vertical', 'lat pulldown',
                          'tirage poulie haute', 'tirage nuque',
                          'back pressure a la poulie', 'tirage arriere',
                          'back pressure', 'pression arriere'],
    grand_rond:          ['grand rond', 'teres major',
                          /* la rotation INTERNE, ajoutee le 29/10 avec la
                             coiffe : sa citation dit « Extension and
                             internal rotation of the humerus ». */
                          'rotation interne', 'rotations internes',
                          'rotateurs internes', 'internal rotation',
                          'traction', 'tractions', 'pull up', 'pull ups',
                          'chin up', 'traction pronation',
                          'traction supination', 'wide grip pull up',
                          'traction prise large', 'traction prise serree',
                          'traction prise neutre', 'traction neutre',
                          'traction prise ouverte', 'traction prise fermee',
                          'rowing', 'tirage horizontal', 'rowing barre',
                          'rowing haltere', 'rowing buste penche',
                          'tirage vertical', 'lat pulldown',
                          'tirage poulie haute', 'tirage nuque',
                          'back pressure a la poulie', 'tirage arriere',
                          'back pressure', 'pression arriere']
  };

  /* ---------- le DICTIONNAIRE d'exercices ----------

     Demande de MB le 2026-10-23 : « il faut en fait creer un dictionnaire
     d'exercice, avec les muscles travailles associes ».

     CE N'EST PAS UNE LISTE IMPOSEE, et la regle 6 tient toujours. Trois
     choses la protegent :

       - chaque entree a ete VALIDEE par MB, une par une, sur la planche de
         revue (revue/), ou chaque muscle arrive avec sa citation et son
         lien ;
       - elle SUGGERE, elle n'impose rien : ses entrees passent APRES les
         exercices que MB a lui-meme ecrits, et il peut taper ce qu'il veut ;
       - choisir une entree ne remplit QUE les muscles. Ni le type de
         charge, ni le cote, ni la prise, ni les outils : rien n'est
         pre-rempli, et `null` reste « non renseigne ».

     Les sources NE SONT PAS ici : elles vivent dans revue/catalogue.js, qui
     ne part pas sur le telephone. Un controle du banc verifie que les deux
     disent la meme chose, et la planche se construit depuis CE modele —
     elle ne peut donc pas montrer autre chose que ce qui est livre.

     LOT 1 valide le 2026-10-23 : le poignet et l'avant-bras. Les lots
     suivants (la main et le grip, les gestes de table, les epaules et le
     dos) s'ajouteront ici une fois valides. */
  var DICTIONNAIRE = [
    /* « TENUE EN CUP » EST PARTIE A `Cup hold`, ET ELLE Y EST SEULE.
       Elle était ici ET là-bas, et `ficheDictionnaire` prend la première
       de la table : choisir ce nom donnait donc le wrist curl, en REPS,
       là où `Cup hold` porte `colonnes: ['charge', 'duree']`. Un exercice
       TENU revenait dynamique, et le bloc Régime le comptait comme tel.
       Mesuré en vérifiant le correctif du doublon : 152 doublons tombent,
       et les 2 qui restent sont celui-là. */
    { nom: 'Wrist curl', groupe: 'avant_bras',
      /* LES ENGINS, ajoutes le 29/10 : ils ne changent que le nom. */
      aussi: ['Wrist curl derrière le dos', 'Behind the back wrist curl', 'Flexion du poignet derrière le dos', 'Behind the back barbell wrist curl', 'Flexion du poignet', 'Wrist curl à la poulie', 'Cable wrist curl', 'Wrist curl à la barre', 'Barbell wrist curl', 'Wrist curl avec haltères', 'Dumbbell wrist curl', 'Flexion du poignet à la poulie'],
      muscles: ['fcr', 'long_palmaire', 'fcu', 'flechisseurs_doigts',
                'long_flechisseur_pouce'] },
    { nom: 'Wrist curl côté pouce', groupe: 'avant_bras',
      aussi: ['Wrist curl côté pouce avec haltères', 'Wrist curl côté pouce à la poulie', 'Wrist curl bord du pouce'],
      muscles: ['fcr', 'long_palmaire', 'flechisseurs_doigts',
                'long_flechisseur_pouce'] },
    { nom: 'Wrist curl côté petit doigt', groupe: 'avant_bras',
      aussi: ['Wrist curl côté petit doigt avec haltères', 'Wrist curl côté petit doigt à la poulie', 'Wrist curl bord du petit doigt', 'Wrist curl côté auriculaire'],
      muscles: ['long_palmaire', 'fcu', 'flechisseurs_doigts',
                'long_flechisseur_pouce'] },
    { nom: 'Wrist curl inversé', groupe: 'avant_bras',
      aussi: ['Reverse wrist curl', 'Extension du poignet', 'Wrist curl inversé à la poulie', 'Reverse cable wrist curl', 'Wrist curl inversé à la barre', 'Wrist curl inversé avec haltères', 'Extension du poignet à la poulie'],
      muscles: ['rond_pronateur', 'ecrl', 'ecrb', 'ecu',
                'extenseurs_doigts'] },
    { nom: 'Rising', groupe: 'avant_bras',
      /* LES QUATRE DERNIERES ECRITURES PORTENT LE GESTE DU 10/11.

         Un geste n'est cherchable que s'il est AUSSI une ecriture de sa
         fiche — c'est la regle que « Spider curl » et « Developpe nuque »
         suivent deja. Mesure du 10/11 : sans elles, l'etage 2 montrait
         bien « Rising lift a la ceinture » et taper son nom ne menait
         nulle part. Aucun doublon a l'ecran : l'etage 2 lit `gestesDe`,
         jamais `aussi`. */
      aussi: ['Rising avec élastique', 'Déviation radiale', 'Inclinaison radiale', 'Radial deviation', 'Cable rising', 'Rising à la poulie',
              'Rising lift à la ceinture', 'Riser lift', 'Rising lift', 'Belt riser lift', 'Rising à la ceinture de judo'],
      muscles: ['fcr', 'ecrl', 'ecrb'] },
    { nom: 'Déviation ulnaire', groupe: 'avant_bras',
      /* « CHOP » ENTRE LE 28/10 — MB : « on peut egalement un "Nom connu"
         pour Deviation Ulnaire, on peut y mettre Chop etc ». C'est le mot
         du bras de fer pour ce geste, et il en avait note l'absence le
         23/10 : « la deviation ulnaire n'a pas de mot en bras de fer ».

         VOA : « Chop / ulnar deviation — Bending the wrist down towards the
         little-finger side. » C'est le SEUL autre nom qu'une source me
         donne — je n'en invente pas d'autres pour remplir le « etc ».

         LE MOT ETAIT LIBRE, verifie avant d'ecrire : absent de MOTS_FORCE,
         des 20 types d'OUTILS_CONNUS, des 60 references de marque et de
         toutes les ecritures. « Chop » ne lisait RIEN.

         ET IL NE SERA PAS COMPTE DANS « Ton style », parce que la fiche
         elle-meme ne lit aucun mouvement : il n'existe pas de force de
         deviation ulnaire au carnet. MB a choisi le nom connu plutot que le
         septieme mouvement que je proposais — c'est dit ici pour qu'on ne
         le relise pas comme un oubli. */
      /* « A LA POULIE » ET « CABLE CHOP » entrent le 28/10 — MB : « pour la
         deviation ulnaire ou chop, je la fait generalement a la poulie, on
         pourrait ptete rajouter Deviation ulnaire a la poulie et Cable
         Chop ? ». La fiche portait deja « au cable » ; ces deux-la
         manquaient. */
      aussi: ['Déviation ulnaire avec élastique', 'Chop', 'Cable Chop', 'Déviation cubitale', 'Inclinaison ulnaire', 'Ulnar deviation', 'Déviation ulnaire au cable', 'Déviation ulnaire à la poulie'],
      muscles: ['fcu', 'ecu'] },
    { nom: 'Pronation', groupe: 'avant_bras',
      /* MEME REGLE QUE « Rising » juste au-dessus : le geste du 10/11 est
         aussi une ecriture, sans quoi son nom ne lirait rien. */
      aussi: ['Pronation avec élastique', 'Poignée de pronation', 'Pronation à la poulie', 'Cable pronation',
              'Pronation lift à la ceinture', 'Pronation lift', 'Belt pronation lift', 'Pronation à la ceinture de judo'],
      muscles: ['rond_pronateur', 'carre_pronateur'] },
    { nom: 'Supination', groupe: 'avant_bras',
      aussi: ['Supination à la poulie', 'Supination avec haltère', 'Supination avec élastique', 'Cable supination'],
      muscles: ['biceps', 'supinateur'] },

    /* LOT 2 — la main et le grip, validé le 2026-10-23.
       MB a écarté trois propositions : « Barre épaisse » part à la phase
       ÉQUIPEMENT (c'est le même geste que le gripper, et c'est la poignée
       large qui ajoute le creux de la paume), « Opposition du pouce » et
       « Écartement des doigts » sont retirés — personne ne les programme,
       et le second butait sur un trou du carnet, les interosseux dorsaux.

       Il a gardé « Pince » et « Extenseurs à élastique » comme MOUVEMENTS,
       sur le critère qu'on s'est donné : peut-on faire ce geste avec un
       autre outil, ou sans ? Une pince se fait avec des plaques, un bloc ou
       un livre ; l'ouverture de la main avec un élastique, du riz ou rien.
       La barre épaisse, elle, EST l'outil. */
    /* GRIPPER EST PARTI le 2026-10-30, decision de MB. Mesure qui l'a
       autorise : sans la fiche, le moteur de mots rend les SIX MEMES
       muscles, et « Gripper N3 » continue de repondre. Rien n'est perdu. */
    { nom: 'Extenseurs à élastique', groupe: 'avant_bras',
      aussi: ['Élastique autour des doigts', 'Extensor band', 'Ouverture de la main'],
      muscles: ['extenseurs_doigts', 'extenseur_petit_doigt',
                'extenseurs_pouce', 'extenseur_index', 'court_abducteur_pouce',
                'abducteur_auriculaire', 'lombricaux'] },
    { nom: 'Finger curl', groupe: 'avant_bras',
      aussi: ['Finger curl avec haltères', 'Finger curl avec kettlebell', 'Rouleau de doigts', 'Finger rolling', 'Enroulement des doigts', 'Finger curl à la barre', 'Finger curl à la poulie', 'Barbell finger curl'],
      muscles: ['flechisseurs_doigts', 'court_flechisseur_auriculaire'] },
    /* Pendu à la barre ou marche du fermier : on tient, on ne répète pas. */
    { nom: 'Dead hang', groupe: 'avant_bras', colonnes: ['charge', 'duree'],
      aussi: ['Tenue à la barre', 'Suspension'],
      muscles: ['flechisseurs_doigts', 'long_flechisseur_pouce',
                'court_flechisseur_pouce', 'adducteur_pouce',
                'court_flechisseur_auriculaire', 'lombricaux'] },
    /* SA PROPRE FICHE depuis le 2026-10-30, et c'est MB qui l'a demande :
       « Farmer walk » etait range sous « Dead hang », alors que c'est un
       port de charge EN MARCHANT — rien ne le rattache au suspendu sinon
       la prise tenue.

       CE QUE LE CARNET NE PEUT PAS PORTER, et il faut le savoir en lisant
       cette liste : les muscles les MIEUX mesures de cet exercice sont ceux
       du TRONC — multifide, longissimus, oblique externe, grand droit — et
       le moyen fessier. Deux etudes relues les chiffrent (Decker 2026,
       Ellestad 2024). Le carnet ne les connait pas : il s'arrete au haut du
       corps. La fiche est donc INCOMPLETE par construction, et la dette est
       inscrite dans CHANTIERS.md.

       LES PALIERS, et ils sont inegaux : le TRAPEZE et le DELTOIDE viennent
       d'une etude relue qui les chiffre (Decker 2026 : 32,4 et 11,9 %MVIC).
       Les SIX AUTRES viennent d'un RESUME DE CONGRES unique (Hassan 2025),
       qui mesure le membre superieur sans publier toutes ses valeurs. C'est
       un palier plus faible que le reste du dictionnaire, et la fiche de
       revue le dit. */
    { nom: 'Farmer walk', groupe: 'avant_bras', colonnes: ['charge', 'duree'],
      aussi: ['Marche du fermier', 'Farmers walk', 'Port de charge', 'Loaded carry'],
      /* L'ORDRE EST CELUI DE LA TABLE MUSCLES, et c'est le banc qui me l'a
         dit : « toutes les entrees suivent l'ordre de MUSCLES ». Ma
         premiere liste partait de la main vers l'epaule. */
      muscles: ['trapeze', 'deltoide', 'supra_epineux', 'biceps', 'triceps',
                'fcr', 'fcu', 'flechisseurs_doigts', 'extenseurs_doigts'] },

    /* LOT 3 — les exercices de table, validé le 2026-10-23.
       MB : « lot 3 = les exercices qui entrainent les gestes de table. Les
       gestes restent dans la case Mouvements. » Sa regle de 1.23.2
       commande ce choix : les gestes de table n'ont que des sources
       TERRAIN, et la source « le nom » ne doit pas les porter.

       Ces exercices sont des COMPOSITIONS de gestes deja sources : la
       deviation radiale, la pronation, le cupping, la prise. */
    { nom: 'Toproll à la poulie', groupe: 'avant_bras',
      aussi: ['Cable toproll'],
      muscles: ['rond_pronateur', 'fcr', 'flechisseurs_doigts',
                'carre_pronateur', 'ecrl', 'ecrb'] },
    /* Le hook se tient en SUPINATION — tranche par MB contre un article de
       2026 qui le decrit en pronation ; cette etude porte sur onze athletes
       en REEDUCATION d'une epicondylite, et sa pronation decrit
       vraisemblablement la charge qui les a blesses. */
    { nom: 'Hook à la poulie', groupe: 'avant_bras',
      aussi: ['Cable hook'],
      muscles: ['biceps', 'brachial', 'fcr', 'long_palmaire', 'fcu',
                'flechisseurs_doigts', 'supinateur',
                'long_flechisseur_pouce'] },
    /* UNE TENUE : elle le dit dans ses propres écritures. Des SECONDES,
       pas des reps — et c'est ce qui la fait compter comme tenue dans le
       régime du Suivi. */
    { nom: 'Cup hold', groupe: 'avant_bras', colonnes: ['charge', 'duree'],
      /* CUPPING EST ICI depuis le 2026-10-30, et non plus sous « Wrist
         curl ». MESURE QUI TRANCHE : « Wrist curl » ne declare pas de
         colonnes, donc charge + reps ; cette fiche-ci est en CHARGE +
         DUREE. Un cupping se TIENT — taper le mot donnait une fiche en
         repetitions. C'est le meme doublon que « Tenue en cup » avait
         deja coute. */
      aussi: ['Cup hold à la barre', 'Cupping', 'Tenue en cup', 'Tenue de poignet fermé', 'Cup hold à la poulie', 'Cup hold avec haltère'],
      muscles: ['fcr', 'long_palmaire', 'fcu', 'flechisseurs_doigts',
                'long_flechisseur_pouce'] },

    /* LOT 4 — les epaules et le dos, valide le 2026-10-23. La famille la
       plus pauvre du carnet : sur 28 noms, DOUZE ne proposaient rien, et
       presque tout ce qui repondait ne rendait qu'UN SEUL muscle.

       MB avait raison sur le developpe militaire : il rendait LE PECTORAL
       SEUL, alors que le moteur est le deltoide.

       LES PRISES NE SONT PAS SEPAREES, ET C'EST LA MESURE QUI LE DIT. Pour
       les POMPES, l'etude de 2025 (20 hommes) montre que standard, diamant
       et prise large changent l'INTENSITE, pas les muscles. Pour les
       TRACTIONS, Dickie 2017 (19 hommes, quatre prises) ne trouve qu'un
       seul ecart significatif — sur le TRAPEZE MOYEN, que le carnet n'a
       pas. Les separer serait inventer.

       ECARTE : le haussement d'epaules, qui travaille le TRAPEZE. Le carnet
       rendait « Deltoide » parce que le nom contient « epaules ». */
    /* DOUZE ECRITURES DE PLUS, validees avec le lot 6 : toutes le meme
       geste sur un autre engin. Ses muscles ne bougent pas — ce lot ne les
       a pas remesures. */
    { nom: 'Développé militaire', groupe: 'epaules',
      aussi: ['Z press', 'Développé assis au sol', 'Push press', 'Développé avec élan', 'Développé épaule unilatéral à genoux à la landmine', 'Développé épaules debout à la landmine', 'Développé épaules assis avec élastique', 'Développé épaule unilatéral avec élastique', 'Overhead press', 'Développé épaules', 'Shoulder press', 'Développé militaire debout', 'Military press', 'Strict press', 'Développé épaules assis', 'Développé épaules avec haltères', 'Développé épaules à la machine', 'Développé épaule avec kettlebell', 'Développé épaules avec élastique', 'Développé épaules à la barre guidée', 'Presse à épaules inclinée', 'Développé nuque', 'Développé nuque à la barre guidée', 'Behind the neck press'],
      muscles: ['grand_pectoral', 'deltoide', 'triceps'] },
    /* ---------- LES PECTORAUX (lot 9) ----------

       Validé par MB le 2026-10-29. Mesure sur les 51 noms distincts de la
       page « exercices pectoraux » : TREIZE ne proposaient rien, quatre ne
       rendaient qu'un muscle.

       LE LOT LE PLUS COURT DES NEUF, et pour une raison qui se mesure : les
       treize muets sont LE MÊME MOUVEMENT. Une seule fiche neuve.

       CE QUI SÉPARE L'ÉCARTÉ D'UN DÉVELOPPÉ : le COUDE NE TRAVAILLE PAS.
       Donc PAS DE TRICEPS, là où le développé couché en fait un moteur. Un
       carnet qui rendrait la même liste pour les deux effacerait exactement
       ce qu'on vient chercher dans un écarté. */
    { nom: 'Écarté', groupe: 'pectoraux',
      /* PAS DE BICEPS, et c'est mesuré : sa citation dit « weak flexor of
         the arm at the glenohumeral joint » — une FLEXION, alors qu'un
         écarté est une ADDUCTION horizontale. Le coraco-brachial, lui,
         entre : sa citation nomme l'adduction, qui EST le geste.

         « Écartés avec sangles de suspension » est restée DEHORS : une
         garde refuse qu'un nom de mouvement porte un équipement — règle de
         MB du 27/10 — et le mot « sangles » lui faisait rendre les
         fléchisseurs des doigts. */
      aussi: ['Écartés unilatéraux à la landmine', 'Écartés couché à la poulie vis-à-vis', 'Écartés couché avec haltères', 'Écartés incliné avec haltères', 'Écartés décliné avec haltères', 'Écartés Hyght', 'Écarté unilatéral à la poulie', 'Écartés à la poulie haute', 'Écartés à la poulie vis-à-vis', 'Écartés à la poulie vis-à-vis haute à genoux', 'Écartés inclinés à la machine', 'Écartés avec élastique', 'Pec deck', 'Butterfly à la machine', 'Chest fly'],
      muscles: ['grand_pectoral', 'deltoide', 'coraco_brachial'] },
    { nom: 'Développé couché', groupe: 'pectoraux',
      aussi: ['Développé au sol', 'Floor press', 'Développé couché au sol', 'Développé incliné', 'Incline bench press', 'Développé incliné barre', 'Développé incliné haltères', 'Bench press', 'Développé barre', 'Développé haltères'],
      muscles: ['grand_pectoral', 'deltoide', 'triceps'] },
    { nom: 'Développé serré', groupe: 'triceps',
      /* LE HEX PRESS ENTRE AU LOT 9, et ce n'est PAS un écarté : deux
         haltères serrés l'un contre l'autre, le coude travaille et le
         triceps mène. Il ne rendait que « Pectoral ». */
      aussi: ['Svend press', 'Plate press', 'Développé avec disques', 'Développé serré à la barre', 'Close grip bench press', 'Développé couché prise serrée', 'Hex press', 'Hex press à la barre guidée', 'Développé couché serré avec haltères'],
      muscles: ['grand_pectoral', 'deltoide', 'triceps'] },
    { nom: 'Dips prise large', groupe: 'pectoraux',
      aussi: ['Dips pectoraux', 'Dips buste penché'],
      muscles: ['grand_pectoral', 'deltoide', 'triceps'] },
    /* LES QUATRE DERNIERES SONT DU LOT 7. Critère de MB, posé en refusant
       « Dips aux barres parallèles » : c'est l'INCLINAISON qui décide, pas
       l'engin. Un nom n'entre que si son appareil n'autorise QU'UN penché —
       sur un banc, les mains derrière soi, on ne peut pas se pencher en
       avant. Les anneaux, une machine d'assistance ou un élastique
       autorisent les deux : cinq écritures sont donc restées dehors, et le
       catalogue dit laquelle pour quelle raison. */
    { nom: 'Dips prise serrée', groupe: 'triceps',
      aussi: ['Dips sur une chaise', 'Dips entre deux bancs', 'Bench dips', 'Dips sur banc', 'Dips triceps', 'Dips buste droit'],
      muscles: ['deltoide', 'triceps', 'ancone'] },
    { nom: 'Pompes', groupe: 'pectoraux',
      aussi: ['Push up', 'Pompes diamant', 'Wide push up'],
      muscles: ['grand_pectoral', 'deltoide', 'triceps'] },
    /* ---------- LES FLECHISSEURS DU COUDE (lot 5) ----------

       Valide par MB le 2026-10-26. C'est lui qui a vu le trou : « il y a 0
       exercices qui concernent le biceps ». Mesure : sur 34 noms de curl,
       VINGT-HUIT ne proposaient rien, « Curl » tout court compris.

       LE CARNET N'A QU'UNE ENTREE « BICEPS », sans ses deux chefs. L'incline
       etire la longue portion, le pupitre la raccourcit — les listes sont
       donc identiques, et la difference est ecrite sur la planche de revue
       plutot que simulee dans les muscles. */
    { nom: 'Curl biceps', groupe: 'biceps',
      /* ---------- LES BICEPS (lot 10) ----------

         Valide par MB le 2026-10-29, dernier lot du dictionnaire. Mesure
         sur les 34 noms de la page : SEPT ne proposaient rien, deux ne
         rendaient qu'un muscle.

         AUCUNE FICHE NEUVE, et c'est la mesure qui l'a evite : mon premier
         reflexe etait d'ouvrir « Curl spider » et « Curl incline ». Cette
         fiche les porte DEJA, sous « Spider curl » et « Curl incline ». MB,
         en validant : « Bah les deux existaient deja donc..... »

         LES SIX NOMS MUETS SONT DES VARIANTES DE CE GESTE : le banc
         incline, le pupitre vertical de l'araignee, la poulie allongee, le
         plateau du serveur. Le carnet n'a qu'une entree « biceps », sans
         ses deux chefs : leurs listes seraient identiques. Ce que la
         difference SERAIT — bras derriere le corps etire la longue portion,
         bras devant la raccourcit — est ecrit sur la planche, pas simule
         dans les muscles. Meme traitement qu'aux lots 5 et 7. */
      aussi: ['Curl alterné', 'Curl biceps alterné', 'Curl croisé', 'Curl biceps croisé', 'Cross body curl', 'Curl haltère incliné avec rotation', 'Curl allongé à la poulie', 'Curl overhead avec élastique', 'Curl haltère debout sur banc incliné', 'Curl haltères', 'Curl barre', 'Curl barre EZ', 'Curl EZ', 'Curl debout', 'Curl à la poulie', 'Cable curl', 'Curl incliné', 'Incline curl', 'Spider curl', 'Drag curl', 'Bayesian curl', 'Waiter curl'],
      muscles: ['biceps', 'brachial', 'brachio_radial'] },
    { nom: 'Curl concentré', groupe: 'biceps',
      aussi: ['Concentration curl', 'Curl concentré à la poulie', 'Curl concentré avec élastique'],
      muscles: ['biceps', 'brachial', 'brachio_radial'] },
    { nom: 'Preacher curl', groupe: 'biceps',
      aussi: ['Curl pupitre', 'Curl Larry Scott', 'Curl au pupitre', 'Curl au pupitre à la barre EZ', 'Curl au pupitre à la poulie', 'Curl au pupitre à la machine'],
      muscles: ['biceps', 'brachial', 'brachio_radial'] },
    { nom: 'Hammer curl', groupe: 'biceps',
      /* DEUX ECRITURES AU LOT 10 : elles ne rendaient que le
         BRACHIO-RADIAL, le lecteur de noms y lisant « marteau » sans voir
         le curl. */
      aussi: ['Curl en prise marteau avec élastique', 'Curl haltère prise marteau au pupitre', 'Curl marteau haltères', 'Curl marteau', 'Curl prise neutre'],
      muscles: ['biceps', 'brachial', 'brachio_radial'] },
    { nom: 'Curl inversé', groupe: 'avant_bras',
      aussi: ['Reverse curl', 'Curl inversé haltères', 'Curl inversé barre', 'Reverse barbell curl', 'Curl inversé barre EZ', 'Curl inversé EZ', 'Reverse EZ curl', 'Curl inversé à la poulie', 'Reverse cable curl'],
      muscles: ['biceps', 'brachial', 'brachio_radial', 'ecrl', 'ecrb'] },
    { nom: 'Curl Zottman', groupe: 'biceps',
      aussi: ['Zottman curl haltères', 'Curl Zottman avec haltères'],
      muscles: ['biceps', 'brachial', 'rond_pronateur', 'carre_pronateur',
                'brachio_radial', 'supinateur'] },
    /* Le LARRATT CURL est une tenue ISOMETRIQUE, faite au bout des preacher
       curls — « major biceps ISOMETRIC strength and size », chaine Strength
       and Physique, 2019. Le carnet ne distingue pas les REGIMES : question
       ouverte depuis le lot 2, et ce lot ne la tranche pas non plus. */
    /* SES SIX ECRITURES SONT PARTIES le 2026-10-30 : « on garde juste Curl
       Larratt ». A la place, une EXPLICATION, et c'est MB qui l'a ecrite.
       Elle dit une chose que la source ne porte pas — le mouvement du corps
       qui ajoute de la charge par gravite : c'est son savoir de pratiquant,
       et la fiche de revue le dira comme tel. */
    { nom: 'Curl Larratt', groupe: 'avant_bras',
      aussi: [],
      /* `precision`, et NON `dit` : ce nom-la sert deja aux sources des
         forces, plus haut dans ce fichier. Deux sens pour une meme cle se
         paieraient au premier qui lit vite. */
      precision: 'Tenue isométrique sur pupitre ou banc : le coude reste '
               + 'plié sous la charge, un mouvement du corps de bas en haut '
               + 'peut être effectué pour ajouter de la charge par gravité.',
      muscles: ['biceps', 'brachial', 'brachio_radial'] },
    /* LES DEUX GESTES COMPOSES, valides par MB les 26/10. Le carnet ne
       sait pas composer deux gestes : chaque combinaison est une entree, et
       sa liste est l'union de deux listes deja citees. */
    { nom: 'Curl rising à la poulie', groupe: 'biceps',
      aussi: ['Rising cable curl'],
      muscles: ['biceps', 'brachial', 'fcr', 'brachio_radial', 'ecrl', 'ecrb'] },
    { nom: 'Curl pronation à la poulie', groupe: 'avant_bras',
      /* « PRONATION CURL » NE TROUVAIT RIEN, et MB a cru l'entree absente :
         « Pronation Curl a la poulie n'existe pas j'ai l'impression ». Elle
         existe — mais la recherche cherche la saisie comme SOUS-CHAINE, et
         « pronation curl » n'est ni dans « curl pronation a la poulie » ni
         dans « pronation cable curl », ou « cable » s'intercale. Mesure :
         « Curl pronation » trouvait, « Pronation curl » non. */
      aussi: ['Pronation cable curl', 'Pronation curl'],
      muscles: ['biceps', 'brachial', 'rond_pronateur', 'carre_pronateur',
                'brachio_radial'] },
    /* LES QUATRE TRACTIONS DE MB, et c'est lui qui a refuse l'entree unique :
       « il y en a au moins 4 differents, qui ciblent des muscles
       differents ». Ce qui les separe est l'ORIENTATION de la paume, jamais
       la largeur — sauf la prise large, dont la seule difference mesuree
       porte sur le trapeze, entre au carnet le 26/10 pour cette raison. */
    { nom: 'Traction partielle', groupe: 'dos',
      /* « Partial pullup » colle les deux mots : le lecteur de noms cherche
         « pull up » comme DEUX mots, et ne trouve rien. Ecarte plutot que
         livre muet — une ecriture qui ne dit rien est pire qu'absente, elle
         se propose et ne remplit pas. */
      aussi: ['Traction partielle prise serrée', 'Traction partielle prise large', 'Partial wide grip pull up', 'Traction partielle large', 'Traction partielle supinée', 'Partial chin up', 'Chin up partiel', 'Partial pull up', 'Traction partielle pronée'],
      muscles: ['grand_pectoral', 'grand_dorsal', 'grand_rond', 'trapeze',
                'biceps', 'brachial', 'brachio_radial'] },
    { nom: 'Traction', groupe: 'dos',
      aussi: ['Traction négative', 'Tractions négatives', 'Traction excentrique', 'Traction nuque', 'Behind the neck pull up', 'Traction L-sit', 'L-sit pull up', 'Traction jambes tendues', 'Traction archer', 'Archer pull up', 'Traction commando', 'Commando pull up', 'Traction prise mixte sur la barre', 'Pull up', 'Traction prise serrée', 'Traction prise large', 'Traction large', 'Wide grip pull up', 'Wide pull up', 'Traction supinée', 'Chin up', 'Traction prise supinée', 'Traction pronée'],
      muscles: ['grand_pectoral', 'grand_dorsal', 'grand_rond', 'trapeze',
                'biceps', 'brachial', 'brachio_radial'] },
    /* ---------- LES DORSAUX (lot 8) ----------

       Validé par MB le 2026-10-29. Mesure qui a ouvert le lot, sur les 77
       noms de la page « exercices dos » : VINGT ET UN ne proposaient rien.

       CE N'EST PAS LE NOMBRE DE NOMS QUI A DÉCIDÉ DU LOT, c'est le carnet :
       son dos ne compte que TROIS muscles. Cinq noms étaient faisables tels
       quels, six avec un trou écrit, NEUF butaient sur les érecteurs du
       rachis — absents — et un sortait du périmètre (bas du corps). MB :
       « Onze suffisent ». Les neuf restent dus, nommés dans CHANTIERS.md.

       ONZE NOMS, QUATRE FICHES : les six pull-overs n'en font qu'une, règle
       du lot 4 — l'engin change le nom, pas les muscles. Aucun muscle neuf.

       LE ROWING N'EST PAS UNE FICHE NEUVE, et MB l'a redit en validant :
       « attention au doublon à chaque fois ». Il gagne deux écritures et
       DEUX MUSCLES qui lui manquaient. */
    { nom: 'Rowing', groupe: 'dos',
      /* LES RHOMBOÏDES ET LE TRAPÈZE SONT UNE CORRECTION, pas un ajout du
         lot : un rowing RÉTRACTE l'omoplate, et c'est leur action propre —
         « draws scapula medially », « Draws scapula superomedially ». La
         fiche décrivait la traction du bras sans la rétraction qui la rend
         possible. Le tirage VERTICAL, lui, ne rétracte pas : il garde ses
         quatre, et c'est ce qui les sépare. */
      aussi: ['Rowing prise neutre', 'Rowing en prise neutre', 'Rowing inversé', 'Inverted row', 'Traction australienne', 'Australian pull up', 'Yates row', 'Rowing Yates', 'Rowing en supination', 'Pendlay row', 'Rowing Pendlay', 'Rowing départ au sol', 'Seal row à la barre', 'Tirage horizontal', 'Rowing barre', 'Rowing haltère', 'Rowing buste penché', 'Seal row avec haltères'],
      muscles: ['grand_dorsal', 'grand_rond', 'trapeze', 'rhomboides',
                'biceps', 'brachial'] },
    /* SIX NOMS DE LA PAGE, UNE SEULE FICHE. Et il lui manque le DENTELÉ
       ANTÉRIEUR — le muscle que tout le monde associe au pull-over : le
       carnet ne l'a pas, aucune planche Gray ne l'isole, et c'est une dette
       inscrite, pas un oubli. */
    { nom: 'Pull-over', groupe: 'dos',
      aussi: ['Pull-over assis à la machine', 'Pull-over avec barre', 'Pull-over décliné à la barre', 'Pull-over avec deux haltères', 'Pull-over avec haltère', 'Pull-over à la poulie', 'Pullover'],
      muscles: ['grand_pectoral', 'grand_dorsal', 'grand_rond', 'triceps'] },
    /* DEUX GESTES EN UN : une traction PUIS une poussée. Sa liste est celle
       du pull up plus celle des dips. « Traction en muscle-up » est restée
       DEHORS : le mot « traction » lui fait rendre sept muscles que cette
       fiche ne revendique pas. */
    /* PAS D'AUTRE ECRITURE, et c'est mesure : « Muscle up » sans trait
       d'union rend le MEME slug que « Muscle-up » — la fiche se proposait
       elle-meme deux fois, comme « Y-raise » au lot 6. Aucune autre
       orthographe ne survit a ce test. */
    { nom: 'Muscle-up', groupe: 'dos',
      muscles: ['grand_pectoral', 'grand_dorsal', 'grand_rond', 'deltoide',
                'biceps', 'brachial', 'triceps'] },
    /* UNE TRACTION OÙ LE GRIP EST LA LIMITE — celui-là intéresse le bras de
       fer. */
    { nom: 'Montée à la corde', groupe: 'dos',
      aussi: ['Rope climb', 'Grimper de corde', 'Montée de corde'],
      muscles: ['grand_dorsal', 'grand_rond', 'biceps', 'brachial',
                'flechisseurs_doigts', 'brachio_radial'] },
    /* DEUX MUSCLES, ET C'EST TOUT : le bras ne bouge pas. Il isole la
       rétraction que tous les tirages font sans qu'on y pense. « Scap
       pull-up » et « Traction scapulaire » sont restées dehors — leurs mots
       disent la TRACTION, et le lecteur de noms leur rendait ses sept
       muscles pour un geste qui n'en demande que deux. */
    { nom: 'Rétraction des omoplates', groupe: 'dos',
      aussi: ['Rétraction des omoplates assis à la machine', 'Rétraction scapulaire', 'Scapular retraction'],
      muscles: ['trapeze', 'rhomboides'] },
    { nom: 'Tirage vertical', groupe: 'dos',
      aussi: ['Tirage poulie haute', 'Lat pulldown', 'Tirage nuque'],
      muscles: ['grand_dorsal', 'grand_rond', 'biceps', 'brachial'] },
    /* L'ELEVATION LATERALE GAGNE SES HUIT ECRITURES D'ENGIN, pas un muscle.
       Le supra-epineux amorce l'abduction et sa citation le dit — mais
       l'ajouter ici serait une attribution que MB n'a pas vue sur la
       planche. Elle ira au lot suivant. */
    { nom: 'Élévation latérale', groupe: 'epaules',
      aussi: ['Élévation latérale bras fléchi', 'Bent-arm lateral raise', 'Élévation latérale coude plié', 'Élévations latérales à la landmine', 'Élévation latérale debout à la machine', 'Élévations latérales unilatérales à la poulie', 'Lateral raise', 'Élévation latérale à la poulie', 'Élévations latérales inclinées avec haltère', 'Élévation latérale à la poulie en inclinaison', 'Élévations latérales à la poulie', 'Élévations latérales à la machine', 'Élévations latérales avec kettlebell'],
      muscles: ['deltoide'] },

    /* ================= LOT 6 — LES ÉPAULES, validé le 2026-10-29 =========

       MESURE QUI A OUVERT LE LOT, sur les 58 noms de la page « exercices
       épaules » de docteur-fitness : 19 ne proposaient RIEN, et surtout
       DIX-SEPT rendaient « Deltoïde » et rien d'autre. Un face pull, un
       développé militaire et une rotation externe recevaient la même
       réponse, parce que le carnet lisait « épaule » dans le nom et
       concluait. Une réponse fausse coûte plus cher qu'une absence : on ne
       corrige pas ce qui a répondu.

       CE LOT A DÛ FAIRE ENTRER QUATRE MUSCLES AVANT DE POUVOIR ÉCRIRE UNE
       SEULE FICHE. Le carnet portait deux rotateurs INTERNES de l'épaule et
       pas un seul externe : « rotation externe » n'avait aucun moteur à
       nommer.

       LES LISTES SONT TRIÉES DANS L'ORDRE DE `MUSCLES`, et elles ont été
       générées depuis `revue/catalogue.js` plutôt que recopiées — dix des
       douze devaient être retriées, et une liste juste mais mal ordonnée
       passe tous les contrôles de contenu.

       LES RANGS (moteur / aide / tient) VIVENT DANS LE CATALOGUE, pas ici :
       le modèle ne garde que QUI travaille, pas qui mène. Les quarante-cinq
       attributions y portent chacune leur citation Kenhub mot pour mot. */
    { nom: 'Haussement d’épaules', groupe: 'dos',
      aussi: ['Shrug', 'Dumbbell shrug', 'Haussement d’épaules avec haltères', 'Shrug barre', 'Shrugs avec haltères', 'Shrug à la poulie', 'Shrugs avec élastique', 'Shrug à la machine à mollets', 'Overhead shrug', 'Barbell shrug'],
      /* IL MANQUE L'ANGULAIRE DE L'OMOPLATE, et ce n'est pas un oubli :
         aucune planche libre ne l'illustre. Sa ligne Kenhub est MOT POUR
         MOT celle de la partie descendante du trapèze — « Draws scapula
         superomedially ». Cette fiche propose donc la moitié de ce qu'elle
         travaille. Inscrit dans CHANTIERS.md. */
      muscles: ['trapeze', 'rhomboides'] },
    { nom: 'Élévation frontale', groupe: 'epaules',
      aussi: ['Élévation frontale à la poulie', 'Élévation frontale allongée à la barre', 'Front raise', 'Élévation frontale sur banc incliné', 'Élévations frontales à la poulie basse', 'Élévations frontales avec élastique', 'Dumbbell front raise'],
      muscles: ['grand_pectoral', 'deltoide'] },
    /* L'OISEAU ABSORBE QUATRE APPELLATIONS SANS RAPPORT entre elles —
       « oiseau », « écartés arrière », « pec deck inversé », « extension
       horizontale ». C'est exactement ce que les autres écritures servent à
       rattraper. */
    { nom: 'Oiseau', groupe: 'epaules',
      aussi: ['Oiseau avec élastique', 'Extension horizontale des épaules avec élastique', 'Écartés arrière avec élastique', 'Oiseau avec haltères', 'Reverse fly', 'Élévation latérale buste penché', 'Bent over lateral raise', 'Oiseau assis sur un banc', 'Oiseau à la poulie à 45°', 'Écartés arrière', 'Pec deck inversé'],
      muscles: ['trapeze', 'deltoide', 'infra_epineux', 'petit_rond',
                'rhomboides'] },
    { nom: 'Face pull', groupe: 'epaules',
      aussi: ['Rope face pull', 'Tirage à la corde au visage', 'Face pull couché à la poulie', 'Tirage visage'],
      muscles: ['trapeze', 'deltoide', 'infra_epineux', 'petit_rond',
                'rhomboides'] },
    /* IL RENDAIT « DORSAL » À SES TROIS ÉCRITURES, parce que le carnet y
       lisait « tirage ». */
    { nom: 'Tirage menton', groupe: 'epaules',
      aussi: ['Upright row', 'Tirage menton à la barre', 'Tirage menton à la poulie', 'Tirage menton avec kettlebell', 'Tirage menton avec élastique', 'Tirage menton à la barre guidée'],
      muscles: ['trapeze', 'deltoide', 'biceps', 'brachial'] },
    /* LES DEUX SENS DE LA ROTATION, et c'est le geste qui a rendu ce lot
       impossible jusqu'au 29/10 : le carnet n'avait aucun rotateur externe. */
    { nom: 'Rotation externe d’épaule', groupe: 'epaules',
      aussi: ['Rotation externe de l’épaule en abduction avec élastique', 'Rotation externe de l’épaule couchée avec haltère', 'Rotation externe d’épaule avec haltères', 'External rotation', 'Rotation externe coude au corps', 'Rotation externe de l’épaule à la poulie', 'Rotations externes de l’épaule avec élastique'],
      muscles: ['deltoide', 'infra_epineux', 'petit_rond'] },
    { nom: 'Rotation interne d’épaule', groupe: 'epaules',
      aussi: ['Rotation interne à 90° à la poulie', 'Rotation interne d’épaule à la poulie', 'Rotation interne d’épaule avec haltères', 'Internal rotation', 'Rotation interne coude au corps', 'Rotations internes de l’épaule avec élastique'],
      muscles: ['grand_pectoral', 'grand_dorsal', 'grand_rond', 'deltoide',
                'subscapulaire'] },
    /* UN GESTE COMPOSÉ : tirage menton, puis rotation externe, puis
       développé. Le carnet ne sait pas composer deux gestes — chaque
       combinaison est une entrée, et sa liste est l'union de listes déjà
       citées. Même traitement que le « Curl rising à la poulie ». */
    { nom: 'Rotation cubaine', groupe: 'epaules',
      aussi: ['Rotation cubaine avec haltères', 'Cuban rotation', 'Cuban press', 'Rotation cubaine à la barre'],
      muscles: ['trapeze', 'deltoide', 'infra_epineux', 'petit_rond',
                'biceps', 'triceps'] },
    /* SA ROTATION PART PAUMES VERS SOI ET FINIT PAUMES VERS L'AVANT : c'est
       une rotation EXTERNE, d'où l'infra-épineux et le petit rond. */
    { nom: 'Développé Arnold', groupe: 'epaules',
      aussi: ['Développé Arnold avec haltères', 'Arnold press'],
      muscles: ['grand_pectoral', 'deltoide', 'infra_epineux', 'petit_rond',
                'triceps'] },
    { nom: 'Élévation en Y', groupe: 'epaules',
      /* « Y-raise » est parti : il se reduit au MEME mot que « Y raise »,
         et la fiche se proposait donc deux fois elle-meme. */
      aussi: ['Élévation en Y avec haltères', 'Y raise', 'Élévation en Y à la poulie'],
      muscles: ['trapeze', 'deltoide', 'supra_epineux'] },
    /* CROIX DE FER EST PARTIE le 2026-10-30, decision de MB. Aucune source
       d'armwrestling ne l'employait, et le nom couvrait deux choses — le
       maintien aux anneaux et le maintien d'halteres bras tendus. */
    /* ---------- LES TRICEPS (lot 7) ----------

       Validé par MB le 2026-10-29 : « Le lot de 7 triceps était validé. Ce
       sont toutes des variantes, c'est acceptable. »

       MESURE QUI A OUVERT LE LOT, sur les 38 noms de la page « exercices
       triceps » : SEPT ne proposaient rien, DIX-SEPT rendaient « Triceps »
       tout seul alors que cette fiche en porte deux, et « Tate press »
       rendait « Pectoral » — faux, parce que le carnet y lit « press ».

       AUCUN MUSCLE NEUF : le triceps et l'anconé étaient déjà au carnet,
       avec leurs planches. Ce lot n'a coûté que des noms.

       CINQ GESTES, UNE SEULE LISTE, ET C'EST ASSUMÉ. Le carnet n'a qu'une
       entrée « triceps », sans ses trois chefs : la différence entre un
       pushdown, une barre au front et une extension verticale porte sur le
       CHEF LONG, qu'il ne distingue pas. MB l'accepte comme variantes —
       même traitement qu'au lot 5 pour le hammer, le preacher et le
       concentré.

       QUATRE ÉCRITURES ONT QUITTÉ CETTE FICHE pour les leurs : « Barre au
       front » et « Skull crusher » vers Barre au front, « Extension
       nuque » vers Extension verticale, « Kickback » vers Kickback. Les
       laisser des deux côtés ferait deux fiches pour un nom, et
       `ficheDictionnaire` prend la PREMIÈRE de la table. */
    /* RENOMMEE le 2026-10-30. Le nom generique recouvrait « Extension
       verticale des triceps » : les deux fiches ont les MEMES muscles mais
       un geste OPPOSE — bras le long du corps ici, bras au-dessus de la
       tete la-bas. Le nom le dit maintenant. */
    /* RENOMMEE le 2026-10-31, decision de MB : le nom long etait a moi,
       pas a lui. Son ancien nom reste une ecriture. */
    { nom: 'Extension triceps', groupe: 'triceps',
      aussi: ['Extension triceps à la poulie', 'Pushdown', 'Extension à la poulie', 'Triceps poulie', 'Extension haltère', 'Triceps corde'],
      muscles: ['triceps', 'ancone'] },
    { nom: 'Barre au front', groupe: 'triceps',
      aussi: ['Skull crusher', 'Barre au front à la barre EZ', 'Extensions des triceps couché avec haltères', 'Extensions des triceps décliné avec haltères', 'Extensions des triceps incliné avec haltères', 'Extension des triceps couché avec élastique', 'Extensions des triceps incliné à la barre guidée', 'Lying triceps extension'],
      muscles: ['triceps', 'ancone'] },
    /* C'est la position qui étire le plus le CHEF LONG, le seul des trois
       qui traverse l'épaule. Le carnet ne le distingue pas : c'est écrit
       sur la planche, pas simulé dans les muscles. */
    { nom: 'Extension verticale des triceps', groupe: 'triceps',
      aussi: ['Extension des triceps au-dessus de la tête avec élastique', 'Extension verticale à la poulie basse', 'Extension verticale assis à la barre', 'Extension nuque', 'Overhead triceps extension', 'Extensions verticales à deux mains avec haltère', 'Extensions verticales d’un bras avec haltère', 'Extensions verticales à la poulie haute', 'Extensions des triceps assis avec haltère', 'Extension verticale des triceps avec élastique'],
      muscles: ['triceps', 'ancone'] },
    /* RENOMMEE le 2026-10-30 : « Kickback » tout court est parti, MB le
       voulait remplace par « Triceps kickback ». Le mot court ne figure
       donc plus nulle part — c'est sa decision, prise en connaissance du
       prix : taper « kickback » seul ne menera plus directement ici. */
    { nom: 'Triceps kickback', groupe: 'triceps',
      /* « Kickback triceps » RESTE : MB avait repondu « Garder » sur cette
         ligne, et le renommage l'avait emportee avec le mot court. C'est le
         banc qui l'a dit — « attendu Triceps kickback, obtenu undefined ». */
      aussi: ['Extension horizontale à la poulie', 'Extensions concentrées des triceps à la poulie', 'Kickback debout avec haltères', 'Kickback triceps', 'Extension arrière', 'Kickback alterné assis'],
      muscles: ['triceps', 'ancone'] },
    /* ABSENT, ET PIRE QU'ABSENT : le carnet rendait « Pectoral » sur ce
       nom, parce qu'il y lit « press ». Une réponse fausse coûte plus cher
       qu'une absence. */
    { nom: 'Tate press', groupe: 'triceps',
      aussi: ['Tate press à un bras avec haltère', 'Extension coudes ouverts'],
      muscles: ['triceps', 'ancone'] },
    /* LE PRESS, SEULE GRANDE TECHNIQUE SANS FICHE — MB, 27/12 : « Oui,
       ajoute le press de table ». Avant, « Press de table » rendait
       « Grand pectoral » a cause du mot « press ».

       LES DEUX MUSCLES VIENNENT DE GEGNS GYM (Armwrestling press
       technique) : « using your tricep and shoulder muscles », triceps
       d'abord — d'ou le groupe. Les pectoraux n'ont que Wikipedia : dehors.

       PAS DE « Side press » EN ECRITURE, bien que VOA nomme ainsi sa
       machine : « Presse de cote » mene deja a la side pressure. */
    { nom: 'Press de table', groupe: 'triceps',
      aussi: ['Press de bras de fer', 'Press bras de fer', 'Armwrestling press', 'Arm wrestling press'],
      muscles: ['deltoide', 'triceps'] },
    { nom: 'Side pressure à la poulie', groupe: 'epaules',
      aussi: ['Presse de côté', 'Side pressure'],
      muscles: ['grand_pectoral', 'deltoide', 'coraco_brachial',
                'subscapulaire'] },
    { nom: 'Back pressure à la poulie', groupe: 'dos',
      aussi: ['Tirage arrière', 'Back pressure', 'Pression arrière'],
      muscles: ['grand_pectoral', 'grand_dorsal', 'grand_rond', 'triceps'] }
  ];

  /* ---------- lire un nom d'exercice ----------

     Deux defauts mesures sur de vrais noms, et le second est le pire des
     deux parce qu'il propose FAUX au lieu de ne rien proposer.

     1. LES ARTICLES cassaient la correspondance. « flexion du poignet » ne
        contient pas « flexion poignet », donc il ne proposait RIEN. Pareil
        pour « ouverture de la main ». L'app est en francais, et le francais
        met des articles. On tolere donc une suite de mots de liaison entre
        deux mots du motif.

     2. LA NEGATION etait ignoree. « Wrist curl inverse » contient « wrist
        curl », donc il proposait les FLECHISSEURS — exactement les muscles
        opposes a ceux qu'il travaille. L'app ecrivait d'ailleurs « le wrist
        curl inverse » dans l'explication de la zone des EXTENSEURS : son
        propre vocabulaire se contredisait.

        Un nom qui porte « inverse » ou « reverse » lit donc le geste
        RETOURNE, et ne lit plus les mots du geste droit. On prend le geste
        le plus LONG qui corresponde : « wrist curl inverse » est un wrist
        curl retourne, pas un curl retourne. */

  var LIAISONS = '(?: (?:de|du|des|d|le|la|les|l|a|au|aux|en|sur|avec))* ';

  /* `slug()` ne laisse que des lettres, des chiffres et des espaces : il ne
     reste aucun metacaractere a echapper, et l'echappement serait du code
     qu'aucun cas ne peut exercer. */
  /* Les mots se lisent ENTIERS. « lat » ne doit pas s'allumer dans
     « elevation laterale », ni « press » dans « pression » : les deux
     proposaient un muscle qui n'a rien a y faire. C'est la meme famille que
     « grip » dans « Titan Grip », deja retire pour cette raison — mais une
     regle vaut mieux qu'un mot retire de plus a chaque fois.

     Le pluriel francais est tolere, sinon « tractions » et « pronations »
     cesseraient de se lire. */
  function motifDuMot(mot) {
    return '(?:^| )' + slug(mot).split(' ').join(LIAISONS) + 's?(?: |$)';
  }

  var MARQUEURS_INVERSION = ['inverse', 'reverse'];

  /* 3. UNE POSITION TENUE N'EST PAS UN GESTE. Correction de MB, 2026-10-23.

        « En pronation » dit ou l'avant-bras est TENU pendant le geste. Le
        carnet le lisait comme le GESTE de pronation, et se contredisait :
        le commentaire de GESTES_INVERSES disait deja « un curl inverse se
        tient en pronation » pendant que la lecture rendait, pour le meme
        geste ecrit autrement, les muscles OPPOSES. Mesure avant correction :

          wrist curl inverse      -> Long ext. radial, Court ext. radial,
                                     Ext. doigts
          wrist curl en pronation -> Rond pronat., FLECH. radial,
                                     FLECH. ulnaire, Carre pronat.

        Le meme geste, et rien en commun.

        Une position tenue fait donc deux choses, et seulement deux :

        a. elle RETOURNE le geste — mais seulement ceux qui supposent une
           prise par defaut. Un wrist curl et un curl se font paume vers le
           haut, donc les dire « en pronation » les retourne. « Flexion du
           poignet » nomme sa direction : la position ne la retourne pas, et
           les flechisseurs restent. Ce sont exactement les cles de
           GESTES_INVERSES qui font cette difference, et c'est pour ca que
           le marqueur passe par le meme chemin ;
        b. elle cesse de lire le mot de rotation comme un MOTEUR. Tenir
           n'est pas tourner, et c'est le mot de MB.

        « EN SUPINATION » N'EST PAS TRAITE. Meme grammaire, mais la retirer
        du geste laisserait « curl en supination » sans AUCUNE proposition
        (« curl » seul n'est volontairement pas lu), et aucune source ne dit
        ce qui tient une supination. A trancher par MB plutot que devine. */
  var MARQUEURS_POSITION = ['en pronation'];

  /* Les muscles qui OUVRENT un doigt, nommes un par un plutot que devines :
     une expression sur l'identifiant serait une coincidence, pas une mesure,
     et le long flechisseur du pouce l'a deja prouve en tombant dans un filtre
     `/pouce/` alors qu'il flechit le POIGNET. */
  var OUVREURS_DOIGT = ['extenseurs_pouce', 'long_abducteur_pouce',
                        'court_abducteur_pouce', 'extenseur_index',
                        'extenseur_petit_doigt', 'abducteur_auriculaire'];

  /* Les mots qui disent que la main TIENT quelque chose. */
  var MOTS_PRISE = ['pince', 'pinch', 'gripper', 'serrage', 'serrer',
                    'fermeture main', 'finger curl', 'tenue barre',
                    'dead hang', 'farmer walk'];

  /* Les mots qui nomment un DOIGT. Sous un mot de prise, ils designent le
     doigt employe et cessent de proposer ce qui l'ouvre. */
  var MOTS_DOIGT = ['pouce', 'thumb', 'index', 'petit doigt', 'auriculaire'];

  /* Les mots que « en pronation » cesse de faire lire comme un geste. Seuls
     ceux-la : « pronations a la poulie » reste un geste de pronation, et
     doit continuer a proposer les deux pronateurs. */
  var MOTS_PRONATION = ['pronation', 'pronateur', 'pronator', 'pronat'];

  /* 4. LE COTE ACCENTUE. Correction de MB, 2026-10-23.

        Un wrist curl se decline sur l'axe que MB emploie reellement : on
        accentue le bord du POUCE, celui du PETIT DOIGT, ou aucun des deux.
        Ce n'est pas la pronation, c'est la DEVIATION — et c'est lui qui a
        vu que le carnet se trompait d'axe.

        Mesure avant correction, et c'est le pire defaut de la table :

          Wrist curl                  -> Flech. radial, Flech. ulnaire (juste)
          Wrist curl cote pouce       -> ... + Ext. pouce, Long abd. pouce,
                                              Court abd. pouce
          Wrist curl cote petit doigt -> ... + Ext. auriculaire,
                                              Abd. auriculaire,
                                              Flech. auriculaire,
                                              Opp. auriculaire
          Deviation radiale           -> RIEN

        Les deux accentues proposaient des muscles qui OUVRENT le pouce ou
        qui bougent le petit doigt — dont trois intrinseques, ceux-la memes
        qui ont ete sortis des zones de mouvement de la main le meme jour
        parce qu'ils ne traversent pas le poignet. C'est la famille de
        « lat » dans « laterale », mais en pire : le mot est le bon, c'est
        son ROLE qui est faux. Dans « cote pouce », POUCE nomme une
        DIRECTION, pas un muscle. Le mot du cote est donc RETIRE de ce qui
        reste a lire, et non pas simplement ignore.

        Les muscles, eux, sont dans le carnet depuis toujours, et leurs noms
        francais disent deja la reponse — flechisseur RADIAL, flechisseur
        ULNAIRE. Kenhub, revu le 2023-11-03 : le flechisseur radial fait
        « wrist flexion, wrist ABDUCTION », le flechisseur ulnaire « wrist
        flexion, wrist ADDUCTION ». Chacun flechit ET devie de son bord.

        Une DEVIATION PURE, elle, prend les deux muscles du meme bord : le
        flechisseur et l'extenseur tirent ensemble et leurs flexions
        s'annulent, il ne reste que la deviation. C'est pourquoi un nom qui
        ne dit QUE la deviation prend flechisseur ET extenseur.

        SIMPLIFICATION ASSUMEE : un wrist curl accentue pouce n'emploie pas
        QUE le flechisseur radial — l'ulnaire flechit aussi, il est
        seulement moins sollicite. Le carnet propose ce que le geste
        ACCENTUE, qui est le mot de MB ; l'autre reste a une case de la. */
  /* LES MOTS QUI DONNENT UN SENS AU POIGNET : flechir ou s'etendre.

     Ils decident de DEUX choses, plus bas dans `musclesDuNom` : si le mot de
     cote est retire du nom, et si le cote rend un seul bord ou la deviation
     entiere. Un wrist curl cote pouce est une FLEXION accentuee — seul le
     flechisseur radial travaille. Un curl de COUDE en rising est une vraie
     DEVIATION — les trois muscles radiaux travaillent, comme dans l'entree
     « Deviation radiale ». La difference tient a ce mot-la, pas au reste. */
  /* UN NOM QUI DIT « WRIST » N'EST PAS UN CURL DE COUDE.

     Le lot 5 pose des mots-cles comme « curl inverse » ou « curl marteau »
     pour les flechisseurs du COUDE. Or « wrist curl inverse » CONTIENT
     « curl inverse » : le banc l'a montre aussitot, en rendant le wrist
     curl inverse porteur du biceps et du brachial.

     GESTES_INVERSES reglait deja ce probleme pour l'inversion, en prenant
     la cle la PLUS LONGUE d'abord. Un mot-cle ordinaire n'a pas ce
     mecanisme. On coupe donc a la racine : si le nom dit « wrist », les
     mots du curl de coude ne sont pas lus. */
  var MOTS_CURL_COUDE = ['curl inverse', 'reverse curl', 'curl en pronation',
                         'curl marteau', 'hammer curl', 'cable curl',
                         'curl a la poulie', 'curl barre', 'curl halteres'];

  /* UNE TRACTION EST PRONEE SAUF SI LE NOM DIT LE CONTRAIRE.

     Mesure du 26/10, Dickie 2017 sur 19 hommes entraines : le trapeze
     moyen separe la prise PRONEE de la prise neutre — 60,1 contre 37,1
     %MVIC, P = 0,004 — et c'est le SEUL ecart entre orientations. Le
     trapeze appartient donc aux tractions pronees, et a elles seules.

     Le lecteur ne savait pas le dire : « Traction » est un PREFIXE de
     « Traction prise serree », et « pull up » de « Neutral grip pull up ».
     Aucun mot-cle positif ne distingue les pronees — le banc l'a montre en
     rendant dix-sept accords rouges d'un coup. On lit donc la pronation par
     DEFAUT, et un marqueur contraire retire le trapeze : meme mecanique que
     le bord oppose de COTES_POIGNET, qui efface deja ce que le cote
     contredit.

     PORTEE : la garde ne touche QUE le trapeze, et le trapeze n'entre que
     par des noms de traction. Un nom qui ne propose pas le trapeze la
     traverse sans rien changer. */
  var MARQUEURS_NON_PRONEE = ['chin up', 'supinee', 'neutre', 'prise serree',
                              'neutral grip'];

  var GESTES_POIGNET = ['wrist curl', 'flexion poignet', 'extension poignet',
                        'flechisseur poignet', 'cupping', 'cup',
                        'reverse wrist', 'tenue de poignet ferme'];

  var COTES_POIGNET = [
    { id: 'radial',
      /* « RISING » est le mot du bras de fer pour la deviation radiale : les
         sources du sport listent cupping (flexion), rolling (pronation) et
         rising (deviation radiale). MB l'avait dit avant que je le trouve.
         L'entree « Riser lift » a porte la forme CHARGEE jusqu'au 26/10 ;
         MB l'a supprimee ce jour-la, les ecritures « Rising a la poulie »
         et « Rising a la sangle » la remplacant. Ce qu'elle portait en plus
         etait la PRISE — or une sangle ne se serre pas, et la prise a son
         propre champ. Le dictionnaire le
         portait comme autre ecriture depuis le lot 1, mais la LECTURE ne
         connaissait pas le mot — divergence attrapee par le controle qui
         accorde chaque ecriture a son entree, des sa premiere execution. */
      mots: ['cote pouce', 'bord pouce', 'accentue pouce', 'vers le pouce',
             'cote radial', 'deviation radiale', 'inclinaison radiale',
             'flexion radiale', 'radial deviation', 'rising'],
      flechi: ['fcr'], tendu: ['ecrl', 'ecrb'] },
    { id: 'ulnaire',
      mots: ['cote petit doigt', 'bord petit doigt', 'accentue petit doigt',
             'vers le petit doigt', 'cote auriculaire', 'bord auriculaire',
             'accentue auriculaire', 'cote ulnaire', 'cote cubital',
             'deviation ulnaire', 'deviation cubitale', 'inclinaison ulnaire',
             'flexion ulnaire', 'ulnar deviation',
             /* « CHOP » ENTRE LE 28/10, ET IL ENTRE ICI — pas seulement au
                dictionnaire. MB demandait un nom connu pour la deviation
                ulnaire ; le poser dans `aussi` seul faisait tomber le
                controle qui accorde chaque ecriture a son entree, parce que
                la LECTURE ne connaissait pas le mot. C'est exactement la
                divergence decrite juste au-dessus pour « serrage », et le
                meme controle l'a reattrapee des la premiere execution.

                SOURCE, et c'est elle qui autorise le raccord : VOA ecrit
                les deux mots comme synonymes, « Chop / ulnar deviation —
                Bending the wrist down towards the little-finger side ». */
             'chop'],
      flechi: ['fcu'], tendu: ['ecu'] }
  ];

  /* Ce qu'un geste devient quand il est RETOURNE. Les listes sont courtes et
     sures : un wrist curl inverse releve le poignet, un curl inverse se tient
     en pronation et charge le brachio-radial et les radiaux.

     LE ROND PRONATEUR EST DANS LE WRIST CURL INVERSE, et c'est mesure, pas
     deduit. Fujii, Kobayashi, Sato, Shinozaki, Naito, « Co-contraction of
     the pronator teres and extensor carpi radialis during wrist extension
     movements in humans », J Electromyogr Kinesiol 2007;17(1):80-89, DOI
     10.1016/j.jelekin.2005.11.013 : en EMG sur 12 sujets, « PT and ECR
     showed parallel activities during the static extension » chez les DOUZE
     quand l'avant-bras est prone (contre huit sur douze en semi-prone et en
     supine), et le mecanisme est nomme — « the co-contraction of PT and ECR
     during wrist extension movements occurs to prevent supinating the
     forearm », parce que l'ECRL supine l'avant-bras de 30 a 80 degres
     depuis la position prone.

     Autrement dit le rond pronateur ne tourne pas : il TIENT la pronation
     que les extenseurs cherchent a defaire. C'est le muscle de la position
     tenue, et il reste donc sous les deux ecritures du meme geste.

     Le CARRE pronateur n'y est pas : l'etude ne mesure que le rond, et rien
     d'autre ne lui attribue ce role. Il garde le geste de pronation. */
  var GESTES_INVERSES = {
    'wrist curl': ['rond_pronateur', 'ecrl', 'ecrb', 'ecu',
                   'extenseurs_doigts'],
    'curl':       ['brachio_radial', 'ecrl', 'ecrb']
  };

  /* Qui affirme ce qu'un mouvement propose, et ou le verifier. Rendu meme
     pour 'anatomie', ou il n'y a personne a nommer : c'est du manuel. */
  function sourceDuMouvement(id) {
    var p = MUSCLES_PAR_MOUVEMENT[id];
    if (!p) return null;
    return { source: p.source, dit: p.dit || null, lien: p.lien || null };
  }

  function musclesDuNom(nom) {
    var s = slug(nom);
    if (!s) return [];

    /* ---- LE DICTIONNAIRE FAIT FOI SUR SES PROPRES NOMS ----

       Si ce nom EST une ecriture d'une fiche livree, c'est la fiche qui
       repond. Elle a ete validee muscle par muscle, citation a l'appui ;
       le moteur de mots, lui, devine.

       MESURE DU 29/10, sur les 313 ecritures livrees : 236 s'accordaient
       deja avec les mots, 77 non — dont QUATRE seulement sur une fiche
       anterieure a ce jour. Ce repli ne change donc rien de ce qui
       existait, et il supprime le besoin de recopier environ 400 paires
       mot-muscle qui ne portent aucun sens.

       MEME GESTE QUE `forcesDuNom`, qui retombe sur la fiche livree depuis
       le 28/10. Un nom qui n'est PAS une ecriture — « curl biceps a la
       poulie » — continue de passer par les mots. */
    var livree = ficheLivree(nom);
    if (livree && (livree.muscles || []).length) return livree.muscles.slice();

    var vus = {};

    /* Le COTE se lit en premier. Son mot est RETIRE de ce qui reste a lire
       UNIQUEMENT devant un geste de poignet : sans ca, « cote pouce »
       proposerait les trois muscles qui OUVRENT le pouce.

       CORRIGE LE 2026-10-26, avec l'accord de MB. Le retrait etait
       inconditionnel, et il rendait INVISIBLE tout mot-cle contenant un mot
       de cote : « curl rising » ne pouvait pas exister, puisque « rising »
       quittait le nom avant qu'on cherche les mots-cles. C'est le piege qui
       avait deja fait renommer « Rising a la sangle » en « Riser a la
       sangle » au lot 3 — contourne deux fois, jamais traite.

       PORTEE MESUREE AVANT DE TOUCHER : sur les 135 noms livres, 12 portent
       un mot de cote — 4 wrist curls accentues et 8 deviations pures. Les
       premiers nomment un geste de poignet, donc le retrait continue ; les
       seconds ne matchent aucun mot-cle de toute facon. Aucun des 12 ne
       change, et c'est le controle d'accord des ecritures qui le garde. */
    var cote = null, sLu = s;
    var gestePoignet = GESTES_POIGNET.some(function (g) {
      return new RegExp(motifDuMot(g)).test(s);
    });
    COTES_POIGNET.forEach(function (c) {
      c.mots.forEach(function (mot) {
        var motif = new RegExp(motifDuMot(mot), 'g');
        if (!motif.test(sLu)) return;
        if (!cote) cote = c;
        if (gestePoignet) {
          sLu = sLu.replace(new RegExp(motifDuMot(mot), 'g'), ' ');
        }
      });
    });

    /* Une position tenue retourne les gestes a prise par defaut, par le
       meme chemin que « inverse » : c'est ce qui laisse « flexion du
       poignet en pronation » tranquille, puisqu'elle n'est pas une cle. */
    var tenue = MARQUEURS_POSITION.some(function (mk) {
      return s.indexOf(mk) >= 0;
    });
    var inverse = tenue || MARQUEURS_INVERSION.some(function (mk) {
      return s.indexOf(mk) >= 0;
    });
    /* La main tient-elle quelque chose dans ce nom ? */
    var prise = MOTS_PRISE.some(function (mk) {
      return new RegExp(motifDuMot(mk)).test(sLu);
    });
    if (inverse) {
      /* Le geste le PLUS LONG d'abord : « wrist curl » avant « curl », sinon
         un wrist curl inverse serait lu comme un curl inverse. */
      var base = null;
      Object.keys(GESTES_INVERSES)
        .sort(function (a, b) { return b.length - a.length; })
        .forEach(function (k) {
          if (!base && new RegExp(motifDuMot(k)).test(sLu)) base = k;
        });
      if (base) GESTES_INVERSES[base].forEach(function (id) { vus[id] = 1; });
    }

    Object.keys(MOTS_MUSCLE).forEach(function (id) {
      MOTS_MUSCLE[id].forEach(function (mot) {
        /* Un nom retourne ne lit PAS les mots du geste droit. */
        if (inverse && GESTES_INVERSES[slug(mot)]) return;
        /* Et un nom qui dit « wrist » ne lit pas les mots du curl de COUDE. */
        if (MOTS_CURL_COUDE.indexOf(slug(mot)) >= 0
            && /(^| )wrist( |$)/.test(sLu)) return;
        /* Et une position TENUE ne lit pas la rotation comme un moteur. */
        if (tenue && MOTS_PRONATION.indexOf(slug(mot)) >= 0) return;
        /* Sous une PRISE, un nom de doigt ne propose pas ce qui l'ouvre. */
        if (prise && OUVREURS_DOIGT.indexOf(id) >= 0
            && MOTS_DOIGT.indexOf(slug(mot)) >= 0) return;
        if (new RegExp(motifDuMot(mot)).test(sLu)) vus[id] = 1;
      });
    });

    /* La traction non pronee perd le trapeze — voir MARQUEURS_NON_PRONEE. */
    if (vus.trapeze && MARQUEURS_NON_PRONEE.some(function (mk) {
          return new RegExp(motifDuMot(mk)).test(sLu);
        })) {
      delete vus.trapeze;
    }

    if (cote) {
      var oppose = COTES_POIGNET.filter(function (c) {
        return c.id !== cote.id;
      })[0];
      /* Le bord oppose n'est plus propose : c'est ce que « accentue » veut
         dire, et c'est tout ce que ca veut dire. */
      oppose.flechi.concat(oppose.tendu).forEach(function (id) {
        delete vus[id];
      });
      /* Quel muscle du bord travaille depend du SENS du geste : un wrist
         curl flechit, un wrist curl inverse tend. Un nom qui ne donne AUCUN
         sens au poignet prend les deux bords — c'est une deviation pleine.

         CORRIGE LE 2026-10-26 : la question posee etait « est-ce que quelque
         chose d'autre a matche ? », ce qui n'est pas la meme. Dans « curl
         rising » les trois flechisseurs du COUDE matchent, et le poignet n'y
         gagne aucun sens pour autant : l'ancienne formule ne rendait que le
         flechisseur radial et perdait les deux extenseurs. Le sens vient du
         geste de poignet, et de lui seul. */
      var deviationSeule = !gestePoignet;
      (deviationSeule ? cote.flechi.concat(cote.tendu)
                      : (inverse ? cote.tendu : cote.flechi))
        .forEach(function (id) { vus[id] = 1; });
    }

    var l = [];
    MUSCLES.forEach(function (m) { if (vus[m.id]) l.push(m.id); });
    return l;
  }

  function muscle(id) {
    for (var i = 0; i < MUSCLES.length; i++) if (MUSCLES[i].id === id) return MUSCLES[i];
    return null;
  }
  /* Le nom court sert aux barres, où la place manque : « Court ext. radial »
     tient sur une ligne là où « Court extenseur radial du carpe » mangerait
     la piste. Le nom entier reste sur la fiche et au doigt sur le schéma. */
  function nomCourtMuscle(id) {
    var m = muscle(id);
    return m ? (m.court || m.nom) : '';
  }

  function nomMuscle(id) {
    var m = muscle(id);
    return m ? m.nom : id;
  }
  /* Remet une liste de muscles dans l'ordre du tableau, sans doublon ni
     inconnu — meme discipline que les colonnes. */
  /* Un identifiant d'avant : « extenseurs_poignet » designait les DEUX
     radiaux, qui ont maintenant chacun le leur. Converti a la lecture, comme
     tout le reste : un carnet deja renseigne ne perd rien. */
  var MUSCLES_RENOMMES = { extenseurs_poignet: ['ecrl', 'ecrb'] };

  function muscles(exo) {
    var bruts = (exo && exo.muscles) || [];
    var voulus = [];
    bruts.forEach(function (id) {
      var r = MUSCLES_RENOMMES[id];
      if (r) r.forEach(function (x) { voulus.push(x); });
      else voulus.push(id);
    });
    var l = [];
    MUSCLES.forEach(function (m) { if (voulus.indexOf(m.id) >= 0) l.push(m.id); });
    return l;
  }

  /* Ce que les mouvements d'un exercice proposent, et d'ou ca vient. */
  /* ---------- CE QUE L'OUTIL AJOUTE, CINQUIEME SOURCE ----------

     MB, 2026-10-26 : « si je rajoute un mouvement deja enregistre, si je
     rajoute l'equipement fat grip, ca rajoutera ou mettra l'accent sur un
     certain groupe de muscle ». Apres le reglage, le nom, la prise et les
     forces, l'OUTIL lui-meme propose.

     CE N'EST PAS UN CATALOGUE DE PRODUITS. Le catalogue d'outils reste
     implicite : rien n'est livre, la liste se construit avec ce qui est
     saisi. Cette table ne fait que RECONNAITRE des mots, et chaque mot
     retenu apparait sur AU MOINS DEUX sites independants — goldengrip.com
     et mithrilarmwrestling.com. C'est un TYPE de materiel, pas une
     reference de marque. Un outil qu'elle ne connait pas passe sans rien
     ajouter, et c'est le REGLAGE qui prend le relais, comme avant.

     ET ELLE N'AJOUTE AUCUNE ANATOMIE NEUVE. Les poignees de bras de fer
     portent le nom du GESTE qu'elles entrainent, et Mithril range tout son
     catalogue ainsi : « Hook Training », « Toproll Training », « Cupping
     and Wrist Flexion », « Pronation and Rising », « Thick Grip Handles ».
     Chaque outil renvoie donc a une entree DEJA sourcee du dictionnaire.

     UNE SEULE EXCEPTION, et c'est la seule mesuree directement : la PRISE
     EPAISSE. Krings et al., J Strength Cond Res 2021, EMG sur 15 hommes
     entraines : « EMG muscle activity was significantly increased in the
     forearm [...] during deadlift, bent-over row, and pull-ups ». Les
     quatre muscles du poignet mesures sont ceux-la. L'etude ajoute
     « however, there were no differences [...] for concentration curl » :
     sur un curl, le manchon ne change rien, et la table proposera quand
     meme — le carnet PROPOSE, il n'impose pas, et on decoche.

     CE QUI N'Y EST PAS : la SANGLE. Trois etudes, trois directions — -16 %
     a l'avant-bras sur l'arrache, aucun effet sur le souleve de terre, et
     une sur le tirage qui contredit l'hypothese de fatigue. On n'en fait
     pas une regle. */
  /* LES NOMS DE PRODUITS, ajoutes le 2026-10-27 a la demande de MB :
     « dans mots reconnus, tu mets le nom exact de chaque equipement ».

     CE QUE CA CHANGE, ET IL FAUT LE DIRE : la table passe d'un vocabulaire
     GENERIQUE a des noms de MARQUE. Le critere que j'avais pose — un mot
     n'entre que s'il est vu sur deux sites independants — ne s'applique
     plus a ces mots-la : ils sont la parce que MB les TAPE.

     ON ECRIT LE MOT DISTINCTIF, PAS LE NOM ENTIER. « multispinner » attrape
     le 65 mm ET le 90 mm ; « Multispinner 65mm » n'attraperait qu'une
     reference, et il en sortirait une autre le mois prochain. Un banc
     mesure que chaque nom de produit releve est bien reconnu.

     QUATRE SITES : goldengrip.com, mithrilarmwrestling.com, titangrip.de,
     wristball.net (ARMSPORT). Seuls les NEUF types deja poses sont
     enrichis — les seize candidats attendent la decision de MB. */
  /* LE CATALOGUE DES MARQUES — MB, 27/10 : « je ne vois que les 4 que j'ai
     ajoutes a la main, je ne vois pas Titan Grip avec les sous categories
     et equipements propres a la marque ».

     IL NE LIVRE RIEN DANS TON EQUIPEMENT, et c'est ce qui le rend
     compatible avec la regle du projet — « rien n'est livre avec l'app, la
     liste se construit avec ce que je saisis ». Ceci est une REFERENCE
     qu'on parcourt, marque -> famille -> produit ; rien n'entre tant qu'on
     n'a pas appuye. Meme forme que les positions de mousqueton : suggerer,
     jamais creer. Ton equipement reste ce que TU as pose dedans.

     IL EST DERIVE DES FICHES DE REVUE, pas saisi a part : chaque produit y
     avait deja son lien marchand et sa famille, et un controle de la
     planche exige que les deux listes se correspondent. `c` est la cle du
     TYPE — la meme que dans `OUTILS_CONNUS` et `MONTAGE`.

     IL DATERA. Les references changent, le carnet n'a aucun reseau pour se
     rafraichir, et dans deux ans il montrera des produits disparus. C'est
     le prix, il est dit, et c'est pour ca qu'il ne sert qu'a CHERCHER : un
     nom qu'on ne trouve pas ici se tape a la main, comme avant.

     `libre: 1` marque une reference que le carnet NE SAIT PAS LIRE : le
     nom est trop generique pour qu'un type le revendique. « AXE » est le
     seul cas — revendiquer le mot ferait proposer de la pronation a « axe
     de poulie ». On la garde au catalogue parce qu'elle existe et qu'on
     peut la posseder ; sa fiche dira franchement « nom libre ». Un
     controle du banc exige que toute reference illisible porte cette
     marque : le manque est NOMME, pas masque. */
  var CATALOGUE_MARQUES = [
    /* LE CADRE, et les deux accessoires qui manquaient. Mesure du 28/10 :
       quatre des six etaient deja la et bien lus ; ces deux-la, non. */
    { m: 'Golden Grip', c: 'armwrestling buddies', n: 'Armwrestling Buddies (cadre)' },
    { m: 'Golden Grip', c: 'fat grip', n: 'Offset Cylinder Handle' },
    { m: 'Golden Grip', c: 'anti toproll', n: 'Anti-Toproll Handle with Strap' },
    { m: 'Golden Grip', c: 'fat grip', n: 'Thick grips' },
    { m: 'Golden Grip', c: 'fat grip', n: 'Axle Bar' },
    /* LE CADRE DU MULTI-TOOL — https://titangrip.de/multi-tool, 29,99 €.
       Il entre AVANT ses accessoires, parce que c'est lui qu'on achete
       d'abord : « Hast du schon einen Rahmen? ». */
    { m: 'Titangrip', c: 'multi tool', n: 'Multi-Tool (Rahmen)' },
    { m: 'Titangrip', c: 'fat grip', n: 'Hand Grips (Hantelgriffe)' },
    { m: 'Golden Grip', c: 'pronator', n: 'Popeye’s Pronator' },
    { m: 'Golden Grip', c: 'pronator', n: 'Barbell Pronator' },
    { m: 'Titangrip', c: 'pronator', n: 'Pronator Zylinder' },
    { m: 'Titangrip', c: 'pronator', n: 'Pronator Ellipsoid' },
    { m: 'Mithril', c: 'pronator', n: 'AXE', libre: 1 },
    { m: 'Golden Grip', c: 'riser', n: 'Riser' },
    { m: 'Golden Grip', c: 'riser', n: 'V-Bar Riser' },
    { m: 'Titangrip', c: 'riser', n: 'Rising Buddy Light' },
    { m: 'Mithril', c: 'riser', n: 'AXE', libre: 1 },
    { m: 'Golden Grip', c: 'cup', n: 'OptiCup' },
    { m: 'Golden Grip', c: 'cup', n: 'King’s Cup' },
    { m: 'Mithril', c: 'cup', n: 'Independent Handle for Cupping' },
    { m: 'Mithril', c: 'cup', n: 'Double Cupping Handle' },
    { m: 'Golden Grip', c: 'anti toproll', n: 'Anti-Toproll Handle' },
    { m: 'Mithril', c: 'anti toproll', n: 'Anti-Toproll V3' },
    { m: 'Titangrip', c: 'toproll', n: 'Toproll Buddy' },
    { m: 'Titangrip', c: 'anti toproll', n: 'Toproll Counter' },
    { m: 'Mithril', c: 'hook', n: 'Heavy Hook' },
    { m: 'Golden Grip', c: 'pinch', n: 'Pinch Grip Block' },
    { m: 'Golden Grip', c: 'pinch', n: 'Plate Pinch' },
    { m: 'Golden Grip', c: 'multispinner', n: 'Multispinner' },
    { m: 'Mithril', c: 'multispinner', n: 'Multispinner 65mm' },
    { m: 'Titangrip', c: 'multispinner', n: 'Multi Spinner' },
    { m: 'Titangrip', c: 'multispinner', n: 'Multi Spinner Light' },
    { m: 'Golden Grip', c: 'wrist roller', n: 'Wrist roller' },
    { m: 'Golden Grip', c: 'wrist roller', n: 'Neutral Wrist Roller' },
    { m: 'Titangrip', c: 'wrist roller', n: 'Forearm Roller' },
    { m: 'Titangrip', c: 'iron wrist', n: 'Iron Wrist' },
    { m: 'Titangrip', c: 'iron wrist', n: 'Iron Wrist Conic' },
    { m: 'Titangrip', c: 'iron wrist', n: 'Rolling Handle' },
    { m: 'Golden Grip', c: 'iron wrist', n: 'Double Rolling Row Handle' },
    { m: 'Golden Grip', c: 'wrist wrench', n: 'Wrist Wrench' },
    { m: 'Golden Grip', c: 'wrist wrench', n: 'Angular Wrist Wrench' },
    { m: 'Golden Grip', c: 'wrist wrench', n: 'OptiWrench' },
    { m: 'Titangrip', c: 'wrist wrench', n: 'Wrist Wrench' },
    { m: 'ARMSPORT', c: 'wrist wrench', n: 'Premium Wrist Wrench' },
    { m: 'Golden Grip', c: 'cone', n: 'Cone handle' },
    { m: 'Mithril', c: 'cone', n: 'Conic Handle 35-60mm' },
    { m: 'Mithril', c: 'cone', n: 'Eccentric Cone' },
    { m: 'Titangrip', c: 'cone', n: 'Kegel Tool' },
    { m: 'Golden Grip', c: 'eccentric', n: 'Eccentric Grip Handle' },
    { m: 'Mithril', c: 'eccentric', n: 'Eccentric Handle' },
    { m: 'Mithril', c: 'eccentric', n: 'Old School Eccentric Handle' },
    { m: 'Mithril', c: 'eccentric', n: 'Eccentric Round Anti-Toproll' },
    { m: 'Mithril', c: 'slippery', n: 'Soft & Slippery Handle' },
    { m: 'Mithril', c: 'slippery', n: 'Towel' },
    { m: 'Golden Grip', c: 'ceinture de judo', n: 'Armwrestling Judo Belt' },
    { m: 'Golden Grip', c: 'ceinture de judo', n: 'Arm wrestling strap' },
    { m: 'Titangrip', c: 'ceinture de judo', n: 'Trainingsgurt' },
    { m: 'Mithril', c: 'ceinture de judo', n: 'Flat Strap' },
    { m: 'Golden Grip', c: 'thumb', n: 'Thumb Pump' },
    { m: 'Golden Grip', c: 'thumb', n: 'Thumb War' },
    { m: 'Titangrip', c: 'thumb', n: 'Thumb Belt' }
  ];

  /* Les marques, dans l'ordre du releve — pas triees alphabetiquement : cet
     ordre met en tete les deux que MB a nommees. */
  function marquesConnues() {
    var vues = {}, l = [];
    CATALOGUE_MARQUES.forEach(function (p) {
      if (vues[p.m]) return;
      vues[p.m] = 1;
      l.push(p.m);
    });
    return l;
  }

  /* Les produits d'une marque, groupes par FAMILLE. La cle du type suffit
     ici : son nom lisible vit dans la fiche de revue, et le modele ne porte
     que ce qui sert sur le telephone. */
  function produitsDeLaMarque(marque) {
    var par = {}, ordre = [];
    CATALOGUE_MARQUES.forEach(function (p) {
      if (p.m !== marque) return;
      if (!par[p.c]) { par[p.c] = []; ordre.push(p.c); }
      par[p.c].push(p.n);
    });
    return ordre.map(function (c) { return { cle: c, produits: par[c] }; });
  }

  /* LES TROIS POSITIONS DE MOUSQUETON, ecrites UNE FOIS. MB, 27/10 :
     « uniformiser avec centre exterieur et interieur, et tout autre
     equipement qui a cette meme configuration ». Une liste par type aurait
     derive au premier ajout — c'est le genre de doublon qui se decouvre
     quand deux outils ne disent plus la meme chose du meme geste. */
  var POSITIONS_MOUSQUETON = ['Mousqueton au centre',
                              'Mousqueton à l’extérieur',
                              'Mousqueton à l’intérieur'];

  /* ---------- LES CINQ TROUS DU CADRE, ET LE NOM COMPOSE ----------

     MB, 28/10 : « Les deux ensemble » — l'accessoire ET le trou sur un
     seul réglage, puisqu'il n'y a qu'une case par outil.

     LE FABRICANT, MOT POUR MOT : « Full set includes a metal frame, 6
     attachments, and A SCREW TO ATTACH THEM. 5 HOLES IN THE FRAME to allow
     you to focus on different fingers. »

     DONC CINQ, ET C'EST UNE VIS. MB avait proposé « comme pour l'autre,
     mousqueton extérieur, centre et intérieur » : son vocabulaire tient —
     il tient l'outil, c'est son argument du 27/10 — mais le mot
     « mousqueton » et le compte de trois ne tiennent pas. Les deux
     intermédiaires sont donc nommés PAR CE QU'ILS SÉPARENT, et non
     numérotés : le fabricant ne numérote rien, et un numéro serait une
     convention de moi.

     AUCUN MUSCLE, ET C'EST MESURÉ : la fiche dit POURQUOI les trous
     existent — « different fingers » — et JAMAIS lequel charge quel doigt.
     Les poser serait les deviner. Même raison que sur l'Iron Wrist. */
  var TROUS_BUDDIES = ['Vis à l’extérieur', 'Vis extérieur-centre',
                       'Vis au centre', 'Vis centre-intérieur',
                       'Vis à l’intérieur'];

  /* Le même séparateur que `outilDit` emploie pour « outil · réglage » :
     « Armwrestling Buddies · King’s Cup · Vis au centre » se découpe à
     l'œil sans qu'on ait à l'apprendre. */
  var SEPARATEUR_REGLAGE = ' · ';

  function baseDuReglage(nom) {
    var t = String(nom == null ? '' : nom);
    var i = t.indexOf(SEPARATEUR_REGLAGE);
    return (i < 0 ? t : t.slice(0, i)).trim();
  }

  function positionDuReglage(nom) {
    var t = String(nom == null ? '' : nom);
    var i = t.indexOf(SEPARATEUR_REGLAGE);
    if (i < 0) return null;
    return t.slice(i + SEPARATEUR_REGLAGE.length).trim() || null;
  }

  function composerReglage(base, position) {
    var b = baseDuReglage(base);
    if (!b) return '';
    return position ? b + SEPARATEUR_REGLAGE + position : b;
  }

  /* ---------- LES ACCESSOIRES DU MULTI-TOOL ----------

     Un reglage de type etait jusqu'ici une CHAINE — un nom, rien de plus.
     Il peut maintenant etre `{ nom, comme }`, ou `comme` nomme une FAMILLE
     deja connue du carnet. Ses muscles sont alors ceux de cette famille,
     DERIVES et non recopies : le jour ou le cone gagne un muscle,
     l'accessoire cone le gagne aussi.

     SOURCE DES DIX NOMS : https://titangrip.de/multi-tool
     « Hast du schon einen Rahmen? » puis « Wahle deine Aufsatze! ».

     DEUX SANS FAMILLE, ET C'EST MESURE : les fiches produit de « Wrist Pro »
     et « Multi Hand Grip » ne portent AUCUNE description — nom, prix,
     reference, stock, rien d'autre. Les ranger dans une famille serait les
     deviner. Ils entrent sans muscles, et l'ecran le dit. */
  /* LES SIX ACCESSOIRES DU CADRE GOLDEN GRIP.

     Chacun est deja un produit reconnu du catalogue — c'est pourquoi aucun
     n'a besoin de `comme` : la famille se lit dans son nom. Mesure avant
     ecriture : Offset Cylinder 5 muscles, Anti-Toproll avec sangle 6,
     Eccentric Grip 4, King's Cup 5, Anti-Toproll 6, Cone 1.

     LES CINQ TROUS Y SONT DEPUIS LE 28/10 — MB : « Les deux ensemble ».
     Ils ne font PAS trente puces : l'ecran demande l'accessoire, PUIS le
     trou, et compose un seul nom. Six puces, puis cinq.

     ILS SONT LES MEMES POUR LES SIX, parce que ce sont les trous DU CADRE
     et non de l'accessoire. Un seul accessoire en a de propres, et il
     reste DEHORS : l'Offset Cylinder, dont la fiche dit « The handle
     includes two holes: one in the middle, and another one more to the
     side. Both will give you a different type of resistance ». Ce serait
     une TROISIEME dimension — 6 x 5 x 2 = 60 — et une case ne porte pas
     trois dimensions. Son trou propre se note a la main : le nom du
     reglage reste libre. Dit ici pour qu'on ne le cherche pas deux fois. */
  var ACCESSOIRES_BUDDIES = [
    { nom: 'Offset Cylinder Handle', comme: 'fat grip', positions: TROUS_BUDDIES },
    { nom: 'Anti-Toproll Handle with Strap', comme: 'anti toproll',
      positions: TROUS_BUDDIES },
    { nom: 'Eccentric Grip Handle', comme: 'eccentric', positions: TROUS_BUDDIES },
    { nom: 'King’s Cup', comme: 'cup', positions: TROUS_BUDDIES },
    { nom: 'Anti-Toproll Handle', comme: 'anti toproll', positions: TROUS_BUDDIES },
    { nom: 'Cone Handle', comme: 'cone', positions: TROUS_BUDDIES }
  ];

  /* LES DEUX SENS DE MONTAGE D'UN CONE.

     Ils portent leurs MUSCLES en propre, et c'est une troisieme forme apres
     `muscles` et `entrees` : aucun type existant ne correspond a « le
     dessus de l'avant-bras », donc il n'y a rien a emprunter.

     LE RAISONNEMENT EST SUR CHAQUE LIGNE, parce qu'il n'est pas mesure. */
  var ORIENTATIONS_CONE = [
    /* La main doit s'OUVRIR pour envelopper le gros bout, et le poignet
       part en extension pour garder le contact. Le DESSUS travaille. */
    { nom: 'Partie large vers les doigts',
      muscles: ['ecrl', 'ecrb', 'ecu', 'extenseurs_doigts',
                'flechisseurs_doigts'] },
    /* Les doigts se referment sur la partie fine et doivent empecher la
       main de glisser vers le gros bout — ce que ce fichier ecrivait deja
       du cone. Le DESSOUS travaille. */
    { nom: 'Partie large vers le poignet',
      muscles: ['fcr', 'long_palmaire', 'fcu', 'flechisseurs_doigts',
                'long_flechisseur_pouce'] }
  ];

  var AUFSATZ_MULTITOOL = [
    { nom: 'Zylinder S', comme: 'fat grip' },
    { nom: 'Zylinder M', comme: 'fat grip' },
    { nom: 'Zylinder L', comme: 'fat grip' },
    { nom: 'Zylinder XL', comme: 'fat grip' },
    { nom: 'Exzentrisch', comme: 'eccentric' },
    { nom: 'Kegel', comme: 'cone' },
    /* `anti toproll`, PAS `toproll` : sa citation est l'une des TROIS qui
       fondent le type anti-toproll, et elle est ecrite plus bas —
       « gezielte Belastungsubertragung auf die Finger und das
       Handgelenk ». Il empruntait a cote de sa propre source. Et l'ecart
       se mesure : 6 muscles au lieu de 9. */
    { nom: 'Toproll Counter', comme: 'anti toproll' },
    { nom: 'Wrist Pro' },
    { nom: 'Multi Hand Grip' }
  ];

  var OUTILS_CONNUS = [
    { mots: ['fat grip', 'fat gripz', 'thick grip', 'thick grips',
             'prise epaisse', 'barre epaisse', 'manchon', 'manchons',
             'axle bar', 'hand grips', 'hantelgriffe', 'round handle',
             'multihandle', 'cylinder grip', 'cylinder handle',
             'brick handles',
             /* LES CYLINDRES DU MULTI-TOOL. « zylinder » SEUL est interdit :
                « Pronator Zylinder » est un produit Titangrip deja reconnu
                comme PRONATEUR, et le mot designerait alors deux familles —
                la regle du « grip tout court ». On prend le nom complet de
                l'accessoire, qui ne designe que lui. */
             'aufsatz zylinder', 'zylinder aufsatz'],
      muscles: ['fcr', 'fcu', 'ecrl', 'ecrb', 'ecu'] },
    { mots: ['pronator', 'pronateur', 'popeye', 'multipuller',
             'death roll', 'pronation handle'],
      entrees: ['Pronation'] },
    { mots: ['riser', 'rising', 'rising buddy'], entrees: ['Rising'] },
    { mots: ['cup', 'cupping', 'opticup', 'kings cup'],
      entrees: ['Cup hold'] },
    { mots: ['toproll', 'ergopuller'],
      entrees: ['Toproll à la poulie'] },

    /* ---- RESISTER A UN TOPROLL N'EST PAS EN FAIRE UN ----

       MB, 28/10 : « l'anti-toproll, me semble t'il, tiens sur de la
       technique toproll, à confirmer ». CONFIRMÉ, et par la seule source
       qui range ses produits PAR BUT : Mithril trie son catalogue en
       « Shop by Training Goal », et ses CINQ poignées anti-toproll sont
       toutes sous « Toproll Training », AUCUNE sous « Hook Training ».
       Sa fiche V1 écrit « maintain connection while applying pronation
       and back pressure » — deux des trois forces que STYLES_AW donne au
       toproll.

       CE TYPE NE REMPLACE DONC RIEN. `typesDeLOutil` rend TOUS les types
       qui touchent : une poignée anti-toproll reste un toproll, et gagne
       en plus ce que les trois fabricants nomment et que le toproll seul
       ne donnait pas.

       LES DOIGTS ET LA FLEXION, dits trois fois :
         Golden Grip (avec sangle) — « elite finger strength, which can be
           used to contain your opponent's hand during an armwrestling
           match » ;
         Titangrip, Toproll Counter — « gezielte Belastungsübertragung auf
           die Finger und das Handgelenk » ;
         Mithril V1 — « Wrist flexion, pronation, finger containment, grip
           stability, and defensive hand control ».
       D'où l'entrée « Wrist curl », DÉRIVÉE du dictionnaire et non
       recopiée : le jour où la flexion du poignet gagne un muscle,
       l'anti-toproll le gagne aussi.

       LES DEUX EXTENSEURS RESTENT PROPOSÉS, et aucun fabricant ne les
       nomme ici : ils viennent du toproll, par l'appartenance que MB
       demandait de confirmer. C'est dit plutôt que masqué — l'utilisateur
       décoche ce qu'il ne veut pas, comme partout.

       MESURE AVANT ÉCRITURE : « anti toproll » était déjà dans la famille
       toproll, et il y était REDONDANT — motifDuMot('toproll') touche
       « anti toproll handle » par le mot « toproll » seul. Le laisser
       casserait l'affichage : `motsReconnus` garde UN mot par type, le
       plus long, et les deux types auraient choisi le même. On lit donc
       « Reconnu : toproll, anti toproll ».

       GOLDEN GRIP SANS SANGLE NE DIT RIEN : sa fiche produit ne porte que
       « Use with metal frame (NOT INCLUDED) ». C'est celle AVEC sangle qui
       parle, et c'est elle qu'on cite. */
    { mots: ['anti toproll', 'toproll counter'],
      entrees: ['Wrist curl'] },
    { mots: ['hook', 'heavy hook'], entrees: ['Hook à la poulie'] },
    { mots: ['pinch', 'pince', 'blob', 'globe', 'cannonball', 'coinlift',
             'saxon bar'],
      entrees: [] },
    /* Le MULTISPINNER tourne : les deux sens de rotation. Golden Grip et
       Mithril le vendent tous les deux sous ce nom. */
    { mots: ['multispinner', 'multi spinner', 'spinner'],
      entrees: ['Pronation', 'Supination'] },
    /* Le ROULEAU DE POIGNET enroule une corde : le poignet flechit ET
       s'etend. « roller » seul est ecarte — une « rolling row handle » est
       une poignee de tirage, pas un rouleau de poignet. */
    { mots: ['wrist roller', 'rouleau de poignet', 'power roller',
             'forearm roller'],
      entrees: ['Wrist curl', 'Wrist curl inversé'] },

    /* ---- LES SIX TYPES VALIDES PAR MB LE 27/10 ----

       Tries sur 228 produits de quatre sites : 88 sont du materiel, 37
       etaient deja reconnus, et le reste tombait de lui-meme — sangles,
       grippers, elastiques de doigts et farmer walk sont DEJA des
       mouvements au dictionnaire, les barres et les batis sont des
       supports. MB : « les 6 types me vont ». */

    /* Elle tourne toute seule, et la main doit l'empecher de s'echapper.
       Base : la fiche Titangrip de l'Iron Wrist — « der Athlet muss viel
       Unterarmkraft aufwenden um zu verhindern, dass der Griff aus der Hand
       herausrotiert […] eine stabile Pronation oder Supination aufrecht
       erhalten ». Palier terrain, pas EMG. */
    { mots: ['iron wrist', 'rolling handle', 'rolling row'],
      muscles: ['flechisseurs_doigts'],
      entrees: ['Pronation', 'Supination'],
      /* ELLE AUSSI PORTE SES POSITIONS, et c'est MB qui l'a vu le 27/10 :
         « tu as oublie des equipements qui peuvent avoir ce reglage ». La
         photo du fabricant le montre sans ambiguite — une platine inox a
         TROIS trous en colonne, les deux sangles rivetees en haut et en
         bas, le mousqueton dans l'un des trois. Et Titangrip l'ecrit :
         « Durch die verschiedenen Einstellungsmoeglichkeiten laesst sich
         die Belastung so veraendern ».

         UN SEUL VOCABULAIRE POUR TOUS — MB, 27/10 : « uniformiser avec
         centre, exterieur et interieur ». J'avais d'abord ecrit « en haut
         / au milieu / en bas » ici, parce que les trous de la platine sont
         EMPILES et non lateraux, et que je voulais que le nom dise ce
         qu'on VOIT. MB tranche pour un vocabulaire unique, et il a
         l'argument qui me manquait : il TIENT l'outil. La platine est au
         COTE de la main — haut et bas de l'objet sont exterieur et
         interieur de la prise. Deux vocabulaires obligeaient en plus a
         reapprendre le meme reglage d'un outil a l'autre.

         SANS MUSCLES, et ici ce n'est PAS pour la meme raison que la cle.
         Sur la cle, les muscles des deux bords etaient deja dans les dix
         proposes — mesure. Ici ils MANQUENT tous les cinq : une position
         chargee du bord du pouce ajouterait vraiment trois muscles. Mais
         AUCUNE source ne dit quel bord charge quel trou — ni Titangrip, qui
         s'arrete a « la charge change ». Les poser serait les deviner. Ils
         restent donc a l'utilisateur, qui tient l'outil. */
      reglages: POSITIONS_MOUSQUETON },

    /* Un levier au bout du poignet. MB, 27/10 : « on peut mettre le
       mousqueton au centre, a l'exterieur ou a l'interieur, ce qui va
       influencer sur les muscles sollicites ». C'est vrai, et c'est
       exactement ce que le champ REGLAGE sert a noter — voir le commentaire
       de `reglagesOutil`. Le TYPE porte donc ce que la cle fait dans tous
       les cas : le poignet flechit et s'etend contre le levier. Le bord
       choisi, lui, se note au reglage.

       MB, 27/10, suite : « propose les trois positions de mousqueton en
       reglages ». Elles sont donc SUGGEREES ici — le type les nomme, la
       fiche de l'outil les offre d'un appui, et c'est encore l'utilisateur
       qui enregistre. Rien ne se cree tout seul : un catalogue qui se
       remplit sans lui n'est plus le sien.

       ET ELLES NE PORTENT AUCUN MUSCLE, parce que c'est MESURE : tout ce
       qu'un bord accentue — « Rising » cote pouce, « Deviation ulnaire »
       cote petit doigt — est DEJA dans les dix muscles que la cle propose
       par ses deux entrees. Les y recopier n'ajouterait pas un muscle, et
       ferait passer le libelle de « d'apres l'outil » a « d'apres ce qui
       est renseigne » : une perte, pas un gain. Un controle du banc tient
       cette inclusion, et tombera si les entrees du type changent. Le
       reglage vaut donc ici pour ce qu'il est : une ETIQUETTE qui distingue
       deux seances au journal. L'utilisateur peut y cocher ses muscles
       quand il voudra — la fiche le permet depuis toujours. */
    { mots: ['wrist wrench', 'wrench', 'optiwrench'],
      entrees: ['Wrist curl', 'Wrist curl inversé'],
      reglages: POSITIONS_MOUSQUETON },

    /* Le diametre change sur la longueur : la main glisse vers le gros
       bout si elle ne tient pas. RAISONNE — l'etude de Krings mesure le
       MANCHON, pas le cone, et je ne lui fais pas dire plus.

       DEUX EFFETS, PAS UN, et c'est MB qui l'a dit le 29/10 : « en fonction
       de la largeur en haut ou en bas, ca travaille soit en haut ou en
       bas » — de l'AVANT-BRAS, a ma question. Le cone ne proposait qu'un
       seul muscle pour les deux sens confondus.

       LES DEUX FACES EXISTENT DEJA : ce sont deux groupes du Suivi,
       `avant_bras_av` (le dessous, flechisseurs) et `avant_bras_ar` (le
       dessus, extenseurs). On ne cree rien, on choisit.

       QUEL SENS VA AVEC QUELLE FACE : RAISONNE, et aucune source ne le dit.
       Les fiches des quatre fabricants decrivent la FORME du cone, jamais
       son sens de montage. Le raisonnement est ecrit sur chaque orientation.

       VALIDE PAR MB LE 29/10, gravures sous les yeux : « C'est le bon ».
       Il avait demande a les VOIR — « je ne vois pas juste avec les noms
       scientifiques » — et la planche d'equipement les montre depuis.
       Un prochain passage qui voudrait inverser rouvre une decision
       PRISE ; il ne comble pas un trou.

       SANS ORIENTATION CHOISIE, il propose ce que les DEUX fabricants
       nomment — le cupping et le poignet.

       CE QUI A CHANGE LE 29/10, APRES LECTURE DES DEUX PAGES : il ne
       proposait qu'UN muscle. Golden Grip ecrit « Train CUPPING, WRIST
       FLEXION and HAND CONTROL » et titre sa page « Cone Handle for
       Armwrestling CUP Training ». Mithril ecrit, sous « What It
       Trains » : « Grip strength, CUPPING, WRIST CONTROL, pronation,
       finger containment, and forearm stability ». Commun aux deux : le
       CUPPING et le POIGNET — et c'est le critere de ce fichier, deux
       sites independants.

       D'OU LES ENTREES plutot qu'une liste a lui : le carnet a deja ces
       deux gestes, et le jour ou l'un gagne un muscle, le cone le gagne.

       ET MITHRIL CONFIRME MB MOT POUR MOT, sous « How It Works » : « The
       changing diameter creates DIFFERENT LEVERAGE FOR THE FINGERS along
       the cone. The athlete can ALTER HAND POSITION to emphasize a
       smaller controlled grip or a larger thick-grip section. » */
    { mots: ['cone', 'conic', 'kegel'],
      entrees: ['Cup hold', 'Wrist curl'],
      reglages: ORIENTATIONS_CONE },

    /* L'axe de charge n'est pas au centre de la main : le poignet resiste
       a une torsion permanente. RAISONNE. */
    { mots: ['eccentric', 'excentre', 'excentree', 'exzentrisch'],
      entrees: ['Pronation', 'Supination'] },

    /* LE CADRE, ET RIEN QUE LE CADRE. Un Multi-Tool nu ne travaille RIEN :
       c'est l'accessoire monte dessus qui decide, et c'est pourquoi il n'a
       ni `muscles` ni `entrees`. Ses reglages portent tout.

       MB, 28/10 : « c'est une poignee metallique ou tu peux mettre
       differentes poignees d'armwrestling dessus ». */
    { mots: ['multi tool', 'multitool', 'multi-tool', 'rahmen'],
      reglages: AUFSATZ_MULTITOOL },

    /* L'AUTRE CADRE, celui de Golden Grip. Meme principe, meme absence de
       muscles propres : « All attachments can roll freely around the
       handle », et c'est l'accessoire monte qui travaille. */
    { mots: ['armwrestling buddies', 'buddies', 'armwrestling buddy'],
      reglages: ACCESSOIRES_BUDDIES },

    /* La prise glisse expres. RAISONNE : c'est la definition du geste. */
    { mots: ['slippery', 'towel', 'serviette'],
      muscles: ['flechisseurs_doigts'] },

    /* Le pouce seul. Les cinq muscles sont ceux que la prise FERMEE
       propose deja — meme raisonnement, meme liste, pas une mesure. */
    { mots: ['thumb', 'pouce'],
      muscles: ['long_flechisseur_pouce', 'court_flechisseur_pouce',
                'court_abducteur_pouce', 'opposant_pouce',
                'adducteur_pouce'] },

    /* LA CEINTURE DE JUDO — MB, 27/10 : « on va retirer pour les mouvements
       ceux qui ont sangle, et tu rajouteras ceinture de judo dans
       equipement ». C'est le bon rangement, et il corrige le sien du 26/10
       (« on a deja les mouvements avec sangle, donc ceinture de judo peut
       sauter ») : la sangle n'est pas un geste, c'est ce par quoi on tient
       la charge. Cinq ecritures « ... a la sangle » ont donc quitte le
       dictionnaire le meme jour.

       ELLE NE PROPOSE AUCUN MUSCLE, et c'est le seul type dans ce cas. Ce
       n'est pas un oubli : trois etudes sur la sangle vont dans trois
       directions (−16 % a l'avant-bras a l'arrache, aucun effet au souleve
       de terre, l'hypothese de fatigue contredite au tirage), et la fiche
       de revue le detaille. Comme la poulie et l'elastique, elle change ce
       qu'on TIENT, pas ce qui travaille — et le geste, lui, est deja nomme
       par l'exercice. Elle entre pour etre RECONNUE : celui qui tape
       « ceinture de judo » doit voir que le carnet sait ce que c'est.

       MB ajoute : « cette derniere se met generalement sur une poulie ».
       C'est de la compatibilite, et elle s'ecrit dans la fiche (`monte`),
       la ou vivent deja les autres — le modele ne refuse rien a personne. */
    { mots: ['ceinture de judo', 'judo belt', 'sangle', 'strap',
             'trainingsgurt'] },

    /* LA CORDE — MB, 27/10 : « celle avec les deux boules au bout, pour
       faire du curl, extensions & cie, utilisee generalement sur poulie ».

       AUCUN MUSCLE, pour la meme raison que la ceinture : elle ne decide
       pas du geste. MB le dit lui-meme en la decrivant — « curl,
       extensions & cie » : le meme objet sert a flechir le coude et a
       l'etendre, donc a des muscles OPPOSES. C'est l'exercice qui nomme le
       travail, pas l'accessoire.

       Ce qu'elle impose, c'est une PRISE NEUTRE — les deux brins tombent
       verticalement, paume ni au sol ni au plafond (les mots de MB le
       15/10 sur le curl rising). Le carnet a deja un champ `prise` et une
       entree « Curl marteau » pour ca : lui faire porter des muscles ici
       ferait proposer du biceps a une extension triceps. */
    { mots: ['corde', 'rope', 'tricep rope', 'triceps rope',
             'corde de triceps'] }
  ];

  /* CE NOM EST-IL AU DICTIONNAIRE ? Par SLUG, et sur les ECRITURES aussi :
     « Traction » est une ecriture de « Pull up », et ce qu'on en fait ne
     peut pas dependre de l'orthographe employee. */
  function auDictionnaire(nom) {
    var s = slug(nom);
    if (!s) return false;
    for (var i = 0; i < DICTIONNAIRE.length; i++) {
      var d = DICTIONNAIRE[i];
      if (slug(d.nom) === s) return true;
      var a = d.aussi || [];
      for (var j = 0; j < a.length; j++) if (slug(a[j]) === s) return true;
    }
    return false;
  }

  /* Par SLUG, et sur les ECRITURES aussi : « Traction » doit ramener
     l'entree « Pull up ». La comparaison par `===` sur le nom exact
     manquait les deux. */
  /* ---------- MON DICTIONNAIRE ----------

     MB : « le dictionnaire devrait logiquement, a terme, tout comprendre,
     voir meme rajouter un exo au dictionnaire ».

     UNE FICHE A MOI PORTE LE NOM ET LES MUSCLES, rien d'autre. C'est le
     contrat ecrit le 23/10 pour les fiches livrees : une entree ne remplit
     QUE les muscles. Une fiche a moi qui reposerait en plus le type de
     charge ou les outils se comporterait autrement qu'une fiche livree, et
     rien a l'ecran ne dirait pourquoi.

     LA CLE EST INERTE POUR LES VERSIONS ANTERIEURES : 1.46 relit sans
     broncher une sauvegarde qui la porte, elle l'ignore. Le retour arriere
     ne coute rien. */
  function dictionnairePerso(etat) {
    if (!etat) return [];
    if (!Array.isArray(etat.dictionnairePerso)) etat.dictionnairePerso = [];
    return etat.dictionnairePerso;
  }

  /* La recherche d'une fiche, sur un fonds donne : le nom ET ses autres
     ecritures. Un seul endroit ou cette boucle est ecrite — elle vivait en
     deux exemplaires et c'est ainsi qu'on les fait diverger. */
  function chercherFiche(fonds, s) {
    for (var i = 0; i < fonds.length; i++) {
      var d = fonds[i];
      if (slug(d.nom) === s) return d;
      var a = d.aussi || [];
      for (var j = 0; j < a.length; j++) if (slug(a[j]) === s) return d;
    }
    return null;
  }

  /* MA FICHE PASSE DEVANT LA FICHE LIVREE, et ce n'est pas un arbitrage —
     c'est l'absence d'arbitrage. MB a choisi « le carnet demande » : tant
     qu'il n'a pas tranche, ce qui joue est ce qui jouait hier, c'est-a-dire
     sa fiche. `conflitsDictionnaire()` l'empeche d'etre silencieux. */
  function ficheDictionnaire(nom, etat) {
    var s = slug(nom);
    if (!s) return null;
    /* ON CHERCHE DANS LE FONDS, et non dans `DICTIONNAIRE` brut.

       Depuis le 04/11, une fiche a moi peut COMPLETER une fiche livree :
       ses ecritures n'existent que dans la copie enrichie que
       `fondsDictionnaire` fabrique. En lisant `DICTIONNAIRE` directement,
       une ecriture ajoutee par MB rendait `undefined` — mesure du 04/11,
       et c'etait tout le manque 2 : ajouter une ecriture ne sert a rien si
       elle ne ramene pas sa fiche.

       L'ORDRE EST CELUI DU FONDS — mes fiches d'abord, puis les livrees —
       donc « ma fiche passe devant la fiche livree » tient telle quelle. */
    return chercherFiche(fondsDictionnaire(etat), s);
  }

  function ficheLivree(nom) {
    var s = slug(nom);
    return s ? chercherFiche(DICTIONNAIRE, s) : null;
  }

  /* Ajouter : le nom tel que MB l'ecrit, et les muscles tels qu'il les a
     coches. Rien n'est devine. Un nom deja present chez lui met a jour sa
     fiche plutot que d'en creer une seconde — deux fiches du meme nom, et
     la recherche n'en montrerait qu'une, au hasard de l'ordre. */
  /* `cols` : les colonnes de l'exercice d'ou vient la fiche. Elles ne sont
     retenues que si elles DIFFERENT du defaut — sinon on alourdirait les
     fiches avec une information qui ne dit rien. Ce n'est pas une
     devinette : c'est ce que MB a pose lui-meme sur cet exercice, et c'est
     ce qui fera revenir sa tenue comme une tenue. */
  function colonnesSiParticulieres(cols) {
    var l = (cols || []).slice();
    if (!l.length) return null;
    return l.join(',') === COLONNES_DEFAUT.join(',') ? null : l;
  }

  function ajouterAuDictionnaire(etat, nom, lesMuscles, cols) {
    var l = dictionnairePerso(etat);
    var s = slug(nom);
    if (!s) return null;
    var part = colonnesSiParticulieres(cols);
    /* SA FICHE A LUI, et par son nom PRINCIPAL. Une ecriture ajoutee a une fiche
       repondait ici : on renommait la fiche entiere, ou on ecrivait des muscles
       dans un complement que personne ne lit. */
    var deja = l.filter(function (f) { return f && !f.complete && slug(f.nom) === s; })[0];
    if (!deja) l.forEach(function (f) {
      if (f && Array.isArray(f.aussi)) f.aussi = f.aussi.filter(function (n) { return slug(n) !== s; });
    });
    /* Un complement qui n'ajoute plus rien ne sert a rien. */
    if (!deja) for (var k = l.length - 1; k >= 0; k--) if (l[k] && l[k].complete && !(l[k].aussi || []).length) l.splice(k, 1);
    if (deja) {
      deja.nom = nom;
      deja.muscles = muscles({ muscles: lesMuscles });
      if (part) deja.colonnes = part; else delete deja.colonnes;
      return deja;
    }
    var f = { id: uid('dic'), nom: nom, aussi: [],
              muscles: muscles({ muscles: lesMuscles }),
              creeLe: aujourdHui(), aMoi: true };
    if (part) f.colonnes = part;
    l.push(f);
    return f;
  }

  /* AJOUTER UNE ECRITURE — le manque 1, et il valait pour les deux cas.

     `aussi` existait sur chaque fiche a moi et RIEN n'ecrivait jamais
     dedans : le champ restait vide a vie. C'est ce qui bloquait le
     « nouveau geste » que MB demande, puisqu'un geste est une entree de
     `aussi`.

     SUR UNE FICHE LIVREE, on cree un COMPLEMENT plutot que d'y toucher —
     voir `livreeEnrichie`. L'appelant n'a pas a savoir lequel des deux cas
     il est dans : il donne un nom de fiche et une ecriture.

     RIEN N'EST ECRASE : une ecriture deja presente (sur la fiche, ses
     `aussi`, ou un complement) rend `deja` et ne cree pas de doublon. */
  function ajouterEcriture(etat, nomFiche, ecriture) {
    var e = String(ecriture || '').trim();
    var sf = slug(nomFiche), se = slug(e);
    if (!sf || !se) return { ok: false, raison: 'vide' };

    /* LA MEME ECRITURE NE PEUT PAS DESIGNER DEUX MOUVEMENTS. On cherche
       dans TOUT le fonds, pas seulement dans la fiche visee : sinon
       « Spider curl » pourrait etre ajoute sous deux fiches, et la
       recherche en choisirait une au hasard de l'ordre. */
    var porteuse = chercherFiche(fondsDictionnaire(etat), se);
    if (porteuse) {
      return slug(porteuse.nom) === sf
        ? { ok: false, raison: 'deja', fiche: porteuse }
        : { ok: false, raison: 'prise', fiche: porteuse };
    }

    var mienne = chercherFiche(dictionnairePerso(etat).filter(function (f) {
      return f && !f.complete;
    }), sf);
    if (mienne) {
      mienne.aussi = (mienne.aussi || []).concat([e]);
      return { ok: true, ou: 'ma fiche', fiche: mienne };
    }

    var liv = ficheLivree(nomFiche);
    if (!liv) return { ok: false, raison: 'fiche inconnue' };

    var comp = complementsDe(etat, sf)[0];
    if (comp) {
      comp.aussi = (comp.aussi || []).concat([e]);
      return { ok: true, ou: 'complément', fiche: comp };
    }
    comp = { id: uid('dic'), complete: liv.nom, aussi: [e],
             creeLe: aujourdHui(), aMoi: true };
    dictionnairePerso(etat).push(comp);
    return { ok: true, ou: 'complément neuf', fiche: comp };
  }

  /* RETIRER UNE ECRITURE QUE J'AI AJOUTEE — et seulement celles-la.

     Une ecriture LIVREE ne se retire pas par ici : elle reviendrait a la
     version suivante, et l'ecran promettrait une suppression qui ne tient
     pas. Le carnet a deja `ignorer` pour ne plus voir une proposition. */
  function retirerEcriture(etat, ecriture) {
    var se = slug(ecriture);
    if (!se) return false;
    var touche = false;
    dictionnairePerso(etat).forEach(function (f) {
      if (!f || !Array.isArray(f.aussi)) return;
      var avant = f.aussi.length;
      f.aussi = f.aussi.filter(function (a) { return slug(a) !== se; });
      if (f.aussi.length !== avant) touche = true;
    });
    /* UN COMPLEMENT VIDE N'A PLUS DE RAISON D'ETRE : il ne porte pas de nom
       a lui, donc il ne designe plus rien. Une fiche A MOI, elle, reste —
       elle a un nom et des muscles. */
    var l = dictionnairePerso(etat);
    for (var i = l.length - 1; i >= 0; i--) {
      if (l[i] && l[i].complete && !(l[i].aussi || []).length) l.splice(i, 1);
    }
    return touche;
  }

  /* LES GESTES D'UNE FICHE — les livres ET les miens.

     L'etage 2 lisait `A.gestes.gestesDe(fiche)`, une table LIVREE qui ne
     connait pas l'etat : une ecriture ajoutee par MB etait cherchable mais
     n'apparaissait PAS comme geste. C'etait le coeur du chantier 7, et le
     chantier lui-meme se trompait en disant « un geste est une entree de
     `aussi` » — ca l'etait avant la 1.70.0, plus depuis.

     UN GESTE A MOI PORTE `deMoi` ET AUCUNE EXPLICATION. C'est la reponse a
     la question laissee ouverte : « un geste cree sans explication ne doit
     pas se presenter comme les quatorze qui en ont une ». L'ecran le dit au
     lieu d'afficher un vide qui passerait pour un oubli du carnet.

     ON NE RECLAME PAS D'EXPLICATION A MB : les 38 livrees citent toutes une
     federation ou une etude. Lui demander un texte libre produirait un
     champ a moitie rempli qui ressemblerait a une explication sans en etre
     une.

     `A.gestes` PEUT ETRE ABSENT — le banc de modele ne charge pas
     `js/gestes.js`. La fonction rend alors les miens seuls, ce qui est
     exactement ce qu'il peut mesurer, et c'est dit ici plutot que suppose. */
  function gestesDuNom(nomFiche, etat) {
    var livres = (A.gestes && A.gestes.gestesDe) ? A.gestes.gestesDe(nomFiche) : [];
    var sortie = livres.slice();
    var vus = {};
    sortie.forEach(function (g) { vus[slug(g.nom)] = 1; });
    vus[slug(nomFiche)] = 1;

    /* MES ECRITURES VIENNENT DE DEUX ENDROITS, et c'est la meme chose vue
       de deux cotes : le `aussi` de MA fiche, ou celui d'un complement qui
       nomme une fiche livree. */
    var sf = slug(nomFiche);
    dictionnairePerso(etat).forEach(function (f) {
      if (!f) return;
      var vise = f.complete ? slug(f.complete) : slug(f.nom);
      if (vise !== sf) return;
      (f.aussi || []).forEach(function (a) {
        if (!a || vus[slug(a)]) return;
        vus[slug(a)] = 1;
        sortie.push({ nom: a, deMoi: true });
      });
    });
    return sortie;
  }

  function supprimerDuDictionnaire(etat, id) {
    var l = dictionnairePerso(etat);
    for (var i = 0; i < l.length; i++) {
      if (l[i].id === id) { l.splice(i, 1); return true; }
    }
    return false;
  }

  /* LES HOMONYMES — « le carnet demande » (MB, 28/10).

     Un conflit nait quand une version livre une fiche portant le nom d'une
     fiche que MB avait ecrite. Le carnet ne tranche pas : il rend les
     deux, avec leurs muscles, pour que MB voie ce qu'il garde et ce qu'il
     perd. En attendant, c'est la sienne qui joue — voir
     `ficheDictionnaire`.

     `arbitre` eteint le conflit sans rien supprimer : MB a dit « je garde
     la mienne », et on ne le lui redemande pas a chaque ouverture. */
  function conflitsDictionnaire(etat) {
    var out = [];
    dictionnairePerso(etat).forEach(function (f) {
      if (f.arbitre) return;
      var liv = ficheLivree(f.nom);
      if (liv) out.push({ perso: f, livree: liv });
    });
    return out;
  }

  /* `garde` vaut 'moi' ou 'livree'. Rien d'autre n'est accepte : un
     troisieme cas silencieux serait un arbitrage que personne n'a demande. */
  function trancherConflit(etat, id, garde) {
    var l = dictionnairePerso(etat);
    for (var i = 0; i < l.length; i++) {
      if (l[i].id !== id) continue;
      if (garde === 'livree') { l.splice(i, 1); return 'livree'; }
      if (garde === 'moi') { l[i].arbitre = true; return 'moi'; }
      return null;
    }
    return null;
  }

  function entreeDuDictionnaire(nom) {
    for (var i = 0; i < DICTIONNAIRE.length; i++) {
      if (DICTIONNAIRE[i].nom === nom) return DICTIONNAIRE[i];
    }
    return null;
  }

  /* Les TYPES qu'un nom d'outil fait reconnaitre. C'est le SEUL endroit
     qui decide ce qui touche quoi : la meme boucle vivait en deux
     exemplaires jusqu'au 27/10, et deux copies d'une regle finissent par
     diverger.

     ET « RECONNU » N'EST PAS « PROPOSE DES MUSCLES ». La ceinture de judo
     l'a rendu visible le 27/10 : elle est reconnue et ne propose rien,
     parce qu'une sangle change ce qu'on tient, pas ce qui travaille. Un
     controle de la planche confondait les deux et l'aurait declaree
     introuvable. */
  function typesDeLOutil(nomOutil) {
    var s = slug(nomOutil), l = [];
    if (!s) return l;
    OUTILS_CONNUS.forEach(function (k) {
      var touche = k.mots.some(function (mot) {
        return new RegExp(motifDuMot(mot)).test(s);
      });
      if (touche) l.push(k);
    });
    return l;
  }

  /* OU CHAQUE TYPE SE MONTE — demande de MB du 26/10, ecrite dans la
     revue depuis et livree le 27/10 : « beaucoup d'equipement ne peuvent
     s'ajouter qu'a la poulie, les fat grips peuvent s'ajouter sur de la
     barre, des dumbbells et autres poignees, mais pas sur tout ».

     LE CARNET NE REFUSE RIEN. Il DIT, et c'est tout : interdire une
     combinaison ferait de ce tableau un juge, alors qu'il n'est qu'un
     releve. Celui qui a trouve un montage que je ne connais pas a raison
     contre moi.

     Table a part pour garder `OUTILS_CONNUS` lisible ; la cle est le
     PREMIER mot du type, et un controle du banc exige que les deux listes
     se correspondent EXACTEMENT — une table a cote qui derive en silence,
     c'est le piege n 5.

     `pasSur` est a `null` quand rien n'est connu, et le carnet se tait
     alors : treize des dix-sept sont dans ce cas. Ecrire « rien de connu »
     a l'ecran serait du bruit, et l'inventer serait pire. */
  var MONTAGE = {
    'fat grip': { nom: 'Prise épaisse',
      monte: 'Barre, haltères, poignée de poulie, barre de traction — '
           + 'partout où la main entoure un cylindre.',
      pasSur: 'Une sangle : il n’y a rien à grossir. Un gripper non plus — '
            + 'sa poignée est sa mesure.' },
    /* LE CADRE, et ce qu'il recoit. Source : https://titangrip.de/multi-tool
       — « Hast du schon einen Rahmen? » puis « Wahle deine Aufsatze! ».
       Il n'a pas de muscles a lui : c'est l'accessoire monte qui decide,
       et ses reglages portent tout. */
    'multi tool': { nom: 'Multi-Tool (cadre à accessoires)',
      monte: 'Poulie ou sangle, avec un accessoire monté dessus — cylindre, '
           + 'cône, excentrique, toproll counter.',
      pasSur: 'Rien, tant qu’aucun accessoire n’est monté : le cadre seul '
            + 'ne travaille aucun muscle.' },
    /* CINQ TROUS, la ou le Multi-Tool en a trois. Source :
       https://www.goldengrip.com/products/armwrestling-buddies-pick-and-choose/
       « 5 holes in the frame to allow you to focus on different fingers ». */
    'armwrestling buddies': { nom: 'Armwrestling Buddies (cadre à accessoires)',
      monte: 'Poulie ou sangle, avec un accessoire vissé dessus. Cinq trous '
           + 'dans le cadre changent le doigt sollicité — le fabricant ne '
           + 'dit pas lequel charge lequel.',
      pasSur: 'Rien, tant qu’aucun accessoire n’est vissé : le cadre seul ne '
            + 'travaille aucun muscle.' },
    'pronator': { nom: 'Poignée de pronation', monte: 'Poulie, sangle, ou chargée à la plaque.', pasSur: null },
    'riser': { nom: 'Riser', monte: 'Poulie ou sangle.', pasSur: null },
    'cup': { nom: 'Poignée de cup', monte: 'Poulie ou sangle.', pasSur: null },
    'toproll': { nom: 'Poignée de toproll', monte: 'Poulie ou table.', pasSur: null },
    'hook': { nom: 'Poignée de hook', monte: 'Poulie, sangle ou table.', pasSur: null },
    'pinch': { nom: 'Bloc de pince',
      monte: 'Se soulève, ou se charge à la plaque.',
      pasSur: 'Une barre : on ne pince pas ce qu’on entoure.' },
    'multispinner': { nom: 'Multispinner', monte: 'Poulie ou sangle.', pasSur: null },
    'wrist roller': { nom: 'Rouleau de poignet', monte: 'Se suspend, ou se monte sur un rack.', pasSur: null },
    'iron wrist': { nom: 'Poignée à rotation libre', monte: 'Poulie, sangle, ou chargée sur un loading pin.', pasSur: null },
    'wrist wrench': { nom: 'Clé de poignet', monte: 'Poulie, ou chargée à la plaque au bout du levier.', pasSur: null },
    'cone': { nom: 'Poignée conique', monte: 'Poulie ou sangle.', pasSur: null },
    'eccentric': { nom: 'Poignée excentrée', monte: 'Poulie ou sangle.', pasSur: null },
    'slippery': { nom: 'Poignée glissante', monte: 'Poulie, sangle, ou passée sur une barre.', pasSur: null },
    'ceinture de judo': { nom: 'Ceinture de judo / sangle',
      monte: 'Surtout la poulie ; aussi autour d’une barre ou d’un montant.',
      pasSur: 'Pas de prise épaisse par-dessus : il n’y a rien à épaissir.' },
    'corde': { nom: 'Corde (deux boules au bout)',
      monte: 'La poulie.',
      pasSur: 'Pas de prise épaisse par-dessus : il n’y a pas de poignée à '
            + 'épaissir.' },
    'thumb': { nom: 'Travail du pouce', monte: 'Sangle au pouce, ou outil tenu à deux.', pasSur: null },
    /* DEUX MONTAGES, parce que les deux fabricants ne vendent pas la même
       chose. Golden Grip : « Use with metal frame (NOT INCLUDED) ».
       Titangrip : « Sowohl einzeln mit Gurt als auch in Kombination mit
       unserem Multi-Tool verwendbar […] am Kabelzug oder freien Gewichten
       über einen Loading Pin ». `pasSur` reste null : aucun des trois ne
       dit sur quoi elle NE se monte pas. */
    'anti toproll': { nom: 'Poignée anti-toproll',
      monte: 'Câble ou loading pin — par une sangle pour celles qui en ont '
           + 'une, vissée dans un cadre pour les autres (Golden Grip vend '
           + 'le cadre à part).',
      pasSur: null }
  };

  /* Ce qu'on sait du montage d'un nom d'outil — un enregistrement par type
     reconnu, parce qu'un outil qui porte deux mots connus se monte des deux
     facons. */
  /* Le nom lisible d'un type, pour l'ecran. La cle sert au code ; elle ne
     se montre pas a qui ouvre son equipement. */
  function nomDuType(cle) {
    var m = MONTAGE[cle];
    return m && m.nom ? m.nom : cle;
  }

  function montageDeLOutil(nomOutil) {
    var l = [];
    typesDeLOutil(nomOutil).forEach(function (k) {
      var m = MONTAGE[k.mots[0]];
      if (m) l.push({ type: k.mots[0], monte: m.monte, pasSur: m.pasSur || null });
    });
    return l;
  }

  /* LES MOTS qui ont fait reconnaitre ce nom. `typesDeLOutil` dit QUELS
     types ; celle-ci dit POURQUOI, et c'est ce qu'on montre a l'utilisateur.
     « Reconnu : iron wrist » lui APPREND ce que le carnet a lu dans son
     nom, au lieu de lui demander de croire — et quand il renomme son outil
     et que la ligne s'eteint, il voit tout de suite ce qu'il a perdu.

     L'ordre est celui des types, puis celui des mots du type : stable d'un
     affichage a l'autre, ce qui evite qu'une meme fiche se lise differemment
     deux fois de suite. */
  function motsReconnus(nomOutil) {
    var s = slug(nomOutil), vus = {}, l = [];
    if (!s) return l;
    typesDeLOutil(nomOutil).forEach(function (k) {
      /* UN SEUL MOT PAR TYPE, et le PLUS LONG. « Golden Grip Wrist
         Wrench » touche « wrist wrench » ET « wrench » : les montrer tous
         les deux n'apprend rien et se lit comme deux reconnaissances. On
         garde le plus precis — celui qui dit le mieux ce qu'on tient. */
      var choisi = '';
      k.mots.forEach(function (mot) {
        if (!new RegExp(motifDuMot(mot)).test(s)) return;
        if (mot.length > choisi.length) choisi = mot;
      });
      if (!choisi || vus[choisi]) return;
      vus[choisi] = 1;
      l.push(choisi);
    });
    return l;
  }

  function musclesDeLOutil(outils) {
    var ids = [];
    (outils || []).forEach(function (o) {
      typesDeLOutil(o).forEach(function (k) {
        (k.muscles || []).forEach(function (id) { ids.push(id); });
        (k.entrees || []).forEach(function (nom) {
          var d = entreeDuDictionnaire(nom);
          /* Une entree renommee casserait la table en silence : le banc le
             dit, par un controle qui exige que chaque nom cite existe. */
          if (d) (d.muscles || []).forEach(function (id) { ids.push(id); });
        });
      });
    });
    return muscles({ muscles: ids });
  }

  function musclesProposes(forces, prise, nom, musclesReglage, outils) {
    var vus = {}, l = [], sources = {};

    /* Le réglage d'abord, à égalité avec le nom : c'est l'utilisateur qui a
       écrit ce que SON matériel sollicite, une fois, au catalogue. */
    (musclesReglage || []).forEach(function (m) {
      if (!muscle(m)) return;
      vus[m] = 1; sources.reglage = true;
    });

    /* Le nom d'abord : c'est ce que l'utilisateur a ECRIT lui-meme, donc la
       source la moins contestable des trois. */
    musclesDuNom(nom).forEach(function (m) { vus[m] = 1; sources.nom = true; });
    /* L'OUTIL, cinquieme source — voir OUTILS_CONNUS. */
    musclesDeLOutil(outils).forEach(function (m) {
      if (!muscle(m)) return;
      vus[m] = 1; sources.outil = true;
    });
    /* Une prise fermee fait travailler les flechisseurs des doigts. C'est la
       definition de serrer, pas une interpretation. */
    /* UNE PRISE OUVERTE SERRE QUAND MEME. Les doigts tiennent sans le
       pouce, et ce sont eux qui font la force : « two extrinsic muscles
       that are indispensable to grip strength performance, namely the
       flexor digitorum profundus and flexor digitorum superficialis »
       (Stronger by Science, revue sur la force de prehension).

       CE QUI N'EST PAS PROPOSE, ET POURQUOI : aucun muscle du pouce. Ce
       n'est pas une mesure — AUCUNE etude ne compare la prise sans pouce a
       la prise pleine en EMG, je l'ai cherche — c'est la DEFINITION du
       geste : le pouce n'est pas sur la barre, donc ses muscles ne tiennent
       rien. Un raisonnement, et il est ecrit comme tel. */
    if (priseValide(prise) === 'ouverte') {
      vus.flechisseurs_doigts = 1;
      sources.anatomie = true;
    }
    if (priseValide(prise) === 'fermee') {
      /* Les EXTRINSEQUES font la force d'une prise de force ; les intrinseques
         assistent. Le thenar, lui, est employe dans toutes les formes de prise
         de force — c'est mesure (JBJS 1970, 115 sujets), pas deduit.

         Ce qui N'EST PAS propose ici l'est pour la meme raison : les
         lombricaux sont explicitement donnes comme non employes dans une
         prise de force, et l'hypothenar n'est pas documente. On ne comble pas
         un trou de la source avec une intuition. */
      ['flechisseurs_doigts', 'long_flechisseur_pouce', 'court_flechisseur_pouce',
       'court_abducteur_pouce', 'opposant_pouce', 'adducteur_pouce'
      ].forEach(function (m) { vus[m] = 1; });
      sources.anatomie = true;
    }
    (forces || []).forEach(function (f) {
      var p = MUSCLES_PAR_MOUVEMENT[f];
      if (!p) return;
      sources[p.source] = true;
      p.muscles.forEach(function (m) { if (!vus[m]) { vus[m] = 1; l.push(m); } });
    });
    var ordonne = [];
    MUSCLES.forEach(function (m) { if (vus[m.id]) ordonne.push(m.id); });
    var nb = (sources.nom ? 1 : 0) + (sources.anatomie ? 1 : 0)
           + (sources.a_verifier ? 1 : 0) + (sources.terrain ? 1 : 0)
           + (sources.reglage ? 1 : 0) + (sources.outil ? 1 : 0);
    var source = nb > 1 ? 'mixte'
               : (sources.outil ? 'outil'
               : (sources.reglage ? 'reglage'
               : (sources.nom ? 'nom'
               : (sources.anatomie ? 'anatomie'
               : (sources.a_verifier ? 'a_verifier'
               : (sources.terrain ? 'terrain' : null))))));
    return { muscles: ordonne, source: source };
  }

  var ZONES = [
    { id: 'coude_medial',  nom: 'Coude médial' },
    { id: 'coude_lateral', nom: 'Coude latéral' },
    { id: 'poignet',       nom: 'Poignet' },
    { id: 'avant_bras',    nom: 'Avant-bras' },
    { id: 'epaule',        nom: 'Épaule' },
    /* TROIS DE PLUS le 27/12 (1.98.0) : ni le tendon du biceps, ni le bras (la ou
       il casse), ni les doigts ne pouvaient se noter. Sources : CHANTIERS §10. */
    { id: 'pli_coude',     nom: 'Pli du coude' },
    { id: 'bras',          nom: 'Bras' },
    { id: 'main_doigts',   nom: 'Main et doigts' },
    { id: 'aucune',        nom: 'Aucune' }
  ];

  /* LE PRESS ENTRE le 2026-10-28, a la demande de MB. Il manquait, et
     l'ecran de suivi le DISAIT plutot que de faire comme si : « Le press
     n'est pas propose ici. Si tu presses, c'est une entree a ajouter ».

     ORDRE : les trois styles d'abord, « Mixte » en dernier — c'est le
     fourre-tout, et un fourre-tout ne se lit pas comme un style.

     RIEN N'EST PERDU DU PASSE : un sparring deja note porte son id, et les
     trois anciens ne bougent pas. */
  var STYLES = [
    { id: 'hook',    nom: 'Hook' },
    { id: 'toproll', nom: 'Toproll' },
    { id: 'press',   nom: 'Press' },
    { id: 'mixte',   nom: 'Mixte' }
  ];

  /* ---------- LES STYLES DE BRAS DE FER ----------

     Table montree a MB le 2026-10-28 et validee. Elle sort ENTIEREMENT du
     glossaire de la federation de Toronto, deja citee par le catalogue pour
     le hook — pas d'une source neuve choisie pour l'occasion.

     Les six mouvements du carnet y sont definis mot pour mot :
       supination « turns your palm up and toward you »
       pronation  « turns your palm down and away »
       posting / riser « keeping your knuckles and wrist above your
                         opponent's and pressing upward »
       back pressure « pulling your hand back toward your own shoulder »
       side pressure « driving across toward the pin pad »

     LE HOOK GARDE LA DECISION DE MB DU 23/10 : supination, contre l'article
     de 2026 qui le decrit en pronation. Voir la note de `hook-poulie`.

     TROIS DES SIX MOUVEMENTS RESTENT 'terrain' — rising, back et side
     pressure viennent d'une seule etude EMG et portent deja « restent a
     verifier » dans MUSCLES_PAR_MOUVEMENT. Toute lecture de style en
     herite, et l'ecran le dit.

     ---- LES TROIS STYLES, SOURCES MOUVEMENT PAR MOUVEMENT ----

     MB, 28/10 : « il me faut des infos claires, sourcées et vérifiées pour
     les trois style, il faut que le suivi sur l'application soit d'une
     exactitude effrayante ». Et, le même jour : « il me semblait que la
     back pressure jouait dans le toproll ».

     IL A RAISON, ET J'AI EU TORT. J'avais retiré la back pressure du
     toproll en appliquant une règle de mon cru — « on retient ce que la
     source NOMME » — alors que je n'avais consulté QU'UNE source. Voice of
     Armwrestling, que ce fichier cite déjà pour les muscles de ces trois
     mouvements, l'attribue explicitement au toproll :

       « Back pressure — Pulling your opponent's hand towards your body.
         IT MAKES THE TOPROLL WORK and is your best defence. »

     Une règle inventée pour rendre un style lisible n'est pas une source.

     ET LA SOURCE DIT PLUS FORT QUE MES TROIS VERSIONS. Coach Ray, Voice of
     Armwrestling, « Press and Side Pressure » :

       « TOPROLL AND HOOK DECIDE WHO CONTROLS THE HAND. THE PRESS AND SIDE
         PRESSURE DECIDE WHO FINISHES. Both move your opponent's hand toward
         the pin pad, but they use your body differently. »
       « Side pressure […] IT FINISHES MOST HOOK MATCHES AND MANY TOPROLL
         MATCHES. »
       « In a press you bring your shoulder over your hand and push down
         with your triceps and body weight. »

     DONC : aucun des six mouvements ne désigne le press, et ce n'est PAS un
     trou dans la table — c'est que le press n'est pas sur le même axe. Mes
     trois versions du jour essayaient toutes de le lire sur l'axe du
     contrôle de la main ; c'était l'erreur commune aux trois.

     ET LA SIDE PRESSURE N'EST PAS UN MOUVEMENT DE HOOK : elle termine les
     matchs de hook ET « many toproll matches ». Elle n'appartient donc à
     aucun style — c'est une FINITION, et le carnet la compte à part.

     LA TABLE, LIGNE PAR LIGNE, AVEC SA SOURCE :
       pronation     -> toproll  VOA « Keeping pronation stops your hand
                                 from being opened » ; TAWF « central to
                                 the toproll »
       rising        -> toproll  VOA « THE BASE OF THE TOPROLL »
       back pressure -> toproll  VOA « IT MAKES THE TOPROLL WORK »
       supination    -> hook     VOA « USED TO HOLD A DEEP HOOK »
       cupping       -> hook     TAWF « the heart of the hook » ; VOA
                                 « curling your wrist in towards you »
       side pressure -> AUCUN    VOA « finishes most hook matches and many
                                 toproll matches » — une finition
       press         -> AUCUN mouvement, et la source dit POURQUOI

     TORONTO NOMME AUSSI LA BACK PRESSURE POUR LE HOOK (« From there you
     apply back pressure and bodyweight »). On ne la lui donne PAS : la
     back pressure serait alors partagée, donc plus attribuable, et le hook
     garde ses deux mouvements propres. C'est un choix, il est dit ici, et
     c'est le seul endroit de cette table où deux sources ne se recouvrent
     pas. */
  var LIEN_TAWF = 'https://www.tawf.ca/league/learn/arm-wrestling-techniques';
  /* LA SECONDE SOURCE, et celle qui a corrige la premiere. Voice of
     Armwrestling est deja citee dans MUSCLES_PAR_MOUVEMENT pour les muscles
     du rising et des deux pressions ; c'est sa page « Press and Side
     Pressure » qui dit l'axe du press, et le carnet la lie a l'ecran. */
  var LIEN_VOA_PRESS = 'https://voaarmwrestling.com/blogs/training/'
                     + 'press-and-side-pressure-exercises';

  /* CE QUI A ÉTÉ RETIRÉ ICI LE 28/10, pour qu'on ne le rajoute pas.

     Les styles portaient `appuie` (ce que Toronto nomme comme muscles),
     `faute` (ce qu'elle écrit quand elle n'en nomme aucun), `citation` (une
     phrase d'armwrestler) et `lien`. Les quatre s'affichaient dans « Ton
     style », et MB a tranché : « trop de blabla […] il y a surcharge
     d'info », « enlève le "Sur quoi chaque style s'appuie" », « oublie les
     citations d'armwrestler célèbres ».

     IL A RAISON, ET C'EST MESURÉ : sur le texte rendu dans le bac à sable,
     le bloc pesait 1 650 caractères, il en pèse 289 — 82 % de moins, et
     aucun CHIFFRE n'a disparu. Il était à 399 après ce retrait seul ; la
     relecture des pressions a enlevé les 110 restants SANS qu'on touche
     à l'écran, puisque les deux lignes qui partent dérivent de la table.

     LES QUATRE AJOUTS SONT ENTRÉS LE MÊME JOUR, chacun défendable seul, et
     je n'ai jamais compté ce que le bloc pesait en entier.

     `dit` RESTE, parce que la remarque « Ton accent » le cite. */
  var STYLES_AW = [
    /* LA BACK PRESSURE REVIENT ICI le 28/10, et c'est MB qui l'a vu :
       « il me semblait que la back pressure jouait dans le toproll ». VOA
       l'ecrit — « IT MAKES THE TOPROLL WORK ». */
    { id: 'toproll', nom: 'Toproll',
      forces: ['pronation', 'rising', 'back_pressure'],
      dit: 'you pronate and slide your grip up toward your opponent’s '
         + 'fingertips […] then you open their hand and wrist and « roll » '
         + 'the pressure back toward yourself and down',
      lien: LIEN_TAWF },
    /* DEUX MOUVEMENTS, ET ILS LUI SONT PROPRES. La side pressure n'y est
       plus : VOA la dit finition de « most hook matches AND MANY TOPROLL
       MATCHES », donc elle ne designe pas le hook. */
    { id: 'hook', nom: 'Hook',
      forces: ['supination', 'cupping'],
      dit: 'You supinate — turning your hand inward toward yourself — and '
         + 'curl your wrist […] drive it down on the inside',
      lien: LIEN_TAWF },
    /* AUCUN MOUVEMENT, ET CE N'EST PAS UN TROU. VOA : « Toproll and hook
       decide who CONTROLS THE HAND. The press and side pressure decide who
       FINISHES. » Le press n'est pas sur l'axe des six mouvements ; lui en
       attribuer un serait inventer, et c'est ce que j'ai fait trois fois
       aujourd'hui. L'ecran le dit NON LISIBLE avec cette raison. */
    { id: 'press', nom: 'Press',
      forces: [],
      dit: 'you drive your weight and shoulder forward and over the top to '
         + 'push their hand down toward the pad',
      lien: LIEN_TAWF }
  ];

  function styleAW(id) {
    for (var i = 0; i < STYLES_AW.length; i++) {
      if (STYLES_AW[i].id === id) return STYLES_AW[i];
    }
    return null;
  }

  /* Combien de styles portent chaque mouvement. UN mouvement porte par un
     seul style est ATTRIBUABLE ; porte par deux, il ne dit pas lequel.

     C'est DERIVE et non ecrit en dur : le jour ou le press gagne un
     mouvement a lui, la side pressure redevient attribuable au hook sans
     qu'on touche au comptage. */
  function stylesParForce() {
    var c = {};
    STYLES_AW.forEach(function (st) {
      st.forces.forEach(function (f) { c[f] = (c[f] || 0) + 1; });
    });
    return c;
  }

  /* QUELS STYLES LE CARNET PEUT-IL LIRE a partir des exercices ?

     Un style n'est lisible que s'il porte au moins un mouvement QUE LUI
     porte.

     LE TOPROLL ET LE HOOK LE SONT ; LE PRESS NE L'EST PAS, et depuis le
     28/10 on sait POURQUOI, source a l'appui. VOA : « Toproll and hook
     decide who CONTROLS THE HAND. The press and side pressure decide who
     FINISHES. » Le press n'est pas sur l'axe des six mouvements — il ne
     porte donc aucun mouvement propre, et aucun partage : il ne porte rien.

     J'AI ESSAYE TROIS FOIS DE LE RENDRE LISIBLE DANS LA MEME JOURNEE, et
     les trois fois en lui attribuant un mouvement de l'axe du controle de
     la main. C'etait l'erreur commune aux trois. L'ecran le dit non
     lisible, avec la raison, et ne l'affiche pas a zero : « 0 serie » se
     lirait « tu ne presses jamais », ce qui ne se deduit pas de la table. */
  function stylesLisibles() {
    var par = stylesParForce(), lisibles = [], aveugles = [];
    STYLES_AW.forEach(function (st) {
      var propre = st.forces.filter(function (f) { return par[f] === 1; });
      (propre.length ? lisibles : aveugles).push({ style: st, propres: propre });
    });
    return { lisibles: lisibles, aveugles: aveugles };
  }

  var compteur = 0;
  function uid(p) {
    compteur += 1;
    return (p || 'i') + '_' + Date.now().toString(36) + '_' + compteur.toString(36)
         + Math.random().toString(36).slice(2, 6);
  }

  /* Identité d'un exercice : c'est le slug qui fait « c'est le même »,
     d'un programme à l'autre et d'une séance à l'autre. */
  function slug(nom) {
    return String(nom == null ? '' : nom)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  /* "17,5" -> 17.5 ; "N3", "", "rouge" -> null. Jamais 0 par défaut. */
  function nombre(txt) {
    if (txt == null) return null;
    var s = String(txt).trim().replace(',', '.');
    if (s === '') return null;
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  /* Une duree de serie, en secondes. Deux ecritures, parce que les deux se
     tapent naturellement : "45" pour trois quarts de minute, "1:30" quand la
     tenue depasse la minute et qu'on la compte en minutes. Tout le reste rend
     null, comme nombre() : une tenue non chiffree n'est pas zero seconde.

     "90" reste 90 secondes et non 1 min 30 : ce qui est tape est ce qui est lu. */
  function secondes(txt) {
    if (txt == null) return null;
    var s = String(txt).trim().replace(',', '.');
    if (s === '') return null;
    var m = s.match(/^(\d+):([0-5]\d)$/);
    if (m) return (+m[1]) * 60 + (+m[2]);
    if (!/^\d+(\.\d+)?$/.test(s)) return null;
    var n = parseFloat(s);
    return isFinite(n) && n >= 0 ? n : null;
  }

  /* Au-dela de la minute, les secondes seules ne se lisent plus d'un coup
     d'oeil : 1 850 s ne dit rien, 30:50 se compare. */
  function texteDuree(sec) {
    if (sec == null) return '';
    var s = Math.round(sec);
    if (s < 60) return s + ' s';
    var mn = Math.floor(s / 60), r = s % 60;
    return mn + ':' + (r < 10 ? '0' : '') + r;
  }

  function fmt(n, dec) {
    if (n == null) return '—';
    var x = Math.round(n * (dec ? 10 : 1)) / (dec ? 10 : 1);
    var p = String(x).split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return p.join(',');
  }

  function typeCharge(id) {
    for (var i = 0; i < TYPES_CHARGE.length; i++) if (TYPES_CHARGE[i].id === id) return TYPES_CHARGE[i];
    if (id === 'niveau') return TYPE_NIVEAU;
    return TYPES_CHARGE[0];
  }
  function nomZone(id) {
    for (var i = 0; i < ZONES.length; i++) if (ZONES[i].id === id) return ZONES[i].nom;
    return id;
  }
  function nomStructure(id) {
    for (var i = 0; i < STRUCTURES.length; i++) if (STRUCTURES[i].id === id) return STRUCTURES[i].nom;
    return id;
  }

  /* ---------- douleurs : zone ET intensite ----------
     Une tendinopathie ne se suit pas en oui/non : ce qui compte est si elle
     monte ou descend. On stocke donc { zone, intensite 0-10 | null }.

     Les carnets d'avant stockaient une simple chaine. normaliserDouleurs()
     accepte les deux formes : une sauvegarde ancienne se relit sans perte,
     avec une intensite inconnue (null) plutot qu'inventee. */

  function normaliserDouleurs(liste) {
    if (!Array.isArray(liste)) return [];
    var sortie = [];
    liste.forEach(function (d) {
      if (typeof d === 'string') { sortie.push({ zone: d, intensite: null, cote: null }); return; }
      if (d && typeof d === 'object' && typeof d.zone === 'string') {
        var i = d.intensite;
        i = (typeof i === 'number' && isFinite(i)) ? Math.min(10, Math.max(0, Math.round(i))) : null;
        /* « Aucune » ne porte ni intensite ni cote : il n'y a pas de douleur
           a situer. */
        var c = d.zone === 'aucune' ? null : coteValide(d.cote);
        sortie.push({ zone: d.zone, intensite: i, cote: c });
      }
    });
    return sortie;
  }

  function zonesDe(douleurs) {
    return normaliserDouleurs(douleurs).map(function (d) { return d.zone; });
  }

  /* Les zones reellement douloureuses : « aucune » est une reponse, pas une zone. */
  function zonesVives(douleurs) {
    return normaliserDouleurs(douleurs).filter(function (d) { return d.zone !== 'aucune'; });
  }

  function intensiteDe(douleurs, zone) {
    var l = normaliserDouleurs(douleurs);
    for (var i = 0; i < l.length; i++) if (l[i].zone === zone) return l[i].intensite;
    return null;
  }

  function texteDouleur(d) {
    return nomZone(d.zone)
         + (d.cote ? ' ' + courtCote(d.cote) : '')
         + (d.intensite == null ? '' : ' ' + d.intensite + '/10');
  }
  function nomForce(id) {
    for (var i = 0; i < FORCES.length; i++) if (FORCES[i].id === id) return FORCES[i].nom;
    return id;
  }
  function nomStyle(id) {
    for (var i = 0; i < STYLES.length; i++) if (STYLES[i].id === id) return STYLES[i].nom;
    return '';
  }

  /* ---------- dates ---------- */

  function aujourdHui() {
    var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }
  /* LE JOUR A-T-IL CHANGE DEPUIS QUE L'ECRAN A ETE DESSINE ?

     MB, 28/10 : « j'ai l'impression de l'avoir fait hier, et pourtant
     aujourd'hui je n'ai pas la possibilité de la faire, elle semble déjà
     validée ». Une PWA n'est pas rechargée, elle est REPRISE : l'écran du
     lendemain est celui de la veille.

     ELLE VIT ICI ET NON DANS L'ECOUTEUR parce que l'écouteur n'est pas
     mesurable : le banc d'interface monte store, model, ui, panneau et les
     vues — pas `app.js`. Une décision enfermée dans la coque échappait aux
     deux bancs.

     SANS JOUR RENDU, ON NE REDESSINE PAS : rien n'a encore été dessiné, et
     rendre `true` ferait redessiner au tout premier retour au premier
     plan, pour rien. */
  function jourAChange(jourRendu) {
    return !!jourRendu && jourRendu !== aujourdHui();
  }

  function dateObjet(iso) {
    var p = String(iso || '').split('-');
    return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1);
  }
  function jourSemaine(iso) {
    return ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][dateObjet(iso).getDay()];
  }
  function dateCourte(iso) {
    var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    var d = dateObjet(iso);
    return d.getDate() + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function joursEntre(isoA, isoB) {
    var a = dateObjet(isoA).getTime(), b = dateObjet(isoB).getTime();
    return Math.round((b - a) / 86400000);
  }
  function joursDepuis(iso) { return joursEntre(iso, aujourdHui()); }

  /* Horodatage d'usage des catalogues, a la milliseconde.

     Il valait la DATE seule, et c'etait un defaut : tous les outils ajoutes le
     meme jour se valaient, le tri stable gardait alors l'ordre d'insertion, et
     le dernier ajoute — celui qu'on vient de taper — tombait hors des huit
     suggestions affichees. Avec neuf outils en catalogue, un outil neuf
     n'apparaissait donc JAMAIS a l'ouverture de la liste.

     Une date ancienne ('2026-10-21') reste comparable : elle se classe avant
     tout horodatage du meme jour, ce qui est exactement ce qu'on veut.

     Il est STRICTEMENT croissant, et pas seulement lu a l'horloge : huit outils
     poses coup sur coup tombent dans la meme milliseconde, et seraient de
     nouveau a egalite. Le banc l'a
     fait tomber avant qu'on le croie. Le decalage introduit se compte en
     millisecondes, et `vuLe` ne sert qu'a classer. */
  var dernierVu = '';

  function maintenant() {
    var t = new Date().toISOString();
    if (t <= dernierVu) t = new Date(new Date(dernierVu).getTime() + 1).toISOString();
    dernierVu = t;
    return t;
  }

  /* ---------- catalogue implicite ---------- */

  function trouverCatalogue(etat, s) {
    for (var i = 0; i < etat.exercices.length; i++) if (etat.exercices[i].slug === s) return etat.exercices[i];
    return null;
  }

  /* ---------- RENOMMER UN EXERCICE (1.99.0) ----------

     LE NOM EST L'IDENTITE : PRECEDENT, records et historique se cherchent par lui.
     Corriger une faute dans la fiche repartait donc de zero, sans un mot, et le
     programme ne se retrouvait plus. On demande maintenant si c'est le MEME
     exercice, et on le renomme partout. */
  function partoutOuVitUnExercice(etat, f) {
    (etat.seances || []).forEach(function (s) { (s && s.exercices || []).forEach(function (x) { f(x, 'seance', s); }); });
    (etat.programmes || []).forEach(function (p) { (p && p.exercices || []).forEach(function (x) { f(x, 'programme', p); }); });
    (etat.routinesRecup || []).concat(etat.routineRecup || []).forEach(function (r) {
      (r && r.exercices || []).forEach(function (x) { f(x, 'recup', r); });
    });
  }
  function usagesExercice(etat, nom, sauf) {
    var s = slug(nom), vus = { seance: [], programme: [], recup: [] };
    if (s) partoutOuVitUnExercice(etat, function (x, quoi, ou) {
      if (x === sauf || slug(x.nom) !== s || vus[quoi].indexOf(ou.id) >= 0) return;
      if (quoi === 'seance' && !exerciceRempli(x) && !(x.series || []).some(function (y) { return y.faite; })) return;
      vus[quoi].push(ou.id);
    });
    return { seances: vus.seance.length, programmes: vus.programme.length + vus.recup.length };
  }
  function renommerExercice(etat, ancien, neuf) {
    var a = slug(ancien), n = slug(neuf), nb = 0;
    if (!a || !n) return 0;
    partoutOuVitUnExercice(etat, function (x) {
      if (slug(x.nom) !== a) return;
      x.nom = neuf; x.slug = n; nb += 1;
    });
    /* Son entree au catalogue le suit, avec le poids de sa barre. */
    var vieux = trouverCatalogue(etat, a), la = trouverCatalogue(etat, n);
    if (vieux && a !== n) {
      if (la) {
        if (!la.montage && vieux.montage) la.montage = vieux.montage;
        etat.exercices.splice(etat.exercices.indexOf(vieux), 1);
      } else { vieux.nom = neuf; vieux.slug = n; }
    }
    return nb;
  }

  /* Un nom employé entre au catalogue, ou s'y met à jour. Rien n'est pré-rempli. */
  function majCatalogue(etat, exo) {
    var s = slug(exo.nom);
    if (!s) return null;
    var e = trouverCatalogue(etat, s);
    if (!e) {
      e = { id: uid('ex'), nom: exo.nom, slug: s, aw: !!exo.aw,
            typeCharge: exo.typeCharge || 'kg', colonnes: colonnes(exo),
            cote: coteValide(exo.cote), prise: priseValide(exo.prise),
            muscles: muscles(exo),
            forces: (exo.forces || []).slice(),
            structures: (exo.structures || []).slice(),
            outils: (exo.outils || []).slice(), reglages: reglagesDe(exo),
            vuLe: maintenant() };
      etat.exercices.push(e);
    } else {
      e.nom = exo.nom;
      e.aw = !!exo.aw;
      if (exo.typeCharge) e.typeCharge = exo.typeCharge;
      if (exo.colonnes) e.colonnes = colonnes(exo);
      /* Le cote se met a jour, et peut aussi etre EFFACE : repasser un exercice
         a « non renseigne » doit pouvoir se faire. */
      e.cote = coteValide(exo.cote);
      if (exo.muscles) e.muscles = muscles(exo);
      e.prise = priseValide(exo.prise);
      if (exo.forces) e.forces = exo.forces.slice();
      if (exo.structures) e.structures = exo.structures.slice();
      if (exo.outils) e.outils = exo.outils.slice();
      /* Le réglage se retient AVEC le nom de l'exercice, comme les muscles :
         « Pronation Titan Grip » revient avec son mousqueton du bon côté. */
      if (exo.reglages) e.reglages = reglagesDe(exo);
      e.vuLe = maintenant();
    }
    /* LE MATERIEL DE SALLE N'ENTRE PAS DANS L'INVENTAIRE — MB, 10/11.
       Une barre ou un banc se trouve partout ; il n'appartient a
       personne. L'equipement, lui, se possede, et c'est lui qui fait
       « Le mien ». La seance garde les deux dans `exo.outils`. */
    (exo.outils || []).forEach(function (o) {
      if (!estMaterielDeSalle(o)) majCatalogueOutils(etat, o);
    });
    return e;
  }

  /* ---------- catalogue d'outils, implicite lui aussi ----------
     Dumbbell, poulie haute, Titan Grip… : rien n'est livré avec l'app,
     la liste se construit avec ce que je saisis. Un exercice peut en porter
     plusieurs — « Titan Grip sur poulie haute » en est le cas courant. */

  function trouverOutil(etat, s) {
    for (var i = 0; i < etat.outils.length; i++) if (etat.outils[i].slug === s) return etat.outils[i];
    return null;
  }

  /* Le slug SERRE : le meme, sans les espaces. Il ne sert a rien d'autre qu'a
     reperer deux entrees du catalogue que seule une espace separe — « Titan
     Grip Iron Wrist 60 mm » et « …60mm » sont deux outils differents pour
     l'app, et c'est voulu : fusionner des noms au jugé renommerait du
     materiel dans le dos de celui qui l'a saisi. Mais on peut le DIRE.

     Ce slug n'est jamais une identite : il ne sert qu'a poser une question. */
  function slugSerre(nom) { return slug(nom).replace(/ /g, ''); }

  /* LE SLUG DE RECHERCHE : chaque mot perd son « s » final.

     La recherche compare par SOUS-CHAINE. Le singulier etant contenu dans
     le pluriel, taper « epaule » trouvait « haussement d'epaules » — mais
     « epaules » ne trouvait jamais une fiche qui n'a que le singulier.
     Mesure du 29/10 : 368 cas, et ZERO ou une forme mene a une autre fiche.

     LES DEUX COTES PASSENT PAR ICI, la requete comme l'ecriture : une
     normalisation appliquee d'un seul cote ne compare plus la meme chose.

     CE QUE CA OUVRE, compte avant d'ecrire : sur tous les mots au pluriel
     du dictionnaire, UN SEUL elargit notablement — « halteres », de 9 a 13
     resultats. Le « s » final porte rarement du sens dans un nom
     d'exercice, et jamais assez pour separer deux fiches. */
  function slugCherche(nom) {
    return slug(nom).replace(/s(?= |$)/g, '');
  }

  /* ------------------------------------------------------------------
     CHERCHER DES MOTS, PAS UNE SOUS-CHAINE

     MB, 29/10 : « fait la correction de la recherche du coup. Et si tu
     uniformise avec poulie, évidemment qu'on uniformise pour l'anglais ».

     MESURE sur les 320 écritures du dictionnaire, par `suggestions` — la
     fonction que l'écran appelle : tapées sans les mots de liaison
     (« wrist curl poulie » au lieu de « à la poulie »), 122 ne se
     retrouvent plus ; un seul mot déplacé devant, 308 sur 320.

     C'EST LA TROISIÈME FOIS. La fiche « Curl pronation à la poulie » porte
     déjà le constat de MB : « Pronation Curl a la poulie n'existe pas j'ai
     l'impression » — elle existait. Le pluriel (1.55.0) était le même
     défaut par un autre bord.
     ------------------------------------------------------------------ */

  /* Les mots qui ne portent rien. Les deux langues, parce que le
     dictionnaire mélange « à la poulie » et « cable wrist curl ». */
  var MOTS_LIAISON = {
    a: 1, la: 1, le: 1, les: 1, l: 1, de: 1, du: 1, des: 1, d: 1,
    au: 1, aux: 1, avec: 1, en: 1, sur: 1, dan: 1, pour: 1, et: 1,
    the: 1, with: 1, on: 1, at: 1, of: 1, to: 1, and: 1, in: 1
  };

  /* LES ENGINS, ET LES DEUX LANGUES DANS LA MÊME FAMILLE.

     La clé est le mot tel que `slug` le rend, sans son « s » final ; la
     valeur est le mot RETENU pour la famille. Une famille dit « c'est le
     même appareil », jamais « c'est le même geste ».

     LA SANGLE Y EST, bien qu'aucun mouvement ne s'écrive « à la sangle » —
     décision de MB du 27/10, gardée par un contrôle. Elle y est pour être
     COMPRISE quand il la tape, pas pour revenir au dictionnaire. */
  var ENGINS = {
    poulie: 'poulie', cable: 'poulie', pulley: 'poulie', cablee: 'poulie',
    sangle: 'sangle', strap: 'sangle',
    haltere: 'haltere', dumbbell: 'haltere', db: 'haltere',
    barre: 'barre', barbell: 'barre', bar: 'barre', ez: 'barre',
    elastique: 'elastique', band: 'elastique', elastic: 'elastique',
    machine: 'machine', smith: 'machine', guidee: 'machine',
    kettlebell: 'kettlebell', kettle: 'kettlebell', kb: 'kettlebell',
    landmine: 'landmine',
    corde: 'corde', rope: 'corde',
    anneaux: 'anneaux', anneau: 'anneaux', ring: 'anneaux',
    banc: 'banc', bench: 'banc',
    poignee: 'poignee', handle: 'poignee',
    plaque: 'plaque', plate: 'plaque',
    chaise: 'chaise', chair: 'chaise'
  };

  function familleEngin(mot) {
    return ENGINS[mot] || ENGINS[mot.replace(/s$/, '')] || null;
  }

  /* Un nom devient une liste de mots : liaisons retirées, pluriel retiré,
     engin ramené à sa famille. Les DEUX côtés passent par ici — une
     normalisation appliquée d'un seul côté ne compare plus la même chose. */
  function motsCherche(txt) {
    var out = [];
    slug(txt).split(' ').forEach(function (m) {
      if (!m || MOTS_LIAISON[m]) return;
      out.push(familleEngin(m) || m.replace(/s$/, ''));
    });
    return out;
  }

  /* PLACE D'UNE ECRITURE POUR UNE SAISIE DECOUPEE EN MOTS.

     Rend -1 si elle ne convient pas, sinon un score : plus petit, mieux
     placé. Le score est la somme des positions des mots trouvés, donc une
     écriture qui commence par ce qu'on tape passe devant.

     L'ENGIN EST OPTIONNEL, et c'est la règle qui sort de la question de MB
     (« et pronation à la sangle c'est du poulet ? ») : l'engin ne décide
     jamais du mouvement — il change ce qu'on tient. Une saisie dont seuls
     les mots d'engin manquent reste bonne, et passe derrière.

     MAIS IL FAUT UN MOT DUR : taper « poulie » tout seul ne doit pas rendre
     le dictionnaire entier. Sans mot non-engin trouvé, on refuse. */
  function placeParMots(ecriture, qm) {
    if (!qm.length) return -1;
    var em = motsCherche(ecriture);
    if (!em.length) return -1;

    function cherche(liste) {
      var pris = {}, score = 0;
      var tous = liste.every(function (w) {
        var i = -1, k;
        for (k = 0; k < em.length; k++) {
          if (!pris[k] && em[k].indexOf(w) === 0) { i = k; break; }
        }
        if (i < 0) {
          for (k = 0; k < em.length; k++) {
            if (!pris[k] && em[k].indexOf(w) >= 0) { i = k; break; }
          }
        }
        if (i < 0) return false;
        pris[i] = 1;
        score += i;
        return true;
      });
      return tous ? score : -1;
    }

    var complet = cherche(qm);
    if (complet >= 0) return complet;

    var durs = qm.filter(function (w) { return !familleEngin(w); });
    if (!durs.length || durs.length === qm.length) return -1;
    var sansEngin = cherche(durs);
    /* +50 : toujours derrière une correspondance qui tient l'engin aussi. */
    return sansEngin < 0 ? -1 : sansEngin + 50;
  }

  /* Un outil du catalogue dont le nom ne differe que par des espaces, et qui
     porte des reglages. Repond a la panne silencieuse : on declare un reglage
     sur une entree, l'exercice porte l'autre, et la rangee reste vide sans
     que rien n'explique pourquoi. */
  function outilProche(etat, nom) {
    var s = slug(nom), serre = slugSerre(nom);
    if (!serre) return null;
    for (var i = 0; i < etat.outils.length; i++) {
      var o = etat.outils[i];
      if (o.slug === s) continue;
      if (slugSerre(o.nom) !== serre) continue;
      if ((o.reglages || []).length) return o;
    }
    return null;
  }

  /* ---------- LE MATERIEL DE SALLE, ET POURQUOI IL EST A PART ----------

     MB, 10/11 : « seuls les equipements par marques que je selectionne
     peuvent s'y rajouter, les equipements dans 3- ne se rajoutent pas. »

     `exo.outils` porte deux choses que rien ne distinguait au moment
     d'alimenter le catalogue : le MATERIEL DE SALLE (une barre, une
     poulie, un banc — ce qu'on trouve partout, qu'on ne possede pas) et
     l'EQUIPEMENT de bras de fer (Fat Gripz, Iron Wrist — ce qu'on
     possede, et qui fait l'inventaire).

     CETTE TABLE VIVAIT DANS UNE CLOSURE DE `panneau.js`, donc ni le
     modele ni le banc ne pouvaient s'en servir : le versement au
     catalogue prenait tout. Elle est ici pour qu'il n'y ait qu'UN
     mecanisme, et qu'il soit mesurable.

     ELLE EST LA MEME QUE CELLE DE L'ECRAN — l'etage 3 la lit ici
     desormais. Deux copies auraient diverge a la premiere entree
     ajoutee, et le defaut ne se serait vu qu'a l'usage. */
  var MATERIEL_SALLE = [
    { cat: 'Barres', items: [{ nom: 'Barre' }, { nom: 'Barre EZ' },
      { nom: 'Barre guidée' }, { nom: 'Landmine' }] },
    { cat: 'Poids libres', items: [{ nom: 'Haltères' },
      { nom: 'Kettlebell' }, { nom: 'Disque' }] },
    { cat: 'Machines et élastiques', items: [
      { nom: 'Poulie', reglages: ['haute', 'basse', 'vis-à-vis'] },
      { nom: 'Élastique' }, { nom: 'Machine' }] },
    { cat: 'Appuis', items: [
      { nom: 'Banc', reglages: ['plat', 'incliné 15°', 'incliné 30°',
                                'incliné 45°', 'décliné'] },
      /* LA TABLE DE BRAS DE FER — demandee par MB le 10/11.

         LE MOT ETAIT LIBRE, verifie avant de l'ecrire : aucune table dans
         cette liste, aucune dans les 20 types d'`OUTILS_CONNUS`, aucune
         dans les ecritures du dictionnaire. C'est la regle du doublon,
         que MB a du rappeler quatre fois.

         ELLE EST DU MATERIEL DE SALLE, pas de l'equipement : on
         s'entraine dessus au club sans la posseder. Elle n'entre donc pas
         dans « Le mien » — ce que MB a demande le matin meme.

         PAS DE REGLAGE « debout / assis » : les deux sont deja dans
         « Position du corps », et les repeter ici ferait le doublon
         qu'on evite. */
      { nom: 'Table de bras de fer' },
      { nom: 'Pupitre' }, { nom: 'Chaise' }, { nom: 'Barre fixe' },
      { nom: 'Au sol' }] },
    { cat: 'Position du corps', items: [{ nom: 'Debout' },
      { nom: 'Assis' }, { nom: 'Couché' }, { nom: 'À genoux' },
      { nom: 'Unilatéral' }] }
  ];
  var _indexMateriel = {};
  MATERIEL_SALLE.forEach(function (g) {
    g.items.forEach(function (it) { _indexMateriel[it.nom] = it; });
  });

  /* CE QU'EST UN MATERIEL, pas seulement S'IL en est un.

     UN NOM PORTE PARFOIS SON REGLAGE : « Poulie · basse », « Banc ·
     incliné 30° ». C'est l'objet AVANT le « · » qui decide, et c'est sa
     definition qui dit s'il a des reglages a proposer.

     ELLE EST ICI PARCE QUE LA TABLE EST ICI. L'ecran en gardait un index
     a lui (`TOUT_MATERIEL`) ; le 10/11 la table est montee dans le
     modele et cet index a disparu — mais un usage y pointait encore,
     300 lignes plus bas, et « Modifier l'exercice » jetait un
     `ReferenceError` des que l'exercice portait une poulie. Defaut
     MUET jusqu'au 11/11, trouve parce que MB a pu LIRE le message.

     En rendre un second index a l'ecran referait le doublon qu'on
     venait de retirer. */
  function materielDeSalle(nom) {
    return _indexMateriel[String(nom).split(' · ')[0]] || null;
  }

  function estMaterielDeSalle(nom) {
    return !!materielDeSalle(nom);
  }

  /* LE MATERIEL LE PLUS CHOISI, compte sur les seances. Idee de MB,
     10/11, et elle va avec le fait que ce materiel n'entre plus dans
     l'inventaire : il fallait un autre endroit ou le retrouver.

     LE REGLAGE COMPTE DANS L'IDENTITE — « Poulie · basse » et
     « Poulie · haute » sont deux gestes differents, et c'est le nom
     COMPLET qu'on repose d'un clic. Les confondre rendrait une
     suggestion qu'il faudrait regler a la main, donc deux clics au lieu
     d'un : l'inverse de ce qu'on cherche.

     IL SE DERIVE, IL NE SE STOCKE PAS. Une cle neuve dans l'etat
     disparaitrait au rechargement si `normaliser` ne la relisait pas
     (piege du 28/10) ; ce compte-ci n'a rien a faire survivre, puisque
     les seances portent deja la donnee.

     `exclus` retire ce que l'exercice porte DEJA : le proposer serait du
     bruit, il est affiche juste au-dessus comme « pose ». */
  function materielLePlusChoisi(etat, combien, exclus) {
    var compte = {}, vus = {};
    (exclus || []).forEach(function (x) { vus[String(x)] = 1; });
    ((etat && etat.seances) || []).forEach(function (se) {
      (se.exercices || []).forEach(function (ex) {
        (ex.outils || []).forEach(function (o) {
          if (!estMaterielDeSalle(o)) return;
          if (vus[String(o)]) return;
          compte[o] = (compte[o] || 0) + 1;
        });
      });
    });
    return Object.keys(compte)
      .sort(function (a, b) {
        /* A egalite, l'ordre alphabetique : sans lui, deux materiels a
           une seule seance changeraient de place d'un rendu a l'autre. */
        return (compte[b] - compte[a]) || a.localeCompare(b);
      })
      .slice(0, combien || 6)
      .map(function (nom) { return { nom: nom, fois: compte[nom] }; });
  }

  function majCatalogueOutils(etat, nom, categorie) {
    var s = slug(nom);
    if (!s) return null;
    var o = trouverOutil(etat, s);
    if (!o) {
      o = { id: uid('ou'), nom: String(nom).trim(), slug: s,
            categorie: (categorie || '').trim(), vuLe: maintenant() };
      etat.outils.push(o);
    } else {
      o.nom = String(nom).trim();
      /* Une catégorie vide ne doit pas effacer celle qui est déjà posée :
         l'outil saisi depuis un exercice n'en porte pas. */
      if (categorie != null && String(categorie).trim()) o.categorie = String(categorie).trim();
      o.vuLe = maintenant();
    }
    return o;
  }

  /* ---------- « où ça tire ? » ----------

     Les noms des muscles ne parlent pas à qui ne les a pas appris, et une
     case qu'on ne sait pas cocher reste vide. Mais TOUT LE MONDE sait dire
     où ça tire : le dessus de l'avant-bras, le bord du pouce, la main qui
     serre. Ça, c'est une perception, pas un savoir.

     Chaque zone ressentie désigne les muscles qui y travaillent. Ce n'est
     pas une opinion : c'est de l'anatomie de description, la même que celle
     des planches. Et ça n'écrit rien tout seul — ça REMPLIT la liste, qui
     reste corrigeable.

     `aide` situe la zone sans jargon ET sans condescendance : « côté dos de
     la main » se comprend sans avoir ouvert un manuel, et nomme l'exercice
     courant quand il y en a un — « le curl », « le wrist curl ». La première
     version disait « la face poilue » : c'était parler à quelqu'un comme à
     un enfant, et ça a été relevé comme tel. Ne pas connaître le vocabulaire
     d'une discipline n'est pas la même chose que ne rien comprendre. */
  var ZONES_RESSENTIES = [
    { id: 'avb_dessus', nom: 'Le dessus de l’avant-bras',
      aide: 'côté dos de la main — le wrist curl inversé',
      muscles: ['ecrl', 'ecrb', 'ecu', 'extenseurs_doigts', 'extenseur_petit_doigt', 'ancone'] },
    { id: 'avb_dessous', nom: 'Le dessous de l’avant-bras',
      aide: 'côté paume — le wrist curl',
      muscles: ['rond_pronateur', 'fcr', 'long_palmaire', 'fcu', 'flechisseurs_doigts'] },
    { id: 'bord_pouce', nom: 'Le bord du pouce',
      aide: 'quand la main part du côté du pouce, ou résiste pour ne pas y partir '
          + '— le toproll',
      muscles: ['ecrl', 'ecrb', 'fcr', 'extenseurs_pouce',
                'long_abducteur_pouce'] },
    { id: 'bord_auriculaire', nom: 'Le bord du petit doigt',
      aide: 'quand la main part du côté de l’auriculaire, ou résiste pour ne pas y '
          + 'partir — le hook',
      muscles: ['ecu', 'fcu', 'extenseur_petit_doigt'] },
    { id: 'serrer', nom: 'La main qui serre',
      aide: 'les doigts se referment — le gripper, la barre épaisse',
      muscles: ['flechisseurs_doigts', 'long_flechisseur_pouce',
                'court_flechisseur_pouce', 'adducteur_pouce',
                'court_flechisseur_auriculaire', 'lombricaux'] },
    { id: 'ouvrir', nom: 'La main qui s’ouvre',
      aide: 'les doigts se tendent, le pouce s’écarte — l’élastique autour '
          + 'des doigts',
      muscles: ['extenseurs_doigts', 'extenseur_petit_doigt', 'extenseurs_pouce',
                'extenseur_index', 'abducteur_auriculaire',
                'court_abducteur_pouce', 'lombricaux'] },
    /* Les lombricaux et le court palmaire ne SERRENT pas — l'etude de 1970 le
       dit des premiers, le second est un muscle de la peau. Ils creusent la
       paume autour de la prise, et c'est une perception a part entiere : sans
       cette zone, deux muscles resteraient reserves a qui connait les noms. */
    { id: 'creux_paume', nom: 'Le creux de la main',
      aide: 'la paume se creuse autour de la poignée, sans serrer plus fort '
          + '— la barre épaisse, la poignée large',
      muscles: ['court_palmaire', 'opposant_pouce', 'opposant_auriculaire'] },
    { id: 'paume_bas', nom: 'Tourner la paume vers le bas',
      aide: 'le GESTE de tourner, pas une position tenue — la poignée de '
          + 'pronation, la sangle',
      muscles: ['rond_pronateur', 'carre_pronateur'] },
    { id: 'paume_haut', nom: 'Tourner la paume vers le haut',
      aide: 'le GESTE de tourner, pas une position tenue — le curl '
          + 'supination, la clé',
      muscles: ['supinateur', 'biceps'] },
    { id: 'plier_coude', nom: 'Plier le coude',
      aide: 'ramener la main vers l’épaule — le curl, sous toutes ses formes',
      muscles: ['biceps', 'brachial', 'brachio_radial'] },
    { id: 'tendre_coude', nom: 'Tendre le coude',
      aide: 'pousser la main loin de l’épaule — l’extension, les dips',
      muscles: ['triceps', 'ancone'] },
    /* L'OISEAU A QUITTE CET EXEMPLE le 29/10, et c'est le controle des
       exemples qui l'a dit : devenu une vraie fiche, il ne charge qu'UN de
       ses cinq muscles dans cette zone. Il travaille surtout le dos. */
    { id: 'epaule', nom: 'L’épaule',
      aide: 'le bras entier bouge — l’élévation latérale, la croix de fer',
      muscles: ['deltoide', 'coraco_brachial', 'subscapulaire',
                'supra_epineux'] },
    /* DEUX ZONES NEUVES pour la coiffe, le 29/10. Sans elles, l'infra-épineux
       et le petit rond ne seraient atteignables que par leur nom latin —
       c'est exactement ce que « où ça tire » existe pour éviter : « une case
       qu'on ne sait pas cocher reste vide ».

       ON SEPARE LES DEUX SENS, comme le bord du pouce et le bord de
       l'auriculaire plus haut : un seul libellé « tourner le bras » rendrait
       cinq muscles dont trois font l'inverse des deux autres. */
    { id: 'epaule_dehors', nom: 'Tourner le bras vers l’extérieur',
      aide: 'le coude reste au corps, l’avant-bras s’écarte — la rotation '
          + 'externe à l’élastique',
      muscles: ['infra_epineux', 'petit_rond', 'deltoide'] },
    { id: 'epaule_dedans', nom: 'Tourner le bras vers l’intérieur',
      aide: 'le coude reste au corps, l’avant-bras revient vers le ventre '
          + '— la rotation interne, et ce que le bras de fer demande',
      muscles: ['subscapulaire', 'grand_rond', 'grand_pectoral',
                'grand_dorsal'] },
    { id: 'bras_vers_soi', nom: 'Ramener le bras vers soi',
      aide: 'le torse travaille avec le bras — le tirage, le pull-over',
      muscles: ['grand_pectoral', 'grand_dorsal', 'grand_rond', 'trapeze',
                'rhomboides'] }
  ];

  function zoneRessentie(id) {
    for (var i = 0; i < ZONES_RESSENTIES.length; i++) {
      if (ZONES_RESSENTIES[i].id === id) return ZONES_RESSENTIES[i];
    }
    return null;
  }

  /* Les muscles d'une ou plusieurs zones ressenties, dans l'ordre du tableau
     et sans doublon. Une zone inconnue n'apporte rien et ne plante pas. */
  function musclesDesZones(ids) {
    var l = [];
    (ids || []).forEach(function (id) {
      var z = zoneRessentie(id);
      if (z) z.muscles.forEach(function (m) { l.push(m); });
    });
    return muscles({ muscles: l });
  }

  /* ---------- les réglages d'un outil ----------

     Un même outil ne charge pas pareil selon la façon dont il est monté.
     Sur une poignée de pronation, le mousqueton posé à l'EXTÉRIEUR fait
     porter la pression sur le bord externe de la main ; à l'intérieur,
     c'est l'autre bord. Ce n'est pas un autre outil, et ce n'est pas un
     autre exercice : c'est un RÉGLAGE, et il mérite d'être noté parce qu'il
     change ce qui travaille.

     Les réglages vivent sur l'OUTIL, dans le catalogue : on les écrit une
     fois, on les coche ensuite. Les écrire à chaque exercice donnerait
     « extérieur », « Exterieur », « ext » — trois réglages pour un seul.

     Un réglage peut porter des muscles. C'est tout l'intérêt : c'est
     l'utilisateur qui sait ce que SON matériel sollicite, et le carnet le
     lui propose ensuite au lieu de le lui redemander. */

  /* L'OUTIL QUI PORTE LES REGLAGES, quand ce n'est pas celui qu'on nomme.

     MB, 28/10 : ses positions existaient, et l'ecran disait « Pas encore de
     reglage ». Mesure : la liste de marque attache le nom COURT — la
     section porte deja « Titangrip » — et son catalogue tenait le nom
     COMPLET. `trouverOutil` compare par slug exact : deux noms pour un
     objet, et les reglages disparaissent.

     LA RECHERCHE ELARGIE NE RENOMME RIEN et ne fusionne rien : elle
     retrouve seulement un outil dont le nom CONTIENT celui-ci comme une
     suite de mots entiere, et qui porte des reglages. « Iron Wrist »
     retrouve « Titan Grip Iron Wrist » ; il ne retrouvera jamais
     « Wrist Wrench », parce que « iron wrist » n'y est pas.

     LE PLUS COURT GAGNE a egalite de qualite : entre deux porteurs, celui
     dont le nom est le plus proche du mot cherche. Et `porteur` est RENDU,
     pour que l'ecran puisse DIRE d'ou viennent les reglages — un reglage
     qui apparait sans qu'on sache de quel objet il vient est pire que pas
     de reglage. */
  function outilPorteurDeReglages(etat, nomOutil) {
    var s = slug(nomOutil);
    if (!s) return null;
    var exact = trouverOutil(etat, s);
    if (exact && (exact.reglages || []).length) return exact;

    /* `slug` ne laisse passer que des lettres, des chiffres et des espaces :
       il n'y a RIEN à échapper ici. Une première version échappait quand
       même les métacaractères, et son expression était mal formée — la page
       ne chargeait plus du tout. Mesurer ce dont on a besoin coûte moins
       qu'une précaution qu'on écrit de travers. */
    var motif = new RegExp('(^| )' + s + '( |$)');
    var gagnant = null;
    (etat && etat.outils || []).forEach(function (o) {
      if (!o || !(o.reglages || []).length) return;
      if (!motif.test(o.slug || slug(o.nom))) return;
      if (!gagnant || (o.nom || '').length < (gagnant.nom || '').length) gagnant = o;
    });
    return gagnant || exact || null;
  }

  function reglagesOutil(etat, nomOutil) {
    var o = outilPorteurDeReglages(etat, nomOutil);
    return (o && Array.isArray(o.reglages)) ? o.reglages : [];
  }

  function trouverReglage(etat, nomOutil, nomReglage) {
    var cible = slug(nomReglage);
    if (!cible) return null;
    var l = reglagesOutil(etat, nomOutil);
    for (var i = 0; i < l.length; i++) if (l[i].slug === cible) return l[i];
    return null;
  }

  /* Les réglages que le TYPE d'outil reconnu suggère — rien de plus qu'une
     liste de NOMS. Une clé de poignet se monte le mousqueton au centre, à
     l'extérieur ou à l'intérieur ; l'utilisateur n'a pas à retrouver les
     trois mots lui-même, et il n'a pas non plus à subir trois réglages
     qu'il n'a pas voulus — c'est pourquoi on SUGGÈRE.

     Ceux qui existent déjà sur l'outil sont retirés : proposer « Mousqueton
     au centre » à côté du « Mousqueton au centre » qu'on vient de créer est
     la façon la plus sûre d'en obtenir deux. Sans `etat`, pas de filtre :
     la fonction reste mesurable seule. */
  /* Le nom d'un reglage de type, qu'il soit une chaine ou `{ nom, comme }`. */
  function nomDuReglageType(r) { return (r && r.nom) ? r.nom : r; }

  function reglagesProposes(etat, nomOutil) {
    var noms = [], vus = {};
    typesDeLOutil(nomOutil).forEach(function (k) {
      (k.reglages || []).forEach(function (r) {
        var n = nomDuReglageType(r);
        var cle = slug(n);
        if (vus[cle]) return;
        vus[cle] = 1;
        noms.push(n);
      });
    });
    if (!etat) return noms;
    /* ON COMPARE SUR LA BASE, pas sur le nom entier. Depuis que l'accessoire
       et le trou se composent, « King's Cup » déclaré se lit « King's Cup ·
       Vis au centre » : un filtre sur le nom entier ne l'aurait pas reconnu
       et aurait re-suggéré l'accessoire à côté du réglage qui le porte. */
    return noms.filter(function (n) { return !reglageParBase(etat, nomOutil, n); });
  }

  /* Le réglage de cet outil dont la BASE est ce nom, trou compris. */
  function reglageParBase(etat, nomOutil, nomBase) {
    var cible = slug(baseDuReglage(nomBase));
    if (!cible) return null;
    var l = reglagesOutil(etat, nomOutil);
    for (var i = 0; i < l.length; i++) {
      if (slug(baseDuReglage(l[i].nom)) === cible) return l[i];
    }
    return null;
  }

  /* LES TROUS QU'UN REGLAGE PEUT ENCORE PRENDRE. Lus sur la BASE : « King's
     Cup · Vis au centre » propose les mêmes cinq que « King's Cup », pour
     qu'on puisse changer de trou sans défaire l'accessoire. Un réglage dont
     le type n'en déclare pas rend [] — et l'écran ne montre alors aucune
     seconde rangée. */
  function positionsProposees(nomOutil, nomReglage) {
    var cible = slug(baseDuReglage(nomReglage)), trouve = null;
    typesDeLOutil(nomOutil).forEach(function (k) {
      (k.reglages || []).forEach(function (r) {
        if (trouve) return;
        if (slug(nomDuReglageType(r)) === cible) trouve = r;
      });
    });
    return (trouve && Array.isArray(trouve.positions))
      ? trouve.positions.slice() : [];
  }

  /* Les muscles qu'un reglage SUGGERE emporte, quand sa famille est connue.

     DERIVES, jamais recopies : on relit la famille nommee par `comme`. Un
     accessoire sans famille rend [] — et c'est la reponse juste pour
     « Wrist Pro » et « Multi Hand Grip », que le fabricant ne decrit pas. */
  /* DEUX CORRECTIONS ICI, ET LA SECONDE A ETE TROUVEE EN ECRIVANT LA
     PREMIERE.

     1. ON LIT LA BASE du nom, depuis qu'il se compose : « King's Cup · Vis
        au centre » doit rendre les muscles de la coupe. Lu sur le nom
        entier, il ne trouvait plus rien — l'accessoire perdait ses muscles
        au moment même où on précise le trou.

     2. LA FAMILLE SE RESOUT PAR `musclesDeLOutil`, PLUS A LA MAIN. La
        version d'avant prenait LA PREMIERE famille dont `mots` contient
        `comme`, et une seule. Depuis que l'anti-toproll est un type à lui
        qui S'AJOUTE au toproll, un accessoire anti-toproll a DEUX familles
        — et la boucle à la main n'en aurait rendu qu'une : 5 muscles ou 6,
        là où l'outil réel en propose 9. `musclesDeLOutil` fait l'union,
        exactement comme pour l'outil qu'on tient. Même code, même
        résultat : c'était la vraie raison de ne pas le réécrire. */
  function musclesDuReglagePropose(nomOutil, nomReglage) {
    var cible = slug(baseDuReglage(nomReglage)), trouve = null;
    typesDeLOutil(nomOutil).forEach(function (k) {
      (k.reglages || []).forEach(function (r) {
        if (trouve) return;
        if (slug(nomDuReglageType(r)) === cible) trouve = r;
      });
    });
    if (!trouve || !trouve.comme) return [];
    return musclesDeLOutil([trouve.comme]);
  }

  /* Pose ou met à jour un réglage. `id` sert au renommage : sans lui, changer
     « Extérieur » en « Dehors » en créerait un second à côté. */
  function majReglageOutil(etat, nomOutil, nomReglage, musclesVoulus, id) {
    var o = trouverOutil(etat, slug(nomOutil));
    if (!o) return null;
    var n = String(nomReglage == null ? '' : nomReglage).trim();
    if (!n) return null;
    if (!Array.isArray(o.reglages)) o.reglages = [];
    var r = null, i;
    if (id) {
      for (i = 0; i < o.reglages.length; i++) if (o.reglages[i].id === id) r = o.reglages[i];
    }
    if (!r) {
      for (i = 0; i < o.reglages.length; i++) if (o.reglages[i].slug === slug(n)) r = o.reglages[i];
    }
    if (!r) { r = { id: uid('rg'), nom: n, slug: slug(n), muscles: [] }; o.reglages.push(r); }
    r.nom = n;
    r.slug = slug(n);
    if (musclesVoulus) r.muscles = muscles({ muscles: musclesVoulus });
    return r;
  }

  function supprimerReglageOutil(etat, nomOutil, id) {
    var o = trouverOutil(etat, slug(nomOutil));
    if (!o || !Array.isArray(o.reglages)) return false;
    for (var i = 0; i < o.reglages.length; i++) {
      if (o.reglages[i].id === id) { o.reglages.splice(i, 1); return true; }
    }
    return false;
  }

  /* Côté exercice, le réglage retenu est rangé par SLUG de l'outil tel que
     l'exercice le porte — comme le reste. Renommer un outil au catalogue ne
     touche pas les exercices : leur outil garde son ancien nom, et son
     réglage reste accroché au même endroit. */
  function reglageDe(exo, nomOutil) {
    var m = exo && exo.reglages;
    var s = slug(nomOutil);
    if (!m || !s) return null;
    var v = m[s];
    return v ? String(v) : null;
  }

  function poserReglage(exo, nomOutil, nomReglage) {
    var s = slug(nomOutil);
    if (!s) return exo;
    if (!exo.reglages) exo.reglages = {};
    var n = String(nomReglage == null ? '' : nomReglage).trim();
    if (n) exo.reglages[s] = n;
    else delete exo.reglages[s];
    return exo;
  }

  /* Les réglages réellement portés, dans l'ordre des outils. Décocher un
     outil emporte son réglage : un réglage sans outil s'afficherait tout
     seul, et personne ne saurait de quoi il parle. */
  function reglagesPortes(exo) {
    var l = [];
    (exo && exo.outils || []).forEach(function (o) {
      var r = reglageDe(exo, o);
      if (r) l.push({ outil: o, reglage: r });
    });
    return l;
  }

  /* L'outil tel qu'on le DIT : avec son réglage s'il en porte un. Sans ça,
     deux séances de « Pronation Titan Grip » seraient indiscernables au
     journal alors que ce n'était pas le même travail. */
  function outilDit(exo, nomOutil) {
    var r = reglageDe(exo, nomOutil);
    return r ? nomOutil + ' · ' + r : nomOutil;
  }

  function reglagesDe(modele) {
    var m = {};
    reglagesPortes(modele).forEach(function (x) { m[slug(x.outil)] = x.reglage; });
    return m;
  }

  /* LE TYPE QU'UN ACCESSOIRE DECLARE EMPRUNTER, et ses muscles.

     On cherche l'accessoire dans les reglages que le TYPE de l'outil
     propose, on lit son champ `comme`, et on rend les muscles de ce
     type-la. La BASE suffit : « King's Cup · Vis au centre » emprunte ce
     qu'emprunte « King's Cup ». */
  function musclesDuTypeDeReglage(nomOutil, nomReglage) {
    var cible = slug(baseDuReglage(nomReglage));
    var ids = [];
    if (!cible) return ids;
    typesDeLOutil(nomOutil).forEach(function (k) {
      (k.reglages || []).forEach(function (r) {
        if (typeof r === 'string') return;
        if (slug(nomDuReglageType(r)) !== cible) return;
        /* UN REGLAGE PEUT PORTER SES PROPRES MUSCLES, et c'est la troisieme
           forme : les deux orientations du cone ne correspondent a aucun
           type existant, donc elles n'ont rien a emprunter. */
        if ((r.muscles || []).length) {
          r.muscles.forEach(function (id) { ids.push(id); });
          return;
        }
        if (!r.comme) return;
        /* LE SUFFIXE D'ABORD, s'il nomme un reglage du type emprunte.
           Mesure : « Cone Handle · Partie large vers les doigts »
           retombait a UN muscle, la base etant lue et le suffixe
           ignore — or c'est le cas PRINCIPAL, un cone se monte sur un
           cadre. Les trous des Buddies ne portent pas de muscles :
           pour eux la base garde la main, comme avant. */
        var suffixe = slug(positionDuReglage(nomReglage) || '');
        if (suffixe) {
          var vu = 0;
          typesDeLOutil(r.comme).forEach(function (t2) {
            (t2.reglages || []).forEach(function (r2) {
              if (typeof r2 === 'string') return;
              if (slug(nomDuReglageType(r2)) !== suffixe) return;
              (r2.muscles || []).forEach(function (id) { ids.push(id); vu = 1; });
            });
          });
          if (vu) return;
        }
        /* ON LIT `comme` COMME UN NOM D'OUTIL, donc par TOUS les types que
           ses mots touchent — pas par un seul type de cle egale.

           C'est une regle ecrite au type anti-toproll : « CE TYPE NE
           REMPLACE DONC RIEN [...] une poignee anti-toproll reste un
           toproll, et gagne en plus ce que les trois fabricants nomment ».
           Mesure : lue etroitement, « Anti-Toproll Handle » rendait 5
           muscles au lieu de 9. */
        musclesDeLOutil([r.comme]).forEach(function (id) { ids.push(id); });
      });
    });
    return ids;
  }

  /* Les muscles que les réglages retenus désignent — la quatrième source de
     proposition, et la seule qui vienne de l'utilisateur ET de son matériel.

     LE RÉGLAGE EMPRUNTE LES MUSCLES DE SON PROPRE NOM, et c'est la demande
     de MB du 29/10 : « les réglages pour le Multi-Tool et Armwrestling
     Buddies seront ce qui va influencer les muscles, l'objet simple ne va
     rien influencer, mais les réglages oui ».

     LE DÉFAUT QU'ON FERME, mesuré : le MÊME accessoire donnait DEUX réponses
     selon le chemin. L'outil « Multi-Tool » seul rendait 0 muscle (juste :
     c'est un cadre), le réglage choisi « Kegel » rendait 0 muscle (FAUX),
     et l'outil tapé « Kegel » en rendait 1.

     AUCUNE TABLE N'EST AJOUTÉE, et c'est le point — MB : « est-ce
     nécessaire d'en rajouter une couche ? ». Le nom de l'accessoire est
     DÉJÀ reconnu par `OUTILS_CONNUS` : les deux chemins lisent désormais la
     même table et ne peuvent plus diverger.

     CE QUE MB A SAISI GARDE LA PRIORITÉ : s'il a posé des muscles sur un
     réglage à lui, ce sont les siens qui jouent. Le carnet ne décide pas à
     sa place — il comble, il ne remplace pas. */
  function musclesDesReglages(etat, exo) {
    var ids = [];
    (exo && exo.outils || []).forEach(function (o) {
      var nom = reglageDe(exo, o);
      if (!nom) return;
      var r = trouverReglage(etat, o, nom);
      var siens = (r && r.muscles) || [];
      if (siens.length) { siens.forEach(function (x) { ids.push(x); }); return; }
      /* RIEN DE SAISI : on lit le type que l'accessoire DECLARE emprunter.
         La table le dit deja — `{ nom: 'Zylinder S', comme: 'fat grip' }` —
         et le lire vaut mieux que le redeviner par le nom : « Zylinder »
         seul est interdit comme nom d'outil, « Pronator Zylinder » etant un
         autre produit. */
      musclesDuTypeDeReglage(o, nom).forEach(function (x) { ids.push(x); });
    });
    return muscles({ muscles: ids });
  }

  var SANS_CATEGORIE = 'Sans catégorie';

  /* Catégories réellement employées, jamais une liste imposée. */
  function categoriesOutils(etat) {
    var vues = {}, l = [];
    etat.outils.forEach(function (o) {
      var c = (o.categorie || '').trim();
      if (!c) return;
      var k = slug(c);
      if (!vues[k]) { vues[k] = 1; l.push(c); }
    });
    return l.sort(function (a, b) { return a.localeCompare(b); });
  }

  /* UN ÉQUIPEMENT RECONNU N'A PAS À FIGURER DEUX FOIS.

     MB, 28/10 : « il est deja dans le dico, il n'a pas besoin d'etre en
     doublon dans mes equipements ET dans le dico, qu'il reste dans le
     dico ».

     MAIS PAS CELUI QUI PORTE UN RÉGLAGE À LUI, et c'est la mesure qui l'a
     imposé : la fiche d'un équipement n'est atteignable QUE par cette liste
     (la ligne cliquable de `vue-reglages.js`). Masquer un Wrist Wrench
     reconnu rendrait ses trois positions de mousqueton INACCESSIBLES —
     elles ont été ajoutées pour ça le 28/10 au matin. Dès qu'il porte un
     réglage, ce n'est plus un nom du dictionnaire : c'est le sien.

     IL RESTE MÉMORISÉ dans tous les cas — c'est l'AFFICHAGE qui change, pas
     la mémoire. Même choix que pour le catalogue d'exercices. */
  function outilAMoi(o) {
    if (!o) return false;
    if ((o.reglages || []).length) return true;
    return !typesDeLOutil(o.nom).length;
  }

  /* LE RECONNU N'EST PAS JETE, IL EST RANGE. Premiere version : la liste
     le FILTRAIT. Le banc a montre le piege aussitot — la fiche d'un
     equipement n'etant atteignable que par cette liste, un Wrist Wrench
     reconnu devenait invisible AVANT d'avoir un reglage, donc on ne pouvait
     plus jamais lui en poser un. Le poulet et l'oeuf.

     Il part donc dans un bloc REPLIE, et non dans le neant : la liste est
     propre, et les trois positions de mousqueton restent a deux appuis. */
  function outilsParCategorie(etat, lesquels) {
    var groupes = {}, ordre = [];
    var garde = lesquels === 'reconnus' ? function (o) { return !outilAMoi(o); }
              : lesquels === 'tous' ? function () { return true; }
              : outilAMoi;
    etat.outils.slice().filter(garde)
      .sort(function (a, b) { return a.nom.localeCompare(b.nom); }).forEach(function (o) {
      var c = (o.categorie || '').trim() || SANS_CATEGORIE;
      if (!groupes[c]) { groupes[c] = []; ordre.push(c); }
      groupes[c].push(o);
    });
    ordre.sort(function (a, b) {
      if (a === SANS_CATEGORIE) return 1;      // le fourre-tout reste en bas
      if (b === SANS_CATEGORIE) return -1;
      return a.localeCompare(b);
    });
    return ordre.map(function (c) { return { categorie: c, outils: groupes[c] }; });
  }

  /* Classement par recence, avec un departage qui compte.

     `vuLe` horodate suffit pour ce qui est ecrit depuis, mais PAS pour un
     carnet d'avant : ses entrees portent une date seule, celles d'un meme jour
     sont a egalite, et le tri stable garde alors l'ordre d'INSERTION — soit
     exactement l'inverse de ce qu'on veut. Un carnet nourri en une journee
     n'affichait donc que ses huit premiers outils, et jamais les suivants.
     Le symptome a ete constate sur un vrai telephone apres coup : corriger
     l'ecriture ne corrige pas ce qui est deja ecrit.

     A egalite, le dernier POSE passe donc devant. C'est vrai des deux cotes :
     pour un carnet ancien c'est la seule information d'ordre disponible, et
     pour un carnet recent le cas ne se presente pas, les horodatages etant
     strictement croissants. */
  /* LE JOUR LOCAL D'UN `vuLe`, QUEL QUE SOIT SON FORMAT.

     Deux formes cohabitent dans un carnet, et elles n'ont pas le meme
     referentiel :

       « 2026-11-01 »            un jour LOCAL, ecrit par `aujourdHui()`
       « 2026-10-31T23:01:38Z »  un instant UTC, ecrit par `maintenant()`

     Mesure du 01/11 a 00h01 : ces deux-la designent le MEME moment. Les
     comparer comme des chaines mettait la date seule devant, et un outil
     repris a l'instant se retrouvait derriere. C'etait la dette de minuit,
     inscrite dans CHANTIERS.md, tranchee par MB le 04/11. */
  function jourLocalDe(vuLe) {
    var v = String(vuLe || '');
    if (!v) return '';
    /* Une date seule est DEJA un jour local : on n'y touche pas. La passer
       par `new Date()` la lirait comme minuit UTC et la decalerait d'un
       jour pour les fuseaux negatifs. */
    if (v.length === 10) return v;
    var t = new Date(v);
    if (isNaN(t.getTime())) return v;
    var z = function (n) { return (n < 10 ? '0' : '') + n; };
    return t.getFullYear() + '-' + z(t.getMonth() + 1) + '-' + z(t.getDate());
  }

  function parRecence(liste) {
    return liste
      .map(function (x, i) { return { x: x, i: i, j: jourLocalDe(x.vuLe) }; })
      .sort(function (a, b) {
        /* 1. LE JOUR LOCAL, et c'est lui qui ferme la dette de minuit. */
        var d = b.j.localeCompare(a.j);
        if (d !== 0) return d;
        /* 2. A JOUR EGAL, CELUI QUI PORTE UNE HEURE PASSE DEVANT.

              C'est une regle anterieure, et elle est plus juste que celle
              que j'avais ecrite : « une date seule se classe AVANT un
              horodatage du meme jour, puisqu'on ne sait pas a quelle heure
              elle a ete posee ». Un horodatage porte plus d'information
              qu'une date nue, donc il gagne.

              MON PREMIER JET NE COMPARAIT QUE SI LES DEUX EN AVAIENT UNE,
              et tombait sinon sur l'ordre d'insertion — ou la date seule
              passait devant. Le controle de la ligne 1133 l'a dit tout de
              suite. */
        var ha = String(a.x.vuLe || '').length > 10;
        var hb = String(b.x.vuLe || '').length > 10;
        if (ha !== hb) return ha ? -1 : 1;

        /* 3. LES DEUX HORODATES : l'heure departage. */
        if (ha && hb) {
          var h = String(b.x.vuLe).localeCompare(String(a.x.vuLe));
          if (h !== 0) return h;
        }
        /* 4. SINON LE DERNIER POSE PASSE DEVANT — la regle d'origine, pour
              les carnets anciens ou c'est la seule information d'ordre. */
        return b.i - a.i;
      })
      .map(function (p) { return p.x; });
  }

  /* La liste est TRONQUEE a `limite` : le classement decide donc ce qui est
     visible, pas seulement ce qui vient en premier.

     `limite <= 0` veut dire TOUT. L'equipement d'une personne est un
     inventaire borne — une vingtaine d'outils, pas des centaines — et une
     coupe a huit cachait silencieusement le reste : on ouvrait la liste et
     on croyait avoir perdu son materiel. Le signalement est venu d'un vrai
     telephone, apres avoir ajoute onze outils d'un coup. La liste deroulante
     defile deja (max-height + overflow), donc rien ne deborde.

     Les EXERCICES gardent leur coupe : leur catalogue peut compter des
     centaines d'entrees, et on les retrouve en tapant. */
  function suggestionsOutils(etat, saisie, dejaPris, limite) {
    var q = slug(saisie);
    var pris = (dejaPris || []).map(slug);
    var l = parRecence(etat.outils.filter(function (o) { return pris.indexOf(o.slug) < 0; }));
    var n = limite == null ? 8 : (limite <= 0 ? l.length : limite);
    if (!q) return l.slice(0, n);
    var debut = [], dedans = [];
    for (var i = 0; i < l.length; i++) {
      var p = l[i].slug.indexOf(q);
      if (p === 0) debut.push(l[i]);
      else if (p > 0) dedans.push(l[i]);
    }
    return debut.concat(dedans).slice(0, n);
  }

  /* Une entree du dictionnaire, mise a la forme d'un exercice pour que
     l'ecran n'ait pas deux cas a traiter. Tout ce qui n'est pas le nom et
     les muscles reste au DEFAUT : choisir une entree ne doit rien decider
     a la place de MB. `duDictionnaire` permet a l'ecran de la marquer, et
     au panneau de ne reprendre que les muscles. */
  function entreeDictionnaire(d, ecriture) {
    var nom = ecriture || d.nom;
    /* LES COLONNES DE LA FICHE, QUAND ELLE EN A. Une tenue sans colonne
       Duree arrive en reps, et tout ce qui lit le regime la compte
       dynamique — c'est ce qui faisait dire « aucune tenue » a un carnet
       qui en portait. Les fiches sans `colonnes` gardent le defaut, donc
       45 des 46 ne bougent pas. */
    return { id: 'dict:' + slug(nom), nom: nom, slug: slug(nom),
             entree: d.nom,
             aw: false, typeCharge: 'kg',
             colonnes: (d.colonnes || COLONNES_DEFAUT).slice(),
             cote: null, prise: null, muscles: d.muscles.slice(),
             forces: [], structures: [], outils: [], reglages: {},
             vuLe: null, duDictionnaire: true, aMoi: !!d.aMoi,
             aussi: (d.aussi || []).slice() };
  }

  /* Le dictionnaire se cherche sur le nom ET sur ses autres ecritures :
     taper « reverse wrist » doit trouver « Wrist curl inverse ». */
  /* LES DEUX FONDS, LES MIENNES D'ABORD. Elles passent devant pour la meme
     raison que dans `ficheDictionnaire` : MB les a ecrites expres. */
  /* LES COMPLEMENTS — la troisieme relation, entree le 2026-11-04.

     Une fiche a moi qui porte `complete: '<slug d'une livree>'` n'a pas de
     nom a elle : elle AJOUTE des ecritures a cette fiche livree. Elle ne la
     masque pas, elle ne la remplace pas.

     POURQUOI PAS ECRIRE DANS LA FICHE LIVREE : `DICTIONNAIRE` est remplace
     a chaque version. Une ecriture ajoutee dedans disparaitrait a la
     suivante, en silence — et c'est exactement le genre de perte que ce
     carnet passe ses versions a fermer.

     ON NE MUTE JAMAIS LA FICHE LIVREE : on en rend une COPIE enrichie.
     `DICTIONNAIRE` est partage par tous les appels, et une mutation y
     survivrait a l'etat qui l'a causee — deux carnets dans deux onglets, et
     les ecritures de l'un apparaitraient chez l'autre. */
  function complementsDe(etat, sl) {
    return dictionnairePerso(etat).filter(function (f) {
      return f && f.complete && slug(f.complete) === sl;
    });
  }

  function livreeEnrichie(d, etat) {
    var comp = complementsDe(etat, slug(d.nom));
    if (!comp.length) return d;
    var aussi = (d.aussi || []).slice();
    var vus = {};
    aussi.forEach(function (a) { vus[slug(a)] = 1; });
    comp.forEach(function (f) {
      (f.aussi || []).forEach(function (a) {
        /* PAS DE DOUBLON : si la version livre plus tard l'ecriture que MB
           avait ajoutee, elle ne doit pas paraitre deux fois. Le complement
           devient alors inutile, et `complementsInutiles` le dit. */
        if (!a || vus[slug(a)]) return;
        vus[slug(a)] = 1;
        aussi.push(a);
      });
    });
    /* COPIE PLATE, et c'est assez : on ne change que `aussi`, et les autres
       champs sont lus, jamais ecrits, par ceux qui recoivent cette fiche. */
    var copie = {};
    for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) copie[k] = d[k];
    copie.aussi = aussi;
    copie.complete_par = comp.length;
    return copie;
  }

  function fondsDictionnaire(etat) {
    /* LES COMPLEMENTS NE SONT PAS DES FICHES : ils ne paraissent jamais
       seuls, ils enrichissent celle qu'ils nomment. Les lister ici les
       ferait apparaitre au parcours avec un nom vide. */
    var miennes = dictionnairePerso(etat).filter(function (f) {
      return f && !f.complete;
    });
    var livrees = DICTIONNAIRE.map(function (d) { return livreeEnrichie(d, etat); });
    return miennes.concat(livrees);
  }

  /* UN COMPLEMENT DEVENU INUTILE SE DIT, il ne se supprime pas tout seul.

     Le jour ou une version livre l'ecriture que MB avait ajoutee, son
     complement ne sert plus a rien. Le retirer en silence effacerait son
     travail sans qu'il le sache ; le garder sans le dire laisserait une
     entree morte dans ses Reglages. Le carnet le NOMME, comme il nomme les
     conflits d'homonymes — meme regle, meme ecran. */
  function complementsInutiles(etat) {
    var morts = [];
    dictionnairePerso(etat).forEach(function (f) {
      if (!f || !f.complete) return;
      var liv = ficheLivree(f.complete);
      if (!liv) { morts.push({ fiche: f, pourquoi: 'la fiche qu’il complète n’existe plus' }); return; }
      var dedans = {};
      (liv.aussi || []).forEach(function (a) { dedans[slug(a)] = 1; });
      dedans[slug(liv.nom)] = 1;
      var restantes = (f.aussi || []).filter(function (a) { return a && !dedans[slug(a)]; });
      if (!restantes.length) {
        morts.push({ fiche: f, pourquoi: 'la version livre maintenant tout ce qu’il ajoutait' });
      }
    });
    return morts;
  }

  function suggestionsDictionnaire(q, dejaVus, etat) {
    if (!q) return [];
    var debut = [], dedans = [], parMots = [], vusIci = {};
    var qm = motsCherche(q);
    fondsDictionnaire(etat).forEach(function (d) {
      /* UNE FICHE A MOI MASQUE SON HOMONYME LIVRE, sans quoi la liste en
         montrerait deux du meme nom et MB ne saurait pas laquelle il
         choisit. Le conflit, lui, se dit dans les Reglages. */
      var cle = slug(d.nom);
      if (vusIci[cle]) return;
      vusIci[cle] = 1;
      if (dejaVus.indexOf(cle) >= 0) return;
      var ecritures = [d.nom].concat(d.aussi || []);
      /* On retient L'ECRITURE qui correspond le mieux, pas seulement sa
         position : c'est elle que MB verra et gardera. A egalite, le nom
         principal passe devant, puisqu'il est le premier de la liste. */
      var meilleur = -1, gagnante = null;
      ecritures.forEach(function (e) {
        /* `slugCherche` DES DEUX COTES — voir sa définition : c'est ce qui
           fait que « epaules » retrouve une fiche écrite au singulier. */
        var p = slugCherche(e).indexOf(q);
        if (p < 0) return;
        if (meilleur < 0 || p < meilleur) { meilleur = p; gagnante = e; }
      });
      /* LE TEST PAR MOTS NE S'OUVRE QUE SI LE LITTERAL N'A RIEN RENDU.

         C'est ce qui rend le prix NUL : les frappes qui marchent
         aujourd'hui gardent leur résultat ET leur classement. Celles qui ne
         rendaient RIEN — 122 sur 320 — trouvent enfin. Le +1000 les range
         derrière toute correspondance littérale. */
      if (meilleur < 0) {
        ecritures.forEach(function (e) {
          var p = placeParMots(e, qm);
          if (p < 0) return;
          p += 1000;
          if (meilleur < 0 || p < meilleur) { meilleur = p; gagnante = e; }
        });
      }
      if (meilleur < 0) return;
      var ligne = { d: d, ecriture: gagnante, place: meilleur };
      /* TROIS PANIERS, ET LE TROISIEME EST TRIE.

         Les deux premiers sont les correspondances LITTERALES, dans leur
         ordre d'avant : commence-par, puis contient. Le troisième tient les
         correspondances par MOTS — celles qui ne rendaient RIEN — et il se
         trie par place, sinon le score calculé ne servirait à rien :
         « curl poulie » rendait les douze curls dans l'ordre du
         dictionnaire, alors que « Curl rising à la poulie » porte vraiment
         le mot tapé. */
      if (meilleur >= 1000) parMots.push(ligne);
      else if (meilleur === 0) debut.push(ligne);
      else dedans.push(ligne);
    });
    parMots.sort(function (a, b) { return a.place - b.place; });
    return debut.concat(dedans, parMots).map(function (l) {
      return entreeDictionnaire(l.d, l.ecriture);
    });
  }

  /* LE DICTIONNAIRE LIVRE, POUR LE CONSULTER.

     MB, 29/10 : « j'aimerai aussi que le dictionnaire existant soit
     consultable pour le moment dans "réglages" ».

     ELLE PASSE PAR LA MÊME RECHERCHE QUE L'ÉCRAN D'AJOUT, et c'est le
     point : taper « cable curl » ou « curl poulie » doit donner ICI ce que
     ça donne LÀ. Un second mécanisme de recherche divergerait au premier
     correctif.

     SANS SAISIE, l'ordre est celui du dictionnaire — l'ordre de LECTURE,
     par famille. Avec une saisie, c'est celui de la recherche, le mieux
     placé devant : les deux ordres disent quelque chose de différent, et
     aucun ne remplace l'autre. */
  /* MES FICHES ENTRENT DANS LE PARCOURS le 2026-11-04 (chantier 7, manque 3).

     Les deux branches ne lisaient que `DICTIONNAIRE` : une fiche que MB
     cree sortait de la RECHERCHE (par `suggestionsDictionnaire`, qui lit le
     fonds complet) mais d'AUCUNE des listes qu'on feuillette. Il pouvait
     donc creer un exercice et ne le retrouver nulle part en parcourant.

     ON EMPLOIE `fondsDictionnaire`, qui existait deja et que la recherche
     utilise : perso d'abord, puis livrees. Et on DEDOUBLONNE PAR SLUG, avec
     la meme regle qu'elle — « une fiche a moi masque son homonyme livre,
     sans quoi la liste en montrerait deux du meme nom et MB ne saurait pas
     laquelle il choisit ». Le conflit, lui, se dit dans les Reglages. */
  function fondsSansHomonyme(etat) {
    var vus = {}, sortie = [];
    fondsDictionnaire(etat).forEach(function (d) {
      var cle = slug(d.nom);
      if (vus[cle]) return;
      vus[cle] = 1;
      sortie.push(d);
    });
    return sortie;
  }

  function fichesDuDictionnaire(etat, saisie) {
    var q = slugCherche(saisie || '');
    var fonds = fondsSansHomonyme(etat);
    if (!q) return fonds;
    var vus = {}, sortie = [];
    suggestionsDictionnaire(q, [], etat || {}).forEach(function (x) {
      var nom = x.entree || x.nom;
      if (vus[nom]) return;
      vus[nom] = 1;
      /* ON CHERCHE DANS LE FONDS, plus seulement dans les livrees : c'est
         exactement le defaut — la recherche trouvait la fiche perso, et
         cette boucle ne savait pas la retrouver pour l'afficher. */
      fonds.forEach(function (d) { if (d.nom === nom) sortie.push(d); });
    });
    return sortie;
  }

  /* LE DICTIONNAIRE RANGÉ PAR GROUPE DE MUSCLES.

     MB, 29/10 : « je veux que les mouvements soient classés par groupes
     [...] On classe par groupe de muscles (Biceps, Triceps etc etc) ».

     LES GROUPES SONT CEUX DU SUIVI, `REGIONS_MUSCLE` : ce sont exactement
     les mots qu'il emploie. En écrire une seconde liste ici donnerait deux
     vocabulaires pour une même idée, et l'un périmerait.

     UN MOUVEMENT PARAÎT DANS PLUSIEURS GROUPES, et c'est juste : un curl
     travaille le biceps ET les fléchisseurs. Mesure du 29/10 : 2,6 groupes
     par mouvement en moyenne, 5 au maximum — les 62 fiches font 159 lignes.

     POURQUOI PAS UN SEUL GROUPE : il faudrait un muscle PRINCIPAL, et une
     fiche livrée n'en porte pas — elle ne garde que des identifiants, sans
     rang. Prendre le premier serait une invention : « Dips prise serrée »
     commence par le deltoïde, alors que le moteur est le triceps.

     LE GROUPE SE DÉRIVE DES MUSCLES, jamais d'une liste écrite à côté —
     même discipline que `musclesDeLaRegion`. */
  function fichesParGroupe(etat, saisie) {
    var l = fichesDuDictionnaire(etat, saisie);
    var groupes = GROUPES_DICO.map(function (r) {
      return {
        id: r.id,
        nom: r.nom,
        /* LE GROUPE EST ECRIT SUR LA FICHE, pas deduit de ses muscles. MB,
           29/10 : « tu as le même exo dans plusieurs catégories [...] on le
           retrouve uniquement dans Biceps, le muscle le plus travaillé
           prime ». Le déduire remettait un curl dans deux groupes. */
        fiches: l.filter(function (d) { return d.groupe === r.id; })
      };
    });

    /* ---- « LES MIENNES » — un groupe qui n'existe que s'il y en a ----

       Entré le 2026-11-04 (chantier 7, manque 3). Une fiche que MB crée ne
       porte aucun `groupe`, et les 57 livrées en portent toutes un : elle
       tombait donc hors de tous les groupes, invisible au parcours.

       ON NE DEDUIT RIEN DE SES MUSCLES. Ils portent un groupe, mais celui
       du SUIVI (`torse_av`…), pas celui du dictionnaire — mesure du 04/11 :
       `musclesDeLaRegion('biceps')` rend zéro. Faire le pont demanderait
       41 rattachements que MB n'a pas choisis, et le commentaire ci-dessus
       refuse déjà cette déduction pour les fiches livrées.

       IL NE COUTE RIEN QUAND IL EST VIDE : pas de fiche à soi, pas de
       groupe, pas un caractère à l'écran. Et il vient EN DERNIER — les six
       groupes du carnet sont ce qu'on feuillette, le sien est une réserve.

       LE JOUR OU MB VOUDRA RANGER SES FICHES DANS LES SIX, il faudra le lui
       DEMANDER à la création : c'est sa décision, pas une évidence. */
    var miennes = l.filter(function (d) { return !d.groupe; });
    if (miennes.length) {
      groupes.push({ id: 'a_moi', nom: 'Les miennes', fiches: miennes });
    }
    return groupes;
  }

  /* Le nom lisible d'un groupe, pour un ecran qui n'a que l'identifiant. */
  function nomGroupeDico(id) {
    var g = GROUPES_DICO.filter(function (x) { return x.id === id; })[0];
    return g ? g.nom : null;
  }

  /* Suggestions pour l'autocomplétion. MES EXERCICES D'ABORD, puis le
     dictionnaire — decision de MB du 2026-10-23. L'ordre n'est pas un
     detail : ce que MB a ecrit lui-meme passe toujours devant une entree
     qu'on lui propose, et une entree deja presente a son catalogue ne
     reapparait pas en double.

     Classement, de chaque cote : commence par la saisie d'abord, puis le
     plus recemment vu. */
  function suggestions(etat, saisie, limite) {
    /* LA MEME REGLE DES DEUX COTES DE LA LISTE : mes exercices et le
       dictionnaire. Les traiter differemment ferait apparaitre une fiche
       et disparaitre mon propre exercice pour la meme frappe. */
    var q = slugCherche(saisie);
    var n = limite || 8;
    var l = parRecence(etat.exercices);
    if (!q) return l.slice(0, n);
    var debut = [], dedans = [], parMots = [];
    var qm = motsCherche(saisie);
    for (var i = 0; i < l.length; i++) {
      var p = slugCherche(l[i].nom).indexOf(q);
      if (p === 0) { debut.push(l[i]); continue; }
      if (p > 0) { dedans.push(l[i]); continue; }
      /* MES EXERCICES SUIVENT LA MEME REGLE QUE LE DICTIONNAIRE : les
         traiter différemment ferait apparaître une fiche et disparaître
         mon propre exercice pour la même frappe. Et ils gardent le même
         rang : derrière les correspondances littérales, triés par place. */
      var pm = placeParMots(l[i].nom, qm);
      if (pm >= 0) parMots.push({ x: l[i], place: pm });
    }
    parMots.sort(function (a, b) { return a.place - b.place; });
    dedans = dedans.concat(parMots.map(function (o) { return o.x; }));
    /* UN NOM QUI EST AU DICTIONNAIRE Y RESTE.

       MB, 28/10 : « quand je selectionne un exo dans le dico, ce dernier a
       l'air de disparaitre du dico et prend les specificites que j'avais
       selectionne ». C'etait exact : employer une entree la recopiait au
       catalogue, et le catalogue passant devant, la fois suivante elle
       revenait comme SON exercice — sans jeton jaune, et en re-remplissant
       le type de charge, la prise et les outils de la derniere fois.

       Elle est donc rendue comme ce qu'elle est : une entree de
       dictionnaire. Le jeton reste, et elle ne remplit QUE les muscles —
       le contrat ecrit le 23/10. Ses specificites, MB les repose a chaque
       fois, et c'est ce qu'il demande. */
    var miens = debut.concat(dedans).map(function (x) {
      var d = ficheDictionnaire(x.nom, etat);
      return d ? entreeDictionnaire(d, x.nom) : x;
    });
    if (miens.length >= n) return miens.slice(0, n);
    /* ---- LA CLE D'EXCLUSION EST LA FICHE, PAS L'ECRITURE ----

       MB, 28/10 : « j'ai sélectionné Triceps poulie, et maintenant quand je
       cherche un exo et que je note Triceps, je vois deux fois triceps
       poulie, pourquoi ?? »

       Parce que cette liste portait `x.slug` — le slug de l'ÉCRITURE
       retenue, « triceps poulie » — alors que `suggestionsDictionnaire`
       compare au slug du NOM PRINCIPAL, « extension triceps ». Deux clés
       pour un seul objet : l'exclusion ne mordait pas, la fiche repassait,
       et comme elle retient l'écriture la mieux placée elle repassait SOUS
       LE MÊME NOM.

       MESURE : ce n'était pas le triceps. Sur les 157 écritures du
       dictionnaire, 152 produisaient le doublon — autrement dit presque
       chaque fois que MB garde le nom que le carnet lui a proposé.

       CE QUE ÇA COÛTE, compté avant d'écrire : une requête qui touche à la
       fois l'écriture possédée et la fiche ne proposera plus le nom
       principal. Les lettres du nom principal le retrouvent — posséder
       « Triceps poulie » n'empêche pas « extension » de rendre « Extension
       triceps ». On échange un nom atteignable autrement contre 152
       doublons. */
    var vus = [];
    miens.forEach(function (x) {
      vus.push(x.slug);
      if (x.entree) vus.push(slug(x.entree));
    });
    return miens.concat(suggestionsDictionnaire(q, vus, etat)).slice(0, n);
  }

  /* ---------- migration, À LA LECTURE ----------

     Même principe que normaliserDouleurs() : une sauvegarde ancienne se relit
     intégralement, et rien n'est réécrit sur le disque tant que l'app n'écrit
     pas d'elle-même. Deux conversions.

     1. `typeCharge: 'duree'` détournait la colonne REPS en secondes. L'exercice
        devient « charge en kilos, colonnes charge + durée », et ses secondes
        passent de repsReel à dureeReel, là où elles auraient toujours dû être.
        AUCUN chiffre du passé ne bouge : sans colonne reps, il n'y a rien à
        multiplier, donc pas de tonnage — exactement comme avant, où le type
        'duree' portait tonnage: false.

     2. Le type de série « échauffement » n'existe plus. Les séries qui le
        portaient deviennent normales. Là non plus rien ne bouge : un
        échauffement comptait déjà dans le tonnage comme une série de travail.
        Seule la colonne PRÉCÉDENT se décale, et dans le bon sens : elle
        indexait par rang DANS LE TYPE, et ces séries rejoignent le rang des
        normales, qui est celui qu'on compare. */
  function migrer(etat) {
    function unExercice(ex) {
      if (!ex || typeof ex !== 'object') return;

      if (ex.typeCharge === 'duree') {
        ex.typeCharge = 'kg';
        ex.colonnes = ['charge', 'duree'];
        (ex.series || []).forEach(function (s) {
          if (!s) return;
          if (!s.dureeReel && s.repsReel) { s.dureeReel = s.repsReel; s.repsReel = ''; }
          if (!s.dureeCible && s.repsCible) { s.dureeCible = s.repsCible; s.repsCible = ''; }
        });
      }
      ex.colonnes = colonnes(ex);
      /* Le cote n'est pas invente : absent, il reste null. */
      ex.cote = coteValide(ex.cote);
      ex.muscles = muscles(ex);
      ex.prise = priseValide(ex.prise);

      (ex.series || []).forEach(function (s) {
        if (!s) return;
        if (s.dureeReel == null) s.dureeReel = '';
        if (s.dureeCible == null) s.dureeCible = '';
        if (s.type === 'echauffement') s.type = 'normale';
        if (!TYPES_SERIE[s.type]) s.type = 'normale';
      });
    }

    (etat.exercices || []).forEach(unExercice);
    (etat.programmes || []).forEach(function (p) { (p.exercices || []).forEach(unExercice); });
    if (etat.routineRecup) (etat.routineRecup.exercices || []).forEach(unExercice);
    (etat.routinesRecup || []).forEach(function (r) {
      if (r) (r.exercices || []).forEach(unExercice);
    });
    (etat.seances || []).forEach(function (s) {
      if (s && (s.type === 'muscu' || s.type === 'recup')) (s.exercices || []).forEach(unExercice);
    });
    return etat;
  }

  /* ---------- fabriques ---------- */

  function serieProgramme(modele) {
    modele = modele || {};
    return { id: uid('sp'), type: modele.type || 'normale',
             repsCible: modele.repsCible || '', chargeCible: modele.chargeCible || '',
             dureeCible: modele.dureeCible || '' };
  }

  function garderSepare(x, modele) { if (modele.separe) x.separe = true; return x; }

  function exerciceProgramme(modele) {
    modele = modele || {};
    return garderSepare({
      id: uid('ep'), ordre: 0,
      nom: modele.nom || '', slug: slug(modele.nom || ''),
      aw: !!modele.aw, typeCharge: modele.typeCharge || 'kg',
      colonnes: colonnes(modele), cote: coteValide(modele.cote),
      prise: priseValide(modele.prise), muscles: muscles(modele),
      forces: (modele.forces || []).slice(),
      structures: (modele.structures || []).slice(),
      outils: (modele.outils || []).slice(), reglages: reglagesDe(modele),
      consigne: modele.consigne || '',
      reposSecondes: modele.reposSecondes == null ? 120 : modele.reposSecondes,
      series: (modele.series || []).map(serieProgramme)
    }, modele);
  }

  function programme(nom) {
    return { id: uid('pr'), nom: nom || '', description: '', archive: false,
             creeLe: aujourdHui(), exercices: [] };
  }

  function renumeroter(liste) {
    for (var i = 0; i < liste.length; i++) liste[i].ordre = i;
    return liste;
  }

  /* La séance est une COPIE. Aucune référence vivante vers le programme. */
  function serieDepuisProgramme(sp) {
    return { id: uid('ss'), type: sp.type,
             repsCible: sp.repsCible || '', chargeCible: sp.chargeCible || '',
             dureeCible: sp.dureeCible || '',
             repsReel: '', chargeReel: '', dureeReel: '',
             rpe: null, faite: false, faiteA: null };
  }

  function exerciceSeanceDepuisProgramme(ep) {
    return garderSepare({
      id: uid('es'), ordre: ep.ordre,
      origine: ep.id,   // de quel exercice du programme il vient : deux homonymes se distinguent
      nom: ep.nom, slug: ep.slug || slug(ep.nom),
      aw: !!ep.aw, typeCharge: ep.typeCharge || 'kg',
      colonnes: colonnes(ep), cote: coteValide(ep.cote),
      prise: priseValide(ep.prise), muscles: muscles(ep),
      forces: (ep.forces || []).slice(),
      structures: (ep.structures || []).slice(),
      outils: (ep.outils || []).slice(), reglages: reglagesDe(ep),
      consigne: ep.consigne || '',
      reposSecondes: ep.reposSecondes == null ? 120 : ep.reposSecondes,
      series: (ep.series || []).map(serieDepuisProgramme)
    }, ep);
  }

  function serieSeanceVierge(modele) {
    modele = modele || {};
    return { id: uid('ss'), type: modele.type || 'normale',
             repsCible: modele.repsCible || '', chargeCible: modele.chargeCible || '',
             dureeCible: modele.dureeCible || '',
             repsReel: '', chargeReel: '', dureeReel: '',
             rpe: null, faite: false, faiteA: null };
  }

  function exerciceSeanceVierge(modele) {
    modele = modele || {};
    var neuf = garderSepare({
      id: uid('es'), ordre: 0,
      nom: modele.nom || '', slug: slug(modele.nom || ''),
      aw: !!modele.aw, typeCharge: modele.typeCharge || 'kg',
      colonnes: colonnes(modele), cote: coteValide(modele.cote),
      prise: priseValide(modele.prise), muscles: muscles(modele),
      forces: (modele.forces || []).slice(),
      structures: (modele.structures || []).slice(),
      outils: (modele.outils || []).slice(), reglages: reglagesDe(modele),
      consigne: modele.consigne || '',
      reposSecondes: modele.reposSecondes == null ? 120 : modele.reposSecondes,
      series: (modele.series && modele.series.length ? modele.series.map(serieSeanceVierge)
                                                     : [serieSeanceVierge()])
    }, modele);
    if (modele.origine) neuf.origine = modele.origine;   // duplique en seance : meme origine
    return neuf;
  }

  function seanceMuscu(prog) {
    var s = {
      id: uid('se'), type: 'muscu', date: aujourdHui(), heure: new Date().toISOString(),
      programmeId: prog ? prog.id : null, programmeNom: prog ? prog.nom || 'Sans nom' : null,
      dureeMin: null, rpeGlobal: null, note: '', douleurs: [], exercices: []
    };
    if (prog) s.exercices = renumeroter(prog.exercices.map(exerciceSeanceDepuisProgramme));
    return s;
  }

  /* ---------- récupération ----------

     L'élastique quotidien, faible résistance, beaucoup de répétitions. Ce
     n'est pas une séance de travail et ça n'a rien à faire dans le tonnage :
     cent répétitions à l'élastique noieraient le compte de séries d'une
     semaine. C'est une ROUTINE — définie une fois — qu'on coche jour après
     jour, et ce qu'on veut en lire est la régularité, pas la charge.

     Elle réutilise la forme d'un programme, et sa journée celle d'une séance :
     ce sont les mêmes exercices, les mêmes colonnes, la même ligne de saisie.
     Seul `type: 'recup'` la distingue — ce qui suffit au journal pour la ranger
     et à seancesMuscuTriees() pour l'ignorer, donc au tonnage pour ne pas la
     voir. */

  function routineRecupVierge(nom) {
    var p = programme(nom || 'Ma routine de récupération');
    p.description = 'Élastique, faible résistance, beaucoup de répétitions. '
                  + 'À cocher chaque jour.';
    return p;
  }

  /* ---------- PLUSIEURS SÉANCES DE RÉCUP, NOMMÉES ----------

     MB, 28/10 : « j'aimerai pouvoir ajouter des seances de recup et non pas
     juste une, actuellement cela me limite, et niveau validation ce serait
     plus simple, je valide le nom qui a les exos a l'interieur ».

     LA MIGRATION NE JETTE RIEN. L'ancienne clé `routineRecup` portait UNE
     routine ; elle devient la première de la liste. Et on continue à
     l'ÉCRIRE : si le service worker resert un jour une version antérieure,
     elle y retrouve au moins la première séance au lieu d'un écran vide.
     Deux lignes, et un retour arrière qui ne coûte rien. */
  function routinesRecup(etat) {
    if (!etat) return [];
    if (!Array.isArray(etat.routinesRecup)) etat.routinesRecup = [];
    /* L'unique d'avant entre dans la liste si elle n'y est pas déjà. */
    if (etat.routineRecup && typeof etat.routineRecup === 'object') {
      var la = etat.routineRecup, dedans = false;
      etat.routinesRecup.forEach(function (r) { if (r && r.id === la.id) dedans = true; });
      if (!dedans) etat.routinesRecup.unshift(la);
    }
    return etat.routinesRecup;
  }

  /* Le pont vers l'ancienne clé, tenu à jour après chaque écriture.

     IL NE PASSE PAS PAR `routinesRecup`, ET C'EST LE POINT. Celle-ci
     REMETTRAIT `etat.routineRecup` dans la liste si elle n'y est plus —
     c'est sa raison d'être. Appelée après une suppression, elle ressuscitait
     donc la séance qu'on venait d'enlever : le banc l'a attrapé du premier
     coup (« il en reste une · attendu 1 · obtenu 2 »). Ici on lit la liste
     TELLE QU'ELLE EST. */
  function tenirRoutineRecup(etat) {
    if (!etat) return;
    var l = Array.isArray(etat.routinesRecup) ? etat.routinesRecup : [];
    etat.routineRecup = l.length ? l[0] : null;
  }

  function ajouterRoutineRecup(etat, nom) {
    var l = routinesRecup(etat);
    var r = routineRecupVierge(nom || ('Séance de récup ' + (l.length + 1)));
    l.push(r);
    tenirRoutineRecup(etat);
    return r;
  }

  function supprimerRoutineRecup(etat, id) {
    var l = routinesRecup(etat), i = -1;
    for (var k = 0; k < l.length; k++) if (l[k] && l[k].id === id) i = k;
    if (i < 0) return false;
    l.splice(i, 1);
    tenirRoutineRecup(etat);
    return true;
  }

  function routineRecupPar(etat, id) {
    var l = routinesRecup(etat);
    for (var i = 0; i < l.length; i++) if (l[i] && l[i].id === id) return l[i];
    return null;
  }

  /* La journée porte le NOM de sa séance, pas seulement son identifiant :
     une séance supprimée ne doit pas rendre illisibles les journées déjà
     faites. Le nom est une COPIE, comme les exercices — renommer la séance
     ne réécrit pas le passé. */
  function seanceRecup(routine) {
    var s = { id: uid('re'), type: 'recup', date: aujourdHui(),
              heure: new Date().toISOString(), note: '', douleurs: [],
              routineId: routine && routine.id || null,
              routineNom: routine && routine.nom || '', exercices: [] };
    if (routine) {
      s.exercices = renumeroter((routine.exercices || []).map(exerciceSeanceDepuisProgramme));
    }
    return s;
  }

  function seancesRecupTriees(etat) {
    return (etat.seances || []).filter(function (s) { return s && s.type === 'recup'; })
      .sort(function (a, b) {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return String(b.heure || '').localeCompare(String(a.heure || ''));
      });
  }

  /* Sans `routineId`, la PREMIÈRE journée de récup de la date — ce que
     faisait cette fonction quand il n'y avait qu'une routine, et ce dont
     plusieurs appels dépendent encore. Avec, celle de CETTE séance. */
  function recupDuJour(etat, date, routineId) {
    date = date || aujourdHui();
    var l = etat.seances || [];
    for (var i = 0; i < l.length; i++) {
      var s = l[i];
      if (!s || s.type !== 'recup' || s.date !== date) continue;
      if (routineId == null) return s;
      if (s.routineId === routineId) return s;
    }
    return null;
  }

  /* Toutes les journées de récup d'une date : il peut y en avoir une par
     séance validée. Les statistiques, elles, comptent les DATES distinctes
     — faire deux séances un mardi reste un jour, et la série ne s'emballe
     pas. */
  function recupsDuJour(etat, date) {
    date = date || aujourdHui();
    return (etat.seances || []).filter(function (s) {
      return s && s.type === 'recup' && s.date === date;
    });
  }

  /* Combien de SÉANCES de récup faites aujourd'hui, sur combien de définies.
     C'est le compte du geste de MB : « je valide le nom qui a les exos a
     l'interieur ». */
  function compteJourneeRecup(etat, date) {
    var l = routinesRecup(etat), faites = 0;
    /* CELLES QUI EXISTENT : une journee dont la seance a ete supprimee reste au
       Journal, mais « 1 / 1 faite » parlait d'une autre. */
    l.forEach(function (r) { if (r && recupFaite(recupDuJour(etat, date, r.id))) faites += 1; });
    return { faites: faites, total: l.length };
  }

  /* Un jour compte comme FAIT des qu'une ligne est validee : une routine a
     moitie faite reste une journee ou l'on s'y est mis, et c'est ce qui
     entretient l'habitude. Le detail (3 sur 5) est rendu a part, pour que
     l'ecran puisse le dire sans avoir a recompter. */
  function recupFaite(se) {
    if (!se) return false;
    return (se.exercices || []).some(function (ex) {
      return (ex.series || []).some(function (s) { return s.faite; });
    });
  }

  /* LES SERIES FAITES, RESUMEES. Quatre series identiques se disent
     « 4 × 50 reps » ; des series differentes se listent, parce que les
     resumer les perdrait.

     LE SEPARATEUR CHANGE QUAND LE TEXTE PORTE DEJA UN « × » : « 4 × 20 ×
     12 kg » se lit de trois facons, « 4 séries · 20 × 12 kg » d'une seule.
     Le cas arrive des qu'un exercice a charge ET reps. */
  function resumeSeriesFaites(exo, court) {
    var faites = (exo && exo.series || []).filter(function (s) {
      return s && s.faite;
    });
    if (!faites.length) return '';
    var textes = faites.map(function (s) { return texteSerie(exo, s, court); });
    var memes = textes.every(function (t) { return t === textes[0]; });
    if (!memes) return textes.join('  ');
    if (textes.length === 1) return textes[0];
    return textes[0].indexOf('×') >= 0
      ? textes.length + ' séries · ' + textes[0]
      : textes.length + ' × ' + textes[0];
  }

  /* Combien d'EXERCICES — le compte suit le GESTE, pas la donnee.

     1.38.0 comptait les series, parce que l'ecran en donnait une a cocher
     par serie. MB, 28/10 : « je n'avais qu'une fois a valider […] ne peut on
     pas valider UNE fois les 4 series ? » Un ✓ par exercice : le compte en
     dit donc autant, sinon deux exercices affichaient « 2 / 5 faits » pour
     deux appuis.

     `some` et non `every` : les quatre series basculent ensemble aujourd'hui,
     mais une journee ecrite par 1.38.0 a pu rester a deux sur quatre, et elle
     a bien ete faite. C'est aussi ce que lit `recupFaite`. */
  function compteRecup(se) {
    var total = 0, faits = 0;
    /* DEUX BRAS, UN EXERCICE — fait quand les deux le sont. */
    groupesBras(se && se.exercices || []).forEach(function (g) {
      total += 1;
      if (g.every(function (ex) { return (ex.series || []).some(function (s) { return s.faite; }); })) faits += 1;
    });
    return { faits: faits, total: total };
  }

  /* Combien de jours faits sur les N derniers, et depuis combien de jours
     d'affilee. La serie en cours ne se casse PAS parce qu'aujourd'hui n'est
     pas encore coche : on la compte depuis hier tant que la journee n'est pas
     finie — sinon elle afficherait zero chaque matin. */
  function statsRecup(etat, jours) {
    jours = jours || 7;
    var faits = {};
    seancesRecupTriees(etat).forEach(function (se) {
      if (recupFaite(se)) faits[se.date] = true;
    });

    function jourDecale(n) {
      var d = new Date();
      d.setDate(d.getDate() - n);
      var z = function (x) { return (x < 10 ? '0' : '') + x; };
      return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
    }

    var dans = 0;
    for (var i = 0; i < jours; i++) if (faits[jourDecale(i)]) dans += 1;

    var depart = faits[jourDecale(0)] ? 0 : 1;
    var serie = 0;
    for (var j = depart; j < 400; j++) {
      if (!faits[jourDecale(j)]) break;
      serie += 1;
    }

    return { fenetre: jours, joursFaits: dans, serie: serie,
             aujourdHuiFait: !!faits[jourDecale(0)] };
  }

  /* La regularite dit si le geste tient ; elle ne dit PAS s'il progresse. Une
     reeducation qui ne monte jamais en charge ne soigne rien, et c'est le
     reproche le plus courant qu'on puisse faire a un carnet d'habitudes.

     On compte en REPS et en SECONDES, pas en kilos : l'elastique n'a pas de
     charge chiffree, et c'est tres bien ainsi. */
  function volumeRecupParSemaine(etat, nbSemaines) {
    var par = {}, ordre = [];
    seancesRecupTriees(etat).forEach(function (se) {
      if (!recupFaite(se)) return;
      var sem = semaineDe(se.date);
      if (!par[sem]) {
        par[sem] = { semaine: sem, reps: 0, tempsSousTension: 0, series: 0, jours: 0 };
        ordre.push(sem);
      }
      par[sem].jours += 1;
      (se.exercices || []).forEach(function (ex) {
        var aR = aColonne(ex, 'reps'), aD = aColonne(ex, 'duree');
        (ex.series || []).forEach(function (s) {
          if (!s.faite) return;
          par[sem].series += 1;
          var rp = aR ? nombre(s.repsReel) : null;
          var dr = aD ? secondes(s.dureeReel) : null;
          if (rp != null) par[sem].reps += rp;
          if (dr != null) par[sem].tempsSousTension += dr;
        });
      });
    });
    return ordre.sort().slice(-(nbSemaines || 8))
      .map(function (s) { return par[s]; }).reverse();
  }

  function seanceSparring() {
    return { id: uid('sp'), type: 'sparring', date: aujourdHui(), heure: new Date().toISOString(),
             club: '', dureeMin: null, rounds: null, style: '', cote: null, partenaires: '',
             technique: '', ressenti: '', note: '', douleurs: [],
             intensite: '', echauffe: null, tours: [] };
  }

  /* ---------- LE SPARRING TOUR PAR TOUR (1.97.0) ----------

     TOUT EST FACULTATIF. Un sparring sans tour reste ce qu'il etait, et un tour
     n'a besoin que de son resultat :

       { id, resultat: 'gagne'|'perdu'|'nul', cote: 'droit'|'gauche'|null,
         avec: 'Marc', style: 'hook'|'toproll'|'press'|'', fin: '', depart: '',
         fautes: [], epaule: false }

     `fin` dit comment il a ete gagne, ou CE QUI A LACHE EN PREMIER s'il est
     perdu : les deux listes ne partagent aucun id sans le meme sens. */
  var RESULTATS = [
    { id: 'gagne', nom: 'Gagné' }, { id: 'perdu', nom: 'Perdu' }, { id: 'nul', nom: 'Sans décision' }
  ];
  /* `serie` : ce qui, au carnet, travaille la meme chose. Deux FAITS poses cote
     a cote ; l'ecran ne dit jamais que l'un explique l'autre. */
  var LACHES = [
    { id: 'doigts',    nom: 'Doigts',      serie: { muscle: 'flechisseurs_doigts', nom: 'doigts' } },
    { id: 'poignet',   nom: 'Poignet',     serie: { force: 'cupping', nom: 'cupping' } },
    { id: 'pronation', nom: 'Pronation',   serie: { force: 'pronation', nom: 'pronation' } },
    { id: 'ouvert',    nom: 'Bras ouvert', serie: { force: 'back_pressure', nom: 'back pressure' } },
    { id: 'epaule',    nom: 'Épaule' },
    { id: 'souffle',   nom: 'Souffle' },
    { id: 'faute',     nom: 'Faute' }
  ];
  var FINS = [
    { id: 'toproll', nom: 'Toproll' }, { id: 'hook', nom: 'Hook' },
    { id: 'press', nom: 'Press' }, { id: 'side', nom: 'Side pressure' }
  ];
  var DEPARTS = [
    { id: 'libre', nom: 'Prise libre' }, { id: 'arbitre', nom: 'Prise arbitre' }, { id: 'sangle', nom: 'Sangle' }
  ];
  var FAUTES = [
    { id: 'depart', nom: 'Faux départ', nb: ['faux départ', 'faux départs'] },
    { id: 'coude', nom: 'Coude levé', nb: ['coude levé', 'coudes levés'] },
    { id: 'main', nom: 'Main lâchée', nb: ['main lâchée', 'mains lâchées'] }
  ];
  var INTENSITES = [
    { id: 'technique', nom: 'Technique' }, { id: 'mixte', nom: 'Mixte' }, { id: 'fond', nom: 'À fond' }
  ];
  /* Un tour se tire dans UN style : « mixte » decrit une soiree. */
  function stylesDeTour() { return STYLES.filter(function (s) { return s.id !== 'mixte'; }); }
  function nomDans(liste, id) {
    return (liste.filter(function (x) { return x.id === id; })[0] || { nom: '' }).nom;
  }
  function toursDe(sp) { return (sp && Array.isArray(sp.tours) ? sp.tours : []).filter(Boolean); }
  function nomsPartenaires(txt) {
    return String(txt || '').split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  /* LA MEME PERSONNE ? `slug` efface ce qui n'est pas latin : « Иван », « ? » et
     un tour SANS adversaire valaient tous '' — donc la meme personne. Cette cle
     n'est vide que pour un nom vide, et « Marc (90 kg) » est « Marc ». */
  function sansParenthese(n) { return String(n || '').replace(/\s*\([^)]*\)\s*$/, '').trim() || String(n || '').trim(); }
  function clePersonne(n) { var x = sansParenthese(n); return slug(x) || x.toLowerCase(); }
  /* « Partenaires » est du texte libre depuis toujours (« Marc, 90 kg », « tres
     fort ») : un poids ou un niveau n'est pas quelqu'un. */
  function estUnNom(n) {
    return !!clePersonne(n) && n.length <= 24 && !/^[\d?\-.]/.test(n)
      && !/^(tres|niveau|plus|moins|assez|debutant|confirme|avance|expert)( |$)/.test(slug(n));
  }

  /* LE TOUR SUIVANT REPREND LE PRECEDENT — bras, adversaire, style, depart :
     c'est ce qui le fait tenir en trois appuis. Le premier prend ce que la fiche
     sait deja, quand elle ne sait qu'UNE chose. */
  function nouveauTour(sp, resultat) {
    var l = toursDe(sp), d = l[l.length - 1], noms = nomsPartenaires(sp.partenaires).map(sansParenthese);
    return { id: uid('to'), resultat: resultat,
             cote: d ? d.cote : autreBras(sp.cote) ? sp.cote : null,
             avec: d ? d.avec : noms.length === 1 && estUnNom(noms[0]) ? noms[0] : '',
             style: d ? d.style : sp.style === 'mixte' ? '' : sp.style || '',
             fin: '', depart: d ? d.depart : '', fautes: [], epaule: false };
  }
  function bilanTours(tours) {
    var r = { gagne: 0, perdu: 0, nul: 0 };
    tours.forEach(function (t) { if (r[t.resultat] != null) r[t.resultat] += 1; });
    return r;
  }
  function texteBilan(b) {
    var l = [];
    if (b.gagne) l.push(b.gagne + (b.gagne > 1 ? ' gagnés' : ' gagné'));
    if (b.perdu) l.push(b.perdu + (b.perdu > 1 ? ' perdus' : ' perdu'));
    if (b.nul) l.push(b.nul + ' sans décision');
    return l.join(', ');
  }
  function texteTour(t) {
    return nomDans(RESULTATS, t.resultat) + (t.fin ? ', ' + nomDans(t.resultat === 'perdu' ? LACHES : FINS, t.fin).toLowerCase() : '');
  }
  /* Le bras de la fiche, ET ceux des tours : on oublie la case du haut quand on
     a dit le bras de chaque tour. */
  function cotesDuSparring(sp) {
    var r = cotesCouverts(sp.cote).slice();
    toursDe(sp).forEach(function (t) { if (autreBras(t.cote) && r.indexOf(t.cote) < 0) r.push(t.cote); });
    return r;
  }

  function coteDuSparring(sp) { var l = cotesDuSparring(sp); return l.length > 1 ? 'deux' : l[0] || null; }
  /* Des tours notes sans avoir rempli « Rounds » en sont quand meme. */
  function roundsDuSparring(sp) { return Math.max(Number(sp.rounds) || 0, toursDe(sp).length); }
  /* Ceux de la ligne « Partenaires », puis ceux des tours. LES TOURS N'ECRIVENT
     PAS dans cette ligne : un nom touche par erreur y restait, et devenait une
     rencontre jamais faite. */
  function partenairesDuSparring(sp) {
    var vus = {};
    return nomsPartenaires(sp.partenaires).concat(toursDe(sp).map(function (t) { return t.avec || ''; })).filter(function (n) {
      var c = clePersonne(n), ok = c && !vus[c];
      vus[c] = true;
      return ok;
    });
  }

  /* ---------- LES ADVERSAIRES ----------

     UN NOM, PAS UN NUMERO : les partenaires sont ecrits en toutes lettres depuis
     le premier jour, et un tour porte donc un nom lui aussi. La FICHE, elle,
     n'existe que si on y ecrit quelque chose. */
  function ficheAdversaire(etat, nom) {
    var s = clePersonne(nom);
    return s ? (etat.adversaires || []).filter(function (a) { return a && clePersonne(a.nom) === s; })[0] || null : null;
  }
  function adversaires(etat) {
    var par = {}, ordre = [];
    function voir(nom, date) {
      var s = clePersonne(nom);
      if (!s) return null;
      if (!par[s]) { par[s] = { nom: nom, slug: s, derniere: null, tours: [], fiche: null }; ordre.push(s); }
      if (date && (!par[s].derniere || date > par[s].derniere)) par[s].derniere = date;
      return par[s];
    }
    (etat.adversaires || []).forEach(function (a) { var x = a && voir(a.nom, null); if (x) { x.fiche = a; x.nom = a.nom; } });
    (etat.seances || []).forEach(function (se) {
      if (!se || se.type !== 'sparring') return;
      nomsPartenaires(se.partenaires).map(sansParenthese).filter(estUnNom).forEach(function (n) { voir(n, se.date); });
      toursDe(se).forEach(function (t) { var x = t.avec && voir(t.avec, se.date); if (x) x.tours.push(t); });
    });
    return ordre.map(function (s) { return par[s]; }).sort(function (a, b) {
      return String(b.derniere || '').localeCompare(String(a.derniere || '')) || a.nom.localeCompare(b.nom);
    });
  }
  /* RENOMMER SUIT PARTOUT, sinon le bilan se couperait en deux. Rend false si le
     nom appartient deja a une AUTRE fiche : fondre deux notes ne se devine pas. */
  function renommerAdversaire(etat, ancien, neuf) {
    var a = clePersonne(ancien), n = String(neuf || '').replace(/[,;\n]/g, ' ').trim(), autre = ficheAdversaire(etat, n);
    if (!a || !clePersonne(n)) return false;
    if (autre && clePersonne(n) !== a && ficheAdversaire(etat, ancien)) return false;
    (etat.seances || []).forEach(function (se) {
      if (!se || se.type !== 'sparring') return;
      toursDe(se).forEach(function (t) { if (t.avec && clePersonne(t.avec) === a) t.avec = n; });
      var l = nomsPartenaires(se.partenaires);
      if (l.some(function (x) { return clePersonne(x) === a; })) {
        var vus = {};
        se.partenaires = l.map(function (x) {
          /* « Marc (90 kg) » garde sa parenthese. */
          return clePersonne(x) === a ? n + x.slice(sansParenthese(x).length) : x;
        }).filter(function (x) { var c = clePersonne(x), neuf = !vus[c]; vus[c] = true; return neuf; }).join(', ');
      }
    });
    var f = ficheAdversaire(etat, ancien);
    if (f) f.nom = n;
    return true;
  }

  /* ---------- OU CA LACHE ---------- */
  function sparringsDepuis(etat, depuisJours) {
    return (etat.seances || []).filter(function (se) {
      return se && se.type === 'sparring' && (depuisJours == null || joursDepuis(se.date) < depuisJours);
    });
  }
  /* Par bras : combien de tours perdus, combien disent ce qui a lache, et quoi. */
  function ouCaLache(etat, depuisJours) {
    var r = {};
    ['gauche', 'droit', ''].forEach(function (c) { r[c] = { perdus: 0, dits: 0, par: {} }; });
    sparringsDepuis(etat, depuisJours).forEach(function (se) {
      toursDe(se).forEach(function (t) {
        if (t.resultat !== 'perdu') return;
        var x = r[autreBras(t.cote) ? t.cote : ''];
        x.perdus += 1;
        if (t.fin) { x.dits += 1; x.par[t.fin] = (x.par[t.fin] || 0) + 1; }
      });
    });
    return r;
  }
  /* LES SERIES DE CE BRAS-LA. Le total des deux, sous « Bras droit », comptait
     douze series du gauche comme si le droit les avait faites. Celles dont le
     bras n'est pas note se comptent a part. */
  function seriesEnFace(etat, lache, depuisJours, cote) {
    var s = (LACHES.filter(function (x) { return x.id === lache; })[0] || {}).serie;
    if (!s) return null;
    var r = { nom: s.nom, series: 0, sansBras: 0 };
    seancesMuscuTriees(etat).forEach(function (se) {
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        if (s.force ? forcesDeLExercice(ex).indexOf(s.force) < 0 : muscles(ex).indexOf(s.muscle) < 0) return;
        var n = (ex.series || []).filter(function (x) { return x.faite; }).length, c = cotesCouverts(ex.cote);
        if (!cote || c.indexOf(cote) >= 0) r.series += n;
        else if (!c.length) r.sansBras += n;
      });
    });
    return r;
  }
  /* Ce que la table a donne sur la periode. « A fond » regarde TOUT le passe :
     c'est un delai, pas un compte. */
  function faitsDeTable(etat, depuisJours) {
    var r = { fond: { gauche: null, droit: null, '': null }, plusLongue: null, tours: 0, sangle: 0, departs: 0,
              epaule: 0, fautes: {}, echauffes: 0, echauffementDit: 0, bilan: null };
    sparringsDepuis(etat, null).forEach(function (se) {
      if (se.intensite !== 'fond') return;
      var bras = cotesDuSparring(se);
      /* Sans bras note, il compte quand meme : « il y a 40 jours » se lirait
         comme un long repos alors que c'etait hier. */
      (bras.length ? bras : ['']).forEach(function (c) {
        var j = joursDepuis(se.date);
        if (j >= 0 && (r.fond[c] == null || j < r.fond[c])) r.fond[c] = j;
      });
    });
    var tous = [];
    sparringsDepuis(etat, depuisJours).forEach(function (se) {
      var mn = Number(se.dureeMin) || 0;
      if (mn && (!r.plusLongue || mn > r.plusLongue.minutes)) r.plusLongue = { minutes: mn, date: se.date };
      if (se.echauffe != null) { r.echauffementDit += 1; if (se.echauffe) r.echauffes += 1; }
      toursDe(se).forEach(function (t) {
        tous.push(t);
        if (t.depart) r.departs += 1;
        if (t.depart === 'sangle') r.sangle += 1;
        if (t.epaule) r.epaule += 1;
        (t.fautes || []).forEach(function (f) { r.fautes[f] = (r.fautes[f] || 0) + 1; });
      });
    });
    r.tours = tous.length;
    r.bilan = bilanTours(tous);
    return r;
  }

  /* UN SPARRING OU RIEN N'A ETE ECRIT. MB, 27/10 : « un sparring neuf
     ferme sans rien ecrire ne doit rien laisser ».

     `nouveau` le pousse dans la liste AVANT d'ouvrir la fiche — il le faut,
     puisque chaque champ s'enregistre a la frappe. Un appui par erreur
     laissait donc une ligne vide au journal, et la fiche d'un sparring NEUF
     n'offre aucun « Supprimer ». L'aspérité existait avant le 27/10 ; le
     bouton pose sur Seance ce jour-la l'a rendue plus facile a declencher.

     LA DATE NE COMPTE PAS : elle est pre-remplie par `seanceSparring`, et
     personne ne l'a ecrite. Compter la date rendrait ce predicat toujours
     faux — un controle sans effet, le piege de la journee. */
  function sparringVierge(sp) {
    if (!sp || sp.type !== 'sparring') return false;
    var textes = ['club', 'style', 'partenaires', 'technique', 'ressenti', 'note'];
    for (var i = 0; i < textes.length; i++) {
      if (String(sp[textes[i]] == null ? '' : sp[textes[i]]).trim()) return false;
    }
    return sp.dureeMin == null && sp.rounds == null && sp.cote == null
        && !sp.intensite && sp.echauffe == null && !toursDe(sp).length
        && !(sp.douleurs || []).length;
  }

  /* Séance passée -> programme. Les valeurs RÉELLES deviennent les cibles ;
     à défaut (série jamais faite), on reprend la cible d'origine. */
  function programmeDepuisSeance(seance, nom) {
    var p = programme(nom || ((seance.programmeNom || 'Séance') + ' — ' + dateCourte(seance.date)));
    p.description = 'Créé depuis la séance du ' + dateCourte(seance.date) + '.';
    p.exercices = renumeroter((seance.exercices || []).map(function (es) {
      return exerciceProgramme({
        nom: es.nom, aw: es.aw, typeCharge: es.typeCharge, colonnes: colonnes(es),
        cote: es.cote, separe: es.separe, prise: es.prise, muscles: muscles(es),
        forces: es.forces, structures: es.structures, outils: es.outils, reglages: es.reglages,
        consigne: es.consigne, reposSecondes: es.reposSecondes,
        series: (es.series || []).map(function (ss) {
          return { type: ss.type,
                   repsCible: (ss.repsReel || '').trim() || ss.repsCible || '',
                   chargeCible: (ss.chargeReel || '').trim() || ss.chargeCible || '',
                   dureeCible: (ss.dureeReel || '').trim() || ss.dureeCible || '' };
        })
      });
    }));
    return p;
  }

  /* ---------- LE RESUME DES CIBLES D'UN EXERCICE DE PROGRAMME ----------

     MB, 18/11 : « affiche les charges aussi, mais faut que ca reste
     visible ». Jusqu'ici la carte d'un programme ne montrait que les reps
     (« 3x  10/9/8 ») : les charges etaient enregistrees et invisibles.

     L'ECRITURE EST CELLE QUE MB A CHOISIE sur simulation (« D ») :

         30-35 kg · 12/10/8/8/12

     POURQUOI CELLE-LA, ET C'EST MESURE. La ligne est un flex ou le nom se
     tronque (`text-overflow: ellipsis`) et ou les chiffres ne se coupent
     jamais : chaque caractere ajoute a droite est un caractere de NOM en
     moins. Sur le pire cas reel — « Extension verticale des triceps »,
     31 caracteres, en cinq series — a 390 px avec le vrai CSS :
     l'ecriture serie par serie amputait le nom de 9 caracteres, celle-ci
     de ZERO. Page de mesure : `revue/simulation-charges-programme.html`.

     SON PRIX : on perd le « Nx » et le detail serie par serie de la
     charge. Le nombre de series reste lisible (autant que de reps), et la
     charge devient une PLAGE quand elle bouge — ce qui dit la
     progression sans la detailler.

     TROIS CAS QU'UNE ECRITURE NAIVE CASSE, tous permis par le modele :
       l'ELASTIQUE porte du TEXTE libre (« rouge ») : pas de plage
         possible, on montre la premiere et « … » s'il y en a d'autres ;
       la DUREE remplace les reps : suffixe « s » ;
       le POIDS DU CORPS a un lest souvent VIDE sur la premiere serie :
         on ne compte que les series lestees et un « + » le dit, sinon
         « 10 kg » laisserait croire que tout etait leste. */
  function resumeCiblesExercice(ep) {
    var series = (ep && ep.series) || [];
    var cols = colonnes(ep);
    var champ = cols.indexOf('duree') >= 0 && cols.indexOf('reps') < 0
              ? 'dureeCible' : 'repsCible';
    var suffixe = champ === 'dureeCible' ? ' s' : '';

    var reps = series.map(function (x) {
      return String((x && x[champ]) || '').trim() || '?';
    }).join('/');
    /* Rien de saisi : on garde la forme d'avant, « 3x  ?/?/? », qui dit au
       moins combien de series le programme compte. */
    var rien = series.length + '\u00d7  ' + reps;

    if (cols.indexOf('charge') < 0) return rien;

    var brutes = series.map(function (x) {
      return String((x && x.chargeCible) || '').trim();
    });
    var pleines = brutes.filter(function (x) { return x; });
    if (!pleines.length) return rien;

    var tc = typeCharge(ep && ep.typeCharge);
    var u = tc.unite ? ' ' + tc.unite : '';
    /* LE « + » DES SERIES SANS CHARGE : au poids du corps, la premiere
       serie se fait souvent sans lest. Sans cette marque, « 10 kg »
       laisserait croire que les trois series l'etaient. */
    var plus = pleines.length < series.length ? '+' : '';

    var chiffres = pleines.map(nombre);
    var toutesNombres = chiffres.every(function (n) { return n != null; });

    var charge;
    if (!toutesNombres) {
      /* ELASTIQUE : du texte. On ne compare pas des couleurs. */
      var distinctes = pleines.filter(function (x, i) { return pleines.indexOf(x) === i; });
      charge = pleines[0] + (distinctes.length > 1 ? '\u2026' : '');
    } else {
      var mini = Math.min.apply(null, chiffres);
      var maxi = Math.max.apply(null, chiffres);
      charge = (mini === maxi ? fmt2(mini) : fmt2(mini) + '-' + fmt2(maxi)) + u;
    }
    return charge + plus + ' \u00b7 ' + reps + suffixe;
  }

  /* ---------- LE REPORT D'UNE SEANCE SUR SON PROGRAMME ----------

     Demande de MB le 18/11 : un programme cree sans valeurs doit se
     remplir tout seul quand on l'a fait, « afin d'avoir un suivi ».

     SA REGLE, ET C'EST LA MEME QUE `programmeDepuisSeance` : le reel
     devient la cible ; une serie dont RIEN n'a ete saisi garde la cible
     d'origine.

     LE ✓ N'ENTRE PAS EN COMPTE, et c'est delibere : ni cette fonction ni
     `programmeDepuisSeance` ne regardent `faite`. Une serie remplie puis
     terminee sans etre cochee est reportee comme les autres — l'app
     previent deja (« N serie(s) non validee(s) ») et laisse passer. Ce
     qui compte est ce qu'on a ECRIT, pas la case.
     MB a tranche le cas ou la cible etait DEJA remplie : « le reel
     remplace, mais vu qu'on a le suivi des seances dans "suivi", je peux
     voir si ca descend ou pas ». Donc pas de garde « seulement si c'est
     mieux » — le programme montre la derniere seance, l'historique vit
     ailleurs et ne bouge pas.

     L'APPARIEMENT NE PEUT PAS SE DEVINER. `exerciceSeanceDepuisProgramme`
     cree un id neuf et ne garde aucun lien vers l'exercice d'origine : il
     n'existe AUCUNE identite commune. On apparie par POSITION et on
     VERIFIE le nom (par slug, donc insensible a la casse et aux
     accents). Au moindre desaccord on laisse la ligne et le bilan la
     nomme — ecraser les cibles du mauvais exercice en silence serait
     pire que ne rien reporter.

     LE BILAN SE REND. Un report automatique qui ne dit pas ce qu'il a
     ecrase est un ecrasement sans trace. */
  /* UNE SERIE QUI PORTE UN CHIFFRE. Le ✓ seul ne suffit pas : on peut cocher
     une ligne vide, et elle n'apprend rien a la fois suivante. */
  function serieRemplie(s) {
    return !!s && ['chargeReel', 'repsReel', 'dureeReel'].some(function (c) {
      return String(s[c] == null ? '' : s[c]).trim() !== '';
    });
  }
  function exerciceRempli(ex) { return ((ex && ex.series) || []).some(serieRemplie); }

  /* RIEN N'Y A ETE NOTE : ni ✓, ni chiffre, ni douleur, ni note. C'est la
     seule seance dont on peut changer la date sans deplacer un fait. */
  function seanceIntacte(se) {
    return !(se.exercices || []).some(function (x) {
      return exerciceRempli(x) || (x.series || []).some(function (s) { return s.faite; });
    }) && !(se.douleurs || []).length && !String(se.note || '').trim()
       && se.rpeGlobal == null && se.dureeMin == null;
  }

  /* CE QUI A ETE REFAIT DEPUIS, dans le meme programme : { slug: true }.

     Corriger une vieille seance puis « Terminer » ramenait les cibles du
     programme a ce jour-la : le report ne regardait aucune date (1.92.0).

     EXERCICE PAR EXERCICE, et pas la seance en bloc : un exercice saute
     mercredi n'a rien de plus recent que lundi, et sa correction doit
     arriver au programme. ET BRAS PAR BRAS : le gauche refait mercredi ne
     perime pas le droit de lundi. Rend une question : `refait(ep)`. */
  function refaitsDepuis(etat, seance) {
    var r = [];
    (etat.seances || []).forEach(function (s) {
      if (!s || s.id === seance.id || s.programmeId !== seance.programmeId) return;
      var apres = s.date > seance.date
        || (s.date === seance.date && String(s.heure || '') > String(seance.heure || ''));
      if (!apres) return;
      (s.exercices || []).forEach(function (x) { if (exerciceRempli(x)) r.push(x); });
    });
    return function (ep) {
      return r.some(function (x) {
        return slug(x.nom || '') === slug(ep.nom || '')
          && !(autreBras(x.cote) && autreBras(x.cote) === ep.cote);
      });
    };
  }

  function reporterSeanceSurProgramme(etat, seance) {
    var bilan = { possible: false, programme: null, exercices: 0, autreCharge: [],
                  series: 0, ignores: [], gardes: [], sansBras: [] };
    if (!etat || !seance || !seance.programmeId) return bilan;

    var prog = (etat.programmes || []).filter(function (p) {
      return p.id === seance.programmeId;
    })[0];
    /* Le programme a pu etre supprime depuis : il n'y a alors rien a
       reporter, et ce n'est pas une erreur. */
    if (!prog) return bilan;

    bilan.possible = true;
    bilan.programme = prog.nom || 'Sans nom';

    /* LE PROGRAMME MONTRE LA DERNIERE SEANCE, pas la derniere CORRIGEE. */
    var changes = [];
    var refait = refaitsDepuis(etat, seance);

    var exos = seance.exercices || [];

    /* L'APPARIEMENT SE FAIT PAR NOM, et la position n'est qu'un recours.

       Mesure du 18/11, sur la question de MB (« si je retire un exo et le
       remplace par un autre ? ») : apparier par POSITION rendait quatre
       resultats, dont deux mauvais. Retirer un exercice decalait tout, et
       l'exercice RESTANT n'etait alors ni reporte ni nomme — un echec
       silencieux sur une valeur que MB avait bel et bien saisie. Inverser
       l'ordre ne reportait rien du tout.

       Le NOM est une identite bien meilleure que le rang : c'est lui que
       MB lit, et il ne bouge pas quand l'ordre bouge. On ne s'en remet a
       la position que lorsque le nom ne tranche pas — les HOMONYMES, que
       ce carnet a pour de vrai (deux « Curl a la poulie » dans un meme
       programme) : leur rang est alors la seule chose qui les distingue. */
    function compte(liste, cle) {
      var n = {};
      (liste || []).forEach(function (x) {
        var c = cle(x);
        n[c] = (n[c] || 0) + 1;
      });
      return n;
    }
    function parNom(x) { return slug(x.nom || ''); }
    function parBras(x) { return parNom(x) + '|' + (coteValide(x.cote) || ''); }
    var nProg = compte(prog.exercices, parNom), nSeance = compte(exos, parNom);
    /* LE BRAS TRANCHE ENTRE DEUX HOMONYMES (1.96.0) : le gauche et le droit
       portent le meme nom, et le rang les confondait des que l'ordre bougeait
       — la charge du droit serait allee au gauche. */
    var bProg = compte(prog.exercices, parBras), bSeance = compte(exos, parBras);
    function cibles(l) {
      return (l || []).map(function (x) {
        return [x.type, x.repsCible, x.chargeCible, x.dureeCible].join('|');
      }).join(';');
    }
    /* AVANT TOUT REPORT : la boucle change ces cibles au fur et a mesure. */
    var signes = (prog.exercices || []).map(function (x) { return parBras(x) + '#' + cibles(x.series); });

    (prog.exercices || []).forEach(function (ep, i) {
      var c = parNom(ep), b = parBras(ep);
      if (refait(ep)) { bilan.gardes.push(nomAvecBras(ep)); return; }
      var es = null, deLui = exos.filter(function (x) { return x.origine && x.origine === ep.id && parBras(x) === b; });
      if (nProg[c] === 1 && nSeance[c] === 1) {
        /* unique des deux cotes : le nom suffit, l'ordre n'importe pas */
        es = exos.filter(function (x) { return parNom(x) === c; })[0];
        /* Le bras OPPOSE n'est pas lui : le gauche ecrirait sur le droit. */
        if (autreBras(es.cote) && autreBras(es.cote) === ep.cote) es = null;
      } else if (bProg[b] === 1 && bSeance[b] === 1) {
        es = exos.filter(function (x) { return parBras(x) === b; })[0];
      } else if (deLui.length) {
        /* PAR SON ORIGINE, notee au depart de la seance : ni l'ordre, ni une serie
           ajoutee, ni un second report ne la changent. Duplique, celui qui est rempli. */
        es = deLui.filter(exerciceRempli)[0] || deLui[0];
      } else if (bProg[b] > 1) {
        /* HOMONYMES : le premier avec le premier, le second avec le second, et
           seulement s'il y en a autant. Par le rang dans la seance, retirer un
           autre exercice donnait au curl lourd les charges du curl leger. */
        if (bProg[b] === bSeance[b]) {
          var lequel = prog.exercices.slice(0, i).filter(function (x) { return parBras(x) === b; }).length;
          es = exos.filter(function (x) { return parBras(x) === b; })[lequel];
        } else if (signes.filter(function (x) { return x === signes[i]; }).length === 1) {
          /* L'UN DES DEUX DUPLIQUE OU RETIRE en seance : l'exercice y garde les cibles
             copiees au depart, et elles suffisent a le reconnaitre. */
          es = exos.filter(function (x) { return parBras(x) + '#' + cibles(x.series) === signes[i]; })[0];
        }
      } else if (exos[i] && parBras(exos[i]) === b) {
        /* duplique en seance, ou nom absent : le rang, et seulement s'il concorde */
        es = exos[i];
      }
      if (!es) {
        /* NOMME, JAMAIS MUET. Un exercice du programme qu'on n'a pas su
           retrouver dans la seance garde ses cibles — et on le dit, pour
           que « 1 exercice mis a jour » sur un programme qui en compte
           trois ne se lise pas comme « tout est a jour ». */
        /* FAIT BRAS PAR BRAS, alors que le programme n'en nomme aucun : deux
           charges pour une case. On n'ecrit rien, et on dit pourquoi. */
        if (!ep.cote && exos.some(function (x) { return parNom(x) === c && autreBras(x.cote); })) bilan.sansBras.push(ep.nom);
        else bilan.ignores.push(nomAvecBras(ep));
        return;
      }
      /* RIEN N'Y A ETE NOTE : le programme garde ses cibles, meme changees depuis le
         depart de la seance. Il revenait a l'ancienne charge, « mis a jour ». */
      if (!exerciceRempli(es)) return;
      /* UNE AUTRE UNITE N'EST PAS UNE CIBLE : « rouge », la machine etant prise,
         effacait 60 kg. On le dit, et le programme ne bouge pas. */
      if ((es.typeCharge || 'kg') !== (ep.typeCharge || 'kg')) { bilan.autreCharge.push(nomAvecBras(ep)); return; }
      /* LES COLONNES SUIVENT, elles : passe en duree, l'exercice redemandait des reps
         la fois d'apres. Les deux bras ensemble, sinon ils se separeraient. */
      var paireP = groupesBras(prog.exercices).filter(function (g) { return g.indexOf(ep) >= 0; })[0] || [ep];
      var forme = colonnes(es).join() !== colonnes(ep).join() && !paireP.some(refait);   // l'autre bras, refait depuis, est garde
      if (forme) paireP.forEach(function (y) { y.colonnes = colonnes(es); });
      var avant = JSON.stringify(ep.series || []);
      /* LES SERIES DE LA SEANCE FONT FOI, y compris leur NOMBRE : en
         ajouter une pendant la seance, c'est decider que le programme en
         compte une de plus. C'est ce que fait deja
         `programmeDepuisSeance`, et MB l'emploie justement pour ca. */
      ep.series = (es.series || []).map(function (ss) {
        return serieProgramme({
          type: ss.type,
          repsCible: String(ss.repsReel || '').trim() || ss.repsCible || '',
          chargeCible: String(ss.chargeReel || '').trim() || ss.chargeCible || '',
          dureeCible: String(ss.dureeReel || '').trim() || ss.dureeCible || ''
        });
      });
      /* On ne compte que ce qui a VRAIMENT change : une seance ouverte et
         refermee sans rien saisir ne doit pas annoncer un report. Les
         `id` des series etant neufs a chaque fois, on compare les seules
         cibles. */
      if (forme || cibles(JSON.parse(avant)) !== cibles(ep.series)) {
        /* DEUX BRAS, UN EXERCICE : une paire annoncait « 2 exercices mis a jour ». */
        var paire = groupesBras(prog.exercices).filter(function (g) { return g.indexOf(ep) >= 0; })[0] || [ep];
        if (!paire.some(function (y) { return changes.indexOf(y) >= 0; })) bilan.exercices += 1;
        changes.push(ep);
        bilan.series += ep.series.length;
      }
    });
    return bilan;
  }

  function dupliquerProgramme(p, nom) {
    var c = programme(nom || (p.nom + ' (copie)'));
    c.description = p.description;
    c.exercices = renumeroter(p.exercices.map(function (ep) { return exerciceProgramme(ep); }));
    return c;
  }

  /* ---------- volume ---------- */

  /* Le volume compte ce qui a été FAIT, jamais ce qui était prévu : une séance
     ouverte et pas encore commencée affiche 0, pas le tonnage du programme.
     Une série compte dès qu'elle porte une valeur saisie ou le ✓ (qui fige la
     cible en valeur réelle). On ne lit que les champs réels — une cible seule
     ne pèse rien.

     Une série non chiffrée (N3, élastique, poids du corps) n'est pas du zéro :
     elle est comptée à part et l'écran le dit. */
  /* Duree reelle d'une seance, deduite des horodatages de validation.
     C'est l'emploi de faiteA, qui etait ecrit sans jamais etre lu.
     Rend null tant qu'il n'y a pas DEUX series validees : une seule ne borne
     aucun intervalle, et un zero serait un mensonge. */
  function dureeReelle(seance) {
    var t = [];
    (seance.exercices || []).forEach(function (ex) {
      (ex.series || []).forEach(function (s) {
        if (s.faite && s.faiteA) {
          var d = Date.parse(s.faiteA);
          if (isFinite(d)) t.push(d);
        }
      });
    });
    if (t.length < 2) return null;
    t.sort(function (a, b) { return a - b; });
    /* TROIS HEURES SANS UN SEUL ✓ ne sont pas un repos : la seance a ete
       reprise plus tard. L'ecart ne mesure alors plus une duree (vecu : 48 h). */
    for (var i = 1; i < t.length; i++) if (t[i] - t[i - 1] > 3 * 3600000) return null;
    return Math.max(1, Math.round((t[t.length - 1] - t[0]) / 60000));
  }

  /* UNE SEANCE D'UN AUTRE JOUR, RESTEE OUVERTE.

     Rouvrir l'app le mercredi sur la seance du lundi faisait dater de lundi
     tout le travail du mercredi, sans un mot.

     SIX HEURES SANS RIEN, et pas seulement « un autre jour » : une seance
     commencee a 23 h passe minuit, et l'interrompre serait pire. */
  function seanceOubliee(seance, maintenant) {
    if (!seance || seance.date === aujourdHui()) return false;
    var derniere = Date.parse(seance.heure) || 0;
    (seance.exercices || []).forEach(function (ex) {
      (ex.series || []).forEach(function (s) {
        derniere = Math.max(derniere, Date.parse(s.faiteA) || 0);
      });
    });
    return (maintenant || Date.now()) - derniere > 6 * 3600000;
  }

  /* `poidsKg` : LE POIDS DU CORPS EN VIGUEUR A LA DATE DE CETTE SEANCE, que
     l'appelant lit avec `poidsAuJour`. Il arrive en argument parce qu'il vit
     dans l'ETAT et pas dans la seance : donner a cette fonction l'acces au
     carnet entier pour un seul chiffre la rendrait dependante de tout.

     SANS L'ARGUMENT, LE COMPTEUR VAUT ZERO et rien ne change — c'est ce qui
     permet au graphe par semaine de rester exactement ce qu'il etait. */
  function volumeSeance(seance, poidsKg) {
    var pdc = (typeof poidsKg === 'number' && isFinite(poidsKg) && poidsKg > 0)
            ? poidsKg : null;
    var r = { series: 0, seriesFaites: 0, tonnage: 0, tonnageAw: 0, tonnageGeneral: 0,
              seriesNonChiffrees: 0, seriesIncompletes: 0, seriesSansTonnage: 0,
              /* `seriesSansTonnage` reste la SOMME — d'autres la lisent. Ces
                 trois-la disent ce qui manque vraiment, et c'est ce que la
                 phrase a besoin de savoir : « reps seules » et « rien de
                 saisi » ne se racontent pas pareil. */
              seriesRepsSeules: 0, seriesChargeSeule: 0, seriesRienDeSaisi: 0,
              seriesAw: 0, repsTotal: 0,
              /* A PART, ET JAMAIS ADDITIONNE A `tonnage` : MB, 29/10, apres
                 qu'on a chiffre ce que basculer couterait — des chiffres deja
                 lus reecrits, et une marche dans l'historique le jour de la
                 premiere pesee. */
              tonnagePoidsCorps: 0, seriesPoidsCorps: 0, poidsCorpsConnu: pdc,
              tempsSousTension: 0, tempsSousTensionAw: 0, seriesDuree: 0 };
    (seance.exercices || []).forEach(function (ex) {
      var tc = typeCharge(ex.typeCharge);
      /* On ne lit QUE les colonnes affichees : une valeur restee dans un champ
         qu'on a ensuite masque ne doit pas continuer a compter en silence. */
      var aCharge = aColonne(ex, 'charge'),
          aReps   = aColonne(ex, 'reps'),
          aDuree  = aColonne(ex, 'duree');
      (ex.series || []).forEach(function (s) {
        r.series += 1;
        if (ex.aw) r.seriesAw += 1;
        if (s.faite) r.seriesFaites += 1;

        var cTxt = aCharge ? (s.chargeReel || '').trim() : '';
        var rTxt = aReps   ? (s.repsReel   || '').trim() : '';
        var dTxt = aDuree  ? (s.dureeReel  || '').trim() : '';
        if (!s.faite && !cTxt && !rTxt && !dTxt) return;   // rien de fait, rien à compter

        var ch = nombre(cTxt), rp = nombre(rTxt), dr = secondes(dTxt);
        if (rp != null) r.repsTotal += rp;

        /* Le temps sous tension se compte toujours, quel que soit le tonnage :
           c'est l'autre façon de charger un tendon, et la seule que mesure un
           isométrique. */
        if (dr != null) {
          r.tempsSousTension += dr;
          if (ex.aw) r.tempsSousTensionAw += dr;
          r.seriesDuree += 1;
        }

        if (tc.tonnage && aCharge && aReps && ch != null && rp != null) {
          var t = ch * rp;
          r.tonnage += t;
          if (ex.aw) r.tonnageAw += t; else r.tonnageGeneral += t;
        } else if (tc.id === 'poids_corps' && rp != null) {
          /* ---- LE POIDS DU CORPS A SA PROPRE CASE ----

             Il tombait dans `seriesNonChiffrees`, avec le gripper et
             l'élastique, et la phrase disait « comptées en séries, pas en
             kilos ». Ce n'est plus vrai de lui : on connaît son poids, donc
             on connaît ses kilos.

             LE LEST S'AJOUTE AU POIDS, et une case vide vaut zéro lest —
             c'est ce que la colonne « Lest » veut dire.

             SANS PESEE ANTERIEURE, on compte la SERIE sans lui donner de
             kilos. Inventer un poids serait pire que n'en afficher aucun,
             et la phrase dira pourquoi. */
          r.seriesPoidsCorps += 1;
          if (pdc != null) r.tonnagePoidsCorps += (pdc + (ch || 0)) * rp;
        } else if (!aCharge || !aReps) {
          /* Le tonnage est charge × reps : sans les deux colonnes, il n'y a
             rien à multiplier, et ce n'est PAS une saisie manquante. Une série
             qui porte une durée est déjà comptée en temps sous tension — la
             signaler ici serait du bruit sur chaque isométrique.

             TROIS CAS, ET LA PHRASE EN DISAIT UN SEUL. MB, 29/10 : « je dois
             pouvoir mettre juste des reps sans poids ». Avec 8 et 6 reps sans
             charge, l'écran écrivait « sur un exercice sans charge NI REPS —
             rien à multiplier, et RIEN DE SAISI non plus » : deux faussetés.
             On trie donc par ce qui manque, et chacun aura sa phrase. */
          if (dr == null) {
            r.seriesSansTonnage += 1;
            if (!aCharge && rp != null) r.seriesRepsSeules += 1;
            else if (!aReps && ch != null) r.seriesChargeSeule += 1;
            else r.seriesRienDeSaisi += 1;
          }
        } else if (!tc.tonnage || (cTxt && ch == null)) {
          /* N3, une bande rouge : la charge N'EST PAS un nombre, et ce n'est
             pas un défaut de saisie. */
          r.seriesNonChiffrees += 1;
        } else {
          /* Type chiffré, deux colonnes affichées, mais une valeur manque. */
          r.seriesIncompletes += 1;
        }
      });
    });
    return r;
  }

  /* Dire ce qui n'est PAS dans le tonnage, et pourquoi. Un zéro muet ferait
     croire à une séance vide ; c'est le piège qu'on refuse ici. */
  function texteHorsTonnage(v) {
    var bouts = [];
    if (v.seriesNonChiffrees) {
      bouts.push(v.seriesNonChiffrees + (v.seriesNonChiffrees > 1 ? ' séries' : ' série')
        + ' à charge non chiffrée (gripper, élastique) — '
        + (v.seriesNonChiffrees > 1 ? 'comptées' : 'comptée') + ' en séries, pas en kilos.');
    }
    /* LE POIDS DU CORPS A SA PHRASE, et elle a deux versions. Sans pesée
       antérieure, se taire laisserait croire que la série n'a pas compté ;
       on dit donc ce qui manque, et où le poser. */
    if (v.seriesPoidsCorps) {
      var nS = v.seriesPoidsCorps + (v.seriesPoidsCorps > 1 ? ' séries' : ' série');
      bouts.push(v.poidsCorpsConnu != null
        ? nS + ' au poids du corps : ' + fmt(Math.round(v.tonnagePoidsCorps))
          + ' kg déplacés (poids + lest), comptés À PART du volume, qui ne '
          + 'retient que des charges mesurées.'
        : nS + ' au poids du corps, sans chiffre : aucune pesée n’est '
          + 'antérieure à cette date. Ajoute-la dans Réglages ▸ Mon poids.');
    }
    if (v.seriesIncompletes) {
      bouts.push(v.seriesIncompletes + (v.seriesIncompletes > 1 ? ' séries incomplètes' : ' série incomplète')
        + ' : il manque la charge ou les reps.');
    }
    /* TROIS PHRASES POUR TROIS CAS. Une seule les couvrait, et elle mentait
       sur deux d'entre eux : « reps seules » n'est ni « sans reps » ni « rien
       de saisi ». */
    if (v.seriesRepsSeules) {
      bouts.push(v.seriesRepsSeules + (v.seriesRepsSeules > 1 ? ' séries' : ' série')
        + ' en reps seules : sans colonne charge, il n’y a rien à multiplier'
        + (v.repsTotal ? ' — elles comptent dans les ' + v.repsTotal + ' reps.' : '.'));
    }
    if (v.seriesChargeSeule) {
      bouts.push(v.seriesChargeSeule + (v.seriesChargeSeule > 1 ? ' séries' : ' série')
        + ' en charge seule : sans colonne reps, il n’y a rien à multiplier.');
    }
    if (v.seriesRienDeSaisi) {
      bouts.push(v.seriesRienDeSaisi + (v.seriesRienDeSaisi > 1 ? ' séries' : ' série')
        + ' sur un exercice sans charge ni reps — rien à multiplier, et rien de saisi non plus.');
    }
    return bouts.join(' ');
  }

  /* Ce qu'une serie DIT, en une ligne. Le journal et l'historique le
     demandaient chacun de leur cote, et chacun supposait deux colonnes :
     « 20 × 45 » pour un gainage de 45 secondes, ou « 45 × — » une fois les
     secondes deplacees. On ne montre que les colonnes AFFICHEES par
     l'exercice, et rien d'autre.

     `court` sert aux listes serrees du journal, ou chaque serie n'a que
     quelques caracteres ; la forme longue porte l'unite. */
  function texteSerie(exo, s, court) {
    if (!s) return '';
    var cols = colonnes(exo), tc = typeCharge(exo && exo.typeCharge);
    var vide = '—';
    var aC = cols.indexOf('charge') >= 0, aR = cols.indexOf('reps') >= 0,
        aD = cols.indexOf('duree') >= 0;
    var ch = aC ? (s.chargeReel || '').trim() : '',
        rp = aR ? (s.repsReel || '').trim() : '',
        dr = aD ? (s.dureeReel || '').trim() : '';
    var bouts = [];

    if (aC && aR) {
      bouts.push((ch || vide) + (court ? '×' : ' × ') + (rp || vide)
               + (!court && ch && tc.id === 'kg' ? ' kg' : ''));
    } else if (aC) {
      bouts.push((ch || vide) + (!court && ch && tc.unite ? ' ' + tc.unite : ''));
    } else if (aR) {
      bouts.push((rp || vide) + (court ? '' : ' reps'));
    }
    if (aD) bouts.push(dr ? (texteDuree(secondes(dr)) || dr) : vide);
    /* UNE TENUE CHARGEE, en court : « 17,5×28 s ». « 17.5 28 s 20 24 s » ne se
       lisait pas, dans une liste de series. */
    if (court && aC && aD && !aR) return bouts[0].replace('.', ',') + '×' + bouts[1];

    return bouts.join(court ? ' ' : ' · ');
  }

  /* Le temps sous tension, dit comme le tonnage : un chiffre, et ce qu'il
     recouvre. Rend '' quand il n'y a rien — jamais « 0 s », qui ferait croire
     a une seance ou l'on n'a rien tenu alors qu'on n'a simplement rien chronometre. */
  function texteTempsSousTension(v) {
    if (!v.tempsSousTension) return '';
    return texteDuree(v.tempsSousTension) + ' sous tension'
         + (v.seriesDuree ? ' · ' + v.seriesDuree + (v.seriesDuree > 1 ? ' séries' : ' série') : '');
  }

  /* ---------- colonne PRÉCÉDENT ---------- */

  /* ---------- LE REGIME : TENU contre MU ----------

     LA REGLE TIENT EN UNE LIGNE, et elle lit un EFFET : des secondes sans
     reps, c'est une tenue. Rien n'est declare, donc rien ne peut mentir —
     une case « isometrique » bien cochee peut coiffer des series en reps,
     un `dureeReel` sans `repsReel`, non.

     POURQUOI PAS « duree > 0 » TOUT COURT : un exercice peut porter les
     DEUX colonnes (« 10 reps en 40 s »), et c'est du dynamique chronometre,
     pas une tenue. C'est l'ABSENCE de reps qui fait la tenue. */
  function estTenue(ex) {
    return aColonne(ex, 'duree') && !aColonne(ex, 'reps');
  }

  function repartitionRegime(etat, depuisJours) {
    var r = { tenue: { series: 0, secondes: 0, exercices: [] },
              dynamique: { series: 0, reps: 0, exercices: [] },
              total: 0 };
    var vus = { tenue: {}, dynamique: {} };

    seancesMuscuTriees(etat).forEach(function (se) {
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        var faites = (ex.series || []).filter(function (x) { return x.faite; });
        if (!faites.length) return;
        var cle = estTenue(ex) ? 'tenue' : 'dynamique';
        r[cle].series += faites.length;
        r.total += faites.length;
        faites.forEach(function (x) {
          if (cle === 'tenue') {
            var d = secondes(x.dureeReel);
            if (d != null) r.tenue.secondes += d;
          } else {
            var p = nombre(x.repsReel);
            if (p != null) r.dynamique.reps += p;
          }
        });
        /* QUELS exercices, et pas seulement combien : « 3 séries tenues »
           ne dit pas lesquelles, et c'est la premiere question qu'on pose
           en lisant le chiffre. */
        var sl = slug(ex.nom);
        if (!vus[cle][sl]) { vus[cle][sl] = 1; r[cle].exercices.push(ex.nom); }
      });
    });
    return r;
  }

  function seancesMuscuTriees(etat) {
    return etat.seances.filter(function (s) { return s.type === 'muscu'; })
      .sort(function (a, b) {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return String(b.heure || '').localeCompare(String(a.heure || ''));
      });
  }

  /* Rang d'une serie PARMI CELLES DE SON TYPE : la 2e serie de travail reste la
     2e serie de travail, qu'il y ait eu zero ou trois degressives avant elle.

     C'est la correction d'un defaut mesure : l'indexation par rang brut faisait
     glisser TOUTE la colonne d'un cran des qu'une serie d'un autre type etait
     inseree, et
     affichait des valeurs fausses mais plausibles — donc suivies. */
  /* UNE SERIE « A L'ECHEC » EST UNE SERIE DE TRAVAIL, menee au bout. Rangee a part,
     la dire « echec » vidait PRECEDENT et ramenait la charge en arriere — MB, 30/12 :
     « Oui garde la charge ». Une degressive, elle, a bien ses charges a elle. */
  function familleType(t) { return t === 'echec' ? 'normale' : t; }
  function rangParType(series, index) {
    var s = series[index];
    if (!s) return -1;
    var n = 0;
    for (var i = 0; i < index; i++) if (familleType(series[i].type) === familleType(s.type)) n += 1;
    return n;
  }

  function serieAuRangParType(series, type, rang) {
    var n = 0;
    for (var i = 0; i < series.length; i++) {
      if (familleType(series[i].type) !== familleType(type)) continue;
      if (n === rang) return series[i];
      n += 1;
    }
    return null;
  }

  /* Ce que j'ai fait sur CETTE série de CET exercice la dernière fois, quel que soit
     le programme. On prend la séance la plus récente (hors celle-ci) qui contient
     l'exercice ; on y lit la série de même TYPE et de même rang dans son type.
     Pas de remontée plus loin : la colonne doit être prévisible, pas « la
     meilleure valeur trouvée ».

     UNE SEANCE OU L'EXERCICE EST RESTE VIDE NE COMPTE PAS : il n'y a pas ete
     fait. Un programme lance par erreur effacait sinon toute la colonne.

     LE BRAS PASSE D'ABORD (`cote`, facultatif). Pronation droite 30 kg puis
     Pronation gauche 22 kg rendait 30 kg pour LES DEUX, et un appui recopiait
     cette charge sur le bras faible. On cherche donc le meme cote ; a defaut
     une fois ou le cote n'etait pas note, ou les deux bras ensemble ; et en
     dernier l'autre bras. Tout ce qui n'est pas le meme cote le DIT
     (`autreCote`), sinon la valeur passerait pour la sienne. */
  /* `ici` (facultatif) : { seance, exo } — l'exercice qu'on a sous les yeux. En
     corrigeant lundi, on ne lit pas mercredi ; et le SECOND « Curl » de la seance
     lit le second de la fois d'avant, pas le premier. */
  function dernierePerf(etat, exoSlug, type, rangDansType, exclureSeanceId, cote, ici) {
    if (!exoSlug) return null;
    var voulu = coteValide(cote), trouve = [null, null, null], la = ici && ici.seance, passage = 0;
    function apres(se) { return !!la && (se.date > la.date || (se.date === la.date && String(se.heure || '') > String(la.heure || ''))); }
    if (la) passage = Math.max(0, (la.exercices || []).filter(function (x) { return x.slug === exoSlug && coteValide(x.cote) === voulu; }).indexOf(ici.exo));
    seancesMuscuTriees(etat).forEach(function (se) {
      if (se.id === exclureSeanceId || trouve[0] || apres(se)) return;
      var par = [[], [], []];
      (se.exercices || []).forEach(function (ex) {
        if (ex.slug !== exoSlug) return;
        var c = coteValide(ex.cote);
        par[!voulu || c === voulu ? 0 : (!c || c === 'deux' || voulu === 'deux' ? 1 : 2)].push(ex);
      });
      par.forEach(function (l, rang) {
        if (trouve[rang]) return;
        var ex = l[passage] && exerciceRempli(l[passage]) ? l[passage] : l.filter(exerciceRempli)[0];
        if (ex) trouve[rang] = { se: se, ex: ex, cote: coteValide(ex.cote) };
      });
    });
    var t = trouve[0] || trouve[1] || trouve[2];
    if (!t) return null;
    var s = serieAuRangParType(t.ex.series || [], type, rangDansType);
    if (!serieRemplie(s)) return null;
    return { charge: String(s.chargeReel || '').trim(), reps: String(s.repsReel || '').trim(),
             duree: String(s.dureeReel || '').trim(), date: t.se.date,
             typeCharge: t.ex.typeCharge, colonnes: colonnes(t.ex), rpe: s.rpe,
             cote: t.cote, autreCote: t.cote && t.cote !== voulu ? t.cote : null };
  }

  /* CE QU'ON PROPOSE pour une serie pas encore remplie. Rien n'est ecrit : ca
     s'affiche, et le ✓ le prend.

     La cible d'abord. Mais si la serie d'avant avait LA MEME cible et qu'on y
     a mis une autre charge, c'est cette charge-la qu'on propose : passer de 60
     a 62,5 obligeait a retaper 62,5 a chaque serie, et l'oublier enregistrait
     60 — faux, mais credible. Une pyramide (20, 22, 24) a des cibles
     differentes : elle n'est donc jamais deformee.

     Sans cible, la derniere fois ; jamais celle de l'autre bras. La charge ne
     suit alors que si la derniere fois avait LA MEME aux deux series et qu'on
     s'en est ecarte : 20, 22, 24 sans cible reste 20, 22, 24. `avant(i)` rend le
     precedent de la serie i. */
  function valeurProposee(exo, index, champ, prec, avant) {
    var s = (exo.series || [])[index];
    if (!s) return '';
    function lu(x, k) { return String(x[k] == null ? '' : x[k]).trim(); }
    var cible = lu(s, champ + 'Cible');
    function dernier(p) { return p && !p.autreCote ? String(p[champ] || '') : ''; }
    if (champ === 'charge') {
      for (var i = index - 1; i >= 0; i--) {
        var p = exo.series[i];
        if (familleType(p.type) !== familleType(s.type) || !lu(p, 'chargeReel')) continue;
        if (lu(p, 'chargeCible') !== cible) {
          if (p.type !== s.type) continue;   // un echec prevu plus lourd ne coupe pas la suite
          break;
        }
        if (cible || !dernier(prec) || dernier(avant && avant(i)) === dernier(prec)) return lu(p, 'chargeReel');
        break;
      }
    }
    return cible || dernier(prec);
  }

  /* « 20 × 12 », « 45 s », « 20 × 12 · 45 s » : on ne montre que ce qui a ete
     saisi. Le bouton est etroit — coller une duree a un couple charge/reps le
     fait deborder — mais il vaut mieux une ligne dense qu'une valeur cachee. */
  function texteDernierePerf(p) {
    if (!p) return '';
    var bouts = [];
    if (p.charge && p.reps) bouts.push(p.charge + ' × ' + p.reps);
    else if (p.charge || p.reps) bouts.push(p.charge || p.reps);
    if (p.duree) bouts.push(texteDuree(secondes(p.duree)) || p.duree);
    /* « 30 × 8 D » : la valeur vient de l'autre bras, et elle le dit. */
    return bouts.join(' · ') + (p.autreCote && bouts.length ? ' ' + courtCote(p.autreCote) : '');
  }

  /* ---------- suivi ---------- */

  function toutesSeancesTriees(etat) {
    return etat.seances.slice().sort(function (a, b) {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return String(b.heure || '').localeCompare(String(a.heure || ''));
    });
  }

  /* Dernière fois que chaque exercice a été fait, et il y a combien de jours.
     C'est la matière du raisonnement 48–72 h : l'app montre, elle ne décide pas. */
  function derniereSollicitation(etat) {
    var par = {};
    seancesMuscuTriees(etat).forEach(function (se) {
      (se.exercices || []).forEach(function (ex) {
        if (!ex.slug) return;
        var faites = (ex.series || []).filter(function (s) { return s.faite; }).length;
        if (!faites) return;
        if (!par[ex.slug] || par[ex.slug].date < se.date) {
          par[ex.slug] = { slug: ex.slug, nom: ex.nom, aw: ex.aw, forces: ex.forces || [],
                           date: se.date, series: faites };
        }
      });
    });
    return Object.keys(par).map(function (k) {
      par[k].jours = joursDepuis(par[k].date);
      return par[k];
    }).sort(function (a, b) { return a.jours - b.jours; });
  }

  /* Derniere fois que chaque STRUCTURE a ete chargee, et combien de series.
     Repond a la question que la liste par exercice ne sait pas traiter :
     « quand ai-je charge lourd le medial », toutes origines confondues. */
  /* Quand chaque structure a-t-elle ete chargee, ET DE QUEL COTE.

     Une charge portee « des deux » compte des DEUX cotes : ce n'est pas un
     troisieme cote, c'est un exercice qui sollicite les deux bras. Un
     exercice sans cote renseigne tombe dans son propre seau, nomme — on ne
     le repartit pas au hasard, et on ne le jette pas non plus.

     Rendu : une ligne par (structure, cote) REELLEMENT chargee, plus la
     liste des structures jamais touchees. L'ecran decide ensuite s'il
     mentionne le cote — inutile tant que le carnet n'en porte aucun. */
  function derniereSollicitationStructure(etat) {
    var par = {}, ordre = [];

    function poser(st, cote, date, nom, faites) {
      var cle = st + '|' + cote;
      if (!par[cle]) {
        par[cle] = { structure: st, cote: cote, date: date, series: 0, exercices: [] };
        ordre.push(cle);
      }
      var e = par[cle];
      if (date > e.date) { e.date = date; e.series = 0; e.exercices = []; }
      if (date === e.date) {
        e.series += faites;
        if (e.exercices.indexOf(nom) < 0) e.exercices.push(nom);
      }
    }

    seancesMuscuTriees(etat).forEach(function (se) {
      (se.exercices || []).forEach(function (ex) {
        var faites = (ex.series || []).filter(function (s) { return s.faite; }).length;
        if (!faites) return;
        var cotes = cotesCouverts(ex.cote);
        if (!cotes.length) cotes = [COTE_INCONNU];
        (ex.structures || []).forEach(function (st) {
          cotes.forEach(function (c) { poser(st, c, se.date, ex.nom, faites); });
        });
      });
    });

    var lignes = ordre.map(function (cle) {
      var e = par[cle];
      return { structure: e.structure, nom: nomStructure(e.structure),
               cote: e.cote, nomCote: e.cote === COTE_INCONNU ? null : nomCote(e.cote),
               date: e.date, jours: joursDepuis(e.date),
               series: e.series, exercices: e.exercices };
    });

    var touchees = {};
    lignes.forEach(function (l) { touchees[l.structure] = true; });
    var jamais = STRUCTURES.filter(function (s) { return !touchees[s.id]; })
      .map(function (s) { return { structure: s.id, nom: s.nom }; });

    return { lignes: lignes, jamais: jamais };
  }

  /* Series validees par structure sur une fenetre, pour voir la repartition. */
  /* Le meme compte, mais sur une fenetre, et ventile par cote. `parStructure`
     reste le total toutes origines confondues — c'est lui qui repond a
     « ai-je neglige l'avant-bras » ; `parCote` repond a « de quel bras ». */
  function chargeParStructure(etat, depuisJours) {
    var c = {}, parCote = {}, total = 0;
    STRUCTURES.forEach(function (s) { c[s.id] = 0; });
    seancesMuscuTriees(etat).forEach(function (se) {
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        var n = (ex.series || []).filter(function (s) { return s.faite; }).length;
        if (!n) return;
        var cotes = cotesCouverts(ex.cote);
        if (!cotes.length) cotes = [COTE_INCONNU];
        (ex.structures || []).forEach(function (st) {
          if (c[st] == null) return;
          c[st] += n;
          total += n;
          cotes.forEach(function (k) {
            var cle = st + '|' + k;
            parCote[cle] = (parCote[cle] || 0) + n;
          });
        });
      });
    });
    return { parStructure: c, parCote: parCote, total: total };
  }

  /* ---------- la carte des muscles ----------

     Meme regles que pour les structures, parce que ce sont les memes
     questions : on ne compte que les series VALIDEES, « les deux » compte des
     deux cotes, et ce qui n'a pas de cote reste a part plutot que d'etre
     reparti au hasard.

     LA RECUPERATION EN EST SORTIE le 2026-10-28 — MB : « les exos fait
     dans recup se repercutent dans le Suivi >> Seances >> Regions &
     Muscles, il ne faut pas ».

     CE COMMENTAIRE DISAIT L'INVERSE, et sa raison tenait : cent repetitions
     d'elastique chargent le flechisseur comme le reste. Mais depuis les
     sous-onglets du 28/10, ce compte vit sous « Seances » — et un onglet
     qui annonce « Seances de musculation » ne peut pas compter autre chose.
     La raison n'a pas disparu, elle a change d'endroit : elle vaut pour le
     recoupement avec les douleurs, et c'est `chargeParArticulation` qui le
     porte. Celle-la garde la recup, et l'ecran le DIT.

     `avecRecup` existe pour qui voudrait les deux : rien n'est perdu, c'est
     le DEFAUT qui change. */
  /* LES REGIONS QU'UN EXERCICE TOUCHE, chacune UNE fois. Additionner les muscles
     disait « 660 séries » a l'avant-bras pour 165 faites, et rougissait les regions
     qui ont beaucoup de muscles. MB, 2026-12-30 : « le vrai nombre de series ». */
  function regionsDe(ex) {
    var l = [];
    muscles(ex).forEach(function (id) {
      var m = muscle(id);
      if (m && l.indexOf(m.groupe) < 0) l.push(m.groupe);
    });
    return l;
  }
  function chargeParMuscle(etat, depuisJours, avecRecup) {
    var parMuscle = {}, parCote = {}, parRegion = {}, total = 0, sansMuscle = 0;
    MUSCLES.forEach(function (m) { parMuscle[m.id] = 0; });
    REGIONS_MUSCLE.forEach(function (r) { parRegion[r.id] = 0; });

    (etat.seances || []).forEach(function (se) {
      if (!se || (se.type !== 'muscu' && !(avecRecup && se.type === 'recup'))) return;
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        var n = (ex.series || []).filter(function (s) { return s.faite; }).length;
        if (!n) return;
        var l = muscles(ex);
        if (!l.length) { sansMuscle += n; return; }
        var cotes = cotesCouverts(ex.cote);
        if (!cotes.length) cotes = [COTE_INCONNU];
        regionsDe(ex).forEach(function (r) { parRegion[r] += n; });
        l.forEach(function (id) {
          parMuscle[id] += n;
          total += n;
          cotes.forEach(function (c) {
            var cle = id + '|' + c;
            parCote[cle] = (parCote[cle] || 0) + n;
          });
        });
      });
    });

    return { parMuscle: parMuscle, parCote: parCote, parRegion: parRegion,
             total: total, sansMuscle: sansMuscle };
  }

  /* Ce qu'on MOBILISE, par articulation. Un compte par muscle répond à
     « lequel travaille » ; celui-ci répond à « qu'est-ce que je fais
     travailler », qui est la question d'un programme.

     Une série se compte UNE FOIS par articulation, même si l'exercice coche
     trois muscles du poignet. Additionner les muscles donnerait des nombres
     plus grands que le nombre de séries faites — un compte que personne ne
     peut relire. */
  function chargeParArticulation(etat, depuisJours) {
    var par = {}, total = 0;
    ARTICULATIONS.forEach(function (x) { par[x.id] = 0; });

    (etat.seances || []).forEach(function (se) {
      if (!se || (se.type !== 'muscu' && se.type !== 'recup')) return;
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        var n = (ex.series || []).filter(function (s) { return s.faite; }).length;
        if (!n) return;
        var vues = [];
        muscles(ex).forEach(function (id) {
          var m = muscle(id);
          if (!m || par[m.articulation] == null) return;
          if (vues.indexOf(m.articulation) >= 0) return;
          vues.push(m.articulation);
          par[m.articulation] += n;
          total += n;
        });
      });
    });

    return ARTICULATIONS.map(function (x) {
      return { articulation: x.id, nom: x.nom, series: par[x.id],
               part: total ? par[x.id] / total : 0 };
    });
  }

  /* Le croisement que la carte rend possible : pour chaque mouvement, ce
     qu'il a REELLEMENT fait travailler — d'apres les exercices tels qu'ils
     sont renseignes, pas d'apres la table de proposition. C'est la difference
     entre ce que l'app suggere et ce que tu fais. */
  function musclesParMouvement(etat, depuisJours) {
    var par = {};
    FORCES.forEach(function (f) { par[f.id] = { force: f.id, nom: f.nom, series: 0, parMuscle: {} }; });

    (etat.seances || []).forEach(function (se) {
      /* LA MUSCULATION SEULE, comme l'annonce l'onglet ; et le mouvement lu dans le
         NOM compte aussi, comme dans « Ton style » : deux blocs du meme ecran se
         contredisaient. */
      if (!se || se.type !== 'muscu') return;
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        var n = (ex.series || []).filter(function (s) { return s.faite; }).length;
        if (!n) return;
        var l = muscles(ex);
        forcesDeLExercice(ex).forEach(function (f) {
          if (!par[f]) return;
          par[f].series += n;
          l.forEach(function (id) {
            par[f].parMuscle[id] = (par[f].parMuscle[id] || 0) + n;
          });
        });
      });
    });

    return FORCES.map(function (f) { return par[f.id]; });
  }

  /* Ce qui tire sur l'epicondyle medial — la masse flexo-pronatrice — et sur
     l'epicondyle lateral. C'est le lien direct entre la carte et la douleur
     qu'on suit, et il ne demande aucune saisie de plus. */
  /* DES SERIES, comptees UNE fois des qu'un muscle de l'exercice convient. */
  function seriesTouchant(etat, depuisJours, avecRecup, test) {
    var n = 0;
    (etat.seances || []).forEach(function (se) {
      if (!se || (se.type !== 'muscu' && !(avecRecup && se.type === 'recup'))) return;
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        if (!muscles(ex).some(function (id) { var m = muscle(id); return !!m && test(m); })) return;
        n += (ex.series || []).filter(function (s) { return s.faite; }).length;
      });
    });
    return n;
  }
  function chargeEpicondyle(etat, depuisJours) {
    /* AVEC LA RECUP, explicitement. Ce compte n'est pas du travail, c'est
       ce qui a tire sur le tendon — et cent repetitions d'elastique tirent.
       `chargeParMuscle` l'a exclue par defaut le 28/10 parce qu'elle vit
       sous « Seances » ; ici le perimetre est la DOULEUR, pas l'onglet. */
    var c = chargeParMuscle(etat, depuisJours, true);
    var nomsM = [], nomsL = [];
    MUSCLES.forEach(function (m) {
      var n = c.parMuscle[m.id] || 0;
      if (!n) return;
      if (m.medial) nomsM.push(m.nom);
      if (m.lateral) nomsL.push(m.nom);
    });
    return { medial: seriesTouchant(etat, depuisJours, true, function (m) { return m.medial; }),
             lateral: seriesTouchant(etat, depuisJours, true, function (m) { return m.lateral; }),
             musclesMedial: nomsM, musclesLateral: nomsL };
  }

  /* Ce qui a charge un cote donne d'une structure, dans une liste de seances.
     C'est la brique du recoupement : une douleur au medial DROIT doit se
     croiser avec ce qui a charge le medial droit, pas avec l'autre bras.
     Un exercice sans cote renseigne est rendu a part, parce qu'il pourrait
     etre en cause sans qu'on puisse le dire. */
  function exercicesAyantCharge(seances, structure, cote) {
    var surLeCote = [], sansCote = [];
    (seances || []).forEach(function (se) {
      if (!se || se.type !== 'muscu') return;
      (se.exercices || []).forEach(function (ex) {
        if (!(ex.series || []).some(function (s) { return s.faite; })) return;
        if (structure && (ex.structures || []).indexOf(structure) < 0) return;
        var cotes = cotesCouverts(ex.cote);
        if (!cotes.length) { sansCote.push(ex.nom); return; }
        if (!cote || cotes.indexOf(cote) >= 0) surLeCote.push(ex.nom);
      });
    });
    return { surLeCote: surLeCote, sansCote: sansCote };
  }

  /* 48 ET 72 H — ENFIN SOURCES, le 2026-10-28.

     Ces deux nombres gouvernaient la couleur de « Derniere sollicitation »
     depuis des semaines SANS SOURCE. Ils en ont une, et c'est une
     federation : Toronto Armwrestling Federation, « How to train for arm
     wrestling » — « Most pullers do two to four short weight sessions a
     week plus one or two table-time sessions, KEPT 48-72 HOURS APART. »
     https://www.tawf.ca/league/learn/how-to-train-for-arm-wrestling

     La meme page donne la RAISON : « tendons and ligaments adapt more
     slowly than muscles » et « adaptation happens between sessions, not
     during them ».

     Le seuil etait juste ; le carnet ne le savait pas. */
  function zoneDelai(jours) {
    if (jours < 2) return 'chaud';   // aujourd'hui ou hier
    if (jours < 3) return 'tiede';   // avant-hier : entre un et trois jours pleins
    return 'froid';
  }

  /* Tout ce qui a été fait dans les N heures précédant une date donnée.
     C'est ce qui permet de relier une douleur à la charge qui l'a précédée. */
  function fenetreAvant(etat, dateIso, heures, exclureId) {
    var jours = Math.ceil(heures / 24);
    return toutesSeancesTriees(etat).filter(function (s) {
      if (s.id === exclureId) return false;
      var d = joursEntre(s.date, dateIso);
      return d >= 0 && d <= jours;
    });
  }

  function episodesDouleur(etat) {
    return toutesSeancesTriees(etat).filter(function (s) {
      return zonesVives(s.douleurs).length > 0;
    });
  }

  /* Evolution d'une zone dans le temps : c'est la pente qui renseigne, pas un
     releve isole. Rendu du plus ancien au plus recent pour se lire comme une
     courbe. Une intensite inconnue (carnet d'avant) est gardee a null et
     signalee, jamais remplacee par un chiffre invente. */
  /* ---------- la règle des 24 h ----------

     Ce qui renseigne sur un tendon n'est pas la douleur PENDANT l'effort —
     elle est presque toujours là — mais si elle est revenue a son niveau de
     base le LENDEMAIN. C'est le signal qui revient dans toutes les sources de
     reeducation tendineuse, et c'est un avis d'expert, pas une regle validee
     par essai : l'app montre donc l'ecart, et ne conseille rien.

     Un releve est INDEPENDANT d'une seance, et c'est tout l'objet : le
     lendemain d'une grosse seance est souvent un jour de repos, ou rien ne
     serait enregistre. Il vit dans sa propre liste.

       Releve : { id, date, zone, cote, intensite }

     Un seul par (jour, zone, cote) : repondre deux fois corrige, n'empile pas. */

  function relevesTries(etat) {
    /* Du plus recent au plus ancien, EX AEQUO COMPRIS : l'heure, puis l'ordre. */
    return ((etat && etat.releves) || []).map(function (r, i) { return [r, i]; }).sort(function (a, b) {
      return String(b[0].date).localeCompare(String(a[0].date))
          || String(b[0].heure || '').localeCompare(String(a[0].heure || '')) || b[1] - a[1];
    }).map(function (x) { return x[0]; });
  }

  /* UNE DOULEUR NOTEE SANS SEANCE est un releve `libre`, avec ce que la reponse
     du lendemain ne demande pas. CES CLES N'EXISTENT QUE REMPLIES : les releves
     d'avant se relisent octet pour octet. */
  var MOMENTS = [
    { id: 'pendant', nom: 'Pendant' }, { id: 'apres', nom: 'Juste après' },
    { id: 'lendemain', nom: 'Le lendemain' }, { id: 'repos', nom: 'Au repos' }
  ];
  var SIGNES = [
    { id: 'fourmis', nom: 'Fourmillements' }, { id: 'claquement', nom: 'Claquement' },
    { id: 'lache', nom: 'Coude qui lâche' }, { id: 'gonfle', nom: 'Gonflé' }, { id: 'coup', nom: 'D’un coup' }
  ];
  var GENES = [
    { id: 'non', nom: 'Pas du tout' }, { id: 'peu', nom: 'Un peu' },
    { id: 'reduit', nom: 'J’ai réduit' }, { id: 'arrete', nom: 'J’ai arrêté' }
  ];
  function completerReleve(r, x) {
    if (!x) return r;
    if (x.libre) r.libre = true;
    if (nomDans(MOMENTS, x.quand)) r.quand = x.quand;
    if (typeof x.heure === 'string' && x.heure) r.heure = x.heure;
    var s = (Array.isArray(x.signes) ? x.signes : []).filter(function (y) { return nomDans(SIGNES, y); });
    if (s.length) r.signes = s;
    if (nomDans(GENES, x.gene)) r.gene = x.gene;
    return r;
  }

  function normaliserReleves(liste) {
    if (!Array.isArray(liste)) return [];
    var sortie = [];
    liste.forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      if (typeof r.zone !== 'string' || r.zone === 'aucune') return;
      if (typeof r.date !== 'string' || !r.date) return;
      var i = r.intensite;
      i = (typeof i === 'number' && isFinite(i)) ? Math.min(10, Math.max(0, Math.round(i))) : null;
      sortie.push(completerReleve({ id: r.id || uid('rl'), date: r.date, zone: r.zone,
                    cote: coteValide(r.cote), intensite: i }, r));
    });
    return sortie;
  }

  function poserReleve(etat, date, zone, cote, intensite) {
    if (!etat.releves) etat.releves = [];
    var c = coteValide(cote), ancien = null;
    for (var i = etat.releves.length - 1; i >= 0; i--) {
      var r = etat.releves[i];
      if (!r.libre && r.date === date && r.zone === zone && coteValide(r.cote) === c) {
        ancien = r;
        etat.releves.splice(i, 1);
      }
    }
    var neuf = { id: uid('rl'), date: date, zone: zone, cote: c,
                 intensite: (typeof intensite === 'number' && isFinite(intensite))
                            ? Math.min(10, Math.max(0, Math.round(intensite))) : null };
    if (date === aujourdHui()) neuf.heure = new Date().toISOString();
    /* LE MEME ID : sinon une fusion ramene la reponse corrigee a cote de la bonne. */
    if (ancien) neuf.id = ancien.id;
    etat.releves.push(neuf);
    return neuf;
  }

  /* UNE DOULEUR NOTEE EST UNE ENTREE A PART (1.98.0). `poserReleve` n'en garde
     qu'UNE par jour, zone et bras : c'est juste pour la reponse du lendemain,
     c'etait faux ici — la douleur du soir effacait celle du matin, chiffre et
     signes. `id` : celle qu'on corrige, sur place. */
  function noterDouleur(etat, d, id) {
    if (!etat.releves) etat.releves = [];
    /* A QUELLE HEURE : deux douleurs du meme jour se lisaient a l'envers, et « en
       baisse de 4 » s'affichait pour un coude qui montait. */
    var vieux = id && etat.releves.filter(function (y) { return y.id === id; })[0];
    var heure = vieux && vieux.date === d.date ? vieux.heure : d.date === aujourdHui() ? new Date().toISOString() : '';
    var i = d.intensite, r = completerReleve({ id: id || uid('rl'), date: d.date, zone: d.zone, cote: coteValide(d.cote),
      intensite: (typeof i === 'number' && isFinite(i)) ? Math.min(10, Math.max(0, Math.round(i))) : null },
      { libre: true, quand: d.quand, signes: d.signes, gene: d.gene, heure: heure });
    for (var k = 0; k < etat.releves.length; k++) {
      if (id && etat.releves[k].id === id) { etat.releves[k] = r; return r; }
    }
    etat.releves.push(r);
    return r;
  }
  /* REPOND-ELLE A « OU EN EST-ELLE LE LENDEMAIN » ? Une douleur PENDANT un nouvel
     effort, non : la prendre pour la reponse disait « n'est pas revenue a la
     base » d'un coude qui venait de retravailler. */
  function repondAuLendemain(r) {
    return !r.libre || (r.intensite != null && (r.quand === 'lendemain' || r.quand === 'repos'));
  }

  function supprimerReleve(etat, id) {
    etat.releves = (etat.releves || []).filter(function (r) { return r.id !== id; });
  }

  /* CHAQUE FOIS QUE CA A FAIT MAL : les seances, et les douleurs notees sans
     elles. Les reponses du lendemain n'y sont pas : elles suivent, elles
     n'ouvrent rien. */
  function momentsDouleur(etat) {
    var l = episodesDouleur(etat).map(function (se) {
      return { date: se.date, seance: se, douleurs: zonesVives(se.douleurs), releve: null };
    });
    relevesTries(etat).forEach(function (r) {
      if (r.libre) l.push({ date: r.date, seance: null, douleurs: [{ zone: r.zone, cote: r.cote, intensite: r.intensite }], releve: r });
    });
    return l.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  }

  /* ---------- UNE BLESSURE (1.98.0) ----------

     { id, zone, cote, debut, fin, venue, geste, arret, reprise, note }. Dates en
     'AAAA-MM-JJ', '' quand on ne sait pas. Elle ne RECOPIE aucune douleur : elle
     borne une periode, et relit ce qui y a ete note. */
  function ouvrirBlessure(etat, zone, cote, debut) {
    var b = { id: uid('bl'), zone: zone, cote: coteValide(cote), debut: debut, fin: '', venue: '',
              geste: '', arret: '', reprise: '', note: '' };
    if (!etat.blessures) etat.blessures = [];
    etat.blessures.push(b);
    return b;
  }
  function blessureOuverte(etat, zone, cote) {
    var c = coteValide(cote), l = ((etat && etat.blessures) || []).filter(function (b) { return !b.fin && b.zone === zone; });
    /* Un bras pas encore note, d'un cote ou de l'autre, designe la meme. */
    return l.filter(function (b) { return coteValide(b.cote) === c; })[0]
        || l.filter(function (b) { return !c || !coteValide(b.cote); })[0] || null;
  }
  function blessuresTriees(etat) {
    return ((etat && etat.blessures) || []).slice().sort(function (a, b) {
      return (a.fin ? 1 : 0) - (b.fin ? 1 : 0) || String(b.debut).localeCompare(String(a.debut));
    });
  }
  /* « Les deux » concerne chaque bras ; un bras non note n'est attribue a aucun. */
  function memeEndroit(b, zone, cote) {
    var v = coteValide(b.cote), c = coteValide(cote);
    return b.zone === zone && (!v || c === v || c === 'deux' || v === 'deux' && !!c);
  }
  function bilanBlessure(etat, b) {
    var fin = b.fin || aujourdHui(), r = { jours: joursEntre(b.debut, fin), points: [], signes: [], genes: [], avant: [], depuisTable: null,
              tableSansBras: null, sansBras: 0 };
    function ecartee(zone, cote) { return coteValide(b.cote) && zone === b.zone && !coteValide(cote); }
    function dedans(d) { return d >= b.debut && d <= fin; }
    toutesSeancesTriees(etat).forEach(function (se) {
      if (!dedans(se.date)) return;
      zonesVives(se.douleurs).forEach(function (d) {
        if (memeEndroit(b, d.zone, d.cote)) r.points.push({ date: se.date, heure: se.heure || '', intensite: d.intensite });
        else if (ecartee(d.zone, d.cote)) r.sansBras += 1;
      });
    });
    var signes = {}, genes = {};
    relevesTries(etat).slice().reverse().forEach(function (x) {
      if (!dedans(x.date)) return;
      if (!memeEndroit(b, x.zone, x.cote)) { if (ecartee(x.zone, x.cote)) r.sansBras += 1; return; }
      r.points.push({ date: x.date, heure: x.heure || '', intensite: x.intensite });
      (x.signes || []).forEach(function (s) {
        if (!signes[s]) signes[s] = { nom: nomDans(SIGNES, s), fois: 0, premiere: x.date, derniere: x.date };
        signes[s].fois += 1; signes[s].derniere = x.date;
      });
      if (x.gene) genes[semaineDe(x.date)] = nomDans(GENES, x.gene);
    });
    r.points.sort(function (x, y) { return x.date.localeCompare(y.date) || String(x.heure).localeCompare(String(y.heure)); });
    r.signes = SIGNES.filter(function (s) { return signes[s.id]; }).map(function (s) { return signes[s.id]; });
    r.genes = Object.keys(genes).sort().reverse().map(function (s) { return { semaine: s, nom: genes[s] }; });
    r.avant = blessuresTriees(etat).filter(function (x) {
      return x !== b && x.fin && x.debut < b.debut && x.zone === b.zone && coteValide(x.cote) === coteValide(b.cote);
    });
    if (!b.fin) {
      var vise = cotesCouverts(b.cote);
      (etat.seances || []).forEach(function (se) {
        if (!se || se.type !== 'sparring') return;
        var j = joursDepuis(se.date), c = cotesDuSparring(se);
        if (j < 0) return;
        /* SANS BRAS NOTE, on le dit a part : le taire annoncait quarante jours de
           repos a qui avait tire hier. */
        if (vise.length && !c.length) { if (r.tableSansBras == null || j < r.tableSansBras) r.tableSansBras = j; return; }
        if (vise.length && !c.some(function (x) { return vise.indexOf(x) >= 0; })) return;
        if (r.depuisTable == null || j < r.depuisTable) r.depuisTable = j;
      });
    }
    return r;
  }

  /* ---------- LE TEST DE FORCE (1.98.0) ----------

     { id, date, montage, lignes: [{ nom, unite: 'kg'|'s', gauche, droit }] }. Le
     suivant reprend les MOUVEMENTS et le montage, jamais les chiffres. */
  var MOUVEMENTS_TEST = ['Pronation', 'Cup', 'Rising', 'Side pressure', 'Back pressure', 'Doigts'];
  function testsTries(etat) {
    return ((etat && etat.tests) || []).map(function (t, i) { return [t, i]; }).sort(function (a, b) {
      return String(b[0].date).localeCompare(String(a[0].date)) || b[1] - a[1];
    }).map(function (x) { return x[0]; });
  }
  function nouveauTest(etat) {
    var d = testsTries(etat)[0];
    return { id: uid('te'), date: aujourdHui(), montage: d ? d.montage : '',
             lignes: (d ? d.lignes : MOUVEMENTS_TEST.map(function (n) { return { nom: n, unite: 'kg' }; })).map(function (x) {
               return { nom: x.nom, unite: x.unite === 's' ? 's' : 'kg', gauche: '', droit: '' };
             }) };
  }
  function testVierge(t) { return !t.lignes.some(function (x) { return String(x.gauche || '').trim() || String(x.droit || '').trim(); }); }
  /* La derniere fois AVANT ce test ou ce bras a eu un chiffre, dans la meme unite. */
  function testPrecedent(etat, test, ligne, cote) {
    var l = testsTries(etat), i = l.indexOf(test), s = slug(ligne.nom);
    if (!s) return null;
    for (var k = i < 0 ? 0 : i + 1; k < l.length; k++) {
      for (var j = 0; j < l[k].lignes.length; j++) {
        var x = l[k].lignes[j], v = nombre(x[cote]);
        if (slug(x.nom) === s && (x.unite === 's') === (ligne.unite === 's') && v != null) return { valeur: v, date: l[k].date };
      }
    }
    return null;
  }

  /* ---------- UNE COMPETITION (1.98.0) ---------- */
  var PHASES = [
    { id: 'volume', nom: 'Volume' }, { id: 'force', nom: 'Force' },
    { id: 'approche', nom: 'Approche' }, { id: 'repos', nom: 'Repos' }
  ];
  function nouvelleCompetition() {
    return { id: uid('co'), nom: '', date: '', inscription: '', cote: null, limite: '', reglement: '',
             phases: {}, gagnes: '', perdus: '', place: '', pesee: '', retenir: '' };
  }
  function competitionVierge(x) {
    return !['nom', 'date', 'inscription', 'limite', 'reglement', 'gagnes', 'perdus', 'place', 'pesee', 'retenir'].some(function (k) {
      return String(x[k] || '').trim();
    }) && !x.cote && !PHASES.some(function (p) { return nombre(x.phases[p.id]); });
  }
  function competitionsTriees(etat) {
    var auj = aujourdHui(), l = (etat && etat.competitions) || [];
    return {
      aVenir: l.filter(function (x) { return !x.date || x.date >= auj; }).sort(function (a, b) {
        return String(a.date || '9').localeCompare(String(b.date || '9'));
      }),
      passees: l.filter(function (x) { return x.date && x.date < auj; }).sort(function (a, b) { return b.date.localeCompare(a.date); })
    };
  }
  function jourDecale(iso, n) {
    var d = dateObjet(iso), z = function (x) { return (x < 10 ? '0' : '') + x; };
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }
  /* LES PHASES REMONTENT DEPUIS LE JOUR J : la derniere y finit. Rien n'est
     propose ; une phase a zero semaine n'existe pas. */
  function phasesCompetition(x) {
    if (!x.date) return [];
    var fin = x.date, auj = aujourdHui(), r = [];
    PHASES.slice().reverse().forEach(function (p) {
      var n = Math.min(104, Math.round(nombre(x.phases && x.phases[p.id]) || 0));
      if (n <= 0) return;
      var debut = jourDecale(fin, -7 * n);
      r.unshift({ id: p.id, nom: p.nom, semaines: n, debut: debut, fin: fin, encours: auj >= debut && auj < fin });
      fin = debut;
    });
    return r;
  }
  function texteEcheance(x) {
    if (!x.date) return 'date à mettre';
    var j = joursEntre(aujourdHui(), x.date);
    if (j < 0) return texteResultat(x) || 'passée';
    var p = phasesCompetition(x).filter(function (y) { return y.encours; })[0];
    return (j === 0 ? 'aujourd’hui' : j === 1 ? 'demain' : 'dans ' + j + ' jours') + (p ? ', phase ' + p.nom.toLowerCase() : '');
  }
  function texteResultat(x) {
    return [String(x.place || '').trim(), texteBilan({ gagne: nombre(x.gagnes) || 0, perdu: nombre(x.perdus) || 0, nul: 0 })].filter(Boolean).join(', ');
  }
  /* L'ecart avec la limite, en fait. Aucun conseil de poids. */
  function margeCategorie(etat, x) {
    /* « -80 kg » est la facon d'ecrire une categorie, pas un nombre negatif ;
       « +105 » n'a pas de limite haute, donc pas de marge. */
    var lim = nombre(String(x.limite || '').replace(/^\s*[-−–]\s*/, '').replace(/\s*kg\s*$/i, ''));
    if (!lim || lim <= 0 || /^\s*\+/.test(x.limite)) return null;
    var passee = x.date && x.date < aujourdHui(), p = nombre(x.pesee);
    var pe = p ? { poids: p, date: x.date || aujourdHui() } : poidsAuJour(etat, passee ? x.date : aujourdHui());
    return pe ? { poids: pe.poids, date: pe.date, limite: lim, marge: Math.round((lim - pe.poids) * 100) / 100 } : null;
  }

  /* ==================================================================
     MON POIDS DE CORPS, DATE

     MB, 29/10 : « j'y ai pense quand j'ai mis un exo avec poids du corps,
     n'ayant pas mon poids de corps enregistre, j'ai trouve ca dommage ».

     IL EST DATE, ET C'EST TOUT L'INTERET. Un poids de corps change. Stocke
     en une valeur unique, il aurait recalcule l'historique a chaque pesee :
     le volume de juillet redessine au poids d'octobre. C'est exactement le
     defaut de la seance de recup mal datee — une valeur qui devrait porter
     sa date et qui ne la porte pas.

     `poids_corps` GARDE `tonnage: false`. Le faire basculer changerait
     retroactivement des chiffres deja lus ; c'est une decision a prendre a
     part. Ces fonctions ne touchent a aucun tonnage.
     ================================================================== */

  /* LISTE BLANCHE, comme `normaliserReleves`. La borne haute ne juge
     personne : elle rejette une frappe (785 pour 78.5), pas un gabarit. */
  function normaliserPesees(liste) {
    if (!Array.isArray(liste)) return [];
    var sortie = [];
    liste.forEach(function (p) {
      if (!p || typeof p !== 'object') return;
      if (typeof p.date !== 'string' || !p.date) return;
      var kg = p.poids;
      if (typeof kg !== 'number' || !isFinite(kg) || kg <= 0 || kg > 500) return;
      sortie.push({ id: p.id || uid('pe'), date: p.date,
                    poids: Math.round(kg * 10) / 10 });
    });
    return sortie;
  }

  /* La plus RECENTE d'abord : c'est l'ordre de lecture a l'ecran. */
  function peseesTriees(etat) {
    return normaliserPesees(etat && etat.pesees).sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
  }

  /* UNE SEULE PESEE PAR JOUR : se repeser le soir corrige le matin, ça
     n'ajoute pas une ligne. Meme geste que `poserReleve`. */
  function poserPesee(etat, date, poids) {
    if (!etat.pesees) etat.pesees = [];
    var kg = typeof poids === 'number' ? poids : parseFloat(poids);
    if (!isFinite(kg) || kg <= 0 || kg > 500) return null;
    for (var i = etat.pesees.length - 1; i >= 0; i--) {
      if (etat.pesees[i] && etat.pesees[i].date === date) etat.pesees.splice(i, 1);
    }
    var neuve = { id: uid('pe'), date: date, poids: Math.round(kg * 10) / 10 };
    etat.pesees.push(neuve);
    return neuve;
  }

  function supprimerPesee(etat, id) {
    if (!Array.isArray(etat.pesees)) return false;
    for (var i = 0; i < etat.pesees.length; i++) {
      if (etat.pesees[i] && etat.pesees[i].id === id) {
        etat.pesees.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  /* LE POIDS EN VIGUEUR UN JOUR DONNE : la pesee la plus recente qui ne soit
     pas POSTERIEURE a ce jour. Les dates sont en 'AAAA-MM-JJ', donc la
     comparaison de chaines suffit et ne depend d'aucun fuseau.

     RIEN AVANT CE JOUR REND `null`, et il faut que ce soit `null`. On
     pourrait etre tente de retomber sur la premiere pesee connue : ce serait
     attribuer a une seance de juillet un poids pese en octobre, c'est-a-dire
     inventer une mesure. L'ecran dit « pas de pesee » ; c'est honnete. */
  function poidsAuJour(etat, date) {
    if (typeof date !== 'string' || !date) return null;
    var trouve = null;
    normaliserPesees(etat && etat.pesees).forEach(function (p) {
      if (p.date > date) return;
      if (!trouve || p.date > trouve.date) trouve = p;
    });
    return trouve;
  }

  /* Tout ce qui a ete note pour une zone, seances ET releves melanges : c'est
     la meme douleur, peu importe par quel chemin elle a ete saisie. */
  function suiviZone(etat, zone, nbMax, cote) {
    var l = [];
    var filtreCote = coteValide(cote);
    toutesSeancesTriees(etat).forEach(function (se) {
      zonesVives(se.douleurs).forEach(function (d) {
        if (d.zone !== zone) return;
        if (filtreCote && coteValide(d.cote) !== filtreCote) return;
        l.push({ date: se.date, heure: se.heure || '', intensite: d.intensite, cote: d.cote, type: se.type,
                 quoi: se.type === 'sparring' ? 'sparring'
                     : se.type === 'recup' ? 'récupération'
                     : (se.programmeNom || 'séance libre') });
      });
    });
    relevesTries(etat).forEach(function (r) {
      if (r.zone !== zone) return;
      if (filtreCote && r.cote !== filtreCote) return;
      l.push({ date: r.date, heure: r.heure || '', intensite: r.intensite, cote: r.cote, type: 'releve',
               quoi: 'relevé du jour' });
    });
    l.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || String(b.heure).localeCompare(String(a.heure)); });
    l.reverse();
    return nbMax ? l.slice(-nbMax) : l;
  }

  /* Ce qu'il reste a demander aujourd'hui : pour chaque (zone, cote) note
     HIER ou AVANT-HIER et pas encore repris aujourd'hui, la derniere valeur
     connue. Deux jours, pas un : une seance du soir se juge le surlendemain
     matin aussi bien que le lendemain.

     Rien n'est demande pour une douleur notee le jour meme : la question
     porte sur le lendemain, pas sur l'instant. */
  function questions24h(etat, aujourdHuiIso) {
    var auj = aujourdHuiIso || aujourdHui();
    var derniers = {}, repondu = {}, heures = {};

    function cle(zone, cote) { return zone + '|' + (cote || COTE_INCONNU); }

    toutesSeancesTriees(etat).forEach(function (se) {
      var j = joursEntre(se.date, auj);
      if (j < 1 || j > 2) return;
      zonesVives(se.douleurs).forEach(function (d) {
        var k = cle(d.zone, d.cote);
        if (!derniers[k] || derniers[k].date < se.date) {
          derniers[k] = { zone: d.zone, cote: d.cote || null, date: se.date,
                          intensite: d.intensite, jours: j };
          heures[k] = se.heure || '';
        }
      });
    });

    relevesTries(etat).forEach(function (r) {
      var j = joursEntre(r.date, auj);
      var k = cle(r.zone, r.cote);
      if (j === 0) { if (repondAuLendemain(r)) repondu[k] = true; return; }
      if (j < 1 || j > 2) return;
      if (!derniers[k] || derniers[k].date < r.date
          || (derniers[k].date === r.date && String(heures[k] || '') < String(r.heure || ''))) {
        derniers[k] = { zone: r.zone, cote: r.cote, date: r.date,
                        intensite: r.intensite, jours: j };
        heures[k] = r.heure || '';
      }
    });

    var sortie = [];
    Object.keys(derniers).forEach(function (k) {
      if (repondu[k]) return;
      /* BRAS PAS NOTE hier, precise en repondant : c'est la meme douleur, la question
         restait posee. Sauf si ce bras avait deja la sienne ce jour-la. */
      var d = derniers[k];
      if (!d.cote && relevesTries(etat).some(function (r) {
        var x = derniers[cle(r.zone, r.cote)];
        return r.zone === d.zone && r.cote && r.date > d.date && r.date <= auj && repondAuLendemain(r)
          && !(x && x.date <= d.date);
      })) return;
      sortie.push(derniers[k]);
    });
    sortie.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    return sortie;
  }

  /* L'ecart entre la veille et aujourd'hui, nomme. On ne conseille pas : on
     dit si c'est redescendu, si c'est stable, ou si ca n'est pas revenu. */
  function ecart24h(avant, apres) {
    if (avant == null || apres == null) return { sens: 'inconnu', delta: null };
    var d = apres - avant;
    return { sens: d <= -1 ? 'baisse' : (d >= 1 ? 'hausse' : 'stable'), delta: d };
  }

  /* Toutes les zones ayant fait mal au moins une fois, la plus recente d'abord. */
  function zonesRencontrees(etat) {
    var vues = {}, ordre = [];
    toutesSeancesTriees(etat).forEach(function (se) {
      zonesVives(se.douleurs).forEach(function (d) {
        if (!vues[d.zone] || vues[d.zone] < se.date) vues[d.zone] = se.date;
        if (ordre.indexOf(d.zone) < 0) ordre.push(d.zone);
      });
    });
    /* CELLES NOTEES SANS SEANCE AUSSI, sinon leur pente n'existait pas. */
    ((etat && etat.releves) || []).forEach(function (r) {
      if (!vues[r.zone] || vues[r.zone] < r.date) vues[r.zone] = r.date;
      if (ordre.indexOf(r.zone) < 0) ordre.push(r.zone);
    });
    return ordre.map(function (z, i) { return [z, i]; }).sort(function (a, b) {
      return vues[b[0]].localeCompare(vues[a[0]]) || a[1] - b[1];
    }).map(function (x) { return x[0]; });
  }

  /* Tout ce qu'un exercice a donne, seance par seance, du plus recent au plus
     ancien. PRECEDENT ne montre que la fois d'avant ; ceci montre la pente. */
  function historiqueExercice(etat, exoSlug) {
    var sorties = [];
    seancesMuscuTriees(etat).forEach(function (se) {
      (se.exercices || []).forEach(function (ex) {
        if (ex.slug !== exoSlug) return;
        var faites = (ex.series || []).filter(function (s) { return s.faite; });
        if (!faites.length) return;
        var tonnage = 0, chiffrees = 0, meilleure = null, repsTotal = 0, tst = 0;
        var peut = peutPeser(ex), aD = aColonne(ex, 'duree');
        faites.forEach(function (s) {
          var ch = nombre(s.chargeReel), rp = nombre(s.repsReel);
          var dr = aD ? secondes(s.dureeReel) : null;
          if (rp != null) repsTotal += rp;
          if (dr != null) tst += dr;
          if (peut && ch != null && rp != null) {
            tonnage += ch * rp;
            chiffrees += 1;
            if (!meilleure || ch > meilleure.charge || (ch === meilleure.charge && rp > meilleure.reps)) {
              meilleure = { charge: ch, reps: rp };
            }
          }
        });
        sorties.push({
          seanceId: se.id, date: se.date, cote: coteValide(ex.cote),
          programme: se.programmeNom || 'séance libre',
          series: faites.length, repsTotal: repsTotal,
          tonnage: chiffrees ? tonnage : null,
          tempsSousTension: tst || null,
          colonnes: colonnes(ex),
          meilleure: meilleure,
          typeCharge: ex.typeCharge,
          detail: faites.map(function (s) {
            return { type: s.type, rpe: s.rpe, texte: texteSerie(ex, s, true),
                     charge: s.chargeReel, reps: s.repsReel, duree: s.dureeReel };
          })
        });
      });
    });
    return sorties;
  }

  /* ---------- LES RECORDS (1.96.0) ----------

     UN RECORD PAR CHARGE ET PAR BRAS. « 24 kg × 10 » et « 20 kg tenus 32 s »
     se comparent a charge egale ; un seul record pour tout l'exercice ne
     disait rien d'une tenue.

     CE QUI SE COMPARE : meme bras, meme type de charge, meme nature — des reps
     avec des reps, des secondes avec des secondes. Une charge qui n'est pas un
     nombre (une bande) n'a pas de record, et on ne fait pas semblant. */
  function natureRecord(ex) { return estTenue(ex) ? 'duree' : aColonne(ex, 'reps') ? 'reps' : null; }
  function memeRecord(a, b) {
    return natureRecord(a) === natureRecord(b)
      && (a.typeCharge || 'kg') === (b.typeCharge || 'kg')
      && aColonne(a, 'charge') === aColonne(b, 'charge');
  }
  /* { charge, valeur } ou null. Au poids du corps, un lest vide est zero. */
  function lireRecord(ex, s) {
    var n = natureRecord(ex);
    if (!n || !s || !s.faite) return null;
    var v = n === 'duree' ? secondes(s.dureeReel) : nombre(s.repsReel), c = 0;
    if (!v || v <= 0) return null;
    if (aColonne(ex, 'charge')) {
      if (ex.typeCharge === 'elastique') return null;
      c = nombre(s.chargeReel);
      if (c == null) {
        if (ex.typeCharge !== 'poids_corps' || String(s.chargeReel || '').trim()) return null;
        c = 0;
      }
    }
    return { charge: c, valeur: v };
  }
  /* Le meilleur de chaque charge, hors la seance donnee : [{ charge, valeur, date }]. */
  function meilleursParCharge(etat, ex, exclureSeanceId) {
    var par = {}, cote = coteValide(ex.cote), sl = slug(ex.nom);
    seancesMuscuTriees(etat).reverse().forEach(function (se) {
      if (se.id === exclureSeanceId) return;
      (se.exercices || []).forEach(function (x) {
        if (x.slug !== sl || coteValide(x.cote) !== cote || !memeRecord(x, ex)) return;
        (x.series || []).forEach(function (s) {
          var p = lireRecord(x, s);
          if (p && (!par[p.charge] || p.valeur > par[p.charge].valeur)) {
            par[p.charge] = { charge: p.charge, valeur: p.valeur, date: se.date };
          }
        });
      });
    });
    return Object.keys(par).map(function (k) { return par[k]; })
      .sort(function (a, b) { return b.charge - a.charge; });
  }
  /* CETTE SERIE EST-ELLE UN RECORD ? 'charge' (jamais aussi lourd), 'valeur'
     (jamais autant a une charge deja faite, ni plus lourd), ou null.

     LA PREMIERE FOIS N'EN EST PAS UN : tout serait record, donc rien. Et dans
     la seance, seule la meilleure le reste. */
  function recordDeLaSerie(base, ex, s, seance) {
    var p = lireRecord(ex, s);
    if (!p || !base || !base.length) return null;
    function battu(l) { return l.some(function (b) { return b.charge >= p.charge && b.valeur >= p.valeur; }); }
    var quoi = p.charge > base[0].charge ? 'charge'
      : base.some(function (b) { return b.charge === p.charge; }) && !battu(base) ? 'valeur' : null;
    if (!quoi) return null;
    /* TOUTE LA SEANCE, pas ce seul bloc : un exercice duplique pour un second
       passage annoncait un record deja depasse dix minutes plus tot. */
    var toutes = [], cote = coteValide(ex.cote);
    ((seance && seance.exercices) || [ex]).forEach(function (x) {
      if (slug(x.nom) === slug(ex.nom) && coteValide(x.cote) === cote && memeRecord(x, ex)) {
        x.series.forEach(function (y) { toutes.push([x, y]); });
      }
    });
    var moi = toutes.map(function (t) { return t[1]; }).indexOf(s);
    var surpasse = toutes.some(function (t, i) {
      var q = i === moi ? null : lireRecord(t[0], t[1]);
      if (!q || q.charge < p.charge || q.valeur < p.valeur) return false;
      return q.charge > p.charge || q.valeur > p.valeur || i < moi;
    });
    return surpasse ? null : quoi;
  }
  function texteRecord(ex, p) {
    var u = typeCharge(ex.typeCharge).unite;
    var v = natureRecord(ex) === 'duree' ? texteDuree(p.valeur) : p.valeur + ' reps';
    if (!aColonne(ex, 'charge') || (ex.typeCharge === 'poids_corps' && !p.charge)) return v;
    return fmt2(p.charge) + (u ? ' ' + u : '') + (natureRecord(ex) === 'duree' ? ' pendant ' + v : ' × ' + p.valeur);
  }
  /* 16.25 -> « 16,25 » : `fmt` arrondit au dixieme, et un disque de 1,25 existe. */
  function fmt2(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }

  /* Les tableaux de la fiche : une ligne par charge, une colonne par bras. UN
     TABLEAU PAR NATURE — le meme mouvement fait un jour en reps et un autre en
     tenue en a deux —, le plus recent d'abord. */
  function tableauxRecords(etat, exoSlug) {
    var modeles = [];
    seancesMuscuTriees(etat).forEach(function (se) {
      (se.exercices || []).forEach(function (x) {
        if (x.slug !== exoSlug || !(x.series || []).some(function (s) { return lireRecord(x, s); })) return;
        var m = modeles.filter(function (y) { return memeRecord(y.modele, x); })[0];
        if (!m) modeles.push(m = { modele: x, cotes: [] });
        var c = coteValide(x.cote);
        if (m.cotes.indexOf(c) < 0) m.cotes.push(c);
      });
    });
    return modeles.map(function (m) { return tableauRecords(etat, m.modele, m.cotes); });
  }
  function tableauRecords(etat, modele, cotes) {
    var ordre = ['gauche', 'droit', 'deux', null];
    cotes.sort(function (a, b) { return ordre.indexOf(a) - ordre.indexOf(b); });
    var lignes = {};
    cotes.forEach(function (c) {
      meilleursParCharge(etat, Object.assign({}, modele, { cote: c })).forEach(function (b) {
        (lignes[b.charge] = lignes[b.charge] || { charge: b.charge, par: {} }).par[c || ''] = b;
      });
    });
    return { modele: modele, nature: natureRecord(modele), cotes: cotes,
             lignes: Object.keys(lignes).map(function (k) { return lignes[k]; })
                           .sort(function (a, b) { return b.charge - a.charge; }) };
  }
  /* LA COURBE : par bras, un point par seance. `charge` null : la plus lourde du
     jour ; sinon le meilleur du jour A CETTE CHARGE. */
  function courbeRecord(etat, tableau, charge) {
    return tableau.cotes.map(function (c) {
      var points = [];
      seancesMuscuTriees(etat).reverse().forEach(function (se) {
        var v = null;
        (se.exercices || []).forEach(function (x) {
          if (x.slug !== tableau.modele.slug || coteValide(x.cote) !== c || !memeRecord(x, tableau.modele)) return;
          (x.series || []).forEach(function (s) {
            var p = lireRecord(x, s);
            if (!p || (charge != null && p.charge !== charge)) return;
            var w = charge == null ? p.charge : p.valeur;
            if (v == null || w > v) v = w;
          });
        });
        if (v != null) points.push({ date: se.date, valeur: v });
      });
      return { cote: c, points: points };
    });
  }

  /* ---------- LES DISQUES (1.96.0) ----------

     LE MOINS DE DISQUES QUI TOMBE JUSTE. Prendre toujours le plus gros donnait
     16,75 pour 17. On compte en vingtiemes de kilo : 1,25 et 0,25 tombent
     dessus. Quand rien ne tombe juste, le plus proche EN DESSOUS, et on le dit. */
  var DISQUES_CONNUS = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5, 0.25];
  var DISQUES_DEFAUT = [20, 10, 5, 2.5, 1.25, 1, 0.5];
  function disquesValides(l) {
    if (!Array.isArray(l)) return null;
    var r = l.map(Number).filter(function (n, i, t) {
      return isFinite(n) && n >= 0.05 && n <= 100 && Math.abs(n * 20 - Math.round(n * 20)) < 1e-6 && t.indexOf(n) === i;
    }).sort(function (a, b) { return b - a; });
    return r;
  }
  function mesDisques(etat) {
    return disquesValides(etat && etat.reglages && etat.reglages.disques) || DISQUES_DEFAUT.slice();
  }
  function composerDisques(kg, liste) {
    var n = Math.floor(kg * 20 + 1e-6);
    if (!(n >= 0) || n > 20000) return null;
    var nb = [0], par = [0], l = liste.map(function (p) { return Math.round(p * 20); });
    for (var i = 1; i <= n; i++) {
      nb[i] = Infinity;
      for (var k = 0; k < l.length; k++) {
        if (i >= l[k] && nb[i - l[k]] + 1 < nb[i]) { nb[i] = nb[i - l[k]] + 1; par[i] = l[k]; }
      }
    }
    var t = n;
    while (t > 0 && nb[t] === Infinity) t -= 1;
    var r = [];
    for (var j = t; j > 0; j -= par[j]) r.push(par[j] / 20);
    return { disques: r.sort(function (a, b) { return b - a; }), total: t / 20,
             exact: Math.abs(t / 20 - kg) < 1e-6 };
  }
  /* LE MONTAGE SE RETIENT AVEC LE NOM, au catalogue, comme les muscles : une
     barre pese le meme poids chaque semaine.

     LES DISQUES VONT AVEC UNE BARRE — MB, 30/12 : « si je ne choisis pas machines,
     il part du principe que j'ai des disques […] il faudrait l'option disque quand
     on selectionne specifiquement Barre, Barre guidee par exemple ». Avant, tout
     exercice en kilos les montrait, sauf haltere, kettlebell et machine.

     L'EQUIPEMENT CHOISI DECIDE ; le nom ne parle que s'il n'y en a pas (« Curl
     barre EZ », tape a la main). Et ce que l'utilisateur a regle lui-meme passe
     avant tout : la puce « Montrer les disques », ou un poids de support note —
     c'est le cas d'une tige de charge, qui a des disques sans etre une barre. */
  function sorteDeCharge(texte) {
    var mots = ' ' + slug(texte) + ' ';
    if (/ (poulie|cable)s? /.test(mots)) return 'poulie';
    if (/ (haltere|dumbbell|kettlebell|machine)s? /.test(mots)) return 'sans';
    if (/ (elastique|disque)s? | barres? fixes? | barres? paralleles? | (tenue|suspension) a la barre | tractions? | dead hang /.test(mots)) return 'autre';
    if (/ landmine /.test(mots)) return 'landmine';
    return / (barre|barbell)s? | ez /.test(mots) ? 'barre' : '';
  }
  function montageDisques(etat, exo) {
    var c = trouverCatalogue(etat, slug(exo.nom)), m = (c && c.montage) || {};
    var l = (exo.outils || []).map(sorteDeCharge).filter(Boolean);
    /* PLUSIEURS EQUIPEMENTS : une barre accrochee a une POULIE n'est qu'une
       poignee ; un landmine prime sur la barre qu'il porte ; une barre prime sur
       le reste (un elastique ajoute a une barre chargee). */
    var sorte = ['poulie', 'landmine', 'barre', 'sans', 'autre'].filter(function (x) { return l.indexOf(x) >= 0; })[0]
      || sorteDeCharge(exo.nom);
    var support = nombre(m.support), barre = sorte === 'barre' || sorte === 'landmine';
    var regle = support != null || m.deux === true;
    return {
      cache: m.cache != null ? !!m.cache : !barre && (sorte === 'sans' || !regle),
      support: support,
      /* Un landmine se charge d'un seul cote. */
      deux: m.deux != null ? !!m.deux : sorte === 'barre'
    };
  }
  /* La ligne sous la charge, ou '' quand il n'y a rien a dire. */
  function texteDisques(etat, exo, charge) {
    var kg = nombre(charge);
    if ((exo.typeCharge || 'kg') !== 'kg' || !aColonne(exo, 'charge') || !kg || kg <= 0) return '';
    var m = montageDisques(etat, exo);
    if (m.cache) return '';
    if (m.deux && m.support == null) return 'Disques : combien pèse ta barre ?';
    var reste = kg - (m.support || 0);
    if (reste < 0) return 'Plus léger que ' + (m.deux ? 'la barre' : 'le support') + ' (' + fmt2(m.support) + ' kg)';
    var liste = mesDisques(etat);
    if (!liste.length) return 'Disques : choisis les tiens';
    var c = composerDisques(m.deux ? reste / 2 : reste, liste);
    if (!c) return '';
    var dit = c.disques.length ? c.disques.map(fmt2).join(' + ') : 'aucun';
    if (!c.exact) {
      return 'Au plus près, ' + fmt2((m.support || 0) + c.total * (m.deux ? 2 : 1)) + ' kg : ' + dit
           + (m.deux && c.disques.length ? ' par côté' : '');
    }
    return (m.deux ? 'Par côté : ' : 'Disques : ') + dit;
  }

  /* Exercices connus par l'historique, le plus recemment pratique d'abord. */
  function exercicesPratiques(etat) {
    var par = {}, ordre = [];
    seancesMuscuTriees(etat).forEach(function (se) {
      (se.exercices || []).forEach(function (ex) {
        if (!ex.slug) return;
        if (!(ex.series || []).some(function (s) { return s.faite; })) return;
        if (!par[ex.slug]) {
          par[ex.slug] = { slug: ex.slug, nom: ex.nom, aw: ex.aw, typeCharge: ex.typeCharge,
                           derniere: se.date, seances: 0, vue: null };
          ordre.push(ex.slug);
        }
        if (par[ex.slug].vue !== se.id) { par[ex.slug].vue = se.id; par[ex.slug].seances += 1; }
      });
    });
    return ordre.map(function (s) { return par[s]; });
  }

  function semaineDe(iso) {
    var d = dateObjet(iso);
    var j = (d.getDay() + 6) % 7;            // lundi = 0
    d.setDate(d.getDate() - j);
    var z = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }

  function volumeParSemaine(etat, nbSemaines) {
    var par = {}, ordre = [];
    var limite = nbSemaines || 8;
    seancesMuscuTriees(etat).forEach(function (se) {
      var sem = semaineDe(se.date);
      if (!par[sem]) {
        par[sem] = { semaine: sem, aw: 0, general: 0, series: 0, seances: 0,
                     tempsSousTension: 0, poidsCorps: 0 };
        ordre.push(sem);
      }
      /* LE POIDS DU JOUR DE CETTE SEANCE, comme au Journal.

         `volumeSeance` accepte ce second argument depuis la 1.52.0, et cet
         appel-ci ne le passait pas : le graphe comptait donc ZERO au poids
         du corps, meme sur un carnet plein de pesees. Une seance de
         juillet garde le poids de juillet — c'est tout l'interet d'une
         pesee datee. */
      var v = volumeSeance(se, (poidsAuJour(etat, se.date) || {}).poids);
      par[sem].aw += v.tonnageAw;
      par[sem].general += v.tonnageGeneral;
      /* A PART, ET JAMAIS ADDITIONNE — decision de MB du 29/10. Il a sa
         propre cle, donc sa propre pile a l'ecran, et le total des kilos
         souleves ne bouge pas d'un gramme. */
      par[sem].poidsCorps += v.tonnagePoidsCorps;
      par[sem].series += v.series;
      par[sem].tempsSousTension += v.tempsSousTension;
      par[sem].seances += 1;
    });
    return ordre.sort().slice(-limite).map(function (s) { return par[s]; }).reverse();
  }

  /* ---------- par SEMAINE et par zone ----------

     Le modele savait compter par ZONE (une fenetre, un total) ou par SEMAINE
     (du volume global), jamais les deux. « Quelle zone monte, laquelle
     tombe » demande les deux a la fois.

     Chaque axe garde EXACTEMENT les regles de la fonction qui le comptait
     deja, sinon deux ecrans du meme carnet se contrediraient :

       'region'     comme chargeParMuscle — la MUSCULATION SEULE depuis le
                    28/10, et une serie compte une fois par muscle, donc
                    plusieurs fois pour une region qui en porte plusieurs.
       'mouvement'  comme repartitionForces — la MUSCULATION SEULE, et une
                    serie compte une fois par mouvement coche.

     Ce n'est pas un detail : les deux axes n'ont pas le meme perimetre de
     seances. Un controle somme les semaines et exige le meme total que la
     fonction d'origine sur la meme fenetre — il tombe des que l'un des deux
     derive.

     UNE SEMAINE SANS SEANCE VAUT ZERO, et elle reste dans la liste. La faire
     disparaitre compresserait le temps : une courbe sauterait par-dessus un
     mois d'arret et montrerait une regularite qui n'a pas eu lieu.

     Rendu du PLUS ANCIEN au plus recent — c'est une serie temporelle, elle se
     lit dans ce sens. `volumeParSemaine` rend l'inverse parce que c'est une
     liste qu'on consulte, pas une courbe. */

  var AXES_SEMAINE = {
    region:    { cles: function () { return REGIONS_MUSCLE; },
                 /* FAUX depuis le 28/10, comme `chargeParMuscle` : les
                    deux vivent sous l'onglet « Seances », et un controle
                    somme les semaines contre elle. Si l'un garde la recup
                    et l'autre non, deux ecrans du meme onglet se
                    contredisent. */
                 avecRecup: false },
    mouvement: { cles: function () { return FORCES; },
                 avecRecup: false }
  };

  function semainesRecentes(nbSemaines) {
    var l = [], d = new Date();
    for (var i = 0; i < nbSemaines; i++) {
      var z = function (n) { return (n < 10 ? '0' : '') + n; };
      var iso = d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
      var sem = semaineDe(iso);
      if (l.indexOf(sem) < 0) l.push(sem);
      d.setDate(d.getDate() - 7);
    }
    return l.sort();
  }

  /* Les periodes qu'on peut demander au Suivi. Elles se comptent en
     SEMAINES et non en jours, parce que tout l'ecran derive de
     chargeParSemaine : deux unites finiraient par ne pas couvrir les memes
     jours, et l'ecart est invisible a l'oeil. */
  var PERIODES_SUIVI = [
    { id: '1s', nom: '1 sem.', semaines: 1 },
    { id: '2s', nom: '2 sem.', semaines: 2 },
    { id: '3s', nom: '3 sem.', semaines: 3 },
    { id: '1m', nom: '1 mois', semaines: 4 },
    { id: '3m', nom: '3 mois', semaines: 13 },
    { id: '6m', nom: '6 mois', semaines: 26 }
  ];
  var PERIODE_DEFAUT = '3m';

  /* Un id inconnu — carnet plus ancien, ou plus recent — retombe sur le
     defaut au lieu de casser l'ecran. */
  function periodeSuivi(id) {
    var p = PERIODES_SUIVI.filter(function (x) { return x.id === id; })[0];
    if (p) return p;
    return PERIODES_SUIVI.filter(function (x) { return x.id === PERIODE_DEFAUT; })[0];
  }

  /* Le nombre de JOURS que couvrent N semaines ISO. Ce n'est PAS N x 7 :
     les semaines partent d'un lundi, donc elles couvrent entre 7N-6 et 7N
     jours selon le jour ou l'on regarde. Les fonctions qui comptent en
     jours doivent partir de CE nombre — sinon deux blocs du meme ecran
     affichent des totaux differents sans que rien ne le dise. */
  function joursDeLaFenetre(nbSemaines) {
    var n = nbSemaines || 1;
    var l = semainesRecentes(n);
    if (!l.length) return n * 7;
    var a = dateObjet(l[0]), b = new Date();
    b.setHours(0, 0, 0, 0);
    return Math.round((b - a) / 86400000) + 1;
  }

  function chargeParSemaine(etat, axe, nbSemaines) {
    var def = AXES_SEMAINE[axe];
    if (!def) return null;
    var n = nbSemaines || 8;
    var semaines = semainesRecentes(n);
    var cles = def.cles();
    var par = {};
    semaines.forEach(function (sem) {
      par[sem] = {};
      cles.forEach(function (c) { par[sem][c.id] = 0; });
    });

    (etat.seances || []).forEach(function (se) {
      if (!se) return;
      if (se.type !== 'muscu' && !(def.avecRecup && se.type === 'recup')) return;
      var sem = semaineDe(se.date);
      if (!par[sem]) return;
      (se.exercices || []).forEach(function (ex) {
        var faites = (ex.series || []).filter(function (s) { return s.faite; }).length;
        if (!faites) return;
        if (axe === 'region') {
          regionsDe(ex).forEach(function (r) {
            if (par[sem][r] != null) par[sem][r] += faites;
          });
        } else {
          (ex.forces || []).forEach(function (f) {
            if (par[sem][f] != null) par[sem][f] += faites;
          });
        }
      });
    });

    return {
      cles: cles.map(function (c) { return { id: c.id, nom: c.nom }; }),
      semaines: semaines.map(function (sem) {
        var total = 0;
        cles.forEach(function (c) { total += par[sem][c.id]; });
        return { semaine: sem, par: par[sem], total: total };
      })
    };
  }

  /* Les N dernieres semaines contre les N precedentes, par zone. Derive de
     chargeParSemaine et de RIEN D'AUTRE : deux chemins de calcul finiraient
     par diverger, et c'est le genre d'ecart que personne ne remarque.

     `ecart` est null quand les deux periodes sont a zero : une zone jamais
     travaillee n'a pas « stagne », elle est absente, et un 0 affiche comme
     une stabilite serait un mensonge. */
  function comparerDeuxPeriodes(etat, axe, nbSemaines) {
    var n = nbSemaines || 4;
    var d = chargeParSemaine(etat, axe, n * 2);
    if (!d) return null;
    var sem = d.semaines;
    var coupe = Math.max(0, sem.length - n);
    function somme(liste, cle) {
      var t = 0;
      liste.forEach(function (x) { t += x.par[cle] || 0; });
      return t;
    }
    return d.cles.map(function (c) {
      var recent = somme(sem.slice(coupe), c.id);
      var avant = somme(sem.slice(0, coupe), c.id);
      return { id: c.id, nom: c.nom, recent: recent, precedent: avant,
               ecart: (recent === 0 && avant === 0) ? null : recent - avant };
    });
  }

  function repartitionForces(etat, depuisJours) {
    var c = {}, total = 0;
    FORCES.forEach(function (f) { c[f.id] = 0; });
    seancesMuscuTriees(etat).forEach(function (se) {
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        var n = (ex.series || []).filter(function (s) { return s.faite; }).length;
        if (!n) return;
        (ex.forces || []).forEach(function (f) {
          if (c[f] != null) { c[f] += n; total += n; }
        });
      });
    });
    return { parForce: c, total: total };
  }

  /* Quel STYLE les exercices revelent, sur une fenetre.

     ON NE RANGE QUE CE QUI DESIGNE. Un mouvement que plusieurs styles
     portent n'en designe aucun ; un mouvement qu'AUCUN style ne porte non
     plus. Les deux vont dans `partage`, qui est le seau du NON
     ATTRIBUABLE — et l'ecran dit lequel des deux cas c'est.

     MAIS ON LES COMPTE. La version d'avant faisait `if (!exclusives[f])
     return;` : un mouvement porte par ZERO style etait droppe EN SILENCE —
     ni dans `parForce`, ni dans `total`, ni dans `partage`. Depuis que la
     side pressure n'appartient plus a aucun style (VOA : elle termine « most
     hook matches and many toproll matches »), cette ligne aurait fait
     DISPARAITRE les series de MB sans un mot. C'est la difference entre
     « le carnet ne sait pas » et « le carnet perd » : la premiere se dit,
     la seconde ne se voit jamais. */
  function repartitionStyles(etat, depuisJours) {
    var parStyle = {}, parForce = {}, partage = {}, total = 0, series = 0;
    var exclusives = stylesParForce();
    STYLES_AW.forEach(function (st) { parStyle[st.id] = 0; });
    FORCES.forEach(function (f) { parForce[f.id] = 0; });

    seancesMuscuTriees(etat).forEach(function (se) {
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        var n = (ex.series || []).filter(function (s) { return s.faite; }).length;
        if (!n) return;
        var vus = {}, lu = false;   // une serie compte UNE fois par style
        forcesDeLExercice(ex).forEach(function (f) {
          /* L'UN DES SIX, et c'est la seule garde : `parForce` est
             pre-rempli depuis FORCES, donc `!= null` veut dire « c'est un
             mouvement du carnet ». La garde d'avant, `!exclusives[f]`,
             jetait aussi ceux que personne ne porte. */
          if (parForce[f] == null) return;
          if (!lu) { lu = true; series += n; }
          /* LE DETAIL PAR MOUVEMENT REMONTE ICI le 2026-10-28. Le bloc
             « Mouvements » a ete retire — MB : « tu peux egalement enlever
             Mouvements je pense ? Ce dernier est proche de Ton Style
             nan ? ». Il l'etait, mais il portait SIX chiffres la ou
             « Ton style » n'en porte que trois : les retirer aurait fait
             disparaitre l'ecart A L'INTERIEUR d'un style — « je pousse
             beaucoup en pronation et presque jamais en rising » est
             exactement ce qu'il cherche. Les six chiffres vivent donc sous
             leur style, et c'est un bloc de moins sans un chiffre de
             moins. */
          parForce[f] = (parForce[f] || 0) + n;
          total += n;
          /* PAS EXACTEMENT UN PROPRIETAIRE = NON ATTRIBUABLE : zero comme
             deux. La side pressure est dans le premier cas depuis le 28/10. */
          if ((exclusives[f] || 0) !== 1) {
            partage[f] = (partage[f] || 0) + n;
            return;
          }
          STYLES_AW.forEach(function (st) {
            if (st.forces.indexOf(f) >= 0 && !vus[st.id]) { vus[st.id] = true; parStyle[st.id] += n; }
          });
        });
      });
    });
    return { parStyle: parStyle, parForce: parForce, partage: partage,
             total: total, series: series };
  }

  /* Le style DECLARE sur les sparrings. Rien n'est deduit ici : c'est une
     case que MB coche lui-meme, et elle vaut mieux qu'une lecture. */
  function stylesDeclares(etat, depuisJours) {
    var c = {}, total = 0, sans = 0;
    STYLES.forEach(function (st) { c[st.id] = 0; });
    (etat.seances || []).forEach(function (se) {
      if (!se || se.type !== 'sparring') return;
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      /* CEUX DES TOURS AUSSI, une fois par sparring : « zéro en toproll » se
         lisait a cote de tours tires en toproll. */
      var l = [se.style].concat(toursDe(se).map(function (t) { return t.style; })).filter(function (x, i, t) {
        return c[x] != null && t.indexOf(x) === i;
      });
      if (!l.length) { sans += 1; return; }
      l.forEach(function (x) { c[x] += 1; });
      total += 1;
    });
    return { parStyle: c, total: total, sansStyle: sans };
  }

  /* Ce qu'un sparring porte de mesurable. Les minutes et les rounds sont
     saisis a la main : un sparring sans eux compte quand meme comme une
     seance, et c'est pour ca que les trois comptes sont separes. */
  function statsSparring(etat, depuisJours) {
    var r = { seances: 0, rounds: 0, minutes: 0, droite: 0, gauche: 0,
              avecDouleur: 0, partenaires: [] };
    var vus = {};
    (etat.seances || []).forEach(function (se) {
      if (!se || se.type !== 'sparring') return;
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      r.seances += 1;
      r.rounds += roundsDuSparring(se);
      r.minutes += Number(se.dureeMin) || 0;
      /* L'ecran enregistre `droit`, ce compteur lisait `droite` : le bras droit
         valait toujours zero. « Les deux » compte des deux cotes, comme
         partout ailleurs. */
      var bras = cotesDuSparring(se);
      if (bras.indexOf('droit') >= 0) r.droite += 1;
      if (bras.indexOf('gauche') >= 0) r.gauche += 1;
      if (zonesVives(se.douleurs).length) r.avecDouleur += 1;   // « Aucune » n'en est pas une
      /* « 90 kg » n'est pas quelqu'un — sauf s'il est nomme dans un tour. */
      var desTours = toursDe(se).map(function (x) { return clePersonne(x.avec || ''); });
      partenairesDuSparring(se).forEach(function (p) {
        var c = clePersonne(p || '');
        if (!c || (!estUnNom(sansParenthese(p)) && desTours.indexOf(c) < 0)) return;
        if (!vus[c]) { vus[c] = 1; r.partenaires.push(p); }
      });
    });
    return r;
  }

  /* ---------- LES REMARQUES DU SUIVI ----------

     Elles NOMMENT un ecart et CITENT qui le dit. Elles ne prescrivent
     jamais : ni serie, ni repetition, ni pourcentage — parce qu'AUCUNE
     source n'en donne pour l'avant-bras, et qu'en inventer un serait pire
     que se taire.

     LE DECLENCHEUR SUIT LE MOT DE LA SOURCE. La federation ecrit
     « training ONLY the flexing side » : le declencheur est donc ZERO
     extenseur, pas un ratio que personne n'a mesure. */
  var SOURCES_REMARQUE = {
    tawf: { qui: 'Toronto Armwrestling Federation — How to train for arm wrestling',
            lien: 'https://www.tawf.ca/league/learn/how-to-train-for-arm-wrestling' },
    /* DEUX PAGES DE LA MEME FEDERATION, ET ELLES NE DISENT PAS LA MEME
       CHOSE. Defaut trouve le 28/10 en retirant le bloc d'appui : la
       remarque « Ton accent » citait `dominant.dit`, qui vient de la page
       TECHNIQUES, et affichait le lien de la page ENTRAINEMENT. Qui cliquait
       ne trouvait pas la phrase — exactement ce que « chaque remarque porte
       sa source » existe pour empecher. */
    tawfTech: { qui: 'Toronto Armwrestling Federation — Arm wrestling techniques',
                lien: LIEN_TAWF },
    hook2026: { qui: 'Marotta, Lopresti, Zangari et al. (Université de Catanzaro), '
                   + 'Applied Sciences 2026 — 11 athlètes spécialistes du hook',
                lien: 'https://doi.org/10.3390/app16020713' },
    /* L'ETUDE EMG DU BRAS DE FER, enfin nommee. Elle etait invoquee trois
       fois dans le carnet sans l'etre. Dix sujets entraines, tests
       dynamiques et statiques. */
    silva2009: { qui: 'de Oliveira Silva et al., Journal of Electromyography '
                    + 'and Kinesiology 2009;19(6):e448-57 — 10 sujets '
                    + 'entraînés, EMG en conditions simulées',
                 lien: 'https://pubmed.ncbi.nlm.nih.gov/19091596/' },
    /* PAS UNE SOURCE QUI SOUTIENT : une source qui CONTREDIT. Elle ne
       s'affiche que sous la remarque de complementarite, pour dire ce
       qu'on sait contre elle. */
    larratt: { qui: 'Devon Larratt, principes d’entraînement rapportés par '
                  + 'armwrestlingworld.com — source de terrain, pas une mesure',
               lien: 'https://armwrestlingworld.com/devon-larratt/' }
  };

  /* Les exercices du dictionnaire qui portent un MOUVEMENT de ce style.
     Rien n'est invente : on relit `forcesDuNom` sur ses propres fiches. */
  function exercicesPourStyle(styleId, combien) {
    var st = styleAW(styleId);
    if (!st) return [];
    var out = [];
    DICTIONNAIRE.forEach(function (d) {
      if (out.length >= (combien || 4)) return;
      var f = forcesDuNom(d.nom);
      if (f.some(function (x) { return st.forces.indexOf(x) >= 0; })) out.push(d.nom);
    });
    return out;
  }

  /* Les exercices du DICTIONNAIRE qui portent CE mouvement.

     Meme patron que `exercicesPourStyle`, un cran plus fin : la ou celui-la
     prend les forces d'un style, celui-ci prend UNE force. `forcesDuNom`
     est la meme lecture dans les deux cas — rien n'est deduit du nom.

     MESURE DU 01/11, qui dit que cette fonction ne rend jamais vide :
     rising 2, back pressure 1, side pressure 1, supination 2, cupping 4,
     pronation 4. C'est ce qui rend « Ta lacune » proposable sur les six. */
  function exercicesPourForce(forceId, combien) {
    if (!forceId) return [];
    var out = [];
    DICTIONNAIRE.forEach(function (d) {
      if (out.length >= (combien || 4)) return;
      if (forcesDuNom(d.nom).indexOf(forceId) >= 0) out.push(d.nom);
    });
    return out;
  }

  /* Des SERIES de bras de fer, cochees « spécifique bras de fer ». C'est le
     decompte qui dit « il fait ce sport », independamment du nom ecrit. */
  function seriesAW(etat, depuisJours) {
    var n = 0;
    seancesMuscuTriees(etat).forEach(function (se) {
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      (se.exercices || []).forEach(function (ex) {
        if (!ex || !ex.aw) return;
        n += (ex.series || []).filter(function (x) { return x.faite; }).length;
      });
    });
    return n;
  }

  /* LES EXTENSEURS DU POIGNET, ET EUX SEULS.

     La federation ecrit « Don't skip the WRIST EXTENSORS ». Le groupe
     `avant_bras_ar` est plus large : il contient aussi le SUPINATEUR, qui
     n'etend pas le poignet. Premiere version : je filtrais sur le groupe,
     et « Supination » apparaissait dans une liste censee combler un manque
     d'extenseurs. Mesure a l'ecran, corrigee avant livraison. */
  var EXTENSEURS_POIGNET = ['ecrl', 'ecrb', 'ecu', 'extenseurs_doigts'];

  /* Les exercices du DICTIONNAIRE qui chargent CES muscles. Rien n'est
     invente : ce sont ses propres fiches, filtrees — et classees par le
     nombre de muscles vises, pour que la meilleure reponse vienne en
     premier. */
  function exercicesPourMuscles(ids, combien) {
    var notes = [];
    DICTIONNAIRE.forEach(function (d) {
      var n = (d.muscles || []).filter(function (id) {
        return ids.indexOf(id) >= 0;
      }).length;
      if (n) notes.push({ nom: d.nom, n: n });
    });
    notes.sort(function (a, b) { return b.n - a.n; });
    return notes.slice(0, combien || 4).map(function (x) { return x.nom; });
  }

  /* CE QUE LE CARNET SURVEILLE, EN UN SEUL ENDROIT.

     L'écran écrivait « Cinq faits sont surveillés » en dur, et il ne
     l'écrivait QUE si la liste était vide — MB, qui a « Ton accent », ne
     l'a donc jamais lu : « Je n'ai pas également les lacunes et ce que je
     pourrai combler. »

     Deux défauts fermés par cette table : le nombre se COMPTE (la leçon
     des « DIX-SEPT », payée deux fois), et l'écran peut dire, même quand
     d'autres remarques existent, lequel de ces faits a été regardé et
     trouvé propre. Chaque `id` poussé par `remarques()` figure ici. */
  var REMARQUES_SURVEILLEES = [
    { id: 'extenseurs', genre: 'lacune',
      quoi: 'des fléchisseurs chargés sans AUCUN extenseur du poignet' },
    { id: 'hook-medial', genre: 'lacune',
      quoi: 'du hook déclaré avec une douleur au coude médial' },
    { id: 'pectoral', genre: 'lacune',
      quoi: 'du bras de fer sans AUCUN torse antérieur' },
    { id: 'dominant', genre: 'positive',
      quoi: 'ton style dominant, et ce qui le nourrit' },
    { id: 'un-seul-style', genre: 'choix',
      quoi: 'un seul style déclaré en sparring' },
    { id: 'lacune-charge', genre: 'lacune',
      quoi: 'un style ou un mouvement qu’AUCUNE de tes séries ne nourrit' }
  ];

  function remarques(etat, depuisJours) {
    var out = [];
    if (!etat) return out;

    /* ---- 1. LES EXTENSEURS DU POIGNET, OUBLIES ----
       « Don't skip the wrist extensors. Training ONLY the flexing side
       creates an imbalance that leads to elbow pain. » — TAWF.
       Le mot est « only » : on ne se declenche que sur un ZERO. */
    var c = chargeParMuscle(etat, depuisJours);
    /* DES SERIES, pas des series fois des muscles : quatre series de wrist curl en
       annonçaient seize. Et ce sont les EXTENSEURS qu'on cherche : un curl biceps
       charge le brachio-radial, dans la meme region, et eteignait l'alerte. */
    var flech = seriesTouchant(etat, depuisJours, false, function (m) { return m.groupe === 'avant_bras_av'; });
    var ext = EXTENSEURS_POIGNET.reduce(function (n, id) { return n + (c.parMuscle[id] || 0); }, 0);
    if (flech > 0 && ext === 0) {
      out.push({
        id: 'extenseurs',
        genre: 'lacune',
        titre: 'Aucun extenseur du poignet',
        texte: flech + ' série' + (flech > 1 ? 's' : '') + ' sur l’avant-bras '
             + 'antérieur, et ZÉRO sur les extenseurs du poignet.',
        dit: 'Don’t skip the wrist extensors. Training only the flexing side '
           + 'creates an imbalance that leads to elbow pain.',
        source: SOURCES_REMARQUE.tawf,
        exercices: exercicesPourMuscles(EXTENSEURS_POIGNET, 4)
      });
    }

    /* ---- 2. LE HOOK ET L'EPICONDYLE MEDIAL ----
       Deux FAITS du carnet qui se rencontrent : des sparrings declares en
       hook, et une douleur au coude medial. L'etude nomme l'association,
       elle ne dit pas d'arreter — et le carnet non plus. */
    var dec = stylesDeclares(etat, depuisJours);
    var hooks = (dec.parStyle || {}).hook || 0;
    /* `episodesDouleur` rend des SEANCES, pas des douleurs : j'avais lu
       `e.zone` sur une seance, qui n'en a pas. La zone vit dans
       `seance.douleurs`, et `zonesVives` ecarte « aucune ». */
    var douleursMediales = 0;
    momentsDouleur(etat).forEach(function (se) {
      if (depuisJours != null && joursDepuis(se.date) >= depuisJours) return;
      var touche = se.douleurs.some(function (d) {
        return d.zone === 'coude_medial';
      });
      if (touche) douleursMediales += 1;
    });
    if (hooks > 0 && douleursMediales > 0) {
      out.push({
        id: 'hook-medial',
        genre: 'lacune',
        titre: 'Hook et coude médial',
        texte: hooks + ' sparring' + (hooks > 1 ? 's' : '') + ' déclaré'
             + (hooks > 1 ? 's' : '') + ' en hook, et ' + douleursMediales
             + ' épisode' + (douleursMediales > 1 ? 's' : '')
             + ' de douleur au coude médial.',
        dit: 'In the Hook technique, the athlete executes forceful wrist '
           + 'flexion in combination with forearm pronation, and sustained '
           + 'elbow flexion […] making the Hook technique particularly '
           + 'associated with the development of medial epicondylitis.',
        source: SOURCES_REMARQUE.hook2026,
        exercices: []
      });
    }

    /* ---- 3. LE GRAND PECTORAL, QUE LE SPORT EXIGE ----
       MB, 28/10 : « le hook ne fait il pas travailler les épaules
       également ? » La mesure va plus loin que l'intuition : l'EMG trouve
       le GRAND PECTORAL agoniste PRINCIPAL du bras de fer, pas seulement
       participant. Et le déclencheur reste un ZÉRO, pas un ratio. */
    var aw = seriesAW(etat, depuisJours);
    var torse = c.parRegion.torse_av || 0;
    if (aw > 0 && torse === 0) {
      out.push({
        id: 'pectoral',
        genre: 'lacune',
        titre: 'Aucun travail du torse antérieur',
        texte: aw + ' série' + (aw > 1 ? 's' : '') + ' marquée'
             + (aw > 1 ? 's' : '') + ' « spécifique bras de fer », et ZÉRO '
             + 'sur le torse antérieur.',
        dit: 'It can be concluded that the PM [pectoralis major] and FCU '
           + '[flexor carpi ulnaris] muscles participate as agonists in the '
           + 'simulated armwrestling whereas the BB and PT muscles seem to '
           + 'perform secondary functions.',
        source: SOURCES_REMARQUE.silva2009,
        exercices: exercicesPourMuscles(['grand_pectoral'], 4)
      });
    }

    /* ---- 4. TON STYLE DOMINANT, ET DE QUOI LE NOURRIR ----
       La demande positive de MB : « proposer des exos en rapport avec le
       hook ». Ce n'est pas un reproche et ce n'est pas un conseil — c'est
       un raccourci vers son propre dictionnaire. */
    var rep = repartitionStyles(etat, depuisJours);
    var dominant = null, meilleur = 0;
    STYLES_AW.forEach(function (st) {
      var n = (rep.parStyle || {})[st.id] || 0;
      if (n > meilleur) { meilleur = n; dominant = st; }
    });
    if (dominant && meilleur > 0) {
      out.push({
        id: 'dominant',
        genre: 'positive',
        titre: 'Ton accent : le ' + dominant.nom.toLowerCase(),
        texte: meilleur + ' série' + (meilleur > 1 ? 's' : '')
             + ' sur ' + rep.series + ' le portent. Voici ce que ton '
             + 'dictionnaire propose pour le nourrir.',
        dit: dominant.dit,
        /* LA PAGE TECHNIQUES, d'ou sort `dit` — pas la page entrainement. */
        source: SOURCES_REMARQUE.tawfTech,
        exercices: exercicesPourStyle(dominant.id, 4)
      });
    }

    /* ---- 4 bis. TA LACUNE : CE QU'AUCUNE SERIE NE NOURRIT ----

       Le pendant de « Ton accent », demande par MB le 01/11 : « en parlant
       du style qui n'est pas travaille par exemple, ou alors un mouvement
       specifique, quelque chose qui mets en exergue ce qui manque », puis
       « La lacune peut aussi etre un mouvement specifique du AW, comme
       pronation, side pressure etc ».

       MEME SOURCE DE MESURE QUE « TON ACCENT » : `repartitionStyles` rend
       deja `parStyle` ET `parForce` sur la meme fenetre. Rien de neuf n'est
       compte ici — c'est l'autre bout du meme chiffre.

       LE PRESS EST ECARTE, ET CE N'EST PAS UN OUBLI. Ses `forces` sont
       vides parce que la source le dit hors de l'axe des six mouvements
       (VOA, cite dans STYLES_AW). `parStyle.press` vaut donc TOUJOURS
       zero : une lacune posee dessus ne pourrait jamais disparaitre, et
       elle mesurerait la table au lieu du carnet. On ne regarde que les
       styles que le carnet sait LIRE.

       LE DECLENCHEUR EST UN ZERO. « Le style le moins travaille » serait un
       seuil que personne n'a mesure. On exige qu'autre chose soit nourri,
       sans quoi la remarque parlerait a un carnet vide. */
    var lisibles = STYLES_AW.filter(function (st) { return st.forces.length > 0; });
    var stylesMuets = lisibles.filter(function (st) {
      return !((rep.parStyle || {})[st.id] || 0);
    });
    var forcesMuettes = FORCES.filter(function (f) {
      return !((rep.parForce || {})[f.id] || 0);
    });

    /* LE STYLE PASSE DEVANT LE MOUVEMENT, et jamais les deux.

       Un style muet implique que TOUTES ses forces sont muettes : pousser
       les deux remarques dirait deux fois la meme chose. Le style est
       l'information la plus large. */
    var lacune = null;
    if (rep.total > 0 && stylesMuets.length && stylesMuets.length < lisibles.length) {
      var stM = stylesMuets[0];
      lacune = {
        titre: 'Ta lacune : le ' + stM.nom.toLowerCase(),
        texte: 'Zéro série en ' + stM.nom.toLowerCase() + ', quand le '
             + dominant.nom.toLowerCase() + ' en porte ' + meilleur + '. '
             + 'Voici ce que ton dictionnaire propose pour le combler.',
        /* PAS DE CITATION ET PAS DE SOURCE, ET C'EST MESURE A L'ECRAN.

           J'avais mis le `dit` du style muet et le lien TAWF. L'ecran
           affichait alors la source PUIS « Sans source. » — parce que
           `demande` dit ca, a juste titre. Mais le defaut n'etait pas le
           rendu : la definition d'un style DEFINIT LE STYLE, elle ne
           soutient pas « ceci te MANQUE ». J'empruntais une source a une
           autre affirmation.

           CE QUI N'EST PAS PERDU : « Ton accent » porte la citation du
           style dominant, et « Ton style — 3 mois » porte la table entiere
           avec le meme lien. Seule une source qui ne soutenait rien s'en
           va. */
        dit: null,
        source: null,
        exercices: exercicesPourStyle(stM.id, 4)
      };
    } else if (rep.total > 0 && forcesMuettes.length
               && forcesMuettes.length < FORCES.length) {
      /* CELUI QUI A LE PLUS D'EXERCICES, donc le plus actionnable. Et on
         DIT combien d'autres sont muets, sans les lister : taire deux
         zeros serait le piege n° 5 applique a une remarque, en lister
         trois en ferait un reproche. */
      var cands = forcesMuettes.map(function (f) {
        return { f: f, exos: exercicesPourForce(f.id, 4) };
      });
      cands.sort(function (a, b) { return b.exos.length - a.exos.length; });
      var fM = cands[0];
      var autres = forcesMuettes.length - 1;
      lacune = {
        titre: 'Ta lacune : la ' + fM.f.nom.toLowerCase(),
        texte: 'Zéro série la charge sur la période'
             + (autres > 0 ? ' — et ' + autres + ' autre'
                 + (autres > 1 ? 's mouvements sont' : ' mouvement est')
                 + ' aussi à zéro' : '')
             + '. Voici ce que ton dictionnaire propose pour la combler.',
        /* NI CITATION NI SOURCE. La table des mouvements ne porte pas de
           `dit` — seuls les styles en ont un — et on n'en fabrique pas une
           pour la symetrie. J'avais quand meme laisse le lien TAWF : une
           page pointee qui ne dit RIEN de la lacune, vue a l'ecran sous un
           « Sans source. » qui la dementait. */
        dit: null,
        source: null,
        exercices: fM.exos
      };
    }

    if (lacune) {
      out.push({
        id: 'lacune-charge',
        genre: 'lacune',
        titre: lacune.titre,
        texte: lacune.texte,
        dit: lacune.dit,
        source: lacune.source,
        demande: 'Tu m’as demandé cette remarque le 1er novembre. Aucune '
               + 'source ne recommande d’équilibrer les styles ni les '
               + 'mouvements : le seuil serait de moi, alors le carnet n’en '
               + 'pose aucun et se contente du zéro.',
        /* CE QUI LA CONTREDIT, comme pour « un seul style » — meme raison,
           meme source. */
        contre: {
          dit: 'peak performance demands abandoning equilibrium entirely',
          source: SOURCES_REMARQUE.larratt
        },
        exercices: lacune.exercices
      });
    }

    /* ---- 5. UN SEUL STYLE DECLARE EN SPARRING ----

       LA SEULE REMARQUE DU CARNET QUI NE CITE PERSONNE, et elle le DIT.

       MB l'a choisie en connaissant son prix : je lui avais ecrit que rien
       ne soutient l'equilibrage des styles et que Larratt le combat. Elle
       existe donc parce qu'il l'a demandee, et elle porte ce qui la
       contredit — `contre`. C'est la seule facon de la livrer sans trahir
       la regle que le carnet tient partout ailleurs.

       LE DECLENCHEUR EST UN ZERO, PAS UN RATIO : « tu ne declares QUE du
       hook » est un fait ; « trop de hook » serait un seuil invente. */
    var parStyle = dec.parStyle || {};
    var joues = STYLES_AW.filter(function (st) { return (parStyle[st.id] || 0) > 0; });
    var muets = STYLES_AW.filter(function (st) { return !(parStyle[st.id] || 0); });
    if (joues.length === 1 && muets.length && dec.total > 1 && !(dec.parStyle || {}).mixte) {
      var seul = joues[0];
      out.push({
        id: 'un-seul-style',
        genre: 'choix',
        titre: 'Tu ne déclares que du ' + seul.nom.toLowerCase(),
        texte: dec.total + ' sparrings déclarés, tous en ' + seul.nom.toLowerCase()
             + ' — zéro en ' + muets.map(function (x) {
                 return x.nom.toLowerCase(); }).join(' et en ') + '.',
        /* PAS DE `dit` NI DE `source` : personne ne dit ça. */
        dit: null,
        source: null,
        demande: 'Tu m’as demandé cette remarque le 28 octobre. Aucune source '
               + 'ne recommande d’équilibrer les styles : le seuil serait de '
               + 'moi, alors le carnet n’en pose aucun et se contente du zéro.',
        contre: {
          dit: 'peak performance demands abandoning equilibrium entirely',
          source: SOURCES_REMARQUE.larratt
        },
        exercices: muets.reduce(function (acc, st) {
          return acc.concat(exercicesPourStyle(st.id, 2));
        }, [])
      });
    }

    return out;
  }

  /* ---------- le retour d'un testeur ----------

     Un rapport utile tient en deux morceaux : ce que la personne a vu, et le
     DECOR dans lequel elle l'a vu. Le second, personne ne le donne de
     memoire — ni sa version, ni la largeur reelle de son ecran, ni si l'app
     tourne installee ou dans un onglet — et c'est exactement ce qui manque
     dans un message envoye depuis WhatsApp.

     AUCUNE DONNEE D'ENTRAINEMENT N'Y ENTRE. Que des comptes et des etats :
     jamais un nom d'exercice, d'outil ou de programme, jamais une charge,
     jamais une douleur. C'est une promesse faite a l'ecran, donc le banc la
     tient — il cherche ces noms dans le texte produit.

     Les trois fonctions sont PURES. L'ecran releve le decor du navigateur et
     le passe en argument ; elles n'interrogent rien elles-memes. C'est ce qui
     permet de les mesurer sur un etat fabrique ET un decor fabrique, sans
     navigateur sous la main. */

  var CHAMPS_CONTEXTE = ['Version', 'Écran', 'Navigateur', 'Affichage',
                         'Séances', 'Exercices connus', 'Programmes',
                         'Équipements',
                         'Taille des données', 'Stockage durable'];

  function contexteTechnique(etat, env) {
    var e = etat || {}, d = env || {};
    var inconnu = 'non renseigné';
    function compte(l) { return String((l || []).length); }
    /* Chaque ligne commence par « - » : c'est une liste en markdown pour le
       ticket GitHub, et ca reste lisible tel quel dans un message. Sans ca,
       GitHub recollerait les dix lignes en un seul paragraphe. */
    var valeurs = {
      'Version': d.version || inconnu,
      'Écran': (d.largeur && d.hauteur)
             ? d.largeur + ' × ' + d.hauteur + ' px'
               + (d.ratio ? ' · densité ×' + d.ratio : '')
             : inconnu,
      'Navigateur': d.navigateur || inconnu,
      'Affichage': d.installee === true ? 'installée (écran d’accueil)'
                 : d.installee === false ? 'onglet du navigateur' : inconnu,
      'Séances': compte(e.seances),
      'Exercices connus': compte(e.exercices),
      'Programmes': compte(e.programmes),
      'Équipements': compte(e.outils),
      'Taille des données': d.tailleKo == null ? inconnu : d.tailleKo + ' Ko',
      'Stockage durable': d.durable === true ? 'accordé'
                        : d.durable === false ? 'refusé' : inconnu
    };
    return CHAMPS_CONTEXTE.map(function (c) {
      return '- ' + c + ' : ' + valeurs[c];
    }).join('\n');
  }

  /* Le texte complet : celui qu'on copie ET celui qu'on envoie sont le MEME,
     sinon ce qu'on a lu n'est pas ce qui part.

     Un retour vide rend `null`. Envoyer un contexte technique sans une phrase
     de la personne, c'est ouvrir un ticket que personne ne peut traiter —
     l'ecran le DIT au lieu de l'envoyer. */
  function texteRetour(saisie, contexte) {
    var s = String(saisie == null ? '' : saisie).trim();
    if (!s) return null;
    return s + '\n\n---\nContexte technique — aucune donnée d’entraînement\n'
             + (contexte || '');
  }

  var LIEN_TICKETS = 'https://github.com/Knobzz/carnet-aw/issues/new';

  /* GitHub refuse une URL trop longue (414). Le plafond exact n'a PAS ete
     mesure : 6 000 est une borne conservatrice, et le dire vaut mieux qu'un
     chiffre qui aurait l'air mesure. Au-dela on rend `null`, et l'ecran
     renvoie vers « Copier » — ouvrir un onglet sur une page d'erreur serait
     pire que de ne rien ouvrir.

     `encodeURIComponent` n'est pas une precaution de style : un « & » ou un
     « # » tape dans le retour tronquerait le corps du ticket en silence, et
     la moitie du rapport arriverait sans que personne le remarque. */
  var URL_TICKET_MAX = 6000;

  function lienTicket(titre, corps) {
    var u = LIEN_TICKETS
          + '?title=' + encodeURIComponent(String(titre == null ? '' : titre))
          + '&body='  + encodeURIComponent(String(corps == null ? '' : corps));
    return u.length > URL_TICKET_MAX ? null : u;
  }

  A.m = {
    TYPES_SERIE: TYPES_SERIE, ORDRE_TYPES: ORDRE_TYPES, TYPES_CHARGE: TYPES_CHARGE,
    FORCES: FORCES, ZONES: ZONES, STYLES: STYLES, STRUCTURES: STRUCTURES,
    COTES: COTES, COTE_INCONNU: COTE_INCONNU,
    PRISES: PRISES, priseValide: priseValide, nomPrise: nomPrise,
    ARTICULATIONS: ARTICULATIONS, nomArticulation: nomArticulation,
    MUSCLES: MUSCLES, REGIONS_MUSCLE: REGIONS_MUSCLE,
    musclesDeLaRegion: musclesDeLaRegion,
    MUSCLES_PAR_MOUVEMENT: MUSCLES_PAR_MOUVEMENT,
    muscle: muscle, nomMuscle: nomMuscle, nomCourtMuscle: nomCourtMuscle,
    imageDuMuscle: imageDuMuscle,
    vignetteDuMuscle: vignetteDuMuscle, musclesSansImage: musclesSansImage,
    muscles: muscles,
    musclesProposes: musclesProposes, musclesDuNom: musclesDuNom,
    musclesDeLOutil: musclesDeLOutil, OUTILS_CONNUS: OUTILS_CONNUS,
    typesDeLOutil: typesDeLOutil, motsReconnus: motsReconnus,
    CATALOGUE_MARQUES: CATALOGUE_MARQUES, marquesConnues: marquesConnues,
    produitsDeLaMarque: produitsDeLaMarque,
    POSITIONS_MOUSQUETON: POSITIONS_MOUSQUETON,
    MONTAGE: MONTAGE, montageDeLOutil: montageDeLOutil,
    nomDuType: nomDuType,
    sourceDuMouvement: sourceDuMouvement,
    chargeParMuscle: chargeParMuscle,
    musclesParMouvement: musclesParMouvement, chargeEpicondyle: chargeEpicondyle,
    chargeParArticulation: chargeParArticulation,
    coteValide: coteValide, nomCote: nomCote, courtCote: courtCote,
    usagesExercice: usagesExercice, renommerExercice: renommerExercice,
    autreBras: autreBras, nomAvecBras: nomAvecBras, jumeauDe: jumeauDe, groupesBras: groupesBras, gaucheDAbord: gaucheDAbord,
    dedoublerBras: dedoublerBras, fusionnerBras: fusionnerBras, faitParBras: faitParBras, serieNotee: serieNotee,
    garderPaires: garderPaires, copierChangements: copierChangements, photoExercice: photoExercice,
    separerBras: separerBras, reunirBras: reunirBras,
    meilleursParCharge: meilleursParCharge, recordDeLaSerie: recordDeLaSerie,
    serieRemplie: serieRemplie, lireRecord: lireRecord, texteRecord: texteRecord, tableauxRecords: tableauxRecords,
    courbeRecord: courbeRecord, fmt2: fmt2,
    DISQUES_CONNUS: DISQUES_CONNUS, disquesValides: disquesValides, mesDisques: mesDisques,
    composerDisques: composerDisques, montageDisques: montageDisques, texteDisques: texteDisques,
    cotesCouverts: cotesCouverts,
    COLONNES: COLONNES, COLONNES_DEFAUT: COLONNES_DEFAUT,
    uid: uid, slug: slug, nombre: nombre, fmt: fmt,
    secondes: secondes, texteDuree: texteDuree,
    colonnes: colonnes, colonne: colonne, aColonne: aColonne,
    peutPeser: peutPeser, migrer: migrer,
    typeCharge: typeCharge, nomZone: nomZone, nomForce: nomForce, nomStyle: nomStyle,
    nomStructure: nomStructure,
    normaliserDouleurs: normaliserDouleurs, zonesDe: zonesDe, zonesVives: zonesVives,
    intensiteDe: intensiteDe, texteDouleur: texteDouleur,
    suiviZone: suiviZone, zonesRencontrees: zonesRencontrees,
    relevesTries: relevesTries, normaliserReleves: normaliserReleves,
    normaliserPesees: normaliserPesees, peseesTriees: peseesTriees,
    poserPesee: poserPesee, supprimerPesee: supprimerPesee,
    poidsAuJour: poidsAuJour,
    supprimerReleve: supprimerReleve, noterDouleur: noterDouleur, repondAuLendemain: repondAuLendemain, momentsDouleur: momentsDouleur, MOMENTS: MOMENTS, SIGNES: SIGNES, GENES: GENES,
    ouvrirBlessure: ouvrirBlessure, blessureOuverte: blessureOuverte, blessuresTriees: blessuresTriees, bilanBlessure: bilanBlessure,
    testsTries: testsTries, nouveauTest: nouveauTest, testVierge: testVierge, testPrecedent: testPrecedent,
    PHASES: PHASES, nouvelleCompetition: nouvelleCompetition, competitionVierge: competitionVierge,
    competitionsTriees: competitionsTriees, phasesCompetition: phasesCompetition, texteEcheance: texteEcheance,
    texteResultat: texteResultat, margeCategorie: margeCategorie, nomDans: nomDans,
    poserReleve: poserReleve, questions24h: questions24h, ecart24h: ecart24h,
    volumeRecupParSemaine: volumeRecupParSemaine,
    rangParType: rangParType, serieAuRangParType: serieAuRangParType,
    dureeReelle: dureeReelle,
    derniereSollicitationStructure: derniereSollicitationStructure,
    chargeParStructure: chargeParStructure, exercicesAyantCharge: exercicesAyantCharge,
    historiqueExercice: historiqueExercice, exercicesPratiques: exercicesPratiques,
    aujourdHui: aujourdHui, maintenant: maintenant,
    dateCourte: dateCourte, jourSemaine: jourSemaine,
    joursDepuis: joursDepuis, joursEntre: joursEntre, semaineDe: semaineDe,
    trouverCatalogue: trouverCatalogue, majCatalogue: majCatalogue, suggestions: suggestions,
    trouverOutil: trouverOutil, majCatalogueOutils: majCatalogueOutils, suggestionsOutils: suggestionsOutils,
    MATERIEL_SALLE: MATERIEL_SALLE, estMaterielDeSalle: estMaterielDeSalle,
    materielDeSalle: materielDeSalle,
    materielLePlusChoisi: materielLePlusChoisi,
    categoriesOutils: categoriesOutils, outilsParCategorie: outilsParCategorie,
    outilAMoi: outilAMoi, SANS_CATEGORIE: SANS_CATEGORIE,
    ZONES_RESSENTIES: ZONES_RESSENTIES, zoneRessentie: zoneRessentie,
    musclesDesZones: musclesDesZones,
    outilProche: outilProche,
    reglagesOutil: reglagesOutil,
    outilPorteurDeReglages: outilPorteurDeReglages, trouverReglage: trouverReglage,
    reglagesProposes: reglagesProposes,
    musclesDuReglagePropose: musclesDuReglagePropose,
    AUFSATZ_MULTITOOL: AUFSATZ_MULTITOOL,
    majReglageOutil: majReglageOutil, supprimerReglageOutil: supprimerReglageOutil,
    reglageDe: reglageDe, poserReglage: poserReglage, reglagesPortes: reglagesPortes,
    outilDit: outilDit,
    musclesDesReglages: musclesDesReglages,
    serieProgramme: serieProgramme, exerciceProgramme: exerciceProgramme, programme: programme,
    renumeroter: renumeroter,
    seanceMuscu: seanceMuscu, seanceSparring: seanceSparring,
    sparringVierge: sparringVierge,
    RESULTATS: RESULTATS, LACHES: LACHES, FINS: FINS, DEPARTS: DEPARTS, FAUTES: FAUTES, INTENSITES: INTENSITES,
    stylesDeTour: stylesDeTour, toursDe: toursDe, nouveauTour: nouveauTour, texteTour: texteTour,
    bilanTours: bilanTours, texteBilan: texteBilan, nomsPartenaires: nomsPartenaires,
    clePersonne: clePersonne, estUnNom: estUnNom, sansParenthese: sansParenthese, coteDuSparring: coteDuSparring,
    roundsDuSparring: roundsDuSparring, partenairesDuSparring: partenairesDuSparring,
    adversaires: adversaires, ficheAdversaire: ficheAdversaire, renommerAdversaire: renommerAdversaire,
    ouCaLache: ouCaLache, seriesEnFace: seriesEnFace, faitsDeTable: faitsDeTable,
    routineRecupVierge: routineRecupVierge, seanceRecup: seanceRecup,
    routinesRecup: routinesRecup, ajouterRoutineRecup: ajouterRoutineRecup,
    supprimerRoutineRecup: supprimerRoutineRecup, routineRecupPar: routineRecupPar,
    tenirRoutineRecup: tenirRoutineRecup, recupsDuJour: recupsDuJour,
    compteJourneeRecup: compteJourneeRecup,
    seancesRecupTriees: seancesRecupTriees, recupDuJour: recupDuJour,
    recupFaite: recupFaite, compteRecup: compteRecup, statsRecup: statsRecup,
    resumeSeriesFaites: resumeSeriesFaites,
    exerciceSeanceVierge: exerciceSeanceVierge, serieSeanceVierge: serieSeanceVierge,
    programmeDepuisSeance: programmeDepuisSeance, dupliquerProgramme: dupliquerProgramme,
    reporterSeanceSurProgramme: reporterSeanceSurProgramme,
    resumeCiblesExercice: resumeCiblesExercice,
    volumeSeance: volumeSeance, texteHorsTonnage: texteHorsTonnage,
    texteSerie: texteSerie,
    texteTempsSousTension: texteTempsSousTension,
    seancesMuscuTriees: seancesMuscuTriees, toutesSeancesTriees: toutesSeancesTriees,
    dernierePerf: dernierePerf, texteDernierePerf: texteDernierePerf,
    seanceOubliee: seanceOubliee, seanceIntacte: seanceIntacte, valeurProposee: valeurProposee,
    derniereSollicitation: derniereSollicitation, zoneDelai: zoneDelai,
    fenetreAvant: fenetreAvant, episodesDouleur: episodesDouleur,
    volumeParSemaine: volumeParSemaine, repartitionForces: repartitionForces,
    MOTS_FORCE: MOTS_FORCE, forcesDuNom: forcesDuNom,
    jourLocalDe: jourLocalDe, parRecence: parRecence,
    forcesDeLExercice: forcesDeLExercice,
    LIEN_VOA_PRESS: LIEN_VOA_PRESS,
    STYLES_AW: STYLES_AW, styleAW: styleAW, stylesParForce: stylesParForce,
    repartitionStyles: repartitionStyles, stylesDeclares: stylesDeclares,
    estTenue: estTenue, repartitionRegime: repartitionRegime,
    remarques: remarques, exercicesPourMuscles: exercicesPourMuscles,
    exercicesPourStyle: exercicesPourStyle,
    exercicesPourForce: exercicesPourForce, seriesAW: seriesAW,
    EXTENSEURS_POIGNET: EXTENSEURS_POIGNET,
    SOURCES_REMARQUE: SOURCES_REMARQUE,
    stylesLisibles: stylesLisibles,
    statsSparring: statsSparring,
    chargeParSemaine: chargeParSemaine, comparerDeuxPeriodes: comparerDeuxPeriodes,
    PERIODES_SUIVI: PERIODES_SUIVI, periodeSuivi: periodeSuivi,
    joursDeLaFenetre: joursDeLaFenetre,
    DICTIONNAIRE: DICTIONNAIRE, entreeDictionnaire: entreeDictionnaire,
    dictionnairePerso: dictionnairePerso, ficheLivree: ficheLivree,
    ajouterEcriture: ajouterEcriture, retirerEcriture: retirerEcriture,
    gestesDuNom: gestesDuNom,
    complementsDe: complementsDe, complementsInutiles: complementsInutiles,
    ajouterAuDictionnaire: ajouterAuDictionnaire,
    supprimerDuDictionnaire: supprimerDuDictionnaire,
    conflitsDictionnaire: conflitsDictionnaire,
    trancherConflit: trancherConflit,
    auDictionnaire: auDictionnaire, ficheDictionnaire: ficheDictionnaire,
    suggestionsDictionnaire: suggestionsDictionnaire,
    fichesDuDictionnaire: fichesDuDictionnaire,
    fichesParGroupe: fichesParGroupe,
    GROUPES_DICO: GROUPES_DICO, nomGroupeDico: nomGroupeDico,
    motsCherche: motsCherche, familleEngin: familleEngin,
    placeParMots: placeParMots,
    CHAMPS_CONTEXTE: CHAMPS_CONTEXTE, LIEN_TICKETS: LIEN_TICKETS,
    URL_TICKET_MAX: URL_TICKET_MAX,
    REMARQUES_SURVEILLEES: REMARQUES_SURVEILLEES,
    jourAChange: jourAChange,
    TROUS_BUDDIES: TROUS_BUDDIES, SEPARATEUR_REGLAGE: SEPARATEUR_REGLAGE,
    baseDuReglage: baseDuReglage, positionDuReglage: positionDuReglage,
    composerReglage: composerReglage, positionsProposees: positionsProposees,
    reglageParBase: reglageParBase,
    contexteTechnique: contexteTechnique, texteRetour: texteRetour,
    lienTicket: lienTicket
  };
})(window.App || (window.App = {}));
