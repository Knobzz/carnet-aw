/* Persistance — une seule clé, tout en try/catch.
   Si localStorage refuse, l'app le DIT (bandeau) plutôt que de perdre la saisie. */
(function (A) {
  'use strict';

  /* Le banc d'interface fait tourner la vraie app, et la vraie app ECRIT :
     lancer un repos pose `chrono` dans le stockage. Sur le telephone, cette
     seule ligne est ce qui empeche un banc ouvert par curiosite d'effacer un
     carnet construit sur des mois. L'isolation est STRUCTURELLE, pas une
     precaution que le banc doit penser a prendre — et le banc la mesure. */
  /* QUATRE CLES, ET AUCUNE NE SE MELANGE AU CARNET REEL.

     `__BANC_MODELE`: le banc de modele. ENTRE LE 04/11, ET IL A COUTE UN
                      CARNET. Ce fichier affirmait que l'isolation etait
                      « structurelle » ; elle l'etait pour le banc
                      d'interface, qui pose son drapeau dans l'iframe qu'il
                      construit. Le banc de MODELE n'en posait aucun, et
                      `banc.js` appelle `remplacer()` cinq fois : ouvrir
                      banc/index.html ecrivait sous 'carnet-aw-v1'. Mesure :
                      12 seances avant, 0 apres, 1597/1597 affiches pendant.
                      Defaut ne le 22/10, vu le 04/11 — treize jours.
     `__BANC_IHM`   : le banc d'interface, qui ecrit et efface sans arret.
     `__BAC_A_SABLE`: la promenade de MB — l'app ENTIERE avec un carnet de
                      demonstration, pour voir les fonctionnements sans
                      toucher a ses donnees. Elle a sa propre cle et non
                      celle du banc, sinon sa promenade laisserait un decor
                      derriere elle et le banc mesurerait ce decor.

     Les drapeaux se posent par l'hote AVANT ce fichier ; rien dans l'app ne
     les pose, donc le carnet reel ne peut pas tomber dessus. CE QUI MANQUAIT
     N'ETAIT PAS LA REGLE, C'ETAIT UN CONTROLE QUI LA MESURE DEPUIS LE BANC
     LUI-MEME : `A.store.CLE` est exporte pour ca. */
  var CLE = window.__BANC_MODELE ? 'carnet-aw-banc'
          : window.__BANC_IHM ? 'carnet-aw-banc-ihm'
          : window.__BAC_A_SABLE ? 'carnet-aw-bac'
          : 'carnet-aw-v1';
  /* LE FILET : un double du carnet, sous une cle QUI N'EST PAS LA SIENNE.

     Ne le 04/11, apres que MB a tout perdu. Il existe pour une raison
     precise : la perte vient d'un ECRASEMENT PAR DU VIDE, et rien dans le
     carnet ne permettait de revenir en arriere. Il ne remplace pas une
     sauvegarde exportee — il la rend moins indispensable le jour ou on n'y
     a pas pense.

     ELLE SUIT `CLE`, ET LA REELLE NE BOUGE PAS. La premiere ecriture de
     cette regle refusait tout filet hors du carnet reel, pour que mesurer
     n'ecrase pas le vrai double. L'intention etait bonne, la conclusion
     trop large : plus aucune epreuve ne pouvait voir le filet, et la seule
     protection du carnet contre une perte n'etait couverte par rien. Trois
     relectures ont trouve le meme jour qu'elle ne garde que du zero exact.

     Le carnet reglait deja ce probleme en DERIVANT sa cle. Le filet fait
     pareil. `carnet-aw-filet` garde son nom tel quel — le changer perdrait
     le double deja pose chez MB. */
  var CLE_FILET = (CLE === 'carnet-aw-v1') ? 'carnet-aw-filet' : CLE + '-filet';
  /* LA MISE DE COTE D'UN CARNET ILLISIBLE. Elle se deduit comme le filet :
     un carnet, sa quarantaine, jamais de melange entre le reel et un banc. */
  var CLE_QUARANTAINE = CLE + '-illisible';
  /* Le meme brut, UNE FOIS RECUPERE : garde au cas ou, sans plus alerter. */
  var CLE_ABIME = CLE + '-abime';
  var brutEnVol = null;      // illisible, et pas de place pour le mettre de cote
  var MOT_ANCIEN = 'Un ancien carnet abîmé attend : ouvre Réglages, « Récupérer mon carnet ».';
  var MOT_ILLISIBLE = 'Ton carnet est abîmé et ne s’ouvre pas. Rien n’est effacé : '
                    + 'ouvre Réglages, « Récupérer mon carnet ».';
  var VERSION_DONNEES = 1;

  function vide() {
    return {
      versionDonnees: VERSION_DONNEES,
      /* LE DERNIER EXPORT — sa date, et ou en etait le carnet.

         Le carnet n'en gardait aucune trace, donc il ne pouvait rien
         rappeler : pas par choix, par ignorance. `seances` retient combien
         il y en avait AU MOMENT de l'export, ce qui permet de dire
         « N depuis » sans inventer de seuil. `null` tant que rien n'a ete
         exporte — et ce zero-la est le fait le plus parlant. */
      dernierExport: null,

      /* LA REVISION DE CET ETAT — qui l'a ecrit, et quand.

         Elle existe pour qu'une instance sache si une AUTRE a ecrit depuis
         sa derniere lecture. Sans elle, celle qui dort ecrase celle qui
         travaille : le bug de MB du 01/11, reproduit le 04/11. */
      rev: '',
      exercices: [],
      outils: [],
      programmes: [],
      /* Les seances de recuperation : des programmes comme les autres, mais
         qui ne se lancent pas — ils se cochent, jour apres jour. Plusieurs
         depuis le 2026-10-28, a la demande de MB.

         `routineRecup` SURVIT, tenue a jour sur la premiere de la liste :
         une version anterieure reservie par le service worker y retrouve
         une seance au lieu d'un ecran vide. */
      routineRecup: null,
      routinesRecup: [],
      /* MON DICTIONNAIRE — les fiches que MB ecrit lui-meme (nom + muscles).
         INERTE POUR LES VERSIONS ANTERIEURES : 1.46 relit sans broncher une
         sauvegarde qui la porte, elle l'ignore. C'est la garantie de retour
         arriere, et elle ne coute rien ici. */
      dictionnairePerso: [],
      /* Les releves de douleur du lendemain : independants des seances, parce
         que le lendemain d'une grosse seance est souvent un jour de repos. */
      releves: [],
      /* MES PESEES : { id, date, poids }. Datees, parce qu'un poids de corps
         change et qu'une valeur unique recalculerait l'historique a chaque
         pesee. INERTE POUR LES VERSIONS ANTERIEURES, comme le dictionnaire :
         une 1.51 relit sans broncher une sauvegarde qui les porte, elle les
         ignore. C'est la garantie de retour arriere. */
      pesees: [],
      /* MES ADVERSAIRES (1.97.0) : { id, nom, note, brasFort, style, poids }. Des
         donnees sur d'autres : elles ne quittent pas l'appareil, comme le reste. */
      adversaires: [],
      /* 1.98.0 : { zone, debut, fin… }, { date, lignes }, { nom, date, phases }. */
      blessures: [],
      tests: [],
      competitions: [],
      seances: [],
      reglages: { theme: 'auto', ecranAllume: true, notifierRepos: false,
                  /* La periode du Suivi. Un id, valide par le modele a la
                     lecture : un carnet d'une autre version retombe sur le
                     defaut au lieu de casser l'ecran. */
                  periodeSuivi: '3m',
                  /* LA TAILLE, EN CENTIMETRES — posee le 04/11.

                     Elle avait ete demandee le 29/10 et refusee, avec un
                     bon argument : « un champ que rien ne consomme est un
                     champ qui pourrit ». Elle entre maintenant AVEC son
                     lecteur — l'IMC de Reglages — et pas avant.

                     `null` quand elle n'est pas renseignee, jamais 0 : un
                     zero se lit comme une valeur et ferait un IMC infini. */
                  taille: null },
      seanceEnCoursId: null,
      chrono: null          // { finA, duree, libelle } — survit a la fermeture
    };
  }

  var etat = vide();
  var panne = null;          // message si la persistance ne marche pas
  var ecoutes = [];          // callbacks « la persistance a changé d'état »
  var minuteur = null;

  /* LE FICHIER PEUT TOMBER SEUL : le carnet, lui, s'ecrit toujours. */
  var panneDuFichier = false;
  function signaler(msg, duFichier) {
    /* LA PANNE DU CARNET PASSE AVANT : trois secondes apres « stockage plein », le
       fichier effacait le bandeau. Seule une ecriture reussie du carnet la leve. */
    if (duFichier && panne && !panneDuFichier) return;
    panneDuFichier = !!(msg && duFichier);
    if (panne === msg) return;
    panne = msg;
    ecoutes.forEach(function (f) { try { f(panne); } catch (e) {} });
  }

  function normaliser(brut) {
    var d = vide();
    if (!brut || typeof brut !== 'object') return d;
    if (Array.isArray(brut.exercices)) d.exercices = brut.exercices;
    if (Array.isArray(brut.outils)) d.outils = brut.outils;
    if (Array.isArray(brut.programmes)) d.programmes = brut.programmes;
    if (brut.routineRecup && typeof brut.routineRecup === 'object') d.routineRecup = brut.routineRecup;
    if (Array.isArray(brut.routinesRecup)) d.routinesRecup = brut.routinesRecup;
    /* SANS CETTE LIGNE, MON DICTIONNAIRE NE SURVIT A RIEN. `normaliser` est
       une liste blanche : une cle qu'elle ignore disparait au premier
       rechargement, et a l'import. Trouve dans le bac a sable, le 28/10 —
       pas par un controle : la fonctionnalite marchait tant qu'on ne
       rechargeait pas. */
    if (Array.isArray(brut.dictionnairePerso)) d.dictionnairePerso = brut.dictionnairePerso;
    if (Array.isArray(brut.releves)) d.releves = brut.releves;
    /* SANS CETTE LIGNE, LES PESEES NE SURVIVENT A RIEN — meme piege que le
       dictionnaire perso, trouve dans le bac a sable le 28/10 : `normaliser`
       est une liste blanche, et la fonctionnalite marche tant qu'on ne
       recharge pas. Un controle du banc rejoue le cycle complet. */
    if (Array.isArray(brut.pesees)) d.pesees = brut.pesees;
    if (Array.isArray(brut.adversaires)) {
      d.adversaires = brut.adversaires.filter(function (a) { return a && a.id && typeof a.nom === 'string'; });
    }
    ['blessures', 'tests', 'competitions'].forEach(function (k) {
      if (!Array.isArray(brut[k])) return;
      d[k] = brut[k].filter(function (x) {
        if (!x || typeof x !== 'object' || !x.id) return false;
        if (k === 'blessures') return typeof x.zone === 'string' && !!x.debut;
        if (k === 'tests') return !!x.date && Array.isArray(x.lignes);
        if (!x.phases || typeof x.phases !== 'object') x.phases = {};
        return true;
      });
    });
    if (Array.isArray(brut.seances)) d.seances = brut.seances;
    if (brut.reglages && typeof brut.reglages === 'object') {
      d.reglages.theme = ['auto', 'clair', 'sombre'].indexOf(brut.reglages.theme) >= 0
        ? brut.reglages.theme : 'auto';
      d.reglages.ecranAllume = brut.reglages.ecranAllume !== false;
      d.reglages.notifierRepos = brut.reglages.notifierRepos === true;
      if (brut.reglages.copieSeance === true) d.reglages.copieSeance = true;
      if (typeof brut.reglages.periodeSuivi === 'string') {
        d.reglages.periodeSuivi = brut.reglages.periodeSuivi;
      }
      /* ELLE TRAVERSE LA LISTE BLANCHE, sans quoi elle disparaitrait au
         premier rechargement — le piege paye par le dictionnaire perso et
         les pesees le 28/10, et que le banc rejoue depuis.

         ET ELLE EST VALIDEE A LA LECTURE : une valeur aberrante venue d'un
         import ou d'une saisie d'une autre version ne s'installe pas. Les
         bornes sont celles d'un etre humain, larges expres — le carnet
         refuse la FRAPPE, pas le gabarit, comme pour le poids. */
      var t = +brut.reglages.taille;
      d.reglages.taille = (isFinite(t) && t >= 50 && t <= 250) ? t : null;
      /* MES DISQUES (1.96.0). Absente tant qu'on n'y touche pas : le modele
         connait la liste courante. */
      var dq = A.m && A.m.disquesValides ? A.m.disquesValides(brut.reglages.disques) : null;
      if (dq) d.reglages.disques = dq;
    }
    if (typeof brut.seanceEnCoursId === 'string') d.seanceEnCoursId = brut.seanceEnCoursId;
    if (typeof brut.seanceRetourId === 'string') d.seanceRetourId = brut.seanceRetourId;
    /* LA REVISION TRAVERSE `normaliser`, ET C'EST VITAL.

       `normaliser` est une liste blanche : une cle qu'elle ignore disparait
       au premier rechargement. Si `rev` ne passait pas, chaque lecture la
       perdrait, la detection de conflit ne verrait JAMAIS de difference, et
       la garde serait morte sans que rien ne le dise. C'est le piege deja
       paye par le dictionnaire perso et les pesees, le 28/10. */
    if (typeof brut.rev === 'string') d.rev = brut.rev;
    /* IL TRAVERSE LA LISTE BLANCHE, sans quoi il disparaitrait au premier
       rechargement et le rappel repartirait de zero a chaque ouverture —
       le piege paye par le dictionnaire perso et les pesees le 28/10. */
    if (brut.dernierExport && typeof brut.dernierExport === 'object') {
      d.dernierExport = { le: String(brut.dernierExport.le || ''),
                          seances: +brut.dernierExport.seances || 0 };
    }

    if (brut.chrono && typeof brut.chrono === 'object'
        && typeof brut.chrono.finA === 'number' && isFinite(brut.chrono.finA)) {
      d.chrono = { finA: brut.chrono.finA,
                   duree: +brut.chrono.duree || 0,
                   libelle: String(brut.chrono.libelle || '') };
      if (brut.chrono.genre === 'effort' && brut.chrono.cible) {
        d.chrono.genre = 'effort';
        d.chrono.cible = { exo: String(brut.chrono.cible.exo), serie: String(brut.chrono.cible.serie) };
      }
    }

    /* Les douleurs etaient une liste de chaines ; elles portent maintenant une
       intensite. On convertit a LA LECTURE, pour qu'une sauvegarde ancienne se
       relise sans perte — intensite inconnue, jamais inventee. */
    if (A.m && A.m.normaliserDouleurs) {
      d.seances.forEach(function (s) { s.douleurs = A.m.normaliserDouleurs(s.douleurs); });
    }

    /* Les colonnes de la ligne de serie, et le type de serie disparu : meme
       principe, converti A LA LECTURE pour qu'une sauvegarde ancienne se
       relise entiere. Voir A.m.migrer() — il dit ce qui bouge et ce qui ne
       bouge pas. */
    if (A.m && A.m.normaliserReleves) d.releves = A.m.normaliserReleves(d.releves);
    if (A.m && A.m.normaliserPesees) d.pesees = A.m.normaliserPesees(d.pesees);
    if (A.m && A.m.migrer) A.m.migrer(d);

    d.versionDonnees = VERSION_DONNEES;
    return d;
  }

  function charger() {
    var brut;
    texteConnu = null;
    try {
      brut = window.localStorage.getItem(CLE);
    } catch (e) {
      signaler("Le stockage du navigateur est inaccessible (navigation privée ?). "
             + "La séance en cours tiendra tant que l'onglet reste ouvert, mais rien ne sera gardé.");
      etat = vide();
      return etat;
    }
    if (brut === null) { etat = vide(); return etat; }
    try {
      etat = normaliser(JSON.parse(brut));
      /* ON RETIENT CE QU'ON VIENT DE LIRE : c'est le point de comparaison
         de la garde de conflit. Sans cette ligne, `revConnue` resterait
         `null` et la garde ne se declencherait jamais — elle existerait
         sans jamais s'executer, ce qui est pire que pas de garde. */
      revConnue = typeof etat.rev === 'string' && etat.rev ? etat.rev : null;
      texteConnu = JSON.stringify(etat);
      /* LE DOUBLE SE POSE DES LA LECTURE, ET C'EST LA QUE TOUT SE JOUE.

         Premiere epreuve du filet, 04/11 : carnet charge a 12 seances,
         « FILET : AUCUN ». `poserFilet()` n'etait appele que par `ecrire()`
         — or LIRE un carnet n'est pas l'ecrire. Entre la mise a jour et la
         premiere saisie, il n'y avait aucun double, et c'est justement la
         fenetre ou l'on ouvre des pages sans rien saisir. L'ecrasement du
         01/11 est arrive dans cette fenetre : le filet n'aurait rien sauve.

         Il aurait pourtant PARU marcher — les fonctions existent, l'ecran
         s'affiche, le code se relit juste. Seule l'epreuve l'a dit.

         LA GARDE DU ZERO VAUT AUSSI ICI : `poserFilet` sort si l'etat lu
         n'a aucune substance, donc un carnet vide ou illisible n'ecrase
         jamais un double valable. C'est pour ca que l'appel est DANS le
         `try`, apres un `normaliser` reussi, et pas dans le `catch`. */
      poserFilet();
    } catch (e) {
      /* LE BRUT ILLISIBLE EST MIS DE COTE, et c'est la seule chance qui
         reste.

         Un JSON tronque — une ecriture interrompue par un telephone qui
         tue l'onglet — est souvent reparable : il manque une accolade. Le
         message disait « Rien n'a ete efface », et c'etait vrai A CET
         INSTANT ; la mesure du 04/11 a montre que le premier `pagehide`
         le rendait faux. On copie donc la chaine AVANT tout, et la copie
         ne s'ecrase jamais elle-meme : une seconde lecture ratee ne doit
         pas remplacer le brut d'origine par ce qui l'a suivi. */
      try {
        if (!window.localStorage.getItem(CLE_QUARANTAINE)) {
          window.localStorage.setItem(CLE_QUARANTAINE, brut);
        }
      } catch (e2) {
        /* PLUS DE PLACE pour une copie : le brut n'existe que sous sa cle, et la
           premiere saisie l'aurait ecrase. `ecrire` le protege. */
        brutEnVol = brut;
      }
      /* ON N'ENVOIE PLUS EXPORTER : l'export aurait ete vide, et l'utilisateur
         l'aurait garde comme sa sauvegarde. */
      signaler(MOT_ILLISIBLE);
      etat = vide();
    }
    return etat;
  }

  /* ---------- REPARER UN CARNET TRONQUE (1.99.0) ----------

     La panne vecue est une ecriture INTERROMPUE : tout est juste jusqu'a la
     coupure. On revient a la derniere valeur complete, et on ferme ce qui etait
     ouvert. Rien n'est invente : ce qui suit la coupure n'existe plus. */
  function reparerJson(brut) {
    var points = [], pile = '', texte = false, i, c;
    for (i = 0; i < brut.length; i++) {
      c = brut.charAt(i);
      if (texte) {
        if (c === '\\') i += 1; else if (c === '"') texte = false;
      } else if (c === '"') texte = true;
      else if (c === '{') pile += '}';
      else if (c === '[') pile += ']';
      else if (c === '}' || c === ']') { pile = pile.slice(0, -1); points.push([i + 1, pile]); }
      else if (c === ',') points.push([i, pile]);
    }
    /* Une abimure AU MILIEU : le navigateur dit souvent ou, et tout ce qui est
       apres est a ecarter d'emblee. */
    var borne = Infinity;
    try { JSON.parse(brut); } catch (e) {
      var m = /position (\d+)/.exec(String(e && e.message));
      if (m && +m[1] < brut.length - 1) borne = +m[1];
    }
    points = points.filter(function (p) { return p[0] <= borne; });
    for (var k = points.length - 1, essais = 0; k >= 0 && essais < 300; k--, essais++) {
      try {
        var o = JSON.parse(brut.slice(0, points[k][0]) + points[k][1].split('').reverse().join(''));
        if (o && typeof o === 'object' && !Array.isArray(o)) return o;
      } catch (e) { /* on recule encore */ }
    }
    return null;
  }

  function lireCle(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  /* Une simple question, posee a chaque changement d'onglet : elle ne repare rien. */
  function abimeAttend() { return !!brutEnVol || lireCle(CLE_QUARANTAINE) !== null; }
  /* LE BRUT CHANGE DE PLACE : il n'alerte plus, il reste telechargeable. */
  function rangerAbime(brut) {
    var b = brut || lireCle(CLE_QUARANTAINE);
    brutEnVol = null;
    if (!b) return;
    try { window.localStorage.removeItem(CLE_QUARANTAINE); window.localStorage.setItem(CLE_ABIME, b); }
    catch (e) { /* plus de place : le carnet, lui, est ecrit */ }
  }
  /* UNE COUPURE AU MILIEU D'UN EXERCICE le laisse sans ses series, et les ecrans
     les parcourent sans demander. On complete la FORME, jamais une valeur. */
  function completerFormes(e) {
    function exos(x, serie) {
      if (!Array.isArray(x.exercices)) x.exercices = [];
      x.exercices = x.exercices.filter(function (y) { return y && y.nom; });
      x.exercices.forEach(function (y) {
        if (!y.id) y.id = A.m.uid('ex');
        if (!y.slug) y.slug = A.m.slug(y.nom);
        if (!Array.isArray(y.series) || !y.series.length) y.series = [serie({})];
      });
    }
    e.seances = e.seances.filter(function (s) { return s && s.id && s.type && s.date; });
    e.seances.forEach(function (s) {
      if (s.type !== 'sparring') exos(s, A.m.serieSeanceVierge);
      if (!Array.isArray(s.douleurs)) s.douleurs = [];
    });
    e.programmes = e.programmes.filter(function (p) { return p && p.id; });
    e.programmes.concat(e.routinesRecup || []).forEach(function (p) { if (typeof p.nom !== 'string') p.nom = ''; exos(p, A.m.serieProgramme); });
    return e;
  }

  /* Ce qu'on peut faire du carnet abime, ou null s'il n'y en a pas. */
  function carnetAbime() {
    var brut = lireCle(CLE_QUARANTAINE) || brutEnVol, attend = !!brut;
    if (!brut) brut = lireCle(CLE_ABIME);
    if (!brut) return null;
    var o = attend ? reparerJson(brut) : null, r = o ? completerFormes(normaliser(o)) : null, f = attend ? filet() : null;
    if (r && !substance(r)) r = null;
    return { brut: brut, attend: attend, repare: r, seancesReparees: r ? r.seances.length : 0,
             filet: f, seancesFilet: f ? f.seances : 0 };
  }
  /* TOUT CE QUI SE LIT, REUNI : le carnet repare, le double de secours, et ce
     qu'on a saisi depuis. La fusion ne perd rien et ne double rien. */
  function recupererCarnet() {
    var q = carnetAbime();
    if (!q || !q.attend || (!q.repare && !q.filet)) return null;
    var avant = etat, sources = [q.repare, q.filet && normaliser(q.filet.etat)].filter(Boolean)
      .sort(function (a, b) { return grains(b) - grains(a); });
    /* Rien de saisi depuis : on repart du plus fourni, reglages compris. */
    if (!substance(etat)) etat = sources.shift(); else etat = JSON.parse(JSON.stringify(etat));
    sources.forEach(fusionnerDans);
    var vol = brutEnVol;
    brutEnVol = null;
    var avantRev = revConnue, avantTexte = texteConnu;
    /* CE QU'UNE AUTRE FENETRE A NOTE PENDANT CE TEMPS compte aussi : celle-ci, sur
       un carnet illisible, ne l'a jamais vu. */
    if (revDuDisque() !== revConnue) try { fusionnerDans(JSON.parse(lireCle(CLE))); } catch (e) { /* illisible : c'est l'abime lui-meme */ }
    revConnue = revDuDisque();
    if (!ecrire(true)) { etat = avant; brutEnVol = vol; revConnue = avantRev; texteConnu = avantTexte; return null; }
    rangerAbime(q.brut);
    return { seances: etat.seances.length };
  }
  function effacerAbime() {
    brutEnVol = null;
    try { window.localStorage.removeItem(CLE_QUARANTAINE); window.localStorage.removeItem(CLE_ABIME); } catch (e) {}
  }

  /* CE QUE L'ETAT PORTE DE PERDABLE, compte sur ses VRAIS champs.

     La liste est celle de `vide()`, moins ce qui se recalcule ou ne fait mal
     a personne : `reglages` (trois preferences), `chrono` (un repos en
     cours), `seanceEnCoursId` (un pointeur). Ce qui reste est ce qu'on
     pleure. Les noms sont LUS dans `vide()`, pas devines — un champ invente
     rendrait zero sur un carnet plein, et le filet ne se poserait jamais. */
  /* COMPTER CE QU'UN ETAT PORTE VRAIMENT.

     Un grain = une valeur non vide, comptee recursivement. Une seance a
     trois exercices de deux series pese plus qu'une seance vide portant le
     meme id — et `substance`, qui compte des LONGUEURS DE LISTES, ne voit
     aucune difference entre les deux. C'est exactement par la que le filet
     se faisait ecraser.

     Ne pas l'inventer sous forme d'horodatage : une cle neuve absente de
     `normaliser` disparait au rechargement. Les grains se mesurent sur ce
     qui existe deja. */
  function grains(x) {
    if (x === null || x === undefined || x === '') return 0;
    if (Array.isArray(x)) {
      var n = 0;
      x.forEach(function (y) { n += grains(y); });
      return n;
    }
    if (typeof x === 'object') {
      var n = 0;
      Object.keys(x).forEach(function (k) { n += grains(x[k]); });
      return n;
    }
    return 1;
  }

  function substance(e) {
    if (!e || typeof e !== 'object') return 0;
    var n = 0;
    ['seances', 'exercices', 'outils', 'programmes', 'routinesRecup',
     'pesees', 'releves', 'dictionnairePerso', 'adversaires',
     'blessures', 'tests', 'competitions'].forEach(function (k) {
      if (Array.isArray(e[k])) n += e[k].length;
    });
    return n;
  }

  /* LE DOUBLE, ET SA SEULE GARDE EST UN ZERO.

     « Si le nouveau est beaucoup plus petit » serait un seuil de moi, et le
     carnet n'en pose aucun. Ce qui se mesure ici est un FAIT : un etat sans
     aucune substance n'ecrase jamais un filet qui en a. C'est precisement ce
     qui aurait sauve MB le 01/11 — l'etat ecrit par le banc etait VIDE.

     Son echec est AVALE : une saisie reussie ne doit pas echouer parce que
     son double n'a pas tenu. */
  var filetPlein = false;    // le double n'a plus la place de se tenir a jour
  function poserFilet() {
    /* PLUS DE SORTIE SUR LA CLE : chaque carnet a SON filet (voir
       CLE_FILET). Mesurer le bac a sable n'approche pas le double reel. */
    if (!substance(etat)) return;            /* le zero, d'abord */

    /* ET LE FILET NE RECULE PAS.

       Le zero seul ne suffisait pas : mesure du 04/11, une seance videe de
       ses 3 exercices garde une substance de 1, et remplacait donc le
       double par la version abimee — dans l'ecriture MEME qui abimait le
       carnet. La seule copie de secours partait avec l'original.

       CE N'EST PAS UN SEUIL, et c'est la reserve que portait la premiere
       ecriture de cette garde : « si le nouveau est beaucoup plus petit »
       aurait ete un seuil de moi. « Strictement moins fourni » est une
       comparaison, du meme genre que le zero, en plus fin.

       LE PRIX : apres une suppression voulue, le double reste a l'etat
       d'avant jusqu'a ce que le carnet repasse au-dessus. C'est le role
       d'une copie de secours — etre un peu en arriere, jamais devant. */
    var ancien = filet();
    if (ancien && ancien.etat && grains(etat) < grains(ancien.etat)) return;
    try {
      window.localStorage.setItem(CLE_FILET, JSON.stringify({
        le: new Date().toISOString(),
        versionApp: String(A.VERSION || ''),
        etat: etat
      }));
      filetPlein = false;
    } catch (e) { filetPlein = true; /* le filet ne nuit JAMAIS a la sauvegarde — mais Reglages le dit */ }
  }

  /* CE QUE LE FILET CONTIENT, pour que l'ecran le DISE avant de proposer
     quoi que ce soit. Il rend `null` quand il n'y a rien, et jamais un objet
     a moitie : un filet illisible vaut pas de filet. */
  function filet() {
    var brut = null;
    try { brut = window.localStorage.getItem(CLE_FILET); } catch (e) { return null; }
    if (!brut) return null;
    var d;
    try { d = JSON.parse(brut); } catch (e) { return null; }
    if (!d || !d.etat || typeof d.etat !== 'object') return null;
    var n = substance(d.etat);
    if (!n) return null;
    return { le: String(d.le || ''), versionApp: String(d.versionApp || ''),
             compte: n, octets: brut.length,
             seances: (d.etat.seances || []).length,
             etat: d.etat };
  }

  /* RESTAURER — et c'est un `remplacer`, donc ca passe par `normaliser`.
     On ne reinjecte pas un objet brut dans l'app : il traverse la meme porte
     que l'import, sans quoi un filet ancien ferait entrer une forme que le
     reste du code ne sait plus lire. */
  /* EFFACER LE DOUBLE POUR DE BON. Il survit a `vider()` — c'est son
     interet — donc « Tout effacer » ne tenait plus sa promesse. Qui prete
     ou revend son telephone doit pouvoir ne rien laisser. */
  /* NOTER L'EXPORT. Appele par l'ecran APRES un telechargement reussi,
     jamais avant : un export qu'on croit fait est pire que pas d'export. */
  function noterExport() {
    etat.dernierExport = { le: new Date().toISOString(),
                           seances: (etat.seances || []).length };
    return ecrire();
  }

  /* CE QU'IL Y A A DIRE SUR LES EXPORTS, en FAITS et sans seuil.

     `jamais` : aucun export, et c'est le cas qui a coute six seances a MB.
     `depuis` : combien de seances se sont ajoutees depuis le dernier. Un
     nombre, pas un jugement — c'est MB qui decide si c'est beaucoup. */
  function etatExport() {
    var d = etat.dernierExport;
    var n = (etat.seances || []).length;
    if (!d || !d.le) return { jamais: true, seances: n, depuis: n, jours: null };
    var jours = null;
    try {
      /* DES JOURS DE CALENDRIER : l'ecran dit « hier », pas « il y a 24 h ». */
      var j = A.m.joursDepuis(A.m.jourLocalDe(d.le));
      if (!isNaN(j)) jours = j;
    } catch (e) {}
    return { jamais: false, le: d.le, jours: jours, seances: n,
             depuis: Math.max(0, n - (+d.seances || 0)) };
  }

  /* ================================================================
     LA SAUVEGARDE AUTOMATIQUE DANS UN FICHIER

     Demandee par MB le 04/11, apres avoir perdu six seances sans aucun
     export. Mesuree AVANT d'etre ecrite, sur son telephone : son Chrome
     garde la permission d'ecriture apres fermeture de la page, donc
     « automatique » veut vraiment dire automatique chez lui.

     ELLE NE REMPLACE RIEN. Le double de secours couvre l'ecrasement, ce
     fichier couvre l'effacement des donnees du site et le changement
     d'appareil, le bouton d'export couvre le reste et marche partout.
     ================================================================ */
  var BASE_FICHIER = 'carnet-aw-fichier', MAGASIN_FICHIER = 'poignees';
  var poigneeFichier = null;       /* la poignee, une fois reprise */
  var minuteurFichier = null;      /* le regroupement, large */
  var etatFichier = { actif: false, nom: '', le: '', panne: '' };

  function baseFichier() {
    return new Promise(function (ok, ko) {
      if (typeof indexedDB !== 'object' || !indexedDB) { ko(new Error('pas d IndexedDB')); return; }
      var r = indexedDB.open(BASE_FICHIER, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(MAGASIN_FICHIER); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { ko(r.error); };
    });
  }

  function rangerPoignee(h) {
    return baseFichier().then(function (db) {
      return new Promise(function (ok, ko) {
        var t = db.transaction(MAGASIN_FICHIER, 'readwrite');
        if (h) t.objectStore(MAGASIN_FICHIER).put(h, 'carnet');
        else t.objectStore(MAGASIN_FICHIER).delete('carnet');
        t.oncomplete = function () { ok(true); };
        t.onerror = function () { ko(t.error); };
      });
    });
  }

  function reprendrePoignee() {
    return baseFichier().then(function (db) {
      return new Promise(function (ok, ko) {
        var t = db.transaction(MAGASIN_FICHIER, 'readonly');
        var q = t.objectStore(MAGASIN_FICHIER).get('carnet');
        q.onsuccess = function () { ok(q.result || null); };
        q.onerror = function () { ko(q.error); };
      });
    });
  }

  /* LE SUPPORT SE MESURE, IL NE SE SUPPOSE PAS. Un navigateur sans l'API
     ne doit voir AUCUNE proposition : offrir un reglage qui ne peut pas
     marcher est pire que ne rien offrir. */
  function fichierPossible() {
    return typeof window.showSaveFilePicker === 'function'
        && typeof indexedDB === 'object' && indexedDB !== null;
  }

  /* CHOISIR LE FICHIER — le seul geste, et il n'arrive qu'une fois.
     Doit etre appele DEPUIS un geste de MB : le navigateur refuse le
     selecteur sans activation. */
  function choisirFichier() {
    if (!fichierPossible()) return Promise.resolve({ ok: false, raison: 'non supporte' });
    return window.showSaveFilePicker({
      suggestedName: 'carnet-aw.json',
      types: [{ description: 'Carnet AW', accept: { 'application/json': ['.json'] } }]
    }).then(function (h) {
      poigneeFichier = h;
      etatFichier = { actif: true, nom: h.name || 'carnet-aw.json', le: '', panne: '' };
      fichierVerifie = true;      // il vient de le choisir : c'est son geste
      return rangerPoignee(h).then(function () { return ecrireFichier(true); });
    }).then(function () {
      return { ok: true, nom: etatFichier.nom };
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return { ok: false, raison: 'annule' };
      etatFichier.panne = (e && e.name) || 'erreur';
      return { ok: false, raison: etatFichier.panne };
    });
  }

  function oublierFichier() {
    poigneeFichier = null;
    etatFichier = { actif: false, nom: '', le: '', panne: '' };
    return rangerPoignee(null).catch(function () { return false; });
  }

  /* ECRIRE — et son echec ne remonte JAMAIS jusqu'a la saisie.

     La panne est RANGEE dans `etatFichier.panne` pour que l'ecran puisse la
     dire. Un fichier supprime, une carte retiree, une permission revoquee :
     tout cela arrive, et rien de tout cela ne doit empecher d'enregistrer
     une serie. C'est la lecon du filet, qui avait failli devenir la cause
     de ce qu'il previent. */
  /* LE FICHIER EXTERNE MERITE LA MEME GARDE QUE LE FILET.

     Il n'en avait AUCUNE : « Tout effacer » ecrivait le carnet vide par
     -dessus, et le texte de Reglages ne promettait que la survie du filet.
     Une seule copie, ecrasee sur place, sans retour arriere.

     Fonction a part et PURE pour qu'une epreuve puisse la jouer : sans
     geste humain il n'y a pas de poignee de fichier, donc pas d'autre
     moyen de la mesurer. */
  function fichierPeutRecevoir(e) {
    return substance(e) > 0;
  }
  /* ET IL NE RECULE PAS D'UN COUP. « Tout effacer » promettait qu'il survivait :
     le premier geste d'apres le remplacait par un carnet presque vide, et des mois
     de seances partaient de la seule copie hors du navigateur. Avant la PREMIERE
     ecriture d'une ouverture, et apres un effacement ou un remplacement, on lit ce
     qu'il porte. Deux fois plus fourni que le carnet : on n'y touche pas, on le dit. */
  var fichierVerifie = false;
  function fichierPlusComplet(texte, e) {
    var d = null;
    try { d = JSON.parse(texte); } catch (x) { return false; }
    return !!d && substance(d) > 0 && grains(d) > 2 * grains(e);
  }
  function ecraserFichier() {
    if (!poigneeFichier) return Promise.resolve(false);
    fichierVerifie = true;
    etatFichier.panne = '';
    return ecrireFichier(true).then(function (ok) { signaler(messageFichier(), true); return ok; });
  }

  function ecrireFichier(tout_de_suite) {
    if (!poigneeFichier) return Promise.resolve(false);
    if (!fichierPeutRecevoir(etat)) return Promise.resolve(false);
    if (!tout_de_suite) {
      /* REGROUPEMENT LARGE : le carnet se sauve toutes les 400 ms pendant
         la saisie. Ecrire un fichier a ce rythme n'apporte rien et use le
         stockage. Trois secondes apres la derniere ecriture suffisent. */
      if (minuteurFichier) clearTimeout(minuteurFichier);
      minuteurFichier = setTimeout(function () {
        minuteurFichier = null;
        ecrireFichier(true);
      }, 3000);
      return Promise.resolve(true);
    }
    var texte;
    try { texte = JSON.stringify(etat, null, 2); }
    catch (e) { etatFichier.panne = 'données illisibles'; return Promise.resolve(false); }

    return poigneeFichier.queryPermission({ mode: 'readwrite' }).then(function (p) {
      /* ON NE DEMANDE RIEN ICI. `requestPermission` exige un geste de MB :
         l'appeler depuis une ecriture de fond echouerait, et pire,
         consommerait le droit de demander. L'ecran s'en charge. */
      if (p !== 'granted') {
        etatFichier.panne = 'permission à redonner';
        signaler(messageFichier(), true);
        return false;
      }
      return (fichierVerifie ? Promise.resolve('') : poigneeFichier.getFile().then(function (f) { return f.text(); }))
        .then(function (la) {
        if (!fichierVerifie && fichierPlusComplet(la, etat)) {
          etatFichier.panne = 'plus complet';
          signaler(messageFichier(), true);
          return false;
        }
        fichierVerifie = true;
        return poigneeFichier.createWritable().then(function (f) {
          return f.write(texte).then(function () { return f.close(); });
        }).then(function () {
          etatFichier.le = new Date().toISOString();
          etatFichier.panne = '';
          return true;
        });
      });
    }).catch(function (e) {
      etatFichier.panne = (e && e.name) || 'erreur';
      return false;
    });
  }

  /* REPRENDRE LA POIGNEE AU DEMARRAGE, sans rien demander. */
  function reprendreFichier() {
    if (!fichierPossible()) return Promise.resolve(false);
    return reprendrePoignee().then(function (h) {
      if (!h) return false;
      poigneeFichier = h;
      etatFichier.actif = true;
      etatFichier.nom = h.name || 'carnet-aw.json';
      return h.queryPermission({ mode: 'readwrite' }).then(function (p) {
        etatFichier.panne = p === 'granted' ? '' : 'permission à redonner';
        /* ON LE DIT TOUT DE SUITE, sans attendre une ecriture : au
           demarrage, MB doit savoir AVANT de saisir que le fichier ne
           suivra pas. */
        signaler(messageFichier(), true);
        return p === 'granted';
      });
    }).catch(function (e) {
      etatFichier.panne = (e && e.name) || 'erreur';
      return false;
    });
  }

  /* REDONNER LA PERMISSION — depuis un geste de MB, et de la seulement. */
  function redonnerPermissionFichier() {
    if (!poigneeFichier) return Promise.resolve(false);
    return poigneeFichier.requestPermission({ mode: 'readwrite' }).then(function (p) {
      etatFichier.panne = p === 'granted' ? '' : 'permission refusée';
      signaler(messageFichier(), true);
      if (p === 'granted') return ecrireFichier(true);
      return false;
    }).catch(function (e) {
      etatFichier.panne = (e && e.name) || 'erreur';
      return false;
    });
  }

  /* CE QU'IL Y A A DIRE DU FICHIER, ou rien.

     Rend `null` quand tout va bien — c'est ce que `signaler` attend pour
     effacer le bandeau. Un fichier qui n'a jamais ete choisi ne dit rien
     non plus : on n'alerte pas sur une fonctionnalite non utilisee. */
  function messageFichier() {
    if (!etatFichier.actif || !etatFichier.panne) return null;
    if (etatFichier.panne === 'permission à redonner') {
      if (fichierEphemere()) {
        /* UNE COPIE PART A CHAQUE SEANCE : il n'y a plus rien a reclamer. */
        if (etat.reglages && etat.reglages.copieSeance) return null;
        return "Sur Android, Chrome referme l’accès à ton fichier de sauvegarde à chaque "
             + "ouverture. Le carnet peut déposer une copie à chaque séance à la place.";
      }
      return "La sauvegarde automatique a décroché : le navigateur redemande "
           + "l’accès au fichier. Réglages, Sauvegarde automatique, "
           + "« Redonner l’accès » — sinon le fichier n’est plus tenu à jour.";
    }
    if (etatFichier.panne === 'plus complet') {
      return "Ton fichier de sauvegarde contient un carnet plus complet que celui-ci : "
           + "il n’a pas été écrasé. Réglages, Sauvegarde automatique.";
    }
    return "La sauvegarde automatique ne fonctionne plus (" + etatFichier.panne
         + "). Ton carnet est enregistré normalement, mais le fichier ne suit "
         + "plus : va voir dans Réglages.";
  }

  /* SUR ANDROID, CHROME NE RETIENT PAS CET ACCES, meme pour une app installee : la
     fonction y est coupee (kFileSystemAccessPersistentPermissions, lu dans le code de
     Chromium le 2026-12-30, et vecu par MB). Aucun code d'ici n'y peut rien. */
  function fichierEphemere() { return /Android/i.test(navigator.userAgent); }
  function fichierARedonner() { return !!etatFichier.actif && etatFichier.panne === 'permission à redonner'; }

  function infoFichier() {
    return { possible: fichierPossible(), actif: etatFichier.actif,
             nom: etatFichier.nom, le: etatFichier.le, panne: etatFichier.panne };
  }

  function effacerFilet() {
    try { window.localStorage.removeItem(CLE_FILET); return true; }
    catch (e) { return false; }
  }

  function restaurerFilet() {
    var f = filet();
    if (!f) return false;
    return remplacer(f.etat);
  }

  /* LA REVISION QUE CETTE INSTANCE A LUE OU ECRITE EN DERNIER.

     `null` tant qu'on n'a rien lu : une instance qui n'a jamais charge ne
     peut pas juger d'un conflit, et elle n'ecrase donc rien a tort. */
  var revConnue = null;
  /* LE CARNET TEL QU'IL ETAIT a cette derniere lecture ou ecriture, en texte :
     le point COMMUN avec une autre fenetre. `null` : on n'en a pas. */
  var texteConnu = null;

  function nouvelleRev() {
    return String(Date.now()) + '.' + Math.random().toString(36).slice(2, 8) + MARQUE;
  }
  /* « ECRIT PAR UNE VERSION QUI SAIT COMPARER. » Une fenetre restee sur une version
     d'avant la 2.1.3 reecrit ses vieilles valeurs sans rien comparer : prendre les
     siennes pour des changements annulerait les notres. Elle tire ses propres
     revisions, donc sans cette marque — et on revient alors a l'ancienne regle,
     qui ne retire jamais rien. */
  var MARQUE = '.c';
  function saitComparer(rev) { return typeof rev === 'string' && rev.slice(-MARQUE.length) === MARQUE; }

  /* CE QUE LE DISQUE PORTE COMME REVISION, sans toucher a `etat`.

     Un disque illisible rend `null`, et `null` ne declenche AUCUN conflit :
     on ne veut pas qu'un stockage abime empeche d'enregistrer. La garde
     protege d'un ecrasement, elle ne doit pas devenir un blocage. */
  function revDuDisque() {
    var brut;
    try { brut = window.localStorage.getItem(CLE); } catch (e) { return null; }
    if (!brut) return null;
    try {
      var d = JSON.parse(brut);
      return d && typeof d.rev === 'string' && d.rev ? d.rev : null;
    } catch (e) { return null; }
  }

  /* `voulu` = CE GESTE VIENT DE L'UTILISATEUR.

     Seuls `vider()`, `remplacer()` et `poserChrono()` le passent. Les
     ecritures de fond — les 400 ms d'une saisie, le `pagehide`, le
     `visibilitychange` — ne le passent pas, et c'est ce qui permet a la
     garde ci-dessous de les distinguer. Un geste explicite peut tout
     effacer ; une ecriture de fond, non. */
  function ecrire(voulu) {
    /* ---- UN VIDE QUE PERSONNE N'A DEMANDE N'ECRASE PAS UN CARNET ----

       C'est la garde du filet, appliquee au carnet lui-meme, et elle
       manquait precisement la ou elle compte le plus : quand `charger()`
       a echoue, `etat` est vide et le disque porte encore tout.

       MESURE DU 04/11 : la cle portait un JSON tronque ; un seul
       `pagehide` — ce qu'un telephone fait tout seul en basculant vers
       une autre app — la remplaçait par un etat vide. La chaine brute,
       seule trace reparable, disparaissait, et le bandeau « Rien n'a ete
       efface » devenait muet au moment exact ou tout venait d'etre
       efface.

       CE N'EST PAS UN SEUIL : zero d'un cote, du contenu de l'autre. Un
       « Tout effacer » voulu passe quand meme — `vider()` retire la cle
       AVANT d'ecrire, et il passe `voulu`. */
    /* SAUF SI C'EST BIEN LE NOTRE qu'on a sous les yeux : sur un carnet vide, un
       reglage change ou la derniere seance supprimee ne s'enregistraient pas. */
    if (!voulu && !substance(etat) && !(revConnue !== null && revDuDisque() === revConnue)) {
      var brutLa = null;
      try { brutLa = window.localStorage.getItem(CLE); } catch (e) {}
      if (brutLa && brutLa.length > 2) {
        /* ON NE TOUCHE PAS A `panne` : le message qui dit pourquoi le
           carnet est illisible doit rester a l'ecran. C'est l'autre
           moitie du defaut mesure — la garde sans le message laisserait
           l'utilisateur devant un carnet vide sans explication. */
        return false;
      }
    }

    /* ---- UNE AUTRE INSTANCE A-T-ELLE ECRIT DEPUIS NOTRE DERNIERE VUE ? ----

       C'est le bug de MB, reproduit le 04/11 : une instance ouverte AVANT
       ses saisies, reveillee puis passee en arriere-plan, ecrivait sa
       memoire perimee par-dessus. Outils intacts (elle les avait), six
       seances disparues (elle ne les a jamais eues).

       ON NE REFUSE PAS L'ECRITURE, ON FUSIONNE. Refuser ferait perdre ce
       que CETTE instance a en memoire ; ecraser fait perdre ce que l'autre
       a ecrit. La fusion ne perd ni l'un ni l'autre, et c'est la regle du
       carnet : rien ne se supprime tout seul.

       LE PRIX EST REEL ET IL EST DIT : une seance supprimee dans une
       instance peut revenir si une autre, perimee, la porte encore. Mieux
       vaut une seance qui revient — on peut la resupprimer — qu'une qui
       disparait sans trace. */
    if (brutEnVol) {
      try { window.localStorage.setItem(CLE_QUARANTAINE, brutEnVol); brutEnVol = null; }
      catch (e) {
        signaler('Pas enregistré : ton carnet abîmé prend toute la place. ' + MOT_ILLISIBLE);
        return false;
      }
    }

    var surDisque = revDuDisque();
    /* `null` COMPTE COMME UNE VALEUR, et c'est tout le correctif du 04/11.

       La condition exigeait une revision DES DEUX COTES. Deux relectures
       et une mesure (revue/mesure-garde-desarmee.html) ont montre que
       chacune des deux exigences ouvrait un trou :

         `revConnue !== null` -> une instance ouverte sur un carnet VIDE
             n'etait jamais gardee. Mesure : 6 seances et 2 equipements
             passes a ZERO. C'est l'etat d'un carnet apres une perte.

         `surDisque !== null` -> une instance d'avant 1.73 reecrit sans la
             cle `rev` (son `normaliser` ne la relit pas), et la garde se
             coupait alors pour TOUTES les instances. Mesure : 2 -> 1.

       `revConnue === null` ne dit pas « je suis seule » : il dit « je n'ai
       rien lu, ou j'ai lu un carnet sans revision ». Pareil pour le
       disque. Ce sont des raisons de se mefier, pas d'ecraser. */
    if (surDisque !== revConnue) {
      if (texteConnu !== null) {
        /* RIEN DE NEUF ICI : l'autre fenetre a raison, il n'y a rien a ecrire.
           Une fenetre oubliee remettait la charge qu'on venait de corriger. */
        if (!rattraper() && !voulu) return true;
      } else {
        var brutDisque = null;
        try { brutDisque = window.localStorage.getItem(CLE); } catch (e) {}
        if (brutDisque) {
          try { fusionnerDans(JSON.parse(brutDisque)); } catch (e) { /* illisible : on garde ce qu'on a */ }
        }
      }
    }

    var revAvant = etat.rev, revConnueAvant = revConnue;
    etat.rev = nouvelleRev();
    revConnue = etat.rev;
    var texte = JSON.stringify(etat);

    try {
      window.localStorage.setItem(CLE, texte);
      texteConnu = texte;
      /* `signaler(null)` EFFACAIT LE BANDEAU A CHAQUE SAUVEGARDE, donc un
         message pose par le fichier aurait vecu 400 ms. Le bandeau reflete
         maintenant l'etat REEL : rien a dire, ou la panne du fichier. */
      panneDuFichier = true;   // le carnet vient de s'ecrire : sa panne est levee
      signaler(messageFichier(), true);
      poserFilet();
      /* LE FICHIER VIENT EN DERNIER, et son echec est avale : une serie
         enregistree ne doit pas echouer parce qu'un fichier externe n'a pas
         repondu. Regroupe sur 3 s — le carnet, lui, se sauve toutes les
         400 ms pendant la saisie. */
      try { ecrireFichier(false); } catch (e) {}
      return true;
    } catch (e) {
      var plein = e && (e.name === 'QuotaExceededError' || e.code === 22);
      /* LE STOCKAGE EST PLEIN : LE FILET EST SACRIFIE, PAS LA SAISIE.

         Mieux vaut perdre le double que la serie qu'on vient de faire. On
         retire le filet, on reessaie UNE fois, et on ne le repose pas dans
         la foulee — il reviendra a la prochaine ecriture si la place y est.
         Sans ca, le filet pourrait etre la cause meme d'une saisie perdue :
         un garde-fou qui provoque ce qu'il previent. */
      if (plein) {
        try {
          window.localStorage.removeItem(CLE_FILET);
          filetPlein = true;
          window.localStorage.setItem(CLE, texte);
          texteConnu = texte;
          signaler("Le stockage était plein : la sauvegarde de secours a "
                 + "été retirée pour garder ta saisie. Exporte une "
                 + "sauvegarde depuis Réglages, puis fais de la place.");
          return true;
        } catch (e2) { /* vraiment plein : on tombe dans le message ci-dessous */ }
      }
      /* LE DISQUE PORTE TOUJOURS L'ANCIENNE REVISION. La garder pour neuve faisait
         croire a une autre fenetre : la seance qu'on supprimait pour faire de la
         place etait relue et remise, et la place ne se liberait jamais. */
      etat.rev = revAvant;
      revConnue = revConnueAvant;
      signaler(plein
        ? "Le stockage est plein : la dernière saisie n'a PAS été enregistrée. "
        + "Exporte une sauvegarde, puis fais de la place."
        : "L'enregistrement a échoué (" + (e && e.name ? e.name : 'erreur') + "). "
        + "Exporte une sauvegarde avant de fermer l'onglet.");
      return false;
    }
  }

  /* ---------- DEUX FENETRES, UN CARNET (2.1.3) ----------

     L'app installee et un onglet partagent le meme stockage. La fusion « la plus
     fournie gagne » remplacait l'OBJET seance : l'ecran gardait l'ancien, et tout
     ce qu'on y notait ensuite partait dans le vide. Elle ne voyait pas non plus
     une correction (60 en 65 : autant de valeurs).

     On compare donc les DEUX cotes a leur point commun, `texteConnu`. Ce qui n'a
     bouge que la-bas est pris, ce qui a bouge ici est garde, et l'objet d'ici est
     complete SUR PLACE : l'ecran ouvert reste branche. */
  function rienDit(x) { return x === undefined || x === null || x === '' || x === false || (Array.isArray(x) && !x.length); }
  function pareil(a, b) { return (rienDit(a) && rienDit(b)) || JSON.stringify(a) === JSON.stringify(b); }
  function aDesId(l) { return Array.isArray(l) && l.length > 0 && l.every(function (x) { return x && typeof x === 'object' && x.id; }); }
  function estObjet(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function clef(k, x) {
    return k === 'pesees' ? x.date : k === 'exercices' || k === 'outils' ? x.slug
         : k === 'dictionnairePerso' || k === 'adversaires' ? (x.nom && A.m ? A.m.slug(x.nom) : '') : '';
  }
  function fusionObjet(base, ici, la, racine) {
    Object.keys(la).concat(Object.keys(ici)).forEach(function (k, n, tous) {
      if (tous.indexOf(k) !== n) return;
      /* Le repos en cours appartient a la fenetre qui le vit. */
      /* `routineRecup` est le MEME objet que la premiere de la liste : la liste suffit. */
      if (racine && (k === 'rev' || k === 'chrono' || k === 'versionDonnees' || k === 'routineRecup')) return;
      var b = base ? base[k] : undefined, i = ici[k], l = la[k];
      if (pareil(i, l)) return;
      if ((aDesId(i) || aDesId(l)) && (rienDit(i) || aDesId(i)) && (rienDit(l) || aDesId(l))) {
        if (!Array.isArray(i)) i = ici[k] = [];
        fusionListe(Array.isArray(b) ? b : [], i, l || [], racine ? k : '');
      } else if (estObjet(i) && estObjet(l)) fusionObjet(estObjet(b) ? b : {}, i, l);
      else if (pareil(i, b)) { if (l === undefined) delete ici[k]; else ici[k] = l; }
    });
  }
  function fusionListe(base, ici, la, nom) {
    function parId(l) { var m = {}; l.forEach(function (x) { m[x.id] = x; }); return m; }
    function rangs(l, m, m2) { return l.filter(function (x) { return m[x.id] && m2[x.id]; }).map(function (x) { return x.id; }).join(); }
    var b = parId(base), i = parId(ici), l = parId(la), ordreIntact = rangs(ici, b, l) === rangs(base, i, l), prises = {};
    if (nom) ici.forEach(function (x) { var c = clef(nom, x); if (c) prises[c] = x; });
    la.forEach(function (x) {
      if (i[x.id]) { fusionObjet(b[x.id], i[x.id], x); return; }
      if (b[x.id] && pareil(x, b[x.id])) return;           // supprime ici, intact la-bas
      var c = nom ? clef(nom, x) : '';
      var y = c && prises[c];
      if (y && !l[y.id]) {
        /* LE MEME, SOUS UN ID NEUF : corriger la pesee du jour la recree. La prendre
           pour une autre, c'etait ecarter la neuve ici puis retirer l'ancienne, donc
           perdre les deux. On n'en fait qu'une, et elle prend l'id de la-bas. */
        fusionObjet(b[y.id], y, x);
        y.id = x.id; i[x.id] = y;
        return;
      }
      ici.push(x); i[x.id] = x;
    });
    for (var k = ici.length - 1; k >= 0; k--) {
      var y = ici[k];
      if (!l[y.id] && b[y.id] && pareil(y, b[y.id])) ici.splice(k, 1);   // supprime la-bas, intact ici
    }
    /* L'ordre d'un programme change aussi : celui de la-bas, si on n'y a pas touche. */
    if (ordreIntact) {
      var place = {};
      la.forEach(function (x, n) { place[x.id] = n; });
      var range = ici.map(function (x, n) { return { x: x, p: place[x.id] === undefined ? la.length + n : place[x.id] }; })
        .sort(function (u, v) { return u.p - v.p; });
      range.forEach(function (r, n) { ici[n] = r.x; });
    }
  }

  /* RATTRAPER CE QUE L'AUTRE FENETRE A ECRIT. Rend `true` si celle-ci portait
     quelque chose de neuf, donc a ecrire. */
  var auditeurFusion = null;
  function rattraper() {
    if (texteConnu === null || brutEnVol) return true;
    var sale = JSON.stringify(etat) !== texteConnu, brut = null, la, base;
    try { brut = window.localStorage.getItem(CLE); } catch (e) { return sale; }
    if (!brut) return true;
    try { la = normaliser(JSON.parse(brut)); base = normaliser(JSON.parse(texteConnu)); } catch (e) { return true; }
    var rev = typeof la.rev === 'string' && la.rev ? la.rev : null;
    if (rev === revConnue) return sale;
    /* UN CARNET VIDE LA-BAS NE VIDE PAS CELUI-CI : c'est la regle du zero. */
    if (!substance(la) && substance(etat)) return sale;
    fichierVerifie = false;      // le carnet vient de changer sans passer par ici
    if (!saitComparer(rev)) {
      fusionnerDans(la);
      revConnue = rev;
      texteConnu = JSON.stringify(la);
      if (auditeurFusion) auditeurFusion();
      return true;
    }
    /* L'ancienne routine unique rejoint d'abord la liste, des trois cotes : sinon
       la liste vide la ferait passer pour supprimee. */
    if (A.m && A.m.routinesRecup) [base, etat, la].forEach(function (x) { A.m.routinesRecup(x); });
    fusionObjet(base, etat, la, true);
    if (A.m && A.m.tenirRoutineRecup) A.m.tenirRoutineRecup(etat);
    revConnue = rev;
    if (!sale) { etat.rev = la.rev; texteConnu = JSON.stringify(etat); }
    else texteConnu = JSON.stringify(la);
    if (auditeurFusion) auditeurFusion();
    return sale;
  }

  /* Écriture groupée : la saisie d'une série ne doit pas sérialiser tout l'état
     à chaque frappe. Au plus une écriture toutes les 400 ms, plus une écriture
     immédiate dès que la page passe en arrière-plan. */
  /* UNE ECRITURE DIFFEREE NE PROMET PAS CE QU'ELLE IGNORE.

     Elle rendait `true` sans rien avoir ecrit — et c'est le chemin REEL
     d'une saisie : chaque serie validee appelle `sauver()` sans argument.
     Quand la derniere ecriture a echoue (stockage plein, navigation
     privee), rien ne le disait a l'appelant, et l'ecran annoncait
     « enregistre » pendant que le carnet ne recevait rien.

     On ne peut pas predire l'ecriture a venir ; on peut dire qu'une panne
     est DEJA connue. C'est ce que fait ce retour. */
  function sauver(immediat) {
    if (minuteur) { clearTimeout(minuteur); minuteur = null; }
    if (immediat) return ecrire();
    minuteur = setTimeout(function () { minuteur = null; ecrire(); }, 400);
    return !panne;
  }

  /* Le repos en cours est ecrit tout de suite : si le systeme tue la page
     entre deux series — ce qui arrive des qu'on bascule vers un autre app —
     il doit se retrouver au retour, pas disparaitre. */
  function poserChrono(finA, duree, libelle, genre, cible) {
    etat.chrono = finA ? { finA: finA, duree: duree || 0, libelle: libelle || '' } : null;
    /* Une tenue dit laquelle : elle se valide a la fin, meme apres un retour. */
    if (finA && genre === 'effort' && cible) { etat.chrono.genre = genre; etat.chrono.cible = cible; }
    /* `voulu` : poser un repos est un geste, et il doit tenir meme sur un
       carnet encore sans substance — la toute premiere seance. */
    ecrire(true);
  }

  function chronoEnCours() {
    var c = etat.chrono;
    if (!c || c.finA <= Date.now()) return null;   // perime : rien a reprendre
    return c;
  }

  function vider() {
    etat = vide();
    fichierVerifie = false;
    effacerAbime();          // « tout » veut dire tout
    try { window.localStorage.removeItem(CLE); } catch (e) {}
    /* `voulu` : c'est le seul endroit ou ecrire un carnet vide est le geste
       demande. La garde de `ecrire` ne doit pas bloquer un effacement que
       l'utilisateur a confirme deux fois. */
    ecrire(true);
  }

  /* LA MEMOIRE NE CHANGE QUE SI L'ECRITURE A TENU.

     Mesure du 04/11 : avec un stockage qui refuse, la memoire portait le
     nouvel etat (1 seance, 0 equipement, 0 fiche) et le disque l'ancien
     (2 seances) — et l'ecran annonçait « Rien n'a ete remplace en
     memoire ». Le message etait faux, et l'ecran montrait un carnet qui
     n'existait nulle part : ni en memoire durable, ni sur le disque.

     On revient donc a l'etat d'avant, revision comprise : c'est celui que
     le disque porte, et celui que l'utilisateur voyait. `restaurerFilet`
     passe par ici, il est corrige du meme coup. */
  function remplacer(nouvelEtat) {
    var avant = etat, avantRev = revConnue, avantTexte = texteConnu;
    etat = normaliser(nouvelEtat);
    /* LES COPIES SONT UN REGLAGE DE L'APPAREIL, pas du carnet : une vieille sauvegarde
       les eteignait sur le telephone, et celle du telephone les allumait ailleurs. */
    if (avant && avant.reglages && avant.reglages.copieSeance) etat.reglages.copieSeance = true;
    else if (!fichierEphemere()) delete etat.reglages.copieSeance;
    fichierVerifie = false;
    /* REMPLACER N'EST PAS FUSIONNER : ce que l'autre fenetre a pu ecrire est
       remplace aussi, sans comparer deux carnets qui n'ont rien en commun. */
    revConnue = revDuDisque();
    var vol = brutEnVol;
    brutEnVol = null;
    /* Un carnet sain a pris la place : l'abime ne doit plus dire « ne s'ouvre pas ». */
    if (ecrire(true)) { rangerAbime(vol); return true; }
    brutEnVol = vol;
    etat = avant;
    revConnue = avantRev;
    texteConnu = avantTexte;
    return false;
  }

  /* Fusion d'une sauvegarde dans le carnet courant.

     Remplacer est previsible mais destructeur : importer depuis un vieux
     telephone effacait des seances plus recentes, en silence. Fusionner garde
     les deux cotes.

     Regles, ecrites ici pour qu'on puisse les contester :
       - l'identite est l'id ;
       - un element present des deux cotes est garde DANS SA VERSION COURANTE :
         ce qui est sous les doigts fait foi, l'import ne doit pas defaire une
         saisie du jour ;
       - un element absent du courant est ajoute ;
       - rien n'est jamais supprime par un import.
     Le compte de ce qui a ete ajoute et de ce qui a ete garde est rendu, et
     l'ecran l'affiche : une fusion muette serait pire qu'un remplacement. */
  /* `fusionner` ECRIVAIT A LA FIN, donc l'appeler depuis `ecrire()` aurait
     boucle. Le corps vit maintenant ici, sans ecriture ; `fusionner` reste
     ce qu'il etait (fusion + ecriture) pour l'import, et la garde de
     conflit appelle cette version-ci. */
  function fusionner(brut) {
    var bilan = fusionnerDans(brut, true);
    bilan.ecrit = ecrire();
    return bilan;
  }

  /* `importe` : une sauvegarde CHOISIE. A id egal, la version d'ici reste — la
     regle ecrite plus haut, que « la plus fournie gagne » defaisait : une vieille
     sauvegarde remettait un programme de six semaines en arriere. Sauf si celle
     d'ici est a moitie vide a cote : c'est alors elle qui a perdu quelque chose. */
  function fusionnerDans(brut, importe) {
    var entrant = normaliser(brut);
    var bilan = { seancesAjoutees: 0, seancesGardees: 0, relevesAjoutes: 0,
                  programmesAjoutes: 0, programmesGardes: 0,
                  exercicesAjoutes: 0, outilsAjoutes: 0,
                  fichesAjoutees: 0, fichesGardees: 0,
                  peseesAjoutees: 0, peseesGardees: 0, adversairesAjoutes: 0,
                  suivisAjoutes: 0, suivisGardes: 0, reprises: 0, completes: 0 };

    function parId(liste) {
      var m = {};
      liste.forEach(function (x) { if (x && x.id) m[x.id] = true; });
      return m;
    }

    /* OU EST L'ELEMENT, pas seulement s'il y est : pour le remplacer par
       une version plus fournie, il faut sa place. */
    function placesParId(liste) {
      var m = {};
      liste.forEach(function (x, i) { if (x && x.id) m[x.id] = i; });
      return m;
    }

    /* A ID EGAL, LA VERSION LA PLUS FOURNIE GAGNE.

       Mesure du 04/11 : sans ceci, une instance endormie vidait une seance
       de ses 3 exercices en la laissant en place. Le prix — un element
       supprime qui revient — est celui que `ecrire` assume deja juste
       au-dessus, et pour la meme raison : on peut resupprimer, on ne peut
       pas deviner ce qui a disparu. */
    function garderLePlusFourni(liste, places, entrants, bilanAjout, bilanGarde) {
      entrants.forEach(function (x) {
        if (!x || !x.id) return;
        var i = places[x.id];
        if (i === undefined) {
          places[x.id] = liste.length;
          liste.push(x);
          bilan[bilanAjout] += 1;
          return;
        }
        var g = grains(x), gIci = grains(liste[i]);
        if (importe === true ? g > 2 * gIci : g > gIci) { liste[i] = x; bilan.reprises += 1; }
        else bilan[bilanGarde] += 1;
      });
    }

    garderLePlusFourni(etat.seances, placesParId(etat.seances), entrant.seances,
                       'seancesAjoutees', 'seancesGardees');

    /* Les releves suivent la meme regle que les seances : l'identite est
       l'id, rien n'est jamais supprime par un import. */
    if (!etat.releves) etat.releves = [];
    var vusReleves = parId(etat.releves);
    entrant.releves.forEach(function (r) {
      if (!r || !r.id || vusReleves[r.id]) return;
      etat.releves.push(r);
      bilan.relevesAjoutes = (bilan.relevesAjoutes || 0) + 1;
    });

    ['blessures', 'tests', 'competitions'].forEach(function (k) {
      if (!Array.isArray(etat[k])) etat[k] = [];
      garderLePlusFourni(etat[k], placesParId(etat[k]), entrant[k], 'suivisAjoutes', 'suivisGardes');
    });

    garderLePlusFourni(etat.programmes, placesParId(etat.programmes), entrant.programmes,
                       'programmesAjoutes', 'programmesGardes');

    /* Les catalogues se fusionnent par slug : ce sont des aides a la saisie,
       pas des donnees. Un doublon n'y serait que du bruit. */
    var vusExos = {};
    etat.exercices.forEach(function (x) { vusExos[x.slug] = x; });
    entrant.exercices.forEach(function (x) {
      if (!x || !x.slug) return;
      if (vusExos[x.slug]) {
        /* LE POIDS DE LA BARRE ne vit que la : ce qui manque ici se prend. */
        var ex = vusExos[x.slug];
        if (x.montage) {
          var m = ex.montage || {}, avant = JSON.stringify(m);
          Object.keys(x.montage).forEach(function (k) { if (m[k] == null || m[k] === '') m[k] = x.montage[k]; });
          if (JSON.stringify(m) !== avant) { ex.montage = m; bilan.completes += 1; }
        }
        return;
      }
      etat.exercices.push(x);
      vusExos[x.slug] = x;
      bilan.exercicesAjoutes += 1;
    });

    var vusOutils = {};
    etat.outils.forEach(function (o) { vusOutils[o.slug] = o; });
    entrant.outils.forEach(function (o) {
      if (!o || !o.slug) return;
      if (vusOutils[o.slug]) {
        /* SES REGLAGES AUSSI, avec leurs muscles : ceux qui manquent, par nom. */
        var la = vusOutils[o.slug], noms = {}, neufs = 0;
        (la.reglages || []).forEach(function (r) { if (r && A.m) noms[A.m.slug(r.nom)] = true; });
        (o.reglages || []).forEach(function (r) {
          if (!r || !A.m || noms[A.m.slug(r.nom)]) return;
          la.reglages = (la.reglages || []).concat([r]); noms[A.m.slug(r.nom)] = true; neufs += 1;
        });
        if (!la.categorie && o.categorie) la.categorie = o.categorie;
        if (neufs) bilan.completes += 1;
        return;
      }
      etat.outils.push(o);
      vusOutils[o.slug] = o;
      bilan.outilsAjoutes += 1;
    });

    /* MES FICHES SUIVENT LA MEME REGLE QUE LE RESTE : l'identite est l'id,
       celle qui est sous les doigts fait foi, et rien n'est supprime. Sans
       ce bloc, importer une sauvegarde laissait le dictionnaire du carnet
       courant intact mais perdait celles de la sauvegarde — une moitie. */
    var mesFiches = Array.isArray(etat.dictionnairePerso) ? etat.dictionnairePerso : (etat.dictionnairePerso = []);
    var vuesFiches = parId(mesFiches);
    var nomsVus = {};
    mesFiches.forEach(function (f) { if (f && f.nom && A.m) nomsVus[A.m.slug(f.nom)] = true; });
    (entrant.dictionnairePerso || []).forEach(function (f) {
      if (!f || !f.id) return;
      if (f.complete) {
        /* UN COMPLEMENT N'A PAS DE NOM A LUI — les « façons de l'écrire » ajoutees
           a une fiche livree. Tous portaient donc la meme cle vide : le premier
           passait, les autres etaient « gardes », c'est-a-dire perdus. */
        var sien = mesFiches.filter(function (y) { return y && y.complete && A.m && A.m.slug(y.complete) === A.m.slug(f.complete); })[0];
        if (!sien) { mesFiches.push(f); bilan.fichesAjoutees += 1; return; }
        var ecrits = {}, plus = 0;
        (sien.aussi || []).forEach(function (n) { ecrits[A.m.slug(n)] = true; });
        (f.aussi || []).forEach(function (n) { if (!ecrits[A.m.slug(n)]) { sien.aussi = (sien.aussi || []).concat([n]); ecrits[A.m.slug(n)] = true; plus += 1; } });
        bilan[plus ? 'fichesAjoutees' : 'fichesGardees'] += 1;
        return;
      }
      if (vuesFiches[f.id]) { bilan.fichesGardees += 1; return; }
      /* DEUX FICHES DU MEME NOM NE PEUVENT PAS COEXISTER : la recherche n'en
         montrerait qu'une, au hasard de l'ordre. Celle d'ici gagne, comme
         partout ailleurs dans cette fusion. */
      if (A.m && nomsVus[A.m.slug(f.nom)]) { bilan.fichesGardees += 1; return; }
      mesFiches.push(f);
      if (A.m) nomsVus[A.m.slug(f.nom)] = true;
      bilan.fichesAjoutees += 1;
    });

    /* LES ADVERSAIRES, ET LE NOM TRANCHE : deux appareils ont pu ouvrir chacun
       une fiche « Marc ». Celle d'ici gagne ; ce qu'elle n'a pas, elle le prend. */
    if (!Array.isArray(etat.adversaires)) etat.adversaires = [];
    entrant.adversaires.forEach(function (a) {
      var ici = etat.adversaires.filter(function (x) { return x.id === a.id; })[0]
             || (A.m && A.m.ficheAdversaire(etat, a.nom));
      if (!ici) { etat.adversaires.push(a); bilan.adversairesAjoutes += 1; return; }
      ['note', 'brasFort', 'style', 'poids'].forEach(function (k) { if (!ici[k] && a[k]) ici[k] = a[k]; });
    });

    /* MES PESEES, MEME REGLE. Sans ce bloc, importer une sauvegarde
       garderait les pesees d'ici et perdrait les siennes — la moitie que
       `normaliser` ne rattrape pas, parce qu'elle ne garde que ce qui est
       DEJA dans le carnet courant.

       UNE PESEE PAR JOUR VAUT AUSSI A L'IMPORT : deux ids differents sur la
       meme date feraient deux pesees le meme jour, et `poidsAuJour` en
       prendrait une au hasard de l'ordre. Celle d'ici gagne. */
    var mesPesees = Array.isArray(etat.pesees) ? etat.pesees : (etat.pesees = []);
    var vuesPesees = parId(mesPesees);
    var datesVues = {};
    mesPesees.forEach(function (p) { if (p && p.date) datesVues[p.date] = true; });
    (entrant.pesees || []).forEach(function (p) {
      if (!p || !p.id) return;
      if (vuesPesees[p.id] || datesVues[p.date]) {
        bilan.peseesGardees = (bilan.peseesGardees || 0) + 1;
        return;
      }
      mesPesees.push(p);
      datesVues[p.date] = true;
      bilan.peseesAjoutees = (bilan.peseesAjoutees || 0) + 1;
    });

    /* LES ROUTINES DE RECUPERATION MANQUAIENT A CETTE FUSION, et elles
       comptent : MB en avait trois. Sans ce bloc, une routine creee dans
       une autre instance (ou dans une sauvegarde importee) etait perdue,
       alors que les JOURNEES de recup, elles, passaient par `seances`. La
       moitie, encore — piege n° 5. */
    /* LE RAPPEL D'EXPORT NE RECULE PAS.

       Mesure du 04/11 : une sauvegarde portant un export du 4 novembre
       fusionnee dans un carnet dont le dernier export datait du
       1er janvier laissait le rappel au 1er janvier. Conclusion : le
       rappel reclame un export DEJA fait, et l'utilisateur apprend a ne
       plus le lire.

       LES TROIS AUTRES CHAMPS HORS FUSION RESTENT DEHORS, et la mesure
       dit pourquoi :

         `reglages` — « ce qui est sous les doigts fait foi » est la regle
             ecrite de cette fusion. Un import ne doit pas changer le
             theme de l'ecran qu'on regarde.
         `chrono` — un repos en cours appartient a l'instance qui le vit.
             Le rapporter ferait apparaitre un minuteur que personne n'a
             lance ici.
         `seanceEnCoursId` — la seance elle-meme fusionne (mesure : 3
             seances sur 3). Seul le pointeur ne passe pas, et la seance
             se retrouve dans le Journal au lieu d'etre « en cours » :
             rien n'est perdu. Le rapporter ouvrirait une seance que
             l'utilisateur n'a pas commencee ici — plus couteux que le
             defaut. */
    if (entrant.dernierExport && entrant.dernierExport.le
        && (!etat.dernierExport || !etat.dernierExport.le
            || entrant.dernierExport.le > etat.dernierExport.le)) {
      etat.dernierExport = entrant.dernierExport;
    }

    if (!Array.isArray(etat.routinesRecup)) etat.routinesRecup = [];
    var vuesRoutines = parId(etat.routinesRecup);
    /* L'UNIQUE D'AVANT COMPTE AUSSI : une sauvegarde d'avant les seances de recup
       multiples ne la porte que sous l'ancienne cle. */
    (A.m && A.m.routinesRecup ? A.m.routinesRecup(entrant) : entrant.routinesRecup || []).forEach(function (r) {
      if (!r || !r.id || vuesRoutines[r.id]) return;
      etat.routinesRecup.push(r);
      bilan.routinesAjoutees = (bilan.routinesAjoutees || 0) + 1;
    });

    return bilan;
  }

  /* CE QU'UN REMPLACEMENT EMPORTE, FAMILLE PAR FAMILLE.

     Le bouton annonçait « effacer N seance(s) d'ici », et `remplacer`
     passe par `normaliser`, qui reconstruit TOUT. Mesure du 04/11 : un
     carnet de 2 seances, 3 equipements, 2 fiches de dictionnaire, 2
     pesees et 1 routine de recup se vidait sur un libelle qui ne parlait
     que des 2 seances.

     LES FAMILLES SONT LUES DANS `vide()`, pas devinees — une cle inventee
     rendrait zero sur un carnet plein, et l'ecran se tairait a nouveau.
     On ne rend que les familles presentes ICI : annoncer « 0 pesee
     perdue » a qui n'en a aucune serait du bruit.

     `reste` dit ce que la sauvegarde remet en echange, pour que la perte
     NETTE soit lisible : 3 equipements contre 0 n'est pas la meme chose
     que 3 contre 3. */
  function pertesDuRemplacement(brut) {
    var e = normaliser(brut);
    var familles = [['seances', 'séance'], ['programmes', 'programme'],
                    ['outils', 'équipement'], ['exercices', 'exercice du catalogue'],
                    ['dictionnairePerso', 'fiche du dictionnaire'],
                    ['pesees', 'pesée'], ['releves', 'relevé'],
                    ['adversaires', 'fiche d’adversaire'], ['blessures', 'blessure'],
                    ['tests', 'test de force'], ['competitions', 'compétition'],
                    ['routinesRecup', 'routine de récup']];
    var out = [];
    familles.forEach(function (f) {
      var ici = Array.isArray(etat[f[0]]) ? etat[f[0]].length : 0;
      if (!ici) return;
      out.push({ cle: f[0], nom: f[1], ici: ici,
                 reste: Array.isArray(e[f[0]]) ? e[f[0]].length : 0 });
    });
    return out;
  }

  /* De quand date la sauvegarde, et le carnet courant a-t-il du plus recent
     qu'elle ? C'est ce qui permet d'avertir AVANT un remplacement. */
  function compareFraicheur(brut) {
    function derniere(seances) {
      var d = '';
      (seances || []).forEach(function (s) { if (s && s.date > d) d = s.date; });
      return d || null;
    }
    var ici = derniere(etat.seances);
    var la = derniere((brut && brut.seances) || []);
    /* L'AVERTISSEMENT NE TENAIT QU'AUX DATES DE SEANCES.

       Mesure du 04/11 : un carnet riche en equipements, fiches et pesees,
       sans seance plus recente, ne declenchait AUCUN avertissement — et
       remplacer les emportait tous. Une famille que la sauvegarde ne
       remet pas est une perte nette, qu'il y ait une seance recente ou
       non. */
    var nettes = pertesDuRemplacement(brut).filter(function (p) {
      return p.reste < p.ici;
    });
    return { courant: ici, importe: la,
             courantPlusRecent: !!(ici && (!la || ici > la)),
             pertesNettes: nettes,
             perdDuContenu: nettes.length > 0 };
  }

  /* Un navigateur de telephone EVINCE le stockage d'un site quand la place
     manque — sans prevenir, et sans que le site soit desinstalle. Un carnet
     construit sur des mois disparaitrait. On demande donc explicitement le
     stockage persistant : accorde, les donnees ne sont plus evincables. */
  var persistant = null;   // null = inconnu, true/false = reponse du navigateur

  function demanderPersistance() {
    if (!navigator.storage || !navigator.storage.persist) { persistant = false; return; }
    try {
      navigator.storage.persisted().then(function (deja) {
        if (deja) { persistant = true; return; }
        return navigator.storage.persist().then(function (ok) { persistant = !!ok; });
      }).catch(function () { persistant = false; });
    } catch (e) { persistant = false; }
  }

  /* Au chargement, le navigateur laisse souvent la demande en suspens : elle
     aboutit bien plus volontiers apres un geste. On la rejoue UNE fois, a la
     premiere touche, et seulement si elle n'avait pas encore repondu. */
  function rejouerAuPremierGeste() {
    function once() {
      document.removeEventListener('pointerdown', once, true);
      document.removeEventListener('keydown', once, true);
      if (persistant !== true) demanderPersistance();
    }
    document.addEventListener('pointerdown', once, true);
    document.addEventListener('keydown', once, true);
  }
  rejouerAuPremierGeste();

  function estPersistant() { return persistant; }

  function placeDisponible() {
    if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve(null);
    return navigator.storage.estimate().then(function (e) { return e; }).catch(function () { return null; });
  }

  window.addEventListener('pagehide', function () { sauver(true); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') sauver(true);
    else if (rattraper() && texteConnu !== null) sauver();
  });
  /* L'autre fenetre vient d'ecrire : on suit tout de suite. */
  window.addEventListener('storage', function (e) {
    if (e.key === CLE && texteConnu !== null && rattraper()) sauver();
  });

  A.store = {
    CLE: CLE,
    CLE_FILET: CLE_FILET,
    substance: substance,
    grains: grains,
    fichierPeutRecevoir: fichierPeutRecevoir, fichierPlusComplet: fichierPlusComplet, ecraserFichier: ecraserFichier,
    filetPlein: function () { return filetPlein; },
    surFusion: function (f) { auditeurFusion = f; }, rattraper: rattraper,
    filet: filet,
    restaurerFilet: restaurerFilet,
    effacerFilet: effacerFilet,
    noterExport: noterExport,
    etatExport: etatExport,
    fichierPossible: fichierPossible,
    choisirFichier: choisirFichier,
    oublierFichier: oublierFichier,
    reprendreFichier: reprendreFichier,
    redonnerPermissionFichier: redonnerPermissionFichier,
    infoFichier: infoFichier,
    fichierEphemere: fichierEphemere,
    fichierARedonner: fichierARedonner,
    revConnue: function () { return revConnue; },
    revDuDisque: revDuDisque,
    VERSION_DONNEES: VERSION_DONNEES,
    charger: charger,
    sauver: sauver,
    demanderPersistance: demanderPersistance,
    estPersistant: estPersistant,
    placeDisponible: placeDisponible,
    vider: vider,
    poserChrono: poserChrono,
    chronoEnCours: chronoEnCours,
    remplacer: remplacer,
    fusionner: fusionner,
    compareFraicheur: compareFraicheur,
    pertesDuRemplacement: pertesDuRemplacement,
    CLE_QUARANTAINE: CLE_QUARANTAINE, CLE_ABIME: CLE_ABIME, MOT_ILLISIBLE: MOT_ILLISIBLE, reparerJson: reparerJson,
    MOT_ANCIEN: MOT_ANCIEN, abimeAttend: abimeAttend, carnetAbime: carnetAbime, recupererCarnet: recupererCarnet, effacerAbime: effacerAbime, substance: substance,
    vide: vide,
    etat: function () { return etat; },
    panne: function () { return panne; },
    panneCarnet: function () { return panneDuFichier ? null : panne; },
    surPanne: function (f) { ecoutes.push(f); }
  };
})(window.App || (window.App = {}));
