/* Séance en cours.

   RÈGLE DE CETTE VUE : une frappe dans un champ ne reconstruit AUCUN nœud
   qui contient un champ. Les gestionnaires d'entrée écrivent dans le modèle,
   rafraîchissent les totaux (textContent sur trois nœuds connus) et sauvent.
   Ajouter / retirer / déplacer insère, retire ou déplace UN nœud — jamais un
   innerHTML de conteneur. C'est ce qui garde le focus au milieu d'un chiffre. */
(function (A) {
  'use strict';
  var h = A.ui.h;

  var hote = null;      // conteneur de la vue
  var seance = null;    // séance affichée
  var refs = null;      // nœuds dont on change le texte sans rien reconstruire

  function etat() { return A.store.etat(); }
  function sauver() { A.store.sauver(); }

  /* ------------------------------------------------------------------
     LA SERIE EN COURS — une seule, et c'est elle qui s'ouvre dans la liste.

     Ses identifiants plutot que ses objets : changer d'onglet redessine tout,
     et un import remplace l'etat entier. */
  var ici = null;                     // { exo: id, serie: id }
  var avanceA = 0;                    // quand on est passe seul a la suivante
  var ouverteA = 0;                   // quand un appui sur la liste a ouvert une serie
  var derniere = null;                // { exo, serie } qu'on vient de valider

  /* Par ses identifiants : un menu refait l'ecran pendant le repos. */
  function ligneDe(id) {
    var b = id && blocDe(id.exo), r = null;
    if (b) b.exos.forEach(function (x, a) {
      x.series.forEach(function (s, i) { if (s.id === id.serie) r = b.listes[a].children[i]; });
    });
    return r;
  }

  /* LA TENUE EST FINIE : sa serie se valide, ou qu'on soit dans le carnet. */
  document.addEventListener('tenue-finie', function (e) {
    var b = blocDe(e.detail.exo);
    if (!b) return;
    b.exos.forEach(function (x, a) {
      x.series.forEach(function (s, i) {
        if (s.id === e.detail.serie && !s.faite && b.listes[a].children[i]) b.listes[a].children[i]._valider(true);
      });
    });
  });
  document.addEventListener('chrono-arrete', function () {
    Array.prototype.forEach.call(document.querySelectorAll('.serie-go[aria-pressed="true"]'), function (g) {
      g.setAttribute('aria-pressed', 'false');
    });
  });

  /* UN BLOC PORTE UN EXERCICE, OU DEUX : le meme mouvement, bras gauche et bras
     droit (`exos`, dans l'ordre de la seance ; `listes`, leurs lignes). */
  function blocDe(exoId) {
    return refs && refs.blocs.filter(function (b) {
      return b.exos.some(function (x) { return x.id === exoId; });
    })[0];
  }

  /* La prochaine serie a faire : l'AUTRE BRAS au meme rang, puis le rang
     suivant, puis ce qui manque, puis les exercices suivants en faisant le tour.
     Commencer par le droit donne droit, gauche, droit, gauche ; sinon LE GAUCHE
     D'ABORD, quel que soit l'ordre du programme — MB, 30/12 : « j'apprecie que le
     gauche soit en premier, c'est mon bras faible ». */
  function prochaine() {
    var blocs = refs.blocs, depart = 0, rang = -1, bras = 0;
    blocs.forEach(function (b, i) {
      b.exos.forEach(function (x, a) {
        if (!ici || x.id !== ici.exo) return;
        depart = i; bras = a;
        x.series.forEach(function (s, j) { if (s.id === ici.serie) rang = j; });
      });
    });
    for (var k = 0; k < blocs.length; k++) {
      var b = blocs[(depart + k) % blocs.length];
      var n = b.exos.reduce(function (m, x) { return Math.max(m, x.series.length); }, 0);
      var ordre = k === 0 && rang >= 0 && b.exos.length === 2 ? [1 - bras, bras] 
        : (b.exos.length === 2 ? A.m.gaucheDAbord(b.exos) : b.exos).map(function (x) { return b.exos.indexOf(x); });
      for (var j = 0; j < n; j++) {
        var r = ((k === 0 && rang > 0 ? rang : 0) + j) % n;
        for (var a = 0; a < ordre.length; a++) {
          var s = b.exos[ordre[a]].series[r];
          if (s && !s.faite) return { exo: b.exos[ordre[a]].id, serie: s.id };
        }
      }
    }
    return null;
  }

  /* `tenir` rend la hauteur a l'ecran de ce qui ne doit pas bouger — le bouton
     sous le pouce, la ligne qu'on vient de toucher. Ouvrir une serie en replie
     une autre : sans ca, la page filerait sous le doigt. Page deja tout en haut,
     il n'y a rien a remonter : la, et la seulement, ca bouge. */
  function activer(cible, defiler, tenir) {
    var y = tenir ? tenir() : null;
    ici = cible;
    refs.blocs.forEach(function (b) {
      var ouvert = false;
      b.exos.forEach(function (x, a) {
        var la = !!ici && x.id === ici.exo;
        if (la) x.series.forEach(function (s) { if (s.id === ici.serie) ici.faite = !!s.faite; });
        ouvert = ouvert || la;
        Array.prototype.forEach.call(b.listes[a].children, function (l, i) {
          l.classList.toggle('active', la && x.series[i] && x.series[i].id === ici.serie);
        });
      });
      b.bloc.classList.toggle('ouvert', ouvert);
      b.maj();
    });
    var a = hote.querySelector('.serie.active'), y2 = a && y != null ? tenir() : null;
    if (y2 != null) window.scrollBy(0, y2 - y);
    if (a && defiler) a.scrollIntoView({ block: 'nearest' });
  }
  function hautDuBouton() {
    var b = hote.querySelector('.serie.active .serie-ok');
    return b ? b.getBoundingClientRect().top : null;
  }

  /* Apres un ajout, un retrait ou une edition : la serie en cours existe-t-elle
     encore ? Sinon on passe a la prochaine, jamais a rien par surprise. */
  function revoir(defiler) {
    var b = ici && blocDe(ici.exo);
    var la = b && b.exos.some(function (x) {
      return x.id === ici.exo && x.series.some(function (s) {
        /* Validee DANS UNE AUTRE FENETRE depuis qu'on l'a ouverte : rester dessus,
           c'est l'annuler au prochain appui. */
        return s.id === ici.serie && !(s.faite && ici.faite === false);
      });
    });
    activer(la ? ici : prochaine(), defiler);
  }

  /* ------------------------------------------------------------------
     totaux — trois textContent, rien d'autre
     ------------------------------------------------------------------ */
  function majTotaux() {
    if (!refs) return;
    /* LES NOTES DU DESSUS APPARAISSENT au premier chiffre : la serie ouverte
       descendait, et le second appui sur + tombait sur « Précédent ». */
    var vue = hote.querySelector('.serie.active'), y = vue && vue.getBoundingClientRect().top;
    ecrireTotaux();
    if (vue) window.scrollBy(0, vue.getBoundingClientRect().top - y);
  }
  function ecrireTotaux() {
    /* LE POIDS DU JOUR DE LA SEANCE, pas celui d'aujourd'hui. */
    var pe = seance ? A.m.poidsAuJour(etat(), seance.date) : null;
    var v = A.m.volumeSeance(seance, pe ? pe.poids : null);
    refs.nbSeries.textContent = v.seriesFaites + ' / ' + v.series;
    refs.tonnage.textContent = A.m.fmt(Math.round(v.tonnage));

    /* Une seance 100 % gripper a un tonnage nul mais n'est pas vide : la case
       AW bascule alors sur le compte de series, qui lui est parlant. */
    if (v.tonnageAw > 0 || !v.seriesAw) {
      refs.tonnageAw.textContent = A.m.fmt(Math.round(v.tonnageAw));
      refs.etiquetteAw.textContent = 'dont AW';
    } else {
      refs.tonnageAw.textContent = String(v.seriesAw);
      refs.etiquetteAw.textContent = 'séries AW';
    }
    var bouts = [];
    if (v.repsTotal) bouts.push(A.m.fmt(v.repsTotal) + ' reps au total');
    /* Le temps sous tension est l'autre façon de charger un tendon : il se lit
       à côté des reps, pas dans un écran à part. */
    if (v.tempsSousTension) bouts.push(A.m.texteTempsSousTension(v));
    refs.reps.textContent = bouts.join(' · ');
    refs.exclus.textContent = A.m.texteHorsTonnage(v);
    refs.avance.style.width = (v.series ? v.seriesFaites / v.series * 100 : 0) + '%';
    refs.blocs.forEach(function (b) { b.maj(); });

    /* LA QUATRIEME CASE, et elle n'apparaît QUE s'il y a un chiffre. Une
       série au poids du corps sans pesée antérieure n'en produit pas : une
       case vide se lirait comme un zéro, et c'est la phrase au-dessous qui
       dit alors ce qui manque. */
    var aPdc = v.tonnagePoidsCorps > 0;
    refs.casePdc.hidden = !aPdc;
    refs.totaux.classList.toggle('a-quatre', aPdc);
    if (aPdc) refs.tonnagePdc.textContent = A.m.fmt(Math.round(v.tonnagePoidsCorps));
  }

  /* ------------------------------------------------------------------
     numérotation des séries d'un exercice : on n'écrit que le libellé
     ------------------------------------------------------------------ */
  /* Relit la colonne PRECEDENT de toutes les lignes d'un exercice, sans
     reconstruire le moindre champ de saisie : on ne touche qu'au texte du
     bouton et a son gestionnaire. Necessaire des qu'un type de serie change,
     puisque le type decide du rang. */
  function rafraichirPrecedents(exo, listeNoeud) {
    Array.prototype.forEach.call(listeNoeud.children, function (ligne, i) {
      var s = exo.series[i];
      if (!s) return;
      var bt = ligne.querySelector('.serie-prec');
      var prec = A.m.dernierePerf(etat(), exo.slug, s.type, A.m.rangParType(exo.series, i), seance.id, exo.cote, { seance: seance, exo: exo });
      var txt = A.m.texteDernierePerf(prec);
      bt.textContent = txt || '—';
      if (txt) {
        delete bt.dataset.vide;
        bt.title = 'Séance du ' + A.m.dateCourte(prec.date) + ' — appuyer pour recopier';
      } else {
        bt.dataset.vide = '1';
        bt.removeAttribute('title');
      }
      bt._prec = prec;
    });
  }

  function renumeroter(exo, listeNoeud) {
    var n = 0;
    Array.prototype.forEach.call(listeNoeud.children, function (ligne, i) {
      var s = exo.series[i];
      if (!s) return;
      var bt = ligne.querySelector('.serie-num');
      if (s.type === 'normale') { n += 1; bt.textContent = String(n); }
      else bt.textContent = A.m.TYPES_SERIE[s.type].lettre;
      bt.dataset.type = s.type;
      bt.title = A.m.TYPES_SERIE[s.type].nom;
      bt.setAttribute('aria-label', 'Série ' + (i + 1) + ' — ' + A.m.TYPES_SERIE[s.type].nom + ', changer le type');
    });
  }

  /* ------------------------------------------------------------------
     une ligne de série
     ------------------------------------------------------------------ */
  /* `paire` : [gauche, droit] quand l'exercice se fait bras par bras, sinon null.
     `base` : ce que ce bras a deja fait de mieux, pour reconnaitre un record. */
  function ligneSerie(exo, serie, listeNoeud, paire, base) {
    var tc = A.m.typeCharge(exo.typeCharge);
    var cols = A.m.colonnes(exo);
    /* « Curl, gauche » : pendant le repos l'ecran est deja sur l'autre bras. */
    var nomEtBras = A.m.autreBras(exo.cote) ? A.m.nomAvecBras(exo) : exo.nom;
    var ligne = h('div', { class: 'serie' + (serie.faite ? ' faite' : ''),
                           'data-cols': String(cols.length) });

    /* 1. numéro / type */
    var num = h('button', { type: 'button', class: 'serie-num' });
    num.addEventListener('click', function () {
      /* Le RPE est ici AUSSI : l'appui long sur le ✓ est rapide mais ne
         s'invente pas. Un geste qui n'existe qu'en appui long est introuvable. */
      /* LE TYPE VAUT POUR LES DEUX BRAS — MB, 30/12 : « quand je mets un exo bras
         gauche a l'echec, ca ne met pas automatiquement echec pour le bras droit ».
         Comme au programme. JAMAIS SUR UNE SERIE DEJA FAITE : le gauche a pu lacher
         et pas le droit, et ce qui est note ne se recrit pas. */
      var autre = paire && paire.filter(function (x) { return x !== exo; })[0];
      var jumelle = autre && autre.series[exo.series.indexOf(serie)];
      if (jumelle && (jumelle.faite || jumelle.type !== serie.type)) jumelle = null;
      A.ui.feuille('Série ' + (exo.series.indexOf(serie) + 1) + (jumelle ? ', les deux bras' : exo.cote && paire ? ', ' + A.m.nomCote(exo.cote).toLowerCase() : ''), A.m.ORDRE_TYPES.map(function (t) {
        return { lettre: A.m.TYPES_SERIE[t].lettre || '#', nom: A.m.TYPES_SERIE[t].nom,
                 action: function () {
                   serie.type = t;
                   if (jumelle) {
                     jumelle.type = t;
                     var b = blocDe(autre.id), la = b.listes[b.exos.indexOf(autre)];
                     renumeroter(autre, la);
                     rafraichirPrecedents(autre, la);
                   }
                   renumeroter(exo, listeNoeud);
                   /* Le type decide du rang : la colonne PRECEDENT de tout
                      l'exercice doit etre relue, pas seulement cette ligne. */
                   rafraichirPrecedents(exo, listeNoeud);
                   /* La valeur proposee aussi depend du type : sans ca l'ecran
                      montrait 62,5 et le ✓ enregistrait 60. */
                   majTotaux(); sauver();
                 } };
      }).concat([
        { lettre: 'R', nom: (serie.rpe == null ? 'Noter le RPE' : 'RPE : ' + serie.rpe) + (jumelle ? ', ' + A.m.nomCote(exo.cote).toLowerCase() + ' seulement' : ''),
          action: ouvrirRpe }
      ]));
    });

    /* 2. précédent — la raison d'être d'un carnet.
       Le rang est celui de la serie DANS SON TYPE : la 2e serie de travail
       reste la 2e serie de travail, qu'on ait insere zero ou trois series d'un
       autre type avant elle. Indexer par rang brut faisait glisser toute la
       colonne d'un cran des qu'une serie etait inseree. */
    var rang = exo.series.indexOf(serie);
    var rangType = A.m.rangParType(exo.series, rang);
    var prec = A.m.dernierePerf(etat(), exo.slug, serie.type, rangType, seance.id, exo.cote, { seance: seance, exo: exo });
    var txtPrec = A.m.texteDernierePerf(prec);
    var btPrec = h('button', { type: 'button', class: 'serie-prec', text: txtPrec || '—' });
    if (!txtPrec) btPrec.dataset.vide = '1';
    else {
      btPrec.title = 'Séance du ' + A.m.dateCourte(prec.date) + ' — appuyer pour recopier';
      btPrec.setAttribute('aria-label', 'Précédent : ' + txtPrec + '. Recopier dans les champs.');
    }

    /* 3-N. les colonnes de saisie — une, deux ou trois selon l'exercice.
       La cible du programme est le PLACEHOLDER : visible, mais pas déjà
       saisie — on voit ce qui a été corrigé. */
    var champs = {};
    cols.forEach(function (id) {
      var def = A.m.colonne(id);
      champs[id] = h('input', { class: 'serie-saisie', type: 'text',
        inputmode: def.mode(tc), enterkeyhint: 'next', value: serie[def.reel] || '',
        'aria-label': def.label(tc) + ', série ' + (rang + 1) + ' de ' + exo.nom });
      champs[id].addEventListener('input', function () {
        serie[def.reel] = champs[id].value;
        majTotaux(); sauver();
      });
    });

    /* LA VALEUR PROPOSEE se relit a chaque changement : elle depend de la serie
       d'avant. Elle reste un PLACEHOLDER — rien n'est ecrit tant qu'on n'a pas
       valide. */
    function proposer(id) {
      return A.m.valeurProposee(exo, exo.series.indexOf(serie), id, btPrec._prec, function (i) {
        var l = listeNoeud.children[i];
        return l && l.querySelector('.serie-prec')._prec;
      });
    }
    ligne._proposer = function () {
      cols.forEach(function (id) {
        var p = proposer(id);
        champs[id].placeholder = p || '—';
        /* LE CHIFFRE ENTIER, TOUJOURS : « 22,5 » se lisait « 22 » sur un telephone
           etroit. Le style reduit la taille d'apres ce nombre de signes. */
        champs[id].style.setProperty('--signes', Math.max(2, (champs[id].value || p || '').length));
      });
      if (disques && ici && ici.serie === serie.id) majDisques();
    };

    /* CE QUE LA LISTE MONTRE DE CETTE SERIE : ce qui est ecrit, sinon ce qui
       est propose. FAITE, seulement ce qui est ecrit : une charge jamais notee
       ne doit pas s'y lire en dore. */
    ligne._texte = function () {
      var vu = {};
      cols.forEach(function (id) { vu[A.m.colonne(id).reel] = serie[A.m.colonne(id).reel] || (serie.faite ? '' : proposer(id)); });
      return A.m.texteSerie(exo, vu, !!paire);
    };

    /* LES DISQUES A METTRE, sous la charge. Un appui ouvre les tiens. */
    var disques = null;
    function majDisques() {
      var t = A.m.texteDisques(etat(), exo, champs.charge.value || proposer('charge'));
      disques.textContent = t;
      disques.hidden = !t;
    }
    if (champs.charge && (exo.typeCharge || 'kg') === 'kg') {
      disques = h('button', { type: 'button', class: 'pave-disques', hidden: true });
      disques.addEventListener('click', function () {
        A.vues.exercice.disques(exo, champs.charge.value || proposer('charge'), function () {
          majTotaux(); revoir();
        });
      });
    }

    ligne._record = function () { return A.m.recordDeLaSerie(base, exo, serie, seance); };

    /* − ET + : corriger sans clavier. Une charge en texte (« rouge ») n'a pas
       de plus ni de moins. */
    var PAS = { charge: 1, reps: 1, duree: 5 };
    function lireNombre(id, texte) { return id === 'duree' ? A.m.secondes(texte) : A.m.nombre(texte); }
    function boutonPas(id, sens) {
      var def = A.m.colonne(id);
      var b = h('button', { type: 'button', text: sens > 0 ? '+' : '−',
        'aria-label': (sens > 0 ? 'Augmenter' : 'Diminuer') + ' : ' + def.label(tc) });
      b.addEventListener('click', function () {
        var texte = champs[id].value || proposer(id);
        var n = lireNombre(id, texte);
        /* UNE FOURCHETTE : le premier appui pose sa borne. Il repartait de zero. */
        var bornes = n == null ? String(texte).split(/\s*[-–—à]\s*/).map(function (x) { return lireNombre(id, x); }) : [];
        if (bornes.length === 2 && bornes[0] != null && bornes[1] != null) n = bornes[sens > 0 ? 1 : 0];
        else n = Math.max(0, (n || 0) + sens * PAS[id]);
        var v = String(Math.round(n * 100) / 100);
        if (texte.indexOf(',') >= 0) v = v.replace('.', ',');
        champs[id].value = v;
        serie[def.reel] = v;
        majTotaux(); sauver();
      });
      return b;
    }

    /* Au clavier du téléphone : « suivant » passe au champ d'à côté, « terminé »
       sur le DERNIER valide la série et referme le clavier. Deux ou trois
       gestes, pouce jamais levé. Le dernier champ dépend des colonnes : c'est
       pour ça qu'on chaîne la liste au lieu de nommer les champs. */
    cols.forEach(function (id, i) {
      var suivant = champs[cols[i + 1]];
      if (!suivant) champs[id].setAttribute('enterkeyhint', 'done');
      champs[id].addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (suivant) { suivant.focus(); suivant.select(); return; }
        champs[id].blur();
        if (!serie.faite) { longFait = false; ok.click(); }   // la touche n'est pas la fin d'un appui long
      });
    });

    /* Le gestionnaire lit btPrec._prec et non la valeur figee a la
       construction : changer le type d'une serie change ce qui sera recopie. */
    btPrec._prec = prec;
    btPrec.addEventListener('click', function () {
      var p = btPrec._prec;
      if (!p) return;
      /* On ne recopie que dans les colonnes affichées : une valeur posée dans
         un champ invisible ne se corrige pas, et compterait sans se voir. */
      cols.forEach(function (id) {
        var def = A.m.colonne(id), val = p[id === 'charge' ? 'charge' : id] || '';
        champs[id].value = val;
        serie[def.reel] = val;
      });
      majTotaux(); sauver();
      A.ui.toast('Recopié : ' + A.m.texteDernierePerf(p));
    });

    /* 5. le ✓ — valide ET lance le repos */
    var ok = h('button', { type: 'button', class: 'serie-ok',
                           'aria-pressed': serie.faite ? 'true' : 'false',
                           'aria-label': 'Valider la série. Appui long : noter le RPE.' });
    ok.appendChild(A.ui.svg(A.ui.CHEMIN_OK));
    var okTexte = h('span');
    ok.appendChild(okTexte);
    function majOk() {
      okTexte.textContent = serie.faite ? 'Validée'
        : 'Valider' + (paire ? ', ' + A.m.nomCote(exo.cote).toLowerCase() : '');
    }
    majOk();
    var videPrevenu = false;
    var figes = {};   // ce que le ✓ a rempli lui-meme
    var faiteAvant = null;   // l'heure d'un ✓ defait, sur une seance deja terminee

    /* Le RPE de la serie s'affiche en pastille sur le ✓ : il ne prend pas de
       colonne, et la ligne reste a cinq champs comme prevu. */
    var pastilleRpe = null;
    function majRpe() {
      if (serie.rpe == null) {
        if (pastilleRpe) { pastilleRpe.remove(); pastilleRpe = null; }
        return;
      }
      if (!pastilleRpe) { pastilleRpe = h('span', { class: 'serie-rpe' }); ligne.appendChild(pastilleRpe); }
      pastilleRpe.textContent = serie.rpe;
    }

    function ouvrirRpe() {
      A.ui.feuille('RPE — ' + nomEtBras + ', série ' + (exo.series.indexOf(serie) + 1), [6, 7, 8, 9, 10].map(function (v) {
        return { lettre: String(v),
                 nom: ({ 6: 'il restait 4 reps', 7: 'il restait 3 reps', 8: 'il restait 2 reps',
                         9: 'il restait 1 rep', 10: 'rien de plus' })[v],
                 action: function () { serie.rpe = v; majRpe(); majTotaux(); sauver(true); } };
      }).concat([
        { nom: 'Effacer le RPE', action: function () { serie.rpe = null; majRpe(); majTotaux(); sauver(true); } }
      ]));
    }

    /* Appui long : chemin rapide, sans quitter la ligne. */
    var minuteurLong = null, longFait = false;
    ok.addEventListener('pointerdown', function () {
      longFait = false;
      clearTimeout(minuteurLong);
      minuteurLong = setTimeout(function () {
        longFait = true;
        /* PENDANT LE REPOS, l'appui long note la serie qu'on vient de FINIR : le
           bouton est deja sur la suivante, qui n'a pas commence. */
        var enRepos = A.ui.chrono.actif() && !A.ui.chrono.enEffort(), autre = autreBrasDe();
        /* Entre les deux bras il n'y a pas de repos : vingt secondes pour noter
           celui qu'on vient de finir, s'il ne l'est pas. Ensuite on a commence
           l'autre, et c'est de lui qu'on parle. */
        var aLInstant = autre && autre.serie && derniere && autre.serie.id === derniere.serie
          && autre.serie.rpe == null && Date.now() - derniere.a < 20000 && !A.ui.chrono.enEffort();
        var finie = !serie.faite && (enRepos || aLInstant) && ligneDe(derniere);
        (finie ? finie._rpe : ouvrirRpe)();
      }, 550);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
      ok.addEventListener(ev, function () { clearTimeout(minuteurLong); });
    });
    ok.addEventListener('click', function () {
      if (longFait) { longFait = false; return; }   // l'appui long a deja agi
      /* UN DOUBLE APPUI NE VALIDE PAS LA SUIVANTE : son bouton arrive sous le
         pouce a l'instant meme, et le second appui inventait une serie. */
      if (Date.now() - avanceA < 500) return;
      valider();
    });
    /* La meme serie de l'autre bras, ou null. */
    function autreBrasDe() {
      var x = paire && paire.filter(function (y) { return y !== exo; })[0];
      return x ? { exo: x, serie: x.series[exo.series.indexOf(serie)], rang: exo.series.indexOf(serie) } : null;
    }
    /* PAS DE REPOS ENTRE LES DEUX BRAS — MB, 30/12 : « j'enchaine ». Il part quand
       les deux ont fait cette serie. Qui fait tout un bras puis l'autre le retrouve
       a la DEUXIEME serie : l'autre a alors plus d'une serie de retard, on
       n'alterne pas. A la premiere, rien ne permet encore de le savoir. */
    function lancerRepos() {
      var a = autreBrasDe();
      if (a && a.serie && !a.serie.faite && (a.rang === 0 || a.exo.series[a.rang - 1].faite)) {
        A.ui.chrono.arreter();   /* meme fini, il resterait a compter le depassement */
        return;
      }
      A.ui.chrono.demarrer(a ? Math.max(exo.reposSecondes || 0, a.exo.reposSecondes || 0) : exo.reposSecondes,
        (a && a.serie && a.serie.faite ? exo.nom : nomEtBras) + ' · série ' + (exo.series.indexOf(serie) + 1));
    }
    /* `auMinuteur` : la tenue est finie, les mains sont prises. */
    function valider(auMinuteur) {
      /* UNE FOURCHETTE N'EST PAS UN RESULTAT. « 8-10 » recopie tel quel
         comptait ZERO kilo, et l'ecran disait qu'il manquait une valeur. On
         demande le nombre au lieu de l'inventer. */
      var flous = serie.faite ? [] : cols.filter(function (id) {
        var def = A.m.colonne(id), p = proposer(id);
        if (serie[def.reel] || !p || def.mode(tc) === 'text') return false;
        return id === 'reps' ? A.m.nombre(p) == null : /^\s*\d[\d.,:]*\s*[-–—à]\s*\d/.test(p);
      }), flou = flous[0];
      if (flou) {
        A.ui.toast('Prévu : ' + proposer(flou) + '. ' + ({ reps: 'Tape les reps que tu as faites.',
          charge: 'Tape la charge que tu as mise.', duree: 'Tape la durée que tu as tenue.' })[flou]);
        /* AU MINUTEUR, le reste attendra : la duree est notee, le repos part. */
        if (auMinuteur !== true || flous.indexOf('duree') >= 0) { champs[flou].focus(); return; }
      }
      /* RIEN DU TOUT : la serie serait validee sans rien noter, et « Précédent »
         n'aurait rien a montrer la fois d'apres. On previent UNE fois. */
      if (!serie.faite && !videPrevenu && !cols.some(function (id) {
        return serie[A.m.colonne(id).reel] || proposer(id);
      })) {
        videPrevenu = true;
        A.ui.toast('Rien n’est noté. Appuie encore pour valider quand même.');
        return;
      }
      serie.faite = !serie.faite;
      ok.setAttribute('aria-pressed', serie.faite ? 'true' : 'false');
      majOk();
      ligne.classList.toggle('faite', serie.faite);
      if (serie.faite) {
        serie.faiteA = faiteAvant || new Date().toISOString();
        /* Rien de saisi ? On fige la cible comme valeur réelle : valider veut
           dire « fait comme prévu », pas « fait, valeur inconnue ». */
        cols.forEach(function (id) {
          var def = A.m.colonne(id);
          var p = proposer(id);
          if (!serie[def.reel] && p && flous.indexOf(id) < 0) {
            serie[def.reel] = p;
            champs[id].value = p;
            figes[id] = p;
          }
        });
        lancerRepos();
      } else {
        /* Corriger le soir ne rallonge pas la seance de l'apres-midi. */
        faiteAvant = seance.dureeMesuree ? serie.faiteA : null;
        serie.faiteA = null;
        /* LE ✓ REPREND CE QU'IL A ECRIT, jamais ce qui a ete tape : la serie annulee
           restait comptee dans le volume. */
        cols.forEach(function (id) {
          var def = A.m.colonne(id);
          if (figes[id] && serie[def.reel] === figes[id]) { serie[def.reel] = ''; champs[id].value = ''; }
        });
        figes = {};
      }
      majTotaux();
      A.store.sauver(true);
      /* UN RECORD SE DIT TOUT DE SUITE, puis reste en etoile sur son point. */
      if (serie.faite && ligne._record()) {
        A.ui.toast('Record' + (A.m.autreBras(exo.cote) ? ', bras ' + A.m.nomCote(exo.cote).toLowerCase() : '')
          + ' : ' + A.m.texteRecord(exo, A.m.lireRecord(exo, serie)));
      }
      /* ET ON PASSE A LA SUIVANTE : le pouce ne bouge pas. */
      if (serie.faite) derniere = { exo: exo.id, serie: serie.id, a: Date.now() };
      /* …sauf si on en regarde une autre : elle ne doit pas filer sous le doigt. */
      if (serie.faite && ici && ici.serie === serie.id) { avanceA = Date.now(); activer(prochaine(), true, hautDuBouton); }
    }
    ligne._valider = valider;
    ligne._rpe = ouvrirRpe;

    if (exo.cote) ligne.appendChild(h('div', { class: 'serie-bras', text: A.m.autreBras(exo.cote)
      ? 'Bras ' + A.m.nomCote(exo.cote).toLowerCase() : A.m.nomCote(exo.cote) }));
    ligne.appendChild(num);
    ligne.appendChild(btPrec);
    cols.forEach(function (id) {
      var def = A.m.colonne(id), texte = def.mode(tc) === 'text';
      ligne.appendChild(h('div', { class: 'pas' + (texte ? ' texte' : '') },
        texte ? null : boutonPas(id, -1),
        h('label', {}, champs[id], id === 'charge' && tc.id === 'kg' ? 'kg'
          : id === 'duree' ? 'secondes' : def.label(tc).toLowerCase()),
        texte ? null : boutonPas(id, 1)));
    });
    if (disques) ligne.appendChild(disques);
    ligne._proposer();

    /* ---- LE MINUTEUR DE L'EXERCICE (MB, 28/10) ----
       « Un exo avec juste du temps : je n'ai pas un timer qui fait les
       60 sec, c'est primordial […] en plus du timer de repos. »

       Il n'apparait QUE sur les exercices qui ont la colonne « Sec » : les
       autres gardent exactement la ligne d'avant, et aucune grille ne
       bouge pour rien.

       IL NE SE PRESENTE JAMAIS MORT. La duree se lit au moment de l'appui
       — d'abord ce qui est saisi, puis la cible — et si rien n'est note, il
       le DIT au lieu de rester gris. C'est la lecon du bouton « Choisir
       dans mon equipement », qui se lisait « c'est casse ». */
    if (A.m.aColonne(exo, 'duree')) {
      ligne.classList.add('a-minuteur');
      var go = h('button', { type: 'button', class: 'serie-go', text: '▶',
                             'aria-label': 'Lancer la durée de cette série' });
      go.addEventListener('click', function () {
        if (go.getAttribute('aria-pressed') === 'true') { A.ui.chrono.arreter(); return; }
        var sec = champs.duree ? A.m.secondes(champs.duree.value || proposer('duree')) : null;
        if (!sec) {
          A.ui.toast('Note d’abord une durée pour cette série.');
          if (champs.duree) champs.duree.focus();
          return;
        }
        /* PENDANT UN REPOS, LA TENUE LE REMPLACE : il fallait deux appuis,
           deja en position. Et au bout de la duree, la serie se valide et le
           repos part — les mains sont prises. */
        A.ui.chrono.demarrer(sec, exo.nom + ' · ' + sec + ' s', 'effort', { exo: exo.id, serie: serie.id });
        go.setAttribute('aria-pressed', 'true');
      });
      if (A.ui.chrono.tient(serie.id)) go.setAttribute('aria-pressed', 'true');
      ligne.appendChild(go);
    }

    ligne.appendChild(ok);
    majRpe();
    return ligne;
  }

  /* ------------------------------------------------------------------
     un exercice
     ------------------------------------------------------------------ */
  function blocExercice(exos) {
    var exo = exos[0], paire = exos.length === 2 ? A.m.gaucheDAbord(exos) : null;
    var bloc = h('div', { class: 'exo exo-seance' + (paire ? ' paire' : '') });
    var tc = A.m.typeCharge(exo.typeCharge);
    /* Relu UNE fois par bloc : l'historique ne bouge pas pendant la seance. */
    var bases = exos.map(function (x) { return A.m.meilleursParCharge(etat(), x, seance.id); });

    var titre = h('h3', { text: exo.nom });
    var jetons = h('span', { class: 'enrobe' });
    function majJetons() {
      A.ui.vider(jetons);
      if (exo.aw) jetons.appendChild(h('span', { class: 'jeton', text: 'AW' }));
      if (exo.cote && !paire) jetons.appendChild(h('span', { class: 'jeton jeton-cote', text: A.m.nomCote(exo.cote) }));
    }
    majJetons();

    var menu = h('button', { class: 'bt-icone', text: '⋯', 'aria-label': 'Options de ' + exo.nom });
    var dit = h('span', { class: 'exo-dit' });
    var ouvrir = h('button', { type: 'button', class: 'exo-ouvrir' },
      h('span', { class: 'exo-titre' }, titre, jetons), dit);
    var points = h('div', { class: 'points' });
    bloc.appendChild(h('div', { class: 'exo-entete' }, ouvrir, points, menu));
    ouvrir.addEventListener('click', function () {
      var la = null;
      /* Le premier rang qui manque, le gauche d'abord. */
      for (var r = 0; !la && r < 99; r++) {
        (paire || exos).forEach(function (x) {
          if (!la && x.series[r] && !x.series[r].faite) la = { exo: x.id, serie: x.series[r].id };
        });
      }
      activer(la || { exo: exo.id, serie: exo.series[0].id }, true, function () { return ouvrir.getBoundingClientRect().top; });
    });

    /* La consigne est une instruction d'exécution : elle est rendue visible,
       pas reléguée en petit gris sous le titre. */
    /* DEUX BRAS PEUVENT AVOIR DEUX CONSIGNES (« léger, coude fragile ») : on
       montre les deux des qu'elles different. */
    function differe(lire) { return paire && lire(paire[0]) !== lire(paire[1]); }
    var ditConsigne = differe(function (x) { return x.consigne || ''; })
      ? paire.filter(function (x) { return x.consigne; }).map(function (x) { return A.m.nomCote(x.cote) + ' : ' + x.consigne; }).join('\n')
      : exo.consigne || '';
    var consigne = h('div', { class: 'consigne', text: ditConsigne });
    if (!ditConsigne) consigne.style.display = 'none';
    bloc.appendChild(consigne);

    function metaDe(exo) {
      var meta = h('div', { class: 'exo-meta' });
      meta.appendChild(h('span', { text: 'Repos ' + exo.reposSecondes + ' s' }));
      if (exo.prise) meta.appendChild(h('span', { class: 'jeton', text: 'Prise ' + A.m.nomPrise(exo.prise).toLowerCase() }));
      /* UN EXERCICE EN POIDS DU CORPS DIT LE POIDS DE CE JOUR-LA.

         C'est ici que MB a senti le manque : « n'ayant pas mon poids de
         corps enregistré, j'ai trouvé ça dommage ». La ligne affichait
         « Poids du corps » et rien d'autre.

         `poidsAuJour` lit la pesée EN VIGUEUR à la date de la SÉANCE, pas
         celle d'aujourd'hui — c'est tout ce que « daté » achète, et ça ne
         se voit que sur une séance ancienne.

         QUAND IL N'Y A RIEN, ON N'INVENTE RIEN : la ligne retombe sur
         l'ancien libellé. Un poids extrapolé vers l'arrière serait une
         mesure que MB n'a jamais faite. */
      if (tc.id === 'poids_corps') {
        var pe = seance ? A.m.poidsAuJour(etat(), seance.date) : null;
        meta.appendChild(h('span', { text: pe
          ? tc.nom + ' ' + pe.poids + ' kg'
          : tc.nom }));
      } else if (tc.id !== 'kg') {
        meta.appendChild(h('span', { text: tc.nom }));
      }
      (exo.outils || []).forEach(function (o) {
        meta.appendChild(h('span', { class: 'jeton jeton-outil', text: A.m.outilDit(exo, o) }));
      });
      if ((exo.structures || []).length) {
        meta.appendChild(h('span', { text: exo.structures.map(A.m.nomStructure).join(' · ') }));
      }
      if ((exo.forces || []).length) {
        meta.appendChild(h('span', { text: exo.forces.map(A.m.nomForce).join(' · ') }));
      }
      return meta;
    }
    if (differe(function (x) { return metaDe(x).textContent; })) {
      paire.forEach(function (x) {
        var m = metaDe(x);
        m.insertBefore(h('b', { text: A.m.nomCote(x.cote) }), m.firstChild);
        bloc.appendChild(m);
      });
    } else bloc.appendChild(metaDe(exo));

    var zone = h('div', { class: 'series' });
    var listes = exos.map(function (x, a) {
      var liste = h('div');
      x.series.forEach(function (s) { liste.appendChild(ligneSerie(x, s, liste, paire, bases[a])); });
      zone.appendChild(liste);
      return liste;
    });
    if (paire) paire.forEach(function (x) { zone.insertBefore(h('b', { class: 'cran-bras', text: A.m.nomCote(x.cote) }), listes[0]); });

    /* UN DOUBLE APPUI OUVRE LA SERIE, puis tombait DEDANS : sur « Précédent »,
       qui ecrasait ce qui etait note. La serie ouverte n'ecoute qu'apres. */
    zone.addEventListener('click', function (e) {
      if (Date.now() - ouverteA < 500 && e.target.closest('.serie.active')) { e.stopPropagation(); e.preventDefault(); }
    }, true);

    /* TOUTES LES SERIES, chacune avec son ✓ — choix de MB du 27/12 : « que
       l'exercice selectionne montre les plusieurs series a l'ecran, et les
       valider comme avant ». Celle en cours s'ouvre sous la sienne.

       Un cran par serie, GARDE d'une fois a l'autre : refait a chaque frappe,
       il perdrait le focus et l'appui en cours. L'ordre a l'ecran vient de
       `order` ; aucune ligne de saisie ne change de place dans la page. Les
       crans passent AVANT elles, rang par rang : c'est l'ordre de lecture. */
    var crans = {}, touche = 0;
    function cranDe(x, s, liste) {
      if (crans[s.id]) return crans[s.id];
      function ligne() { return liste.children[x.series.indexOf(s)]; }
      function haut() { return (c.offsetHeight ? c : ligne()).getBoundingClientRect().top; }
      function ouvrirSerie() { ouverteA = Date.now(); activer({ exo: x.id, serie: s.id }, true, haut); }
      var voir = h('button', { type: 'button', class: 'cran-voir' }, h('b'), h('span'), h('small'));
      var coche = h('button', { type: 'button', class: 'cran-ok' });
      coche.appendChild(A.ui.svg(A.ui.CHEMIN_OK));
      var c = h('div', { class: 'cran' }, voir, coche);
      voir.addEventListener('click', ouvrirSerie);
      coche.addEventListener('click', function () {
        /* Un double appui ne defait pas ce qu'il vient de faire, et ne touche
           pas la serie arrivee entre-temps sous le doigt. */
        if (Date.now() - Math.max(touche, avanceA) < 500) return;
        touche = Date.now();
        /* On l'ouvre d'abord : si elle demande une valeur, son champ est la. */
        ouvrirSerie();
        ligne()._valider();
      });
      return crans[s.id] = zone.insertBefore(c, listes[0]);
    }
    function majCrans() {
      var vus = {}, ordre = paire || exos;
      var n = ordre.reduce(function (m, x) { return Math.max(m, x.series.length); }, 0);
      for (var r = 0; r < n; r++) ordre.forEach(function (x, rangee) {
          var liste = listes[exos.indexOf(x)], i = r, s = x.series[i], l = liste.children[i];
          if (!s || !l) return;
          vus[s.id] = 1;
          var c = cranDe(x, s, liste), rec = l._record(), prec = l.querySelector('.serie-prec');
          var nom = 'série ' + (i + 1) + (paire ? ', ' + A.m.nomCote(x.cote).toLowerCase() : '') + ' : ' + l._texte();
          c.className = 'cran' + (s.faite ? ' fait' : '') + (ici && ici.serie === s.id ? ' la' : '') + (rec ? ' record' : '');
          l.classList.toggle('record', !!rec);
          /* Gauche AVANT droit au meme rang, sinon la grille decale la rangee. */
          c.style.order = 3 * i + rangee;
          l.style.order = 3 * i + 2;
          if (paire) c.style.gridColumn = String(rangee + 1);
          var num = l.querySelector('.serie-num');
          c.firstChild.children[0].textContent = num.textContent;
          c.firstChild.children[1].textContent = l._texte();
          /* « avant 20×10 », a deux bras aussi — MB, 30/12, sur exemple. Serre, il
             tient sous la valeur ; sous 360 px le style le retire. */
          var sous = c.firstChild.children[2];
          sous.className = s.rpe == null ? 'avant' : '';
          sous.textContent = s.rpe != null ? 'RPE ' + s.rpe
            : prec._prec ? 'avant ' + (paire ? prec.textContent.replace(/ × /g, '×') : prec.textContent) : '';
          c.firstChild.setAttribute('aria-label', 'Ouvrir la ' + nom + (s.faite ? ', faite' : ', à faire') + (rec ? ', record' : ''));
          c.lastChild.setAttribute('aria-label', 'Valider la ' + nom);
          c.lastChild.setAttribute('aria-pressed', s.faite ? 'true' : 'false');
      });
      Object.keys(crans).forEach(function (id) { if (!vus[id]) { crans[id].remove(); delete crans[id]; } });
    }

    /* LES POINTS ET LA PHRASE, relus d'un bloc : aucun champ ici, donc rien a
       perdre a les refaire. Deux bras : deux rangees. */
    function maj() {
      A.ui.vider(dit);
      A.ui.vider(points);
      (paire || exos).forEach(function (x) {
        var liste = listes[exos.indexOf(x)];
        var court = paire ? A.m.courtCote(x.cote) : '';
        dit.appendChild(h('span', { text: (court ? court + '  ' : '')
          + A.m.resumeCiblesExercice(Object.assign({}, x, { series: x.series.map(function (s) {
            return { repsCible: s.repsReel || s.repsCible, chargeCible: s.chargeReel || s.chargeCible,
                     dureeCible: s.dureeReel || s.dureeCible };
          }) })) }));
        var rang = h('div', { class: 'points-bras' }, court ? h('b', { text: court }) : null);
        x.series.forEach(function (s, i) {
          var la = ici && ici.exo === x.id && ici.serie === s.id;
          var l = liste.children[i], rec = l && l._record();
          var p = h('button', { type: 'button', class: 'point' + (s.faite ? ' fait' : '') + (la ? ' la' : '') + (rec ? ' record' : ''),
            'aria-label': 'Série ' + (i + 1) + ' de ' + x.nom + (paire ? ', ' + A.m.nomCote(x.cote).toLowerCase() : '')
              + (s.faite ? ', faite : ' + A.m.texteSerie(x, s) : ', à faire') + (rec ? ', record' : '') },
            h('i'));
          p.addEventListener('click', function () { activer({ exo: x.id, serie: s.id }, true); });
          rang.appendChild(p);
          if (l) l._proposer();
        });
        points.appendChild(rang);
      });
      majCrans();
    }
    var moi = { exos: exos, bloc: bloc, listes: listes, maj: maj };
    refs.blocs.push(moi);

    var btPlus = h('button', { class: 'bt bt-petit bt-fantome', text: '+ Série' });
    btPlus.addEventListener('click', function () {
      /* Deux bras : une serie de plus de chaque cote. */
      var neuves = exos.map(function (x, a) {
        var modele = x.series[x.series.length - 1];
        var s = A.m.serieSeanceVierge(modele ? { type: modele.type,
                                                 repsCible: modele.repsCible,
                                                 chargeCible: modele.chargeCible,
                                                 dureeCible: modele.dureeCible } : {});
        x.series.push(s);
        listes[a].appendChild(ligneSerie(x, s, listes[a], paire, bases[a]));   // UN nœud ajouté
        renumeroter(x, listes[a]);
        rafraichirPrecedents(x, listes[a]);
        return s;
      });
      majTotaux();
      /* On vient d'en demander une : c'est elle qu'on veut remplir, pas une
         serie deja faite qu'un + corrigerait par erreur. */
      var la = null;
      exos.forEach(function (x) { x.series.forEach(function (s) { if (ici && s.id === ici.serie) la = s; }); });
      var p = (paire || exos)[0];   // le gauche d'abord
      if (!la || la.faite) activer({ exo: p.id, serie: neuves[exos.indexOf(p)].id }, true); else revoir();
      sauver();
    });

    var btMoins = h('button', { class: 'bt bt-petit bt-fantome', text: '− Série' });
    btMoins.addEventListener('click', function () {
      function derniere(x) { return x.series[x.series.length - 1]; }
      function vierge(x) { return !derniere(x).faite && !A.m.serieRemplie(derniere(x)); }
      function oter(l) {
        l.forEach(function (x) {
          var a = exos.indexOf(x);
          x.series.pop();
          listes[a].removeChild(listes[a].lastChild);    // UN nœud retiré
          renumeroter(x, listes[a]);
          rafraichirPrecedents(x, listes[a]);
        });
        majTotaux(); revoir(true); sauver();
      }
      var l = exos.filter(function (x) { return x.series.length > 1; });
      if (!l.length) { A.ui.toast('Un exercice garde au moins une série.'); return; }
      /* CE QUI N'EST PAS FAIT D'ABORD, et un bras a la fois s'il le faut : le
         gauche a souvent une serie d'avance sur le droit, et elle partait avec. */
      var n = l.reduce(function (m, x) { return Math.max(m, x.series.length); }, 0);
      var vides = l.filter(vierge), longues = vides.filter(function (x) { return x.series.length === n; });
      if (vides.length) { oter(longues.length ? longues : vides); return; }
      A.ui.feuille('Cette série est déjà notée. La retirer ?', l.map(function (x) {
        return { nom: (paire ? A.m.nomCote(x.cote) + ', ' : 'Retirer ') + A.m.texteSerie(x, derniere(x)), classe: 'bt-danger',
                 action: function () { oter([x]); } };
      }).concat(l.length === 2 && l[0].series.length === l[1].series.length
        ? [{ nom: 'Les deux bras', classe: 'bt-danger', action: function () { oter(l); } }] : []));
    });

    zone.appendChild(h('div', { class: 'serie-actions' }, btMoins, btPlus));
    bloc.appendChild(zone);

    exos.forEach(function (x, a) { renumeroter(x, listes[a]); });

    menu.addEventListener('click', function () {
      var i = refs.blocs.indexOf(moi);
      var jumeau = !paire && A.m.jumeauDe(seance.exercices, exo);
      A.ui.feuille(exo.nom, [
        { nom: 'Voir l’historique', action: function () {
            A.vues.exercice.ouvrir(exo.slug, exo.nom);
          } },
        { nom: 'Modifier l’exercice', action: modifier },
        paire ? { nom: 'Séparer les deux bras', action: function () {
            A.m.separerBras(exos); sauver(); refaire();
          } }
        : jumeau ? { nom: 'Réunir les deux bras', action: function () {
            A.m.reunirBras(seance.exercices, exo); sauver(); refaire();
          } }
        : { nom: 'Faire les deux bras', action: dedoubler },
        !paire && exo.cote ? { nom: 'Ne plus préciser le bras', action: function () {
            exo.cote = null; sauver(); refaire();
          } } : null,
        (exo.typeCharge || 'kg') === 'kg' && A.m.aColonne(exo, 'charge') ? { nom: 'Disques à mettre', action: function () {
            var s = exo.series.filter(function (x) { return x.chargeReel || x.chargeCible; })[0];
            A.vues.exercice.disques(exo, s ? s.chargeReel || s.chargeCible : '', function () { majTotaux(); revoir(); });
          } } : null,
        { nom: 'Dupliquer dans la séance', action: function () {
            /* L'EXERCICE ENTIER : la liste ecrite a la main oubliait le bras,
               la prise, les muscles et les colonnes — une tenue dupliquee
               pour l'autre bras redevenait charge × reps. */
            var j = seance.exercices.indexOf(exos[exos.length - 1]);
            exos.forEach(function (x, a) { seance.exercices.splice(j + 1 + a, 0, A.m.exerciceSeanceVierge(x)); });
            A.m.renumeroter(seance.exercices);
            sauver(); refaire();
            A.ui.toast('Exercice dupliqué.');
          } },
        i > 0 ? { nom: 'Monter', action: function () { deplacer(i, -1); } } : null,
        i < refs.blocs.length - 1 ? { nom: 'Descendre', action: function () { deplacer(i, 1); } } : null,
        { nom: 'Retirer de la séance', classe: 'bt-danger', action: function () {
            function retirer(lesquels) {
              return function () {
                var avantG = A.m.groupesBras(seance.exercices);
                seance.exercices = seance.exercices.filter(function (x) { return lesquels.indexOf(x) < 0; });
                A.m.garderPaires(seance.exercices, avantG);
                A.m.renumeroter(seance.exercices);
                sauver(true); refaire();
              };
            }
            A.ui.feuille('Retirer « ' + exo.nom + ' » ?', [
              { nom: paire ? 'Retirer les deux bras' : 'Oui, retirer', classe: 'bt-danger arme', action: retirer(exos) }
            ].concat(paire ? paire.map(function (x) {
              return { nom: 'Retirer seulement le ' + A.m.nomCote(x.cote).toLowerCase(), classe: 'bt-danger', action: retirer([x]) };
            }) : []));
          } }
      ]);
    });

    /* UNE FICHE POUR LES DEUX BRAS : ce qu'on y change vaut pour les deux, sauf
       le bras et les series, qui sont a chacun. */
    /* La question au programme part AVANT celle du renommage : il porte encore
       l'ancien nom. */
    var ancienSlug = null;
    function memeNom(x) { var s = A.m.slug(x.nom); return s === exo.slug || s === ancienSlug; }
    function modifier() {
      var cote = exo.cote, avant = A.m.photoExercice(exo), autreSepare = !paire && A.m.jumeauDe(seance.exercices, exo);
      ancienSlug = exo.slug;
      var fait = paire ? 'bras' : A.m.autreBras(exo.cote) ? 'seul' : 'mains';
      A.panneau.editerExercice(exo, { bras: fait }, function (x, voulu) {
        /* RAPPELE APRES UN RENOMMAGE, sans reponse : tout est deja fait. Refaire
           la suite rendait « gauche » un exercice qu'on venait de reunir. */
        if (!voulu) { sauver(); refaire(); return; }
        var propres = [];
        if (paire) {
          exo.cote = cote;
          propres = A.m.copierChangements(avant, exo, exos[1], A.m.exerciceSeanceVierge);
        }
        /* Le nom ne retient pas UN bras : le prochain ajout les vaut tous. */
        var cat = paire || voulu === 'bras' ? A.m.trouverCatalogue(etat(), exo.slug) : null;
        if (cat) cat.cote = null;
        /* Changer les colonnes change les champs de chaque ligne : on refait
           l'ecran. Le panneau vient de se fermer, personne ne tape. */
        sauver(); refaire();
        if (voulu === fait) {
          A.panneau.demanderAutreBras(propres, exos[1], function () {
            A.m.copierChangements(avant, exo, exos[1], A.m.exerciceSeanceVierge, true); sauver(true); refaire();
          });
          return;
        }
        if (voulu !== 'bras') { aDeuxMains(); return; }
        if (autreSepare && seance.exercices.indexOf(autreSepare) >= 0) A.m.copierChangements(avant, exo, autreSepare, A.m.exerciceSeanceVierge);
        if (A.m.reunirBras(seance.exercices, exo)) { sauver(); refaire(); } else dedoubler();
      });
    }

    /* LES DEUX BRAS N'EN FONT PLUS QU'UN. Ce qui est deja note l'a ete bras par
       bras : on n'efface pas l'un pour garder l'autre. */
    function aDeuxMains() {
      if (exos.some(function (x) { return x.series.some(A.m.serieNotee); })) {
        A.ui.toast('Des séries sont déjà notées ' + (paire ? 'bras par bras' : 'pour un seul bras') + ' : aujourd’hui, l’exercice reste comme ça.');
        mainsAuProgramme(); return;
      }
      if (!paire) {
        exo.cote = null; A.m.majCatalogue(etat(), exo);
        sauver(true); refaire(); mainsAuProgramme(); return;
      }
      A.panneau.garderQuelBras(exos, function (garde, autre) {
        A.m.fusionnerBras(seance.exercices, garde, autre);
        sauver(true); refaire(); mainsAuProgramme();
      });
    }
    function mainsAuProgramme() {
      var p = etat().programmes.filter(function (q) { return q.id === seance.programmeId; })[0];
      var l = p ? A.m.groupesBras(p.exercices).filter(function (g) { return memeNom(g[0]); }) : [];
      if (l.length !== 1 || !A.m.autreBras(l[0][0].cote)) return;
      A.ui.feuille('À deux mains dans « ' + (p.nom || 'Sans nom') + ' » aussi ?', [
        { nom: 'Oui, à chaque séance', classe: 'bt-primaire', action: function () {
            if (l[0].length === 1) { l[0][0].cote = null; sauver(true); return; }
            A.panneau.garderQuelBras(l[0], function (garde, autre) { A.m.fusionnerBras(p.exercices, garde, autre); sauver(true); });
          } },
        { nom: 'Non, seulement aujourd’hui', action: function () {} }
      ]);
    }

    /* UN EXERCICE EN DEVIENT DEUX. Ce qui est deja fait l'a ete avec UN bras :
       on demande lequel, on ne devine pas. */
    function dedoubler() {
      function faire(cote) {
        var avant = exo.cote;
        A.m.dedoublerBras(seance.exercices, exo, cote, A.m.exerciceSeanceVierge);
        sauver(true); refaire();
        auProgramme(avant, cote);
      }
      if (A.m.autreBras(exo.cote) || !exo.series.some(A.m.serieNotee)) {
        faire('gauche'); return;
      }
      A.ui.feuille('Les séries déjà notées, c’était quel bras ?', [
        { nom: 'Gauche', action: function () { faire('gauche'); } },
        { nom: 'Droit', action: function () { faire('droit'); } }
      ]);
    }

    /* SANS LE PROGRAMME, il faudrait recommencer chaque semaine — et ses cibles
       ne sauraient pas de quel bras il s'agit. On demande, une fois. */
    function auProgramme(avant, cote) {
      var p = etat().programmes.filter(function (q) { return q.id === seance.programmeId; })[0];
      var l = p ? p.exercices.filter(memeNom) : [];
      if (l.length !== 1 || (l[0].cote || null) !== (avant || null)) return;
      A.ui.feuille('Les deux bras dans « ' + (p.nom || 'Sans nom') + ' » aussi ?', [
        { nom: 'Oui, à chaque séance', classe: 'bt-primaire', action: function () {
            A.m.dedoublerBras(p.exercices, l[0], cote, A.m.exerciceProgramme);
            sauver(true);
          } },
        { nom: 'Non, seulement aujourd’hui', action: function () {} }
      ]);
    }

    return bloc;
  }

  /* UN CHANGEMENT DE STRUCTURE REFAIT L'ECRAN : deplacer un exercice peut en
     reunir deux. Il part toujours d'un menu ou d'un panneau, donc aucun champ
     n'a le focus ; la serie en cours est retrouvee par ses identifiants. */
  function refaire() {
    var y = window.scrollY;
    monter(hote, seance.id);
    window.scrollTo(0, y);
  }
  function deplacer(i, delta) {
    var l = refs.blocs.map(function (b) { return b.exos; });
    var g = l.splice(i, 1)[0];
    l.splice(i + delta, 0, g);
    seance.exercices = [].concat.apply([], l);
    A.m.garderPaires(seance.exercices, l);
    A.m.renumeroter(seance.exercices);
    sauver(); refaire();
  }

  /* ------------------------------------------------------------------
     la vue
     ------------------------------------------------------------------ */
  function monter(conteneur, seanceId) {
    hote = conteneur;
    A.ui.vider(hote);
    refs = null;
    A.ui.garderEcranAllume(etat().reglages.ecranAllume !== false);
    /* Un repos lance avant une fermeture de l'app doit se retrouver au retour. */
    A.ui.chrono.reprendre();

    var e = etat();
    seance = null;
    for (var i = 0; i < e.seances.length; i++) {
      if (e.seances[i].id === seanceId && e.seances[i].type === 'muscu') seance = e.seances[i];
    }
    if (!seance) { accueil(conteneur); return; }

    /* totaux */
    refs = { blocs: [], avance: h('i') };
    refs.nbSeries = h('dd', { class: 'chiffre', text: '0 / 0' });
    refs.tonnage = h('dd', { class: 'chiffre', text: '0' });
    refs.tonnageAw = h('dd', { class: 'chiffre', text: '0' });
    refs.etiquetteAw = h('dt', { text: 'dont AW' });
    refs.exclus = h('p', { class: 'note-exclus' });
    refs.reps = h('p', { class: 'note-exclus' });
    refs.tonnagePdc = h('dd', { class: 'chiffre', text: '0' });
    refs.casePdc = h('div', { class: 'pdc', hidden: true },
      h('dt', { text: 'au poids du corps' }), refs.tonnagePdc);
    refs.totaux = h('dl', { class: 'totaux serres' },
      h('div', {}, h('dt', { text: 'Séries faites' }), refs.nbSeries),
      h('div', {}, h('dt', { text: 'Volume' }), refs.tonnage),
      h('div', { class: 'aw' }, refs.etiquetteAw, refs.tonnageAw),
      refs.casePdc);
    hote.appendChild(refs.totaux);
    hote.appendChild(h('div', { class: 'avance' }, refs.avance));
    hote.appendChild(refs.exclus);
    hote.appendChild(refs.reps);

    /* exercices */
    refs.exos = h('div');
    hote.appendChild(refs.exos);
    if (!seance.exercices.length) {
      refs.exos.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Séance vide' }),
        'Ajoute le premier exercice ci-dessous. Rien n’est pré-rempli : le carnet apprend tes exercices à mesure.'));
    } else {
      A.m.groupesBras(seance.exercices).forEach(function (g) { refs.exos.appendChild(blocExercice(g)); });
    }

    /* ajout d'un exercice à la volée — sans toucher au programme d'origine */
    var btAjout = h('button', { class: 'bt bt-large', text: '+ Ajouter un exercice' });
    btAjout.addEventListener('click', function () {
      var neuf = A.m.exerciceSeanceVierge({});
      A.panneau.editerExercice(neuf, { titre: 'Ajouter un exercice', bras: 'mains', neuf: true }, function (x, voulu) {
        var vraiNeuf = A.m.exerciceSeanceVierge(neuf);
        seance.exercices.push(vraiNeuf);
        A.m.renumeroter(seance.exercices);
        if (voulu === 'bras') A.m.dedoublerBras(seance.exercices, vraiNeuf, 'gauche', A.m.exerciceSeanceVierge);
        sauver(true); refaire();
      });
    });
    hote.appendChild(btAjout);

    hote.appendChild(h('div', { class: 'sous-titre', text: 'Fin de séance' }));

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });

    var deduite = A.m.dureeReelle(seance);
    var duree = h('input', { class: 'champ', type: 'number', min: '0', inputmode: 'numeric',
                             value: seance.dureeMin == null || seance.dureeMesuree ? '' : seance.dureeMin,
                             placeholder: deduite != null ? String(deduite) : seance.dureeMin != null ? String(seance.dureeMin) : '60' });
    duree.addEventListener('input', function () {
      var n = parseInt(duree.value, 10);
      delete seance.dureeMesuree;
      seance.dureeMin = isFinite(n) ? n : null; sauver();
    });
    var rpe = h('input', { class: 'champ', type: 'number', min: '1', max: '10', inputmode: 'numeric',
                           value: seance.rpeGlobal == null ? '' : seance.rpeGlobal, placeholder: '1–10' });
    rpe.addEventListener('input', function () {
      var n = parseInt(rpe.value, 10);
      seance.rpeGlobal = isFinite(n) ? Math.min(10, Math.max(1, n)) : null; sauver();
    });
    corps.appendChild(h('div', { class: 'grille-2' },
      A.ui.groupe('Durée (min)', duree), A.ui.groupe('RPE global', rpe)));
    if (deduite != null) {
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin:-6px 0 12px',
        text: 'Déduite des validations : ' + deduite + ' min, du premier ✓ au dernier. '
            + 'Laissée en gris tant que tu ne saisis rien — c\u2019est une mesure, pas une décision.' }));
    }

    corps.appendChild(h('label', { text: 'Douleurs ressenties' }));
    corps.appendChild(A.ui.selecteurDouleurs(seance.douleurs, function (v) {
      seance.douleurs = v; sauver(true);
    }));
    corps.appendChild(h('div', { class: 'item-resume', style: 'margin:6px 0 12px',
      text: 'Un appui pose la zone. Un second ouvre l’intensité 0–10 — facultative, '
          + 'mais c’est elle qui dit si ça monte ou si ça descend. '
          + 'Suivi recoupe ensuite avec ce que tu as fait dans les 72 h précédentes.' }));

    var note = h('textarea', { class: 'champ', placeholder: 'Ce qui a tiré, ce qui a bien pris, le matériel employé…' });
    note.value = seance.note || '';
    note.addEventListener('input', function () { seance.note = note.value; sauver(); });
    corps.appendChild(A.ui.groupe('Note', note));

    carte.appendChild(corps);
    hote.appendChild(carte);
    /* LE REPOS ET LES ONGLETS S'EFFACENT pendant qu'on ecrit ici : avec le clavier
       ouvert, ils couvriraient la note — ou « Valider », sous le chiffre qu'on
       tape. Ils reviennent avec un retard, sinon ils se poseraient sous le doigt
       qui vise « Terminer ». */
    var minuteurBas = null;
    [carte, refs.exos].forEach(function (z) {
      z.addEventListener('focusin', function (e) {
        if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
        champSaisi = e.target;
        clearTimeout(minuteurBas); document.body.classList.add('saisie-ailleurs');
      });
      z.addEventListener('focusout', function () {
        champSaisi = null;
        clearTimeout(minuteurBas);
        minuteurBas = setTimeout(function () { document.body.classList.remove('saisie-ailleurs'); }, 350);
      });
    });

    var btFin = h('button', { class: 'bt bt-large bt-primaire', text: 'Terminer la séance' });
    btFin.addEventListener('click', function () {
      var v = A.m.volumeSeance(seance);
      var finir = function () { conclure(seance); };
      if (v.seriesFaites < v.series) {
        A.ui.feuille(v.series - v.seriesFaites + ' série(s) non validée(s)', [
          { nom: 'Terminer quand même', classe: 'bt-primaire', action: finir },
          { nom: 'Revenir à la séance', action: function () {} }
        ]);
      } else finir();
    });
    hote.appendChild(btFin);

    var btJeter = A.ui.confirmer2(
      h('button', { class: 'bt bt-large bt-danger', style: 'margin-top:8px', text: 'Supprimer cette séance' }),
      'Appuyer encore pour supprimer',
      function () {
        var l = etat().seances, j = -1;
        for (var k = 0; k < l.length; k++) if (l[k].id === seance.id) j = k;
        if (j >= 0) l.splice(j, 1);
        etat().seanceEnCoursId = suivante();
        A.ui.chrono.arreter();
        A.store.sauver(true);
        A.ui.toast('Séance supprimée.');
        A.app.aller('seance');
      });
    hote.appendChild(btJeter);
    document.body.classList.remove('saisie-ailleurs');

    majTotaux();
    revoir(true);
  }

  /* FINIR UNE SEANCE, d'ou qu'on vienne : le bouton du bas, ou la question
     posee sur une seance oubliee. */
  function conclure(seance) {
    /* Si rien n'a ete saisi, on inscrit la duree mesuree plutot que de
       laisser un vide : l'information existe, autant la garder. */
    if (seance.dureeMin == null || seance.dureeMesuree) {
      /* MARQUEE COMME MESUREE : la seance reprise ensuite la remesure. */
      var d = A.m.dureeReelle(seance);
      if (d != null) { seance.dureeMin = d; seance.dureeMesuree = true; }
    }
    etat().seanceEnCoursId = suivante();
    A.ui.chrono.arreter();
    A.ui.garderEcranAllume(false);
    /* ON REGARDE CE QUE L'ECRITURE A RENDU.

       Le toast annonçait « enregistree » sans jamais lire ce retour :
       stockage plein ou bloque, la seance s'affichait quand meme dans
       le Journal — elle vient de la MEMOIRE — et rien ne disait qu'elle
       n'existait nulle part. On va au Journal dans les deux cas : la
       seance est bien la sous les yeux. Ce qui change, c'est qu'on dit
       la verite sur ce qui est ecrit. */
    /* LE REPORT SUR LE PROGRAMME — demande de MB, 18/11.

       « Il faudrait que chaque seance qui utilise un programme
         enregistre repercute ses resultats sur le programme afin
         d'avoir un suivi. »

       AVANT L'ECRITURE, pour que les deux partent ensemble : reporter
       puis echouer a sauver laisserait le programme modifie en memoire
       et pas sur le disque. */
    var report = A.m.reporterSeanceSurProgramme
               ? A.m.reporterSeanceSurProgramme(etat(), seance)
               : { exercices: 0 };

    var ecrit = A.store.sauver(true);

    /* UN SEUL TOAST : le second effacerait le premier, et c'est
       l'enregistrement qui compte le plus — il dit si la seance
       existe. Le report s'y ajoute. */
    var dit = ecrit
      ? 'Séance enregistrée dans le journal.'
      : 'PAS enregistrée : ' + (A.store.panne() || 'le stockage a refusé')
        + '. Exporte avant de fermer l’app.';
    /* ON NE L'ANNONCE QUE SI QUELQUE CHOSE A BOUGE : une seance
       ouverte et refermee sans rien saisir ne doit pas pretendre
       avoir mis un programme a jour. */
    if (ecrit && report.gardes && report.gardes.length) {
      dit += ' Charges du programme gardées, car refait depuis : ' + report.gardes.join(', ') + '.';
    }
    if (ecrit && report.exercices) {
      dit += ' Report sur « ' + report.programme + ' » : '
           + report.exercices + ' exercice(s) mis à jour.';
    }
    /* CE QU'ON N'A PAS PU REPORTER SE DIT AUSSI, et on dit le FAIT,
       pas une cause qu'on ne connait pas. Ce message annoncait
       « l'ordre des exercices a change » : vrai du seul cas mesure
       au depart (un exercice insere), faux des qu'on en retire un,
       qu'on le remplace ou qu'on le renomme. Un message qui affirme
       une cause fausse envoie chercher au mauvais endroit. */
    if (ecrit && report.sansBras && report.sansBras.length) {
      dit += ' Fait bras par bras, programme inchangé : ' + report.sansBras.join(', ') + '.';
    }
    if (ecrit && report.autreCharge && report.autreCharge.length) {
      dit += ' Type de charge changé, programme inchangé : ' + report.autreCharge.join(', ') + '.';
    }
    if (ecrit && report.ignores && report.ignores.length) {
      dit += ' Pas retrouvé(s) dans la séance : ' + report.ignores.join(', ')
           + ' — ces cibles n’ont pas bougé.';
    }
    /* LA COPIE, si elle est demandee : on est encore dans l'appui sur « Terminer ». */
    if (etat().reglages.copieSeance && A.vues.reglages && A.vues.reglages.copier) {
      dit += A.vues.reglages.copier() ? ' Copie dans Téléchargements.' : ' La copie n’a pas pu se faire : exporte depuis Réglages.';
    }
    A.ui.toast(dit);
    A.app.aller('journal');
  }

  /* écran quand aucune séance n'est en cours */
  function accueil(conteneur) {
    hote = conteneur;
    refs = null;
    seance = null;
    A.ui.garderEcranAllume(false);   // pas de séance, pas de verrou
    A.ui.vider(hote);
    var e = etat();
    function refaireAccueil() { accueil(hote); }
    /* « TON COUDE CE MATIN ? » : la question du lendemain, la ou l'on arrive. Elle
       vivait dans Suivi, qu'on n'ouvre pas le matin. Rien a demander, rien a
       l'ecran. */
    if (A.m.questions24h(e).length) hote.appendChild(A.vues.suivi.lendemain(e, refaireAccueil));
    /* Un programme sans exercice n'est pas lancable : il n'a rien a copier. */
    var actifs = e.programmes.filter(function (p) { return !p.archive && p.exercices.length; });

    if (!actifs.length) {
      hote.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Aucune séance en cours' }),
        'Compose un programme dans l’onglet Programmes, ou démarre une séance libre et ajoute les exercices au fur et à mesure.'));
    } else {
      hote.appendChild(h('div', { class: 'sous-titre', text: 'Lancer depuis un programme' }));
      actifs.forEach(function (p) {
        var n = A.m.groupesBras(p.exercices).length;
        var ns = p.exercices.reduce(function (t, x) { return t + x.series.length; }, 0);
        var it = h('button', { class: 'item' },
          h('div', { class: 'item-titre' }, h('h3', { text: p.nom || 'Sans nom' })),
          h('div', { class: 'item-resume',
                     text: n + (n > 1 ? ' exercices' : ' exercice') + ' · ' + ns + (ns > 1 ? ' séries' : ' série') }));
        it.addEventListener('click', function () { lancer(p); });
        hote.appendChild(it);
      });
    }

    hote.appendChild(h('div', { class: 'sous-titre', text: 'Sans programme' }));
    var libre = h('button', { class: 'bt bt-large', text: 'Démarrer une séance libre' });
    libre.addEventListener('click', function () { lancer(null); });
    hote.appendChild(libre);

    /* ---- LE SPARRING, ICI AUSSI ----
       MB, 27/10 : « en rajouter un c'est dans journal, c'est peu intuitif,
       ptete faire un onglet special sparring ? »

       UN SEPTIEME ONGLET NE TIENT PAS, et c'est mesure : a 320 px les six
       occupent 318, le plus etroit fait 51 px et « Programmes » 63. Un
       septieme les ferait tomber vers 45 — sous les 44 px de surface
       tactile que tout le reste de l'app respecte.

       Un sparring EST une seance, et c'est ICI qu'on vient quand on va
       s'entrainer. Le geste y entre sans couter un onglet. Il reste AUSSI
       dans Journal : c'est la qu'on relit, et retirer un chemin qui marche
       pour en ajouter un autre ne repare rien. */
    hote.appendChild(h('div', { class: 'sous-titre', text: 'À la table' }));
    /* LE SPARRING DU JOUR SE ROUVRE D'ICI : on note un tour, on range le
       telephone, on tire, on y revient. Le retrouver par le Journal coutait
       trois appuis a chaque tour. */
    var duJour = e.seances.filter(function (x) { return x.type === 'sparring'
      /* six heures : une soiree passe minuit */
      && (x.date === A.m.aujourdHui()
        /* …commencee hier pour de bon, pas un sparring antidate a l'instant. */
        || Date.now() - (Date.parse(x.heure) || 0) < 6 * 3600000 && new Date(x.heure).getDate() === +x.date.slice(8)); }).pop();
    if (duJour) {
      var suite = h('button', { class: 'bt bt-large bt-primaire', style: 'margin-bottom:8px', text: 'Reprendre le sparring du jour' });
      suite.addEventListener('click', function () { A.vues.sparring.editer(duJour, false, function () { accueil(hote); }, true); });
      hote.appendChild(suite);
    }
    var spar = h('button', { class: 'bt bt-large', text: '+ Noter un sparring' });
    spar.addEventListener('click', function () {
      /* On RESTE dans Séance : il vient de noter un fait passé, pas de
         changer d'écran. Le toast de `nouveau` confirme, et le Journal le
         montrera quand il ira le relire. */
      A.vues.sparring.nouveau(function () { accueil(hote); });
    });
    hote.appendChild(spar);

    hote.appendChild(h('div', { class: 'sous-titre', text: 'Ton corps et ta force' }));
    var prochaine = A.m.competitionsTriees(e).aVenir.filter(function (x) { return x.date; })[0];
    if (prochaine) {
      var co = h('button', { class: 'item' }, h('div', { class: 'item-titre' }, h('h3', { text: prochaine.nom || 'Compétition' })),
        h('div', { class: 'item-resume', text: A.m.texteEcheance(prochaine) }));
      co.addEventListener('click', function () { A.vues.corps.competition(prochaine, refaireAccueil); });
      hote.appendChild(co);
    }
    var btDouleur = h('button', { class: 'bt bt-large', text: '+ Noter une douleur' });
    btDouleur.addEventListener('click', function () { A.vues.corps.douleur(null, refaireAccueil); });
    hote.appendChild(btDouleur);
    var btTest = h('button', { class: 'bt', text: 'Test de force' }), btComp = h('button', { class: 'bt', text: 'Compétitions' });
    btTest.addEventListener('click', function () { A.vues.corps.test(refaireAccueil); });
    btComp.addEventListener('click', function () { A.vues.corps.competitions(refaireAccueil); });
    hote.appendChild(h('div', { class: 'grille-2', style: 'margin-top:8px' }, btTest, btComp));
  }

  function lancer(programme) {
    var e = etat();
    var s = A.m.seanceMuscu(programme);
    e.seances.push(s);
    e.seanceEnCoursId = s.id;
    A.store.sauver(true);
    A.app.aller('seance');
  }

  /* CELLE QU'ON A CHOISI DE ROUVRIR, ET LE JOUR OU ON L'A CHOISI : la question
     ne se repose pas a chaque changement d'onglet, mais elle revient le
     lendemain. Le jour compte, parce qu'une PWA est REPRISE, pas relancee :
     cette memoire survit a la nuit.

     `seanceRetourId` : la seance laissee en plan pour en corriger une autre. On y
     revient en finissant, sinon ses charges n'iraient jamais au programme. DANS LE
     CARNET : le telephone ferme l'app quand il veut. */
  var rouverte = null;
  function reprendre(id, puis) {
    rouverte = { id: id, jour: A.m.aujourdHui() };
    if (puis) etat().seanceRetourId = puis; else delete etat().seanceRetourId;
    etat().seanceEnCoursId = id;
    A.store.sauver(true);
    A.app.aller('seance');
  }

  /* La seance a reprendre une fois celle-ci finie ou supprimee, ou null. */
  function suivante() {
    var e = etat(), id = e.seanceRetourId;
    delete e.seanceRetourId;
    return id && e.seances.some(function (x) { return x.id === id; }) ? id : null;
  }

  /* LA QUESTION SUR UNE SEANCE OUBLIEE. Un ecran et non un message : tant
     qu'on n'a pas choisi, rien ne peut s'ecrire a la mauvaise date. */
  function demander(conteneur, se) {
    refs = null; seance = null;
    A.ui.garderEcranAllume(false);
    A.ui.vider(conteneur);
    var v = A.m.volumeSeance(se);
    conteneur.appendChild(h('div', { class: 'vide', style: 'border-style:solid' },
      h('strong', { text: 'Séance du ' + A.m.jourSemaine(se.date) + ' ' + A.m.dateCourte(se.date) + ' restée ouverte' }),
      (se.programmeNom || 'Séance libre') + ', ' + v.seriesFaites + ' série(s) faite(s) sur ' + v.series + '.'));
    function bouton(texte, classe, action) {
      var b = h('button', { class: 'bt bt-large ' + classe, style: 'margin-top:8px', text: texte });
      b.addEventListener('click', action);
      conteneur.appendChild(b);
    }
    /* LA REDATER N'EST PROPOSE QUE SI ELLE EST VIDE : sinon le travail deja
       fait ce jour-la changerait de date avec elle. */
    if (!A.m.seanceIntacte(se)) {
      bouton('La terminer', 'bt-primaire', function () { conclure(se); });
    } else {
      bouton('La faire aujourd’hui', 'bt-primaire', function () {
        se.date = A.m.aujourdHui();
        se.heure = new Date().toISOString();
        reprendre(se.id, etat().seanceRetourId);
      });
    }
    bouton('La rouvrir sans changer sa date', '', function () { reprendre(se.id, etat().seanceRetourId); });
  }

  function rendre(conteneur) {
    var e = etat();
    var id = e.seanceEnCoursId;
    if (!id) { rouverte = null; accueil(conteneur); return; }
    var se = e.seances.filter(function (x) { return x.id === id; })[0];
    var choisie = rouverte && rouverte.id === id && rouverte.jour === A.m.aujourdHui();
    if (se && !choisie && A.m.seanceOubliee(se)) demander(conteneur, se);
    else monter(conteneur, id);
  }

  A.vues = A.vues || {};
  A.vues.seance = { rendre: rendre, lancer: lancer, monter: monter, reprendre: reprendre,
                    titre: function () {
                      var s = affichee();
                      return s ? s.programmeNom || 'Séance libre' : 'Séance';
                    },
                    sous: function () {
                      var s = affichee();
                      return s ? A.m.jourSemaine(s.date) + ' ' + A.m.dateCourte(s.date) : '';
                    } };

  /* CLAVIER REPLIE PAR LE RETOUR D'ANDROID : le champ garde le focus, aucun focusout ne
     part, et les onglets restaient caches. On suit donc la hauteur VISIBLE, comparee a
     la plus grande vue a cette largeur. */
  var champSaisi = null;
  if (window.visualViewport) (function () {
    var vv = window.visualViewport, large = 0, plein = 0;
    function mesurer() {
      var l = Math.round(vv.width * vv.scale), x = vv.height * vv.scale;
      if (l !== large) { large = l; plein = 0; }
      plein = Math.max(plein, x);
      return x;
    }
    mesurer();
    vv.addEventListener('resize', function () {
      var x = mesurer();
      if (!champSaisi || !champSaisi.isConnected) return;
      document.body.classList.toggle('saisie-ailleurs', x < plein - 120);
    });
  })();

  function affichee() {
    var e = etat();
    return e.seances.filter(function (x) { return x.id === e.seanceEnCoursId; })[0];
  }
})(window.App || (window.App = {}));
