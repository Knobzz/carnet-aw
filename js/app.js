/* Coque : thème, onglets, bandeau de panne, démarrage. */
(function (A) {
  'use strict';
  var h = A.ui.h;

  window.APP_VERSION = '2.2.1';

  var ONGLETS = [
    { id: 'seance',     nom: 'Séance',    icone: 'M7 7v10M17 7v10M7 12h10M3 9.5v5M21 9.5v5' },
    { id: 'recup',      nom: 'Récup',     icone: 'M20 12a8 8 0 1 1-2.4-5.7M20 4v3.6h-3.6' },
    { id: 'programmes', nom: 'Programmes', icone: 'M5 4h14v16H5zM9 8h6M9 12h6M9 16h3' },
    { id: 'journal',    nom: 'Journal',   icone: 'M4 5h16v14H4zM4 9h16M9 5v14' },
    { id: 'suivi',      nom: 'Suivi',     icone: 'M4 18l5-6 4 3 7-8' },
    { id: 'reglages',   nom: 'Réglages',  icone: 'M12 9a3 3 0 100 6 3 3 0 000-6M5 12H3m18 0h-2M12 5V3m0 18v-2M7.8 7.8 6.3 6.3m11.4 11.4-1.5-1.5m0-9.9 1.5-1.5M6.3 17.7l1.5-1.5' }
  ];

  var courant = 'seance';
  var hote = null, titreN = null, sousTitreN = null, barre = null, alerteN = null;

  /* LE JOUR OU L'ECRAN A ETE DESSINE.

     MB, 28/10 : « j'ai l'impression de l'avoir fait hier, et pourtant
     aujourd'hui je n'ai pas la possibilité de la faire, elle semble déjà
     validée ».

     Une PWA n'est pas rechargée, elle est REPRISE : MB fait sa récup le
     soir, range son téléphone, et le lendemain il retrouve L'ÉCRAN DE LA
     VEILLE — en-tête à la date d'hier, carte d'hier encore cochée.

     MESURE AVANT CORRECTION : écran rendu, on ajoute une séance de récup
     faite dans l'état, on émet `visibilitychange` puis `focus`. L'état dit
     « 1 / 2 », l'écran dit encore « 0 / 2 », et il n'a pas bougé d'un
     caractère. Les deux `visibilitychange` de l'app ne redessinent rien :
     `store.js` SAUVE quand l'onglet part, `ui.js` reprend le verrou
     d'écran quand il revient.

     ET LE PIRE N'EST PAS D'ETRE BLOQUE : un appui sur la coche de cet écran
     périmé DÉVALIDE la séance d'hier. Le geste ne fait pas rien, il fait
     l'inverse. */
  var jourRendu = null;

  /* LA PLACE DU BANDEAU : il flotte, donc il recouvrait les premiers boutons. */
  function placeAlerte() {
    document.documentElement.style.setProperty('--bandeau', alerteN ? alerteN.offsetHeight + 16 + 'px' : '0px');
  }
  function majAlerte() {
    /* TANT QU'IL N'EST PAS RECUPERE : la premiere saisie effacait l'alerte, et le
       carnet abime restait oublie dans un coin du telephone. */
    var msg = A.store.panne() || (A.store.abimeAttend()
      ? (A.store.substance(A.store.etat()) ? A.store.MOT_ANCIEN : A.store.MOT_ILLISIBLE) : null);
    /* DANS REGLAGES, on y est : le bandeau recouvrait le bloc qu'il designe. */
    if (courant === 'reglages' && (msg === A.store.MOT_ANCIEN || msg === A.store.MOT_ILLISIBLE)) msg = null;
    if (!msg) { if (alerteN) { alerteN.remove(); alerteN = null; } placeAlerte(); return; }
    if (!alerteN) {
      /* LES DEUX CLASSES : `alerte` pour l'apparence, `bandeau-panne`
         pour le role — celui qui doit rester visible quoi qu'il arrive.
         L'avertissement de la feuille d'import, lui, ne prend que la
         premiere et reste dans son flux. */
      alerteN = h('div', { class: 'alerte bandeau-panne', role: 'alert' }, h('strong', { text: 'Ton carnet' }), h('span'));
      hote.parentNode.insertBefore(alerteN, hote);
    }
    alerteN.querySelector('span').textContent = msg;
    /* LE REMEDE EST DANS LE BANDEAU, en un appui : il envoyait dans Reglages. */
    var bt = alerteN.querySelector('button');
    var redonnable = msg === A.store.panne() && !A.store.panneCarnet() && A.store.fichierARedonner() && !!A.vues.reglages;
    if (bt && !redonnable) bt.remove();
    if (bt && redonnable) bt.disabled = false;
    if (!bt && redonnable) {
      bt = h('button', { type: 'button', class: 'bt bt-large', text: 'Redonner l’accès' });
      bt.addEventListener('click', function () {
        if (bt.disabled) return;   // un double appui poserait deux fois la question
        bt.disabled = true;
        A.vues.reglages.redonnerAcces().then(function () { if (courant === 'reglages' && !texteEnCours()) rafraichir(); else majAlerte(); });
      });
      alerteN.appendChild(bt);
    }
    placeAlerte();
  }

  function majOnglets() {
    Array.prototype.forEach.call(barre.children, function (b, i) {
      b.setAttribute('aria-selected', ONGLETS[i].id === courant ? 'true' : 'false');
      var p = b.querySelector('.pastille');
      if (ONGLETS[i].id === 'seance') {
        var enCours = !!A.store.etat().seanceEnCoursId;
        if (enCours && !p) b.appendChild(h('span', { class: 'pastille', 'aria-hidden': 'true' }));
        if (!enCours && p) p.remove();
      }
    });
  }

  function aller(id) {
    courant = id;
    /* EN HAUT D'ABORD : la vue peut ensuite descendre jusqu'a ce qui compte,
       comme la serie en cours. */
    window.scrollTo(0, 0);
    rafraichir();
  }

  function rafraichir() {
    var v = A.vues[courant];
    if (!v) return;
    jourRendu = A.m.aujourdHui();
    titreN.textContent = v.titre ? v.titre() : '';
    sousTitreN.textContent = v.sous ? v.sous() : '';
    sousTitreN.style.display = sousTitreN.textContent ? '' : 'none';
    majOnglets();
    majAlerte();
    v.rendre(hote);
  }

  function demarrer() {
    /* LES COPIES DE LA 2.2.0 SONT RETIREES : qui les avait acceptees n'a plus de fichier
       non plus. Ca se dit, une fois. */
    var copies = false;
    try { copies = JSON.parse(localStorage.getItem(A.store.CLE)).reglages.copieSeance === true; } catch (e) {}
    A.store.charger();
    A.store.demanderPersistance();
    /* LA POIGNEE DU FICHIER SE REPREND AU DEMARRAGE, sans rien demander.

       Elle vit en IndexedDB, donc sa lecture est asynchrone : on ne la fait
       pas attendre par l'app. Si la permission tient, la premiere ecriture
       du carnet ira aussi dans le fichier ; sinon l'ecran de Reglages
       propose de la redonner, et ce geste-la est a MB. */
    if (A.store.reprendreFichier) A.store.reprendreFichier();
    A.store.surPanne(function () { if (hote) majAlerte(); });
    titreN = h('h1');
    sousTitreN = h('span', { class: 'sous' });
    var entete = h('header', { class: 'entete' }, h('div', { style: 'flex:1;min-width:0' }, titreN, sousTitreN));

    hote = h('main', { class: 'vue active', id: 'vue' });

    barre = h('nav', { class: 'onglets', role: 'tablist', 'aria-label': 'Sections' });
    ONGLETS.forEach(function (o) {
      var b = h('button', { class: 'onglet', role: 'tab', 'aria-selected': 'false',
                            'aria-controls': 'vue', 'aria-label': o.nom, title: o.nom },
        A.ui.svg(o.icone), h('span', { text: o.nom }));
      b.addEventListener('click', function () { aller(o.id); });
      barre.appendChild(b);
    });

    var app = h('div', { class: 'app' }, entete, hote);
    document.body.appendChild(app);
    document.body.appendChild(barre);

    /* LA QUESTION DU MATIN EST SUR SEANCE : s'il y en a une, on y ouvre. */
    courant = A.store.etat().seanceEnCoursId || A.m.questions24h(A.store.etat()).length ? 'seance'
            : (A.store.etat().programmes.length ? 'programmes' : 'seance');
    rafraichir();

    function direCopies() {
      if (document.visibilityState === 'hidden') return;
      document.removeEventListener('visibilitychange', direCopies);
      A.store.sauver(true);
      A.ui.toast('Les copies à chaque séance sont retirées. Choisis ton fichier : Réglages, Sauvegarde automatique.');
    }
    if (copies) { document.addEventListener('visibilitychange', direCopies); direCopies(); }

    /* ---- L'ECRAN SUIT LE CALENDRIER, AU RETOUR AU PREMIER PLAN ----

       SEULEMENT SI LE JOUR A CHANGE : redessiner à chaque retour jetterait
       une valeur à demi saisie pour rien, et l'app repasse au premier plan
       vingt fois par séance.

       ET PAS SI UNE FICHE EST OUVERTE : MB est en train d'y saisir quelque
       chose, et le lui arracher serait pire que l'écran périmé. Le jour
       revient dès qu'il ferme la fiche ou change d'onglet, puisque
       `jourRendu` n'est pas mis à jour tant qu'on n'a pas redessiné.

       DEUX ECOUTEURS, parce que les téléphones ne s'accordent pas : iOS
       émet surtout `visibilitychange`, et un retour depuis une autre
       fenêtre ne donne parfois que `focus`. Le test est le même, donc
       l'émettre deux fois ne coûte qu'un `===`. */
    function suivreLeJour() {
      if (!hote || document.visibilityState === 'hidden') return;
      /* LA DECISION EST DANS LE MODELE, et c'est pour qu'elle soit
         mesurable : le banc d'interface ne charge pas cette coque. */
      if (!A.m.jourAChange(jourRendu)) return;
      if (document.querySelector('.panneau')) return;
      rafraichir();
    }
    document.addEventListener('visibilitychange', suivreLeJour);
    window.addEventListener('focus', suivreLeJour);
    /* A LA FERMETURE D'UNE FICHE : au tour d'apres, une fois son `onFini` joue. */
    document.addEventListener('panneau-ferme', function () { setTimeout(suivreLeJour, 0); });
    window.addEventListener('resize', placeAlerte);

    /* L'AUTRE FENETRE A ECRIT : l'ecran suit, mais jamais sous les doigts — ni
       pendant une saisie, ni sous une fiche. Le carnet, lui, est deja a jour. */
    var aRedessiner = false;
    function suivreLaFusion() {
      if (!aRedessiner || !hote || texteEnCours() || document.querySelector('.panneau, .popo')) return;
      aRedessiner = false;
      var y = window.scrollY;
      rafraichir();
      window.scrollTo(0, y);
    }
    if (A.store.surFusion) A.store.surFusion(function () { aRedessiner = true; setTimeout(suivreLaFusion, 0); });
    ['click', 'focusout'].forEach(function (n) {
      document.addEventListener(n, function () { if (aRedessiner) setTimeout(suivreLaFusion, 450); });
    });

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      window.addEventListener('load', suivreLesVersions);
    }
  }

  /* ---------- LES MISES A JOUR (1.99.0) ----------

     L'app s'ouvre depuis le telephone. Une version neuve se telecharge DERRIERE,
     entiere, puis attend. On y passe tout seul quand personne ne regarde : au
     lancement, ou quand l'app part en arriere-plan. JAMAIS pendant une seance ou
     une fiche ouverte ; un bouton le propose alors. */
  /* `occupe` : un selecteur de fichiers d'Android passe DEVANT l'app, qui se croit
     en arriere-plan. Leve au retour, quoi qu'il rende. */
  var occupe = 0;
  function occuper(oui) { occupe = oui ? Date.now() : 0; }
  function texteEnCours() {
    var a = document.activeElement, r = document.querySelector('.champ-retour');
    return !!(r && r.value.trim()) || !!(a && hote.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  }
  function rienEnCours() {
    return !(occupe && Date.now() - occupe < 600000) && !texteEnCours() && !A.store.panneCarnet()
      && !A.store.etat().seanceEnCoursId && !document.querySelector('.panneau, .popo')
      && !(A.ui.chrono.actif && A.ui.chrono.actif());
  }
  var majN = null;
  function montrerMaj(prete, passer) {
    if (!prete) { if (majN) { majN.remove(); majN = null; } return; }
    if (majN) return;
    majN = h('button', { type: 'button', class: 'bt bt-large maj-prete', text: 'Nouvelle version prête : mettre à jour' });
    majN.addEventListener('click', passer);
    hote.parentNode.insertBefore(majN, hote);
  }
  function suivreLesVersions() {
    var sw = navigator.serviceWorker;
    sw.register('sw.js').then(function (reg) {
      var demande = false, vuA = Date.now();
      function prete() { return !!(reg.waiting && sw.controller); }
      function passer() {
        if (!reg.waiting || demande) return;
        /* CE QUI N'A PAS PU S'ECRIRE ne vit que dans cette page : la recharger le
           perdrait. (Un carnet vide rend aussi `false`, et n'a rien a perdre.) */
        if (!A.store.sauver(true) && A.store.substance(A.store.etat())) {
          if (document.visibilityState !== 'hidden') A.ui.toast('Exporte d’abord une sauvegarde : le téléphone refuse d’enregistrer.');
          return;
        }
        demande = true;
        reg.waiting.postMessage('passer');
      }
      function voir() {
        if (prete() && document.visibilityState === 'hidden' && rienEnCours()) { passer(); return; }
        montrerMaj(prete(), passer);
      }
      sw.addEventListener('controllerchange', function () {
        /* Seulement si c'est nous qui l'avons demande : la toute premiere
           installation prend aussi la main, et n'a rien a recharger. */
        if (demande) { demande = false; location.reload(); }
      });
      reg.addEventListener('updatefound', function () {
        var n = reg.installing;
        if (n) n.addEventListener('statechange', function () { if (n.state === 'installed') voir(); });
      });
      document.addEventListener('visibilitychange', function () {
        voir();
        /* Une app REPRISE ne recharge rien : on redemande, une fois par heure. */
        if (document.visibilityState === 'visible' && Date.now() - vuA > 3600000) {
          vuA = Date.now();
          reg.update().catch(function () { /* hors ligne */ });
        }
      });
      /* AU LANCEMENT : rien n'est encore saisi, c'est le meilleur moment. */
      if (prete() && rienEnCours()) passer(); else voir();
    }).catch(function () { /* hors ligne non disponible, l'app marche quand même */ });
  }

  A.app = { aller: aller, rafraichir: rafraichir, demarrer: demarrer, suivreLesVersions: suivreLesVersions, occuper: occuper };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})(window.App || (window.App = {}));
