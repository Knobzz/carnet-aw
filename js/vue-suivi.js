/* Suivi — l'app ne décide rien et ne propose aucun programme.
   Elle donne la matière : qui a été sollicité, quand, et ce qui a précédé une douleur. */
(function (A) {
  'use strict';
  var h = A.ui.h;

  function etat() { return A.store.etat(); }

  /* Ce que l'ecran retient entre deux rendus. La periode vit dans les
     reglages, donc elle survit a la fermeture ; la region choisie non —
     c'est un geste de lecture, pas un reglage, et la retrouver en rouvrant
     l'app donnerait un ecran filtre sans qu'on se souvienne de l'avoir
     demande. */
  var regionChoisie = null;

  function periodeDe(e) {
    return A.m.periodeSuivi(e.reglages && e.reglages.periodeSuivi);
  }

  /* Le selecteur, partage par les trois blocs qui comptent une charge.
     Un filtre par bloc laisserait l'ecran dire trois periodes a la fois. */
  function selecteurPeriode(e, refaire) {
    var active = periodeDe(e);
    var bande = h('div', { class: 'periodes', role: 'group',
                           'aria-label': 'Période du suivi' });
    A.m.PERIODES_SUIVI.forEach(function (p) {
      var bt = h('button', { type: 'button', class: 'periode-bt', text: p.nom,
                             'aria-pressed': p.id === active.id ? 'true' : 'false' });
      bt.addEventListener('click', function () {
        if (p.id === active.id) return;
        e.reglages.periodeSuivi = p.id;
        A.store.sauver(true);
        refaire();
      });
      bande.appendChild(bt);
    });
    return bande;
  }

  function section(titre, aide) {
    var f = document.createDocumentFragment();
    f.appendChild(h('div', { class: 'sous-titre', text: titre }));
    if (aide) f.appendChild(h('div', { class: 'item-resume', style: 'margin:-3px 2px 9px', text: aide }));
    return f;
  }

  /* ------------------------------------------------------------------
     1. dernière sollicitation par exercice — le cœur du raisonnement tendineux
     ------------------------------------------------------------------ */
  function blocSollicitation(e) {
    var f = document.createDocumentFragment();
    f.appendChild(section('Dernière sollicitation',
      'Rouge : aujourd’hui ou hier. Laiton : il y a 2 jours.'));

    var liste = A.m.derniereSollicitation(e);
    if (!liste.length) {
      f.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Rien encore' }),
        'Valide des séries dans une séance : elles apparaîtront ici avec leur ancienneté.'));
      return f;
    }

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps', style: 'padding:6px 12px 10px' });
    var voirTout = liste.length > 10;
    var montres = voirTout ? liste.slice(0, 10) : liste;

    function ligne(x) {
      var j = x.jours;
      var txt = j === 0 ? "aujourd’hui" : (j === 1 ? 'hier' : j + ' j');
      var n = h('div', { class: 'item-ligne', style: 'padding:7px 0;align-items:center;cursor:pointer' },
        h('b', { text: x.nom }),
        x.aw ? h('span', { class: 'jeton', text: 'AW' }) : null,
        h('span', { class: 'delai', dataset: { zone: A.m.zoneDelai(j) }, text: txt }));
      /* Un appui ouvre l'historique : l'anciennete dit quand, l'historique dit
         comment ça évolue. Les deux questions s'enchaînent naturellement. */
      n.addEventListener('click', function () { A.vues.exercice.ouvrir(x.slug, x.nom); });
      return n;
    }

    montres.forEach(function (x) { corps.appendChild(ligne(x)); });

    if (voirTout) {
      var bt = h('button', { class: 'bt bt-petit bt-fantome', style: 'margin-top:6px',
                             text: 'Voir les ' + (liste.length - 10) + ' autres' });
      bt.addEventListener('click', function () {
        liste.slice(10).forEach(function (x) { corps.insertBefore(ligne(x), bt); });
        bt.remove();
      });
      corps.appendChild(bt);
    }

    carte.appendChild(corps);
    f.appendChild(carte);
    return f;
  }

  /* ------------------------------------------------------------------
     1 bis. par STRUCTURE — la question que la liste par exercice ne sait pas traiter
     ------------------------------------------------------------------ */
  function blocStructures(e) {
    var f = document.createDocumentFragment();
    var r = A.m.derniereSollicitationStructure(e);
    var l = r.lignes;

    /* Le côté ne s'affiche QUE s'il est renseigné quelque part : tant que le
       carnet n'en porte aucun, répéter « côté non renseigné » sur chaque
       ligne serait du bruit sur toute la hauteur de l'écran. */
    var avecCote = l.some(function (s) { return s.cote !== A.m.COTE_INCONNU; });
    var sansCote = l.filter(function (s) { return s.cote === A.m.COTE_INCONNU; });

    f.appendChild(section('Par structure',
      'Quand chaque structure a été chargée en séance.'));

    if (!l.length) {
      f.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Aucune structure renseignée' }),
        'Facultatif : ouvre la fiche d’un exercice et coche ce qu’il charge. Les cinq premières '
        + 'structures sont les zones de douleur — c’est ce qui permet de relier les deux.'));
      return f;
    }

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps', style: 'padding:6px 12px 10px' });

    l.sort(function (a, b) { return a.jours - b.jours; }).forEach(function (s) {
      var j = s.jours;
      var txt = j === 0 ? "aujourd’hui" : (j === 1 ? 'hier' : j + ' j');
      var titre = h('b', { text: s.nom });
      if (avecCote) {
        titre.appendChild(h('span', { class: 'jeton jeton-cote',
          text: s.nomCote || 'deux mains ?' }));
      }
      corps.appendChild(h('div', { class: 'item-ligne', style: 'padding:7px 0;align-items:center' },
        titre,
        h('span', { style: 'font-size:.82rem', text: s.series + ' sér.' }),
        h('span', { class: 'delai', dataset: { zone: A.m.zoneDelai(j) }, text: txt })));
      if (s.exercices.length) {
        corps.appendChild(h('div', { class: 'item-resume', style: 'margin:-4px 0 4px 0;font-size:.82rem',
          text: s.exercices.join(', ') }));
      }
    });

    /* Les structures jamais chargées sont une information, pas un vide. */
    if (r.jamais.length) {
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:8px',
        text: 'Jamais chargée : ' + r.jamais.map(function (x) { return x.nom; }).join(', ') + '.' }));
    }

    /* Dire une fois, et une seule, ce qui manque pour que le croisement
       gauche/droite soit juste. Le carnet montre, il ne réclame pas. */
    if (sansCote.length) {
      var noms = {};
      sansCote.forEach(function (x) { x.exercices.forEach(function (n) { noms[n] = true; }); });
      var liste = Object.keys(noms);
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:6px',
        text: avecCote
          ? 'À deux mains, ou bras non précisé : ' + liste.join(', ') + '. '
          + 'Ces séries ne sont comptées pour aucun bras en particulier.'
          : 'Aucun exercice n’est noté bras par bras. Dans sa fiche, « Comment tu le fais » '
          + 'sépare le gauche du droit : c’est ce qui permet de relier une douleur au bras qui l’a chargée.' }));
    }

    carte.appendChild(corps);
    f.appendChild(carte);
    return f;
  }

  /* ------------------------------------------------------------------
     2. douleurs et ce qui les a précédées
     ------------------------------------------------------------------ */
  var toutesDouleurs = false;

  /* CELLES QU'ON SUIT du premier jour a la reprise. */
  function blocBlessures(e, refaire) {
    var f = document.createDocumentFragment(), l = A.m.blessuresTriees(e);
    if (!l.length) return f;
    f.appendChild(section('Tes blessures'));
    f.appendChild(h('div', { class: 'carte' }, h('div', { class: 'carte-corps' }, l.map(function (b) {
      var bt = h('button', { type: 'button', class: 'ligne-fait ligne-fait-bouton' }, h('span', { text: A.vues.corps.nomZone(b.zone, b.cote) }),
        h('b', { text: b.fin ? A.m.dateCourte(b.debut).replace(/^\d+ /, '') + ', ' + A.vues.corps.duree(A.m.joursEntre(b.debut, b.fin))
                             : 'depuis ' + A.vues.corps.duree(A.m.joursDepuis(b.debut)) }));
      bt.addEventListener('click', function () { A.vues.corps.blessure(b, refaire); });
      return bt;
    }))));
    return f;
  }

  function blocDouleurs(e, refaire) {
    var f = document.createDocumentFragment();
    f.appendChild(section('Douleurs',
      'Chaque épisode, et les 72 h qui l’ont précédé.'));
    var btNoter = h('button', { class: 'bt bt-large', style: 'margin-bottom:10px', text: '+ Noter une douleur' });
    btNoter.addEventListener('click', function () { A.vues.corps.douleur(null, refaire); });
    f.appendChild(btNoter);

    var eps = A.m.momentsDouleur(e);
    if (!eps.length) {
      f.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Aucune douleur notée' }),
        'Sur chaque séance, muscu comme sparring, ou avec le bouton ci-dessus un jour de repos.'));
      return f;
    }

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });

    (toutesDouleurs ? eps : eps.slice(0, 12)).forEach(function (ep) {
      var se = ep.seance;
      var bloc = h('div', { class: 'episode' });
      bloc.appendChild(h('div', { class: 'episode-tete' },
        h('b', { text: A.m.dateCourte(ep.date) }),
        h('span', { class: 'item-date',
                    text: !se ? 'sans séance' : se.type === 'sparring' ? 'sparring' : (se.programmeNom || 'séance libre') })));
      bloc.appendChild(h('div', { class: 'enrobe', style: 'margin:4px 0 2px' },
        ep.douleurs.map(function (d) {
          return h('span', { class: 'jeton jeton-douleur', text: A.m.texteDouleur(d) });
        })));
      if (ep.releve) {
        var r = ep.releve, dit = [A.m.nomDans(A.m.MOMENTS, r.quand)].concat((r.signes || []).map(function (s) { return A.m.nomDans(A.m.SIGNES, s); })).filter(Boolean);
        if (dit.length) bloc.appendChild(h('div', { class: 'item-resume', text: dit.join(', ') }));
        var corriger = h('button', { class: 'bt bt-petit bt-fantome', style: 'padding:0 4px', text: 'Corriger' });
        corriger.addEventListener('click', function () { A.vues.corps.douleur(r, refaire); });
        bloc.appendChild(corriger);
      }

      var avant = A.m.fenetreAvant(e, ep.date, 72, se && se.id);
      var zone = h('div', { class: 'fenetre72' });
      var bt = h('button', { class: 'bt bt-petit bt-fantome', style: 'padding:0 4px',
                             text: avant.length
                               ? 'Voir les 72 h précédentes (' + avant.length + ')'
                               : 'Rien dans les 72 h précédentes' });
      if (avant.length) {
        bt.addEventListener('click', function () {
          if (zone.firstChild) { A.ui.vider(zone); bt.textContent = 'Voir les 72 h précédentes (' + avant.length + ')'; return; }
          bt.textContent = 'Masquer';
          var ul = h('ul');
          avant.forEach(function (s) {
            var quoi;
            if (s.type === 'sparring') {
              quoi = 'Sparring' + (A.m.roundsDuSparring(s) ? ' · ' + A.m.roundsDuSparring(s) + ' rounds' : '')
                   + (s.style ? ' · ' + A.m.nomStyle(s.style) : '')
                   + (A.m.coteDuSparring(s) ? ' · ' + A.m.nomCote(A.m.coteDuSparring(s)) : '');
            } else {
              /* Le côté de chaque exercice est dit ici : c'est la question
                 que pose un épisode de douleur — « est-ce CE bras qui a
                 travaillé ? ». Sans cette marque, la liste répond à côté. */
              var noms = (s.exercices || []).filter(function (x) {
                return (x.series || []).some(function (y) { return y.faite; });
              }).map(function (x) {
                return x.nom + (x.aw ? ' (AW)' : '')
                     + (x.cote ? ' ' + A.m.courtCote(x.cote) : '');
              });
              quoi = noms.length ? noms.join(', ') : 'séance sans série validée';
            }
            var j = A.m.joursEntre(s.date, ep.date);
            ul.appendChild(h('li', {},
              h('b', { text: (j === 0 ? 'le jour même' : 'J−' + j) + ' : ' }),
              quoi));
          });
          zone.appendChild(ul);
        });
      } else bt.disabled = true;

      bloc.appendChild(bt);
      bloc.appendChild(zone);
      corps.appendChild(bloc);
    });
    /* Une douleur sans seance ne se corrige que d'ici. */
    if (!toutesDouleurs && eps.length > 12) {
      var btTout = h('button', { class: 'bt bt-petit bt-fantome', text: 'Voir les ' + (eps.length - 12) + ' plus anciennes' });
      btTout.addEventListener('click', function () { toutesDouleurs = true; refaire(); });
      corps.appendChild(btTout);
    }

    carte.appendChild(corps);
    f.appendChild(carte);
    return f;
  }

  /* ------------------------------------------------------------------
     2 bis. la PENTE de chaque zone — ce qu'un oui/non ne peut pas montrer
     ------------------------------------------------------------------ */
  function blocPentes(e) {
    var zones = A.m.zonesRencontrees(e);
    var f = document.createDocumentFragment();
    if (!zones.length) return f;

    f.appendChild(section('Évolution par zone',
      'Un relevé par barre, du plus ancien au plus récent.'));

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });

    zones.forEach(function (z) {
      var tous = A.m.suiviZone(e, z, 0), cotes = [];
      tous.forEach(function (p) { var c = A.m.coteValide(p.cote); if (cotes.indexOf(c) < 0) cotes.push(c); });
      /* DEUX BRAS FONT DEUX PENTES : melanges, le droit qui guerit et le gauche qui
         empire se lisaient « stable ». */
      cotes.forEach(function (cote) {
      var l = tous.filter(function (p) { return A.m.coteValide(p.cote) === cote; }), pts = l.slice(-16);
      var connues = pts.filter(function (p) { return p.intensite != null; });

      var pente = h('div', { class: 'pente' });
      pts.forEach(function (p) {
        var i = p.intensite;
        var niveau = i == null ? 'inconnu' : (i < 4 ? 'bas' : (i < 7 ? 'moyen' : 'haut'));
        var hauteur = i == null ? 10 : Math.max(2, i / 10 * 34);
        pente.appendChild(h('i', { dataset: { niveau: niveau },
                                   style: 'height:' + hauteur + 'px',
                                   title: A.m.dateCourte(p.date) + (i == null ? ' — intensité non précisée' : ' — ' + i + '/10') }));
      });

      var resume;
      if (connues.length >= 2) {
        var d = connues[connues.length - 1].intensite - connues[0].intensite;
        resume = d > 0 ? 'en hausse de ' + d : (d < 0 ? 'en baisse de ' + (-d) : 'stable');
        resume += ' sur ' + connues.length + ' relevés';
      } else if (connues.length === 1) {
        resume = 'un seul relevé chiffré : ' + connues[0].intensite + '/10';
      } else {
        resume = 'aucune intensité renseignée — seule la présence est connue';
      }

      corps.appendChild(h('div', { style: 'margin-bottom:14px' },
        h('div', { class: 'item-ligne', style: 'align-items:baseline' },
          h('b', { text: A.m.nomZone(z) + (cotes.length > 1 ? (cote ? ' ' + A.m.courtCote(cote) : ', bras non noté') : '') }),
          h('span', { style: 'font-size:.82rem', text: l.length + ' fois' })),
        pente,
        h('div', { class: 'item-resume', style: 'margin-top:4px', text: resume })));
      });
    });

    carte.appendChild(corps);
    f.appendChild(carte);
    return f;
  }

  /* ------------------------------------------------------------------
     3. volume AW vs muscu générale
     ------------------------------------------------------------------ */
  function blocVolume(e) {
    var f = document.createDocumentFragment();
    f.appendChild(section('Volume par semaine',
      'Tonnage des exercices chiffrés. AW à part.'));

    var sem = A.m.volumeParSemaine(e, 8);
    if (!sem.length) {
      f.appendChild(h('div', { class: 'vide' }, h('strong', { text: 'Pas encore de volume' }),
        'Les exercices en kilos alimentent ce graphe. Grippers et élastiques comptent en séries, pas ici.'));
      return f;
    }

    /* L'ECHELLE TIENT COMPTE DES TROIS PILES, sinon la barre la plus
       longue deborderait de sa piste des qu'une semaine porte beaucoup de
       poids du corps. */
    var max = sem.reduce(function (m, s) {
      return Math.max(m, s.aw + s.general + (s.poidsCorps || 0));
    }, 0) || 1;
    var avecPdc = sem.some(function (s) { return (s.poidsCorps || 0) > 0; });
    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });
    var barres = h('div', { class: 'barres barres-serrees' });

    sem.forEach(function (s) {
      var pdc = s.poidsCorps || 0;
      var piste = h('div', { class: 'barre-piste' },
        h('i', { class: 'aw', style: 'width:' + (s.aw / max * 100) + '%' }),
        h('i', { class: 'gen', style: 'width:' + (s.general / max * 100) + '%' }));
      /* LA TROISIEME PILE — et elle n'apparait QUE s'il y en a.

         Le poids du corps etait compte « a part » depuis le 29/10 et ne se
         voyait nulle part dans ce graphe : `volumeParSemaine` n'envoyait
         pas la pesee a `volumeSeance`. Il se voit maintenant, SANS entrer
         dans le total : c'est ce que la decision de MB demande, et c'est
         pour ca que le chiffre de droite reste celui des kilos souleves. */
      if (pdc > 0) {
        piste.appendChild(h('i', { class: 'pdc', style: 'width:' + (pdc / max * 100) + '%' }));
      }
      var d = A.m.dateCourte(s.semaine).replace(/ \d{4}$/, '');
      var val = h('span', { class: 'barre-val' },
        h('span', { text: A.m.fmt(Math.round(s.aw + s.general)) }));
      /* LE POIDS DU CORPS SE LIT A COTE DU TOTAL, precede d'un « + » qui
         dit qu'il s'ajoute A LA LECTURE sans s'ajouter au compte. */
      if (pdc > 0) {
        val.appendChild(h('span', { class: 'val-pdc',
                                    text: ' +' + A.m.fmt(Math.round(pdc)) }));
      }
      barres.appendChild(h('div', { class: 'barre' },
        h('span', { class: 'tab-num', text: d }),
        piste, val));
    });

    corps.appendChild(barres);
    var legende = h('div', { class: 'legende' },
      h('span', {}, h('i', { style: 'background:var(--laiton)' }), 'AW'),
      h('span', {}, h('i', { style: 'background:var(--bleu)' }), 'Muscu générale'));
    if (avecPdc) {
      legende.appendChild(h('span', {}, h('i', { class: 'pdc' }), 'Poids du corps'));
    }
    corps.appendChild(legende);
    if (avecPdc) {
      /* CE QUE LE CHIFFRE DE DROITE COMPTE, ET CE QU'IL NE COMPTE PAS.
         Sans cette ligne, « 200 +1 440 » se lit comme une soustraction
         inexpliquee : le total paraitrait faux. */
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:8px',
        text: 'Le chiffre de droite est le tonnage soulevé. Le « + » à côté est '
            + 'le poids du corps de la semaine, compté à part : il se voit, il '
            + 'ne s’additionne pas. Il a besoin d’une pesée pour exister.' }));
    }

    /* Le temps sous tension ne se met PAS dans les mêmes barres : des kilos et
       des secondes ne se comparent pas, et les empiler fabriquerait une courbe
       qui ne veut rien dire. Il se lit à côté, semaine par semaine, et
       seulement s'il y en a. */
    var avecTst = sem.filter(function (s) { return s.tempsSousTension > 0; });
    if (avecTst.length) {
      corps.appendChild(h('div', { class: 'sous-titre', style: 'margin:14px 0 6px',
                                   text: 'Temps sous tension' }));
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin:-3px 0 7px',
        text: 'Les séries tenues, isométries comprises. Des secondes ne s’additionnent pas à des kilos : elles se lisent à part.' }));
      var maxT = avecTst.reduce(function (m, s) { return Math.max(m, s.tempsSousTension); }, 0) || 1;
      var barresT = h('div', { class: 'barres barres-serrees' });
      sem.forEach(function (s) {
        if (!s.tempsSousTension) return;
        barresT.appendChild(h('div', { class: 'barre' },
          h('span', { class: 'tab-num', text: A.m.dateCourte(s.semaine).replace(/ \d{4}$/, '') }),
          h('div', { class: 'barre-piste' },
            h('i', { class: 'gen', style: 'width:' + (s.tempsSousTension / maxT * 100) + '%' })),
          h('span', { class: 'barre-val', text: A.m.texteDuree(s.tempsSousTension) })));
      });
      corps.appendChild(barresT);
    }
    carte.appendChild(corps);
    f.appendChild(carte);
    return f;
  }

  /* ------------------------------------------------------------------
     4. mouvements — ce qu'un programme néglige
     ------------------------------------------------------------------ */
  /* `blocForces` A ETE SUPPRIME le 2026-10-28 — pas neutralise, pas laisse
     en place « au cas ou ». MB : « tu peux egalement enlever Mouvements je
     pense ? Ce dernier est proche de Ton Style nan ? »

     IL L'ETAIT, ET SES SIX CHIFFRES N'ONT PAS DISPARU : ils sont passes
     sous leur style dans `blocStyleEntrainement`, ou ils disent en plus a
     QUEL style ils appartiennent. Un bloc de moins, aucun chiffre de
     moins — c'est la seule facon d'alleger qui ne coute rien. */

  /* ------------------------------------------------------------------
     la carte des muscles : les planches de Gray, cliquables

     Il y avait ici un schéma de bandes dessiné à la main. Il a été RETIRÉ :
     il ne ressemblait pas à un bras, et ça a été dit deux fois. Le remplacer
     par des contours calculés l'avait rendu moins laid, pas plus juste.

     Ce sont maintenant les gravures de Gray (1918, domaine public), avec des
     polygones transparents posés PAR-DESSUS — teintés selon la charge et
     cliquables. On garde donc ce qu'une image matricielle ne sait pas faire,
     se teinter muscle par muscle, sans renoncer à l'anatomie réelle.

     Aucune planche ne montre le membre entier : c'est un atlas, pas une
     affiche. Cinq faces, donc, choisies par une rangée de puces, et un
     muscle peut figurer sur plusieurs.

     Il y a eu une tentative de polygones cliquables posés dessus, teintés
     selon la charge. Elle a été abandonnée : les traits de Gray ne sont pas
     fermés, les hachures font fuir un remplissage, et la direction des
     fibres sépare les groupes et non les muscles voisins, qui sont
     parallèles. Un découpage approximatif posé sur une gravure exacte gêne
     plus qu'il ne renseigne.

     Reste donc la gravure seule, qu'on feuillette par faces, et les
     chiffres dans les barres. Le détail d'un muscle s'ouvre par son nom.
     ------------------------------------------------------------------ */

  function blocMuscles(e, periode, refaire) {
    var f = document.createDocumentFragment();
    var jours = A.m.joursDeLaFenetre(periode.semaines);
    var c = A.m.chargeParMuscle(e, jours);

    /* Une region choisie sur le buste ne garde que SES muscles. On nomme le
       filtre et on donne le moyen de l'enlever : un ecran filtre sans le
       dire se lit comme un ecran vide. */
    var region = regionChoisie
      ? A.m.REGIONS_MUSCLE.filter(function (r) { return r.id === regionChoisie; })[0]
      : null;
    f.appendChild(section('Muscles — ' + (region ? region.nom : periode.nom),
      region
        ? 'Filtré. Touche la région de nouveau pour tout revoir.'
        : 'Ce qui travaille, et combien.'));

    if (region) {
      var retirer = h('button', { type: 'button', class: 'bt bt-petit',
                                  style: 'margin:0 0 10px',
                                  text: '← tous les muscles' });
      retirer.addEventListener('click', function () {
        regionChoisie = null;
        refaire();
      });
      f.appendChild(retirer);
    }
    function retenu(m) { return !regionChoisie || m.groupe === regionChoisie; }

    if (!c.total) {
      /* DEUX CAUSES, DEUX MESSAGES, comme Regions. */
      if (A.m.chargeParMuscle(e, A.m.joursDeLaFenetre(26)).total) {
        f.appendChild(h('div', { class: 'vide' }, h('strong', { text: 'Rien sur ' + periode.nom }),
          'Tes muscles sont renseignés, mais aucune série ne tombe dans cette période. Choisis-en une plus longue.'));
        return f;
      }
      f.appendChild(h('div', { class: 'vide' }, h('strong', { text: 'Aucun muscle renseigné' }),
        'Ouvre la fiche d’un exercice : coche ses mouvements, puis demande la proposition. '
      + 'Elle remplit les muscles d’après l’anatomie, et tu corriges.'));
      return f;
    }

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });

    /* --- les muscles sollicités, qu'on fait défiler au doigt ---
       Il y a eu ici un schéma dessiné à la main, puis des polygones
       cliquables posés sur les gravures : les deux ont échoué à suivre les
       contours réels. Le problème est résolu autrement — chaque muscle a
       SON illustration, le membre entier avec lui seul en rouge, et la
       forme y est juste par construction.

       On les fait défiler d'un glissement du doigt, dans l'ordre des barres
       — du plus sollicité au moins. Appuyer sans glisser ouvre l'image en
       grand. Les deux gestes sur la même zone, donc : il faut distinguer le
       glissement de l'appui, et c'est la distance parcourue qui tranche. */
    var maxM = A.m.MUSCLES.reduce(function (m, x) {
      return Math.max(m, c.parMuscle[x.id] || 0);
    }, 0) || 1;

    /* Sans region choisie, on ne montre que ce qui a travaille : c'est la
       question « qu'est-ce qui tire ». Avec une region, on montre TOUS ses
       muscles, charges ou non — parce que la planche d'un muscle jamais
       travaille n'a AUCUN autre chemin dans l'app. Trente-six planches
       livrees, et seules celles qu'on avait deja entrainees etaient
       visibles : un cul-de-sac que le filtre par region a rendu visible. */
    var classes = A.m.MUSCLES.slice().sort(function (a, b) {
      return (c.parMuscle[b.id] || 0) - (c.parMuscle[a.id] || 0);
    }).filter(function (m) {
      return retenu(m) && (regionChoisie || (c.parMuscle[m.id] || 0) > 0);
    });

    var chargesIci = classes.filter(function (m) { return (c.parMuscle[m.id] || 0) > 0; });
    if (regionChoisie && !chargesIci.length) {
      corps.appendChild(h('div', { class: 'item-resume',
        text: 'Aucun muscle de cette région n’a travaillé sur ' + periode.nom
            + '. Leurs planches restent consultables ci-dessous.' }));
    }
    if (classes.length) {
      var rang = 0;
      var vignette = h('img', { class: 'planche-fond' });
      var titre = h('div', { class: 'item-resume', style: 'margin-top:2px' });
      var compteur = h('div', { class: 'planche-rang', 'aria-hidden': 'true' });
      var cadre = h('button', { type: 'button', class: 'planche-carte planche-bouton' },
        vignette, compteur);

      function montrer(i) {
        /* On boucle : arrivé au dernier, le geste suivant revient au
           premier. Un cul-de-sac au bout d'une liste qu'on feuillette au
           doigt donne l'impression que le geste ne marche plus. */
        rang = ((i % classes.length) + classes.length) % classes.length;
        var m = classes[rang];
        var n = c.parMuscle[m.id] || 0;
        vignette.setAttribute('src', A.m.imageDuMuscle(m.id));
        vignette.setAttribute('alt', m.nom + ', teinté en rouge sur le membre supérieur');
        cadre.setAttribute('aria-label', m.nom + ', ' + n + ' séries — voir en grand');
        compteur.textContent = (rang + 1) + ' / ' + classes.length;
        A.ui.vider(titre);
        titre.appendChild(h('b', { text: m.nom }));
        titre.appendChild(h('span', { text: ' — ' + n + ' série' + (n > 1 ? 's' : '')
                                          + ' · ' + m.quoi + '.' }));
      }

      /* Un glissement, ce n'est pas un appui : on mesure la distance. Sous
         le seuil, c'est un appui et l'image s'ouvre ; au-dessus, c'est un
         geste de défilement et l'appui ne doit PAS partir. */
      var SEUIL = 36;
      var departX = null, departY = null, aGlisse = false;
      cadre.addEventListener('pointerdown', function (ev) {
        departX = ev.clientX; departY = ev.clientY; aGlisse = false;
      });
      cadre.addEventListener('pointerup', function (ev) {
        if (departX == null) return;
        var dx = ev.clientX - departX, dy = ev.clientY - departY;
        departX = null;
        /* Horizontal ET franc : un doigt qui part en diagonale fait
           défiler la page, pas la liste. */
        if (Math.abs(dx) > SEUIL && Math.abs(dx) > Math.abs(dy)) {
          aGlisse = true;
          montrer(rang + (dx < 0 ? 1 : -1));
        }
      });
      cadre.addEventListener('click', function (ev) {
        if (aGlisse) { aGlisse = false; ev.preventDefault(); return; }
        A.panneau.voirPlanche(classes[rang].id);
      });
      /* Au clavier, les flèches font la même chose : le glissement ne doit
         pas être le SEUL chemin. */
      cadre.addEventListener('keydown', function (ev) {
        if (ev.key === 'ArrowRight') { ev.preventDefault(); montrer(rang + 1); }
        else if (ev.key === 'ArrowLeft') { ev.preventDefault(); montrer(rang - 1); }
      });

      montrer(0);
      corps.appendChild(cadre);
      corps.appendChild(titre);
      corps.appendChild(h('div', { class: 'item-resume',
        text: classes.length > 1
          ? 'Glisse du doigt sur l’image pour passer d’un muscle à l’autre, '
          + 'du plus sollicité au moins. Appuie pour la voir en grand.'
          : 'Appuie sur l’image pour la voir en grand.' }));
    }

    /* --- les chiffres, muscle par muscle, GROUPES ET REPLIES ---

       MB, 29/10 : « il faudra les classer par groupes, et que les groupes
       soient reduits de base. Le plus sollicite apparait en premier. »
       41 muscles sur 8 regions : a plat, la liste ne se lit plus.

       L'ORDRE PAR SOLLICITATION TIENT AUX DEUX ETAGES — entre les groupes
       (par la somme de leurs series) et a l'interieur de chacun. C'est la
       troisieme exigence, et la plus facile a perdre en groupant. */
    var barres = h('div', { class: 'barres-muscles', style: 'margin-top:12px' });

    var classes2 = A.m.MUSCLES.slice().sort(function (a, b) {
      return (c.parMuscle[b.id] || 0) - (c.parMuscle[a.id] || 0);
    }).filter(function (m) {
      if (!retenu(m)) return false;
      return !!(c.parMuscle[m.id] || 0) || !!regionChoisie;
    });

    /* On range SANS retrier : `classes2` est deja dans l'ordre de
       sollicitation, donc chaque groupe le recoit dans cet ordre-la. */
    var parGroupe = {}, ordreGroupes = [];
    classes2.forEach(function (m) {
      var g = m.groupe || 'autre';
      if (!parGroupe[g]) { parGroupe[g] = { muscles: [], total: 0 }; ordreGroupes.push(g); }
      parGroupe[g].muscles.push(m);
      parGroupe[g].total += (c.parMuscle[m.id] || 0);
    });
    ordreGroupes.sort(function (a, b) { return parGroupe[b].total - parGroupe[a].total; });

    function nomDuGroupe(id) {
      var r = A.m.REGIONS_MUSCLE.filter(function (x) { return x.id === id; })[0];
      return r ? r.nom : 'Autres';
    }

    ordreGroupes.forEach(function (gid) {
      var g = parGroupe[gid];
      var compte = h('span', { class: 'equip-compte', text: String(g.muscles.length) });
      var chevron = h('span', { class: 'equip-chevron', 'aria-hidden': 'true', text: '\u25be' });
      /* CE QUE L'ENTETE DIT SANS QU'ON L'OUVRE : combien de muscles, et
         combien de series. Un groupe replie dont on ne sait rien oblige a
         tout ouvrir pour chercher — ce qui annule le repli. */
      var entete = h('button', { type: 'button', class: 'equip-cat muscle-groupe-entete',
                                 'aria-expanded': 'false' },
        /* LE CHEVRON RESTE LE DERNIER ENFANT. `.equip-cat` est un flex
           dont le `b` porte `flex: 1` : tout ce qui suit est pousse au
           bord droit, dans l'ordre du DOM. Un chevron qui n'est plus au
           bord cesse d'etre le repere du repli. */
        h('b', { text: nomDuGroupe(gid) }),
        h('span', { class: 'muscle-groupe-total',
                    text: g.total ? g.total + ' s\u00e9r.' : 'jamais' }),
        compte, chevron);

      /* LA GRILLE DESCEND D'UN CRAN, et c'est voulu : `.barres-serrees`
         aligne les pistes de SES enfants. Une grille par groupe aligne
         donc les muscles d'un meme groupe entre eux — ce qui est ce qu'on
         compare. Le banc d'interface mesurait cet alignement sur la liste
         a plat ; il le mesure maintenant dans un groupe ouvert. */
      var corpsG = h('div', { class: 'barres barres-serrees muscle-groupe-corps' });
      g.muscles.forEach(function (m) {
        var n = c.parMuscle[m.id] || 0;
        /* Le libellé est un BOUTON : il ouvre la planche en grand, avec le
           nom latin, ce que le muscle fait et ce qu'il mobilise. C'est le
           seul chemin vers le détail depuis que les zones cliquables ont
           été retirées, et il est plus sûr : il ne suppose aucun contour. */
        var lib = h('button', { type: 'button', class: 'barre-nom',
                                text: m.court || m.nom, title: m.nom });
        lib.addEventListener('click', function () { A.panneau.voirPlanche(m.id); });
        corpsG.appendChild(h('div', { class: 'barre' + (n ? '' : ' barre-vide') },
          lib,
          h('div', { class: 'barre-piste' },
            h('i', { class: 'aw', style: 'width:' + (n ? n / maxM * 100 : 0) + '%' })),
          h('span', { class: 'barre-val', text: n ? n + ' s\u00e9r.' : 'jamais' })));
      });

      /* REPLIES DE BASE — sauf quand une region est filtree.

         MB demande « reduits de base », et c'est pour la liste entiere.
         Mais filtrer sur une region pour tomber sur un groupe ferme
         demanderait deux gestes pour une chose qu'on vient de designer —
         et l'ecran se lirait comme vide, le defaut que ce bloc signale
         deja une ligne plus haut. */
      corpsG.hidden = !regionChoisie;
      if (regionChoisie) entete.setAttribute('aria-expanded', 'true');
      entete.addEventListener('click', function () {
        var o = entete.getAttribute('aria-expanded') === 'true';
        entete.setAttribute('aria-expanded', o ? 'false' : 'true');
        corpsG.hidden = o;
      });
      barres.appendChild(h('div', { class: 'carte muscle-groupe' }, entete, corpsG));
    });

    /* UNE LIGNE DIT CE QU'ON NE VOIT PAS, parce que tout est replie : sans
       elle, un ecran de six entetes fermees ne dit pas qu'il porte 41
       muscles. */
    if (ordreGroupes.length) {
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:10px',
        text: classes2.length + ' muscle(s) dans ' + ordreGroupes.length
            + ' groupe(s), du plus sollicit\u00e9 au moins. Touche un groupe pour '
            + 'l\u2019ouvrir.' }));
    }
    corps.appendChild(barres);

    /* L'insertion commune se compte, et se dit en une ligne. Elle est utile
       pour relier la carte à une douleur de coude — pas pour en faire le
       sujet de l'écran. */
    var ep = A.m.chargeEpicondyle(e, jours);
    if (ep.medial || ep.lateral) {
      var dits = [];
      if (ep.medial) dits.push(ep.medial + ' sur l’insertion médiale');
      if (ep.lateral) dits.push(ep.lateral + ' sur la latérale');
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:10px',
        text: 'Séries : ' + dits.join(', ') + '.' }));
    }
    if (c.sansMuscle) {
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:6px',
        text: c.sansMuscle + ' série(s) sur des exercices sans muscle renseigné : '
            + 'elles ne sont nulle part sur cette carte.' }));
    }

    carte.appendChild(corps);
    f.appendChild(carte);

    /* --- ce qui est mobilisé, par articulation ---
       Un compte par muscle dit « lequel travaille » ; celui-ci dit « qu'est-ce
       que je fais travailler », qui est la question d'un programme. Un zéro y
       est une information : un poignet jamais sollicité se voit. */
    var arts = A.m.chargeParArticulation(e, jours);
    if (arts.some(function (x) { return x.series > 0; })) {
      var maxA = arts.reduce(function (m, x) { return Math.max(m, x.series); }, 0) || 1;
      corps.appendChild(h('div', { class: 'sous-titre', style: 'margin:16px 0 4px',
                                   text: 'Ce que tu mobilises, récup comprise' }));
      var barresA = h('div', { class: 'barres barres-art barres-serrees' });
      arts.forEach(function (x) {
        barresA.appendChild(h('div', { class: 'barre' },
          h('span', { text: x.nom }),
          h('div', { class: 'barre-piste' },
            h('i', { class: 'aw', style: 'width:' + (x.series / maxA * 100) + '%' })),
          h('span', { class: 'barre-val',
                      text: x.series + ' sér.' })));
      });
      corps.appendChild(barresA);
    }

    /* --- le croisement mouvements × muscles ---
       Un exercice porte souvent PLUSIEURS gestes : on pronate et on curle
       dans le meme mouvement. Ses muscles comptent alors pour chacun de ses
       gestes, et c'est juste — ils ont travaille. Ce qui ne l'etait pas,
       c'est le titre : « ce qu'il fait travailler » se lit comme une
       affirmation sur le MOUVEMENT, alors que le compte porte sur TES
       EXERCICES. Le carnet connait les deux, et il tient la reponse
       anatomique a cote (musclesProposes) : on marque donc les muscles que
       le mouvement lui-meme ne produit PAS, au lieu de les fondre. */
    var croise = A.m.musclesParMouvement(e, jours).filter(function (x) { return x.series > 0; });
    if (croise.length) {
      f.appendChild(section('Par mouvement, muscle par muscle',
        'Une étoile : muscle venu d’un autre geste du même exercice.'));
      var c2 = h('div', { class: 'carte' });
      var corps2 = h('div', { class: 'carte-corps', style: 'padding:8px 12px 10px' });
      var aUneEtoile = false;
      croise.forEach(function (x) {
        var ids = Object.keys(x.parMuscle).sort(function (a, b) {
          return x.parMuscle[b] - x.parMuscle[a];
        });
        /* Ce que le mouvement produit VRAIMENT, lu dans le modele et non
           deduit de l'exercice. */
        var duGeste = (A.m.musclesProposes([x.force], null, '', null) || {}).muscles || [];
        corps2.appendChild(h('div', { class: 'item-ligne', style: 'padding:6px 0' },
          h('b', { text: x.nom }),
          h('span', { text: x.series + ' sér.' })));
        corps2.appendChild(h('div', { class: 'item-resume', style: 'margin:-4px 0 4px;font-size:.82rem',
          text: ids.length
            ? ids.map(function (id) {
                var etoile = duGeste.indexOf(id) < 0;
                if (etoile) aUneEtoile = true;
                return A.m.nomMuscle(id) + ' ' + x.parMuscle[id] + (etoile ? ' *' : '');
              }).join(', ')
            : 'aucun muscle renseigné sur les exercices de ce mouvement' }));
      });
      if (aUneEtoile) {
        corps2.appendChild(h('div', { class: 'item-resume',
          style: 'margin-top:6px;font-size:.82rem',
          text: '* ce muscle ne vient pas de ce mouvement : il est sur un exercice '
              + 'qui porte aussi un autre geste.' }));
      }
      c2.appendChild(corps2);
      f.appendChild(c2);
    }

    return f;
  }

  /* ------------------------------------------------------------------
     la règle des 24 h — la seule question que le carnet pose

     Ce qui renseigne n'est pas la douleur pendant l'effort, mais si elle est
     revenue à son niveau de base le lendemain. L'app montre l'écart ; elle
     ne conseille rien, et elle ne demande rien quand il n'y a rien à
     demander.
     ------------------------------------------------------------------ */
  function blocVingtQuatre(e, surReponse) {
    var f = document.createDocumentFragment();
    var q = A.m.questions24h(e);
    var auj = A.m.aujourdHui();

    /* Ce à quoi on a déjà répondu aujourd'hui : on montre l'écart, qui est
       l'information, et pas seulement le chiffre du jour. */
    var repondus = A.m.relevesTries(e).filter(function (r) {
      return r.date === auj && A.m.repondAuLendemain(r) && (!r.libre || veilleDe(r));
    });
    /* UN OU DEUX JOURS, comme la question. Sans borne, un coude a 5 aujourd'hui
       se comparait a un 2 de septembre : « n'est pas revenue a la base ». */
    function veilleDe(r) {
      var l = A.m.suiviZone(e, r.zone, 0, r.cote).filter(function (p) { return p.date < auj && A.m.joursEntre(p.date, auj) <= 2; });
      /* Bras pas note hier, precise ce matin : c'est la meme douleur. */
      if (!l.length && r.cote) l = A.m.suiviZone(e, r.zone, 0).filter(function (p) {
        return !A.m.coteValide(p.cote) && p.date < auj && A.m.joursEntre(p.date, auj) <= 2;
      });
      return l[l.length - 1] || null;
    }

    if (!q.length && !repondus.length) return f;

    f.appendChild(section('Et aujourd’hui ?',
      'Ce qui renseigne : où elle en est le lendemain.'));

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });

    function libelle(zone, cote) {
      return A.m.nomZone(zone) + (cote ? ' ' + A.m.courtCote(cote) : '');
    }

    q.forEach(function (x) {
      var quand = x.jours === 1 ? 'hier' : 'il y a ' + x.jours + ' j';
      /* Le nom de la zone a son propre rang : en ligne avec un bouton de
         taille fixe, « Coude médial D » se réduisait à « Coude m… ». */
      var ligne = h('div', { class: 'h24-ligne' },
        h('div', { class: 'h24-quoi' },
          h('b', { text: libelle(x.zone, x.cote) }),
          h('span', { text: x.intensite == null ? quand + ' · non chiffrée'
                                                : x.intensite + '/10 ' + quand })));
      var bt = h('button', { class: 'bt bt-petit', text: 'Répondre' });
      bt.addEventListener('click', function () {
        /* La feuille redemande le côté : si c'est en fait l'autre bras, le
           relevé doit aller là où il le dit, pas là où la question le
           supposait. La question d'origine, elle, reste sans réponse. */
        A.ui.choisirIntensite(libelle(x.zone, x.cote), null, function (v, c) {
          A.m.poserReleve(A.store.etat(), auj, x.zone, c, v);
          A.store.sauver(true);
          surReponse();
        }, x.cote, true);
      });
      ligne.appendChild(bt);
      corps.appendChild(ligne);
    });

    repondus.forEach(function (r) {
      /* La veille, telle qu'elle était : on la relit dans le suivi de la zone,
         qui mélange déjà séances et relevés. */
      var veille = veilleDe(r);
      var ec = A.m.ecart24h(veille && veille.intensite, r.intensite);

      var dit;
      if (ec.sens === 'baisse') dit = 'redescend (' + ec.delta + ')';
      else if (ec.sens === 'hausse') dit = 'n’est pas revenue à la base (+' + ec.delta + ')';
      else if (ec.sens === 'stable') dit = 'au même niveau';
      else dit = 'rien à comparer';

      var quoi = h('div', { class: 'h24-quoi' },
        h('b', { text: libelle(r.zone, r.cote) }),
        h('span', { text: (veille && veille.intensite != null ? veille.intensite + ' → ' : '')
                        + (r.intensite == null ? 'non chiffrée' : r.intensite + '/10') }));
      if (!r.libre) {
        var btC = h('button', { class: 'bt bt-petit bt-fantome', style: 'padding:0 4px', text: 'Corriger' });
        btC.addEventListener('click', function () {
          A.ui.choisirIntensite(libelle(r.zone, r.cote), r.intensite, function (v, c) {
            A.m.supprimerReleve(A.store.etat(), r.id);
            /* LE MEME ID : une fusion ne doit pas ramener la reponse fausse. */
            if (v !== 'retirer') A.m.poserReleve(A.store.etat(), r.date, r.zone, c, v).id = r.id;
            A.store.sauver(true);
            surReponse();
          }, r.cote);
        });
        quoi.appendChild(btC);
      }
      corps.appendChild(h('div', { class: 'h24-ligne' }, quoi,
        h('span', { class: 'delai', dataset: { zone: ec.sens === 'hausse' ? 'chaud'
                                             : (ec.sens === 'baisse' ? 'froid' : 'tiede') },
                    text: dit })));
    });

    corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:8px',
      text: 'Le carnet ne décide pas : il montre l’écart. Une douleur qui n’est pas '
          + 'revenue à sa base le lendemain est une information, pas une consigne.' }));

    carte.appendChild(corps);
    f.appendChild(carte);
    return f;
  }

  /* ------------------------------------------------------------------
     la récupération : une régularité, pas une charge
     ------------------------------------------------------------------ */
  function blocRecup(e) {
    var f = document.createDocumentFragment();
    var jours = A.m.seancesRecupTriees(e).filter(function (s) { return A.m.recupFaite(s); });
    /* IL RENDAIT UN FRAGMENT VIDE, et c'etait tenable tant qu'il etait un
       bloc parmi dix : il disparaissait, personne ne le cherchait. Depuis
       les sous-onglets il EST l'onglet — et un onglet blanc se lit « c'est
       casse », pas « tu n'as rien coche ». */
    if (!jours.length) {
      f.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Aucune journée de récupération' }),
        'Depuis l’onglet Récup, définis ta routine et coche ce que tu as '
      + 'fait : la régularité des sept derniers jours apparaîtra ici.'));
      return f;
    }

    f.appendChild(section('Récupération — régularité',
      'Ce qui compte est de l’avoir fait.'));

    /* Sept jours, et rien d'autre. La colonne des 28 jours a ete retiree
       le 2026-10-23 : depuis que la periode se choisit, elle disait une
       fenetre de plus, figee, que personne n'avait demandee. Les sept
       jours, eux, gardent leur sens propre — c'est la semaine d'une routine
       quotidienne, et la bande en dessous montre ou est le trou. */
    var s7 = A.m.statsRecup(e, 7);
    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });

    corps.appendChild(h('dl', { class: 'totaux' },
      h('div', {}, h('dt', { text: '7 derniers jours' }),
        h('dd', { class: 'chiffre', text: s7.joursFaits + ' / 7' })),
      h('div', { class: 'aw' }, h('dt', { text: 'd’affilée' }),
        h('dd', { class: 'chiffre', text: String(s7.serie) }))));

    /* Les sept derniers jours, un carré par jour : on voit le trou tout de
       suite, ce qu'un pourcentage ne montre pas. */
    var bande = h('div', { class: 'recup-semaine' });
    for (var i = 6; i >= 0; i--) {
      var d = new Date();
      d.setDate(d.getDate() - i);
      var z = function (x) { return (x < 10 ? '0' : '') + x; };
      var iso = d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
      var fait = jours.some(function (s) { return s.date === iso; });
      bande.appendChild(h('span', { class: 'recup-jour' + (fait ? ' fait' : ''),
        title: A.m.dateCourte(iso) + (fait ? ' — fait' : ' — rien'),
        text: ['D', 'L', 'M', 'M', 'J', 'V', 'S'][d.getDay()] }));
    }
    corps.appendChild(bande);

    if (!s7.aujourdHuiFait) {
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:8px',
        text: 'Rien de coché aujourd’hui.' }));
    }

    /* La régularité dit si le geste tient ; elle ne dit PAS s'il progresse.
       Une rééducation qui ne monte jamais en charge ne soigne rien. On compte
       en reps et en secondes : l'élastique n'a pas de charge chiffrée. */
    var sem = A.m.volumeRecupParSemaine(e, 8);
    var avecVolume = sem.filter(function (x) { return x.reps > 0 || x.tempsSousTension > 0; });
    if (avecVolume.length >= 2) {
      corps.appendChild(h('div', { class: 'sous-titre', style: 'margin:16px 0 4px',
                                   text: 'Charge par semaine' }));
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin:-3px 0 7px',
        text: 'Répétitions tenues, semaine par semaine. C’est ce qui dit si tu montes '
            + 'en charge ou si tu fais du surplace.' }));
      var maxR = sem.reduce(function (m, x) { return Math.max(m, x.reps); }, 0) || 1;
      var barres = h('div', { class: 'barres barres-serrees' });
      sem.forEach(function (x) {
        if (!x.reps && !x.tempsSousTension) return;
        var val = A.m.fmt(x.reps) + ' reps'
                + (x.tempsSousTension ? ' · ' + A.m.texteDuree(x.tempsSousTension) : '');
        barres.appendChild(h('div', { class: 'barre' },
          h('span', { class: 'tab-num', text: A.m.dateCourte(x.semaine).replace(/ \d{4}$/, '') }),
          h('div', { class: 'barre-piste' },
            h('i', { class: 'gen', style: 'width:' + (x.reps / maxR * 100) + '%' })),
          h('span', { class: 'barre-val', text: val })));
      });
      corps.appendChild(barres);
    } else if (jours.length) {
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:8px',
        text: 'La charge par semaine apparaîtra après deux semaines cochées : '
            + 'une seule ne fait pas une pente.' }));
    }

    carte.appendChild(corps);
    f.appendChild(carte);
    return f;
  }

  /* ------------------------------------------------------------------
     Ce qu'on travaille, par region du corps

     Deux silhouettes, parce que quatre des sept regions ne se montrent que
     d'un seul cote : le biceps et le triceps sont LE MEME segment vu de
     face et de dos. Une silhouette unique devrait en cacher un des deux.

     Le contour est dessine UNE fois et sert de DECOUPE a toutes les
     regions : chaque region n'est qu'un polygone grossier que le contour
     taille au bord reel du corps. Les seules limites que ce dessin AFFIRME
     sont les coupes internes, et chacune a son repere anatomique —
     insertion du deltoide, pli du coude, pli du poignet.

     Le buste s'arrete aux hanches : aucun des muscles du carnet n'est dans
     les jambes, elles ne portaient rien.

     Deux schemas ont echoue ici avant : un dessin a la main, puis des
     polygones poses sur les gravures. Les deux cherchaient les contours de
     chaque MUSCLE sur une gravure exacte, et l'oeil voyait la vraie limite
     juste a cote de la fausse. Ici ce sont SEPT regions sur un schema
     autonome, qui n'annonce aucune exactitude anatomique de detail.

     Le total, le tableau et les semaines sortent TOUS de chargeParSemaine.
     Deux sources, meme proches, finissent par se contredire : une fenetre
     en jours et une fenetre en semaines ISO ne couvrent deja pas les memes
     jours, et l'ecart est invisible a l'oeil.
     ------------------------------------------------------------------ */
  var NSVG = 'http://www.w3.org/2000/svg';

  function nsvg(nom, attrs, enfants) {
    var e = document.createElementNS(NSVG, nom);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    (enfants || []).forEach(function (x) { e.appendChild(x); });
    return e;
  }

  /* Un corps au canon classique : 7,5 tetes de haut, bras a 0,44 de la
     hauteur. Mesure, pas estime — la premiere version faisait 9,7 tetes
     avec des bras de 5,8, et elle ne ressemblait a personne.

     Face et dos sont SYMETRIQUES : on n'ecrit que la moitie droite et le
     miroir est calcule. Ecrire les deux a la main, c'est se garantir une
     asymetrie qu'on ne verra pas. */
  var DEMI_CORPS = [
    [53.6, 4, 56.6, 8.5, 56.6, 14], [56.6, 19, 55.4, 22.3, 53.6, 24],
    [53.6, 26, 53.6, 27, 53.6, 28.5], [58.5, 29.5, 64.5, 30.5, 69, 32.5],
    [72.5, 34, 74.5, 37, 75.5, 41], [77, 46, 78.5, 51, 79.5, 56],
    [80.5, 59, 81, 61, 81.2, 63], [82, 67, 83, 71, 83.5, 75],
    [84, 77.5, 84.2, 79, 84.2, 80.5], [84.5, 84, 84, 88, 83, 90.5],
    [82, 92.5, 80, 93, 78.8, 91.5], [78, 90, 77.6, 87, 77.5, 84],
    [77.4, 82, 77.3, 81, 77.2, 80], [76.6, 76, 75.6, 72, 74.8, 68],
    [74.2, 65, 73.8, 63, 73.6, 61], [72.6, 56, 70.5, 50, 68.5, 45],
    [67.8, 43.5, 66.8, 42.5, 65.8, 42], [65.2, 48, 64.2, 55, 63.5, 61],
    [63, 64, 62.5, 67, 62.2, 70], [62.5, 74, 63.5, 78, 64.5, 82],
    [64.8, 86, 64.8, 90, 64.8, 96], [60, 96, 55, 96, 50, 96]
  ];
  var CONTOUR = (function () {
    var d = 'M 50 4', m = function (x) { return 100 - x; };
    DEMI_CORPS.forEach(function (x) { d += ' C ' + x.join(' '); });
    /* Le retour : segments a l'envers, points de controle echanges, x en
       miroir. Le dernier point retombe EXACTEMENT sur le depart, donc le Z
       est de longueur nulle et aucun trait ne traverse le corps. */
    for (var i = DEMI_CORPS.length - 1; i >= 0; i--) {
      var x = DEMI_CORPS[i];
      var p = i === 0 ? [50, 4] : [DEMI_CORPS[i - 1][4], DEMI_CORPS[i - 1][5]];
      d += ' C ' + m(x[2]) + ' ' + x[3] + ' ' + m(x[0]) + ' ' + x[1]
         + ' ' + m(p[0]) + ' ' + p[1];
    }
    return d + ' Z';
  })();

  function miroirChemin(d) {
    return d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, function (_, x, y) {
      return (100 - parseFloat(x)) + ' ' + y;
    });
  }

  /* Chaque region est dessinee LA OU SONT SES MUSCLES, et nulle part
     ailleurs. Ce qu'aucun muscle du carnet ne couvre — ventre, bas du dos,
     cou, hanches — reste de la peau neutre. Peindre tout le tronc pour une
     region qui ne tient que le grand pectoral affirmait un travail
     abdominal qui n'a pas eu lieu, et qu'aucun muscle du catalogue ne peut
     representer. */
  var FORMES_REGION = {
    /* Le deltoide : un capuchon arrondi de la clavicule a son insertion au
       tiers superieur du bras. Sa limite interne est le sillon
       delto-pectoral, un vrai repere visible sur un corps. */
    epauleFace:
      'M 58.6 30.2 C 64 30.4 68.6 32.6 72 36.2 C 75 39.4 76.9 43.8 78 48.6' +
      ' C 78.6 51 79 53 79.2 54.8 C 76 54.6 72.2 53 69.4 50.6' +
      ' C 67.4 48.8 66.2 46.6 65.8 44.4 C 64.8 39.4 62 33.2 58.6 30.2 Z',
    /* De dos : le meme capuchon plus l'omoplate, ou s'inserent le grand
       rond et le subscapulaire. */
    epauleDos:
      'M 57.4 29.8 C 63.4 30 68.4 32.4 72 36 C 75 39.2 76.9 43.8 78 48.6' +
      ' C 78.6 51 79 53 79.2 54.8 C 76 54.6 72.2 53 69.4 50.6' +
      ' C 67.6 49 66.4 47 65.9 45 C 63.2 47.4 60.2 49 57.2 49.8' +
      ' C 56.8 44 56.9 34.8 57.4 29.8 Z',
    /* Le grand pectoral : un eventail du sternum vers l'humerus, dont le
       bord inferieur s'arrete a hauteur des cotes. */
    pectoral:
      'M 50.6 32 C 54 31.4 57.4 31.4 59.8 32.4 C 62.4 33.8 64.2 36.6 64.9 39.8' +
      ' C 65.3 42 65 44.2 64 45.8 C 60.6 48.4 55.6 49.8 51 49.8' +
      ' C 50.4 49.8 50.2 49.2 50.2 48.2 C 50.2 42.4 50.3 36 50.6 32 Z',
    /* Le grand dorsal : etroit a l'aisselle, large en bas le long du
       rachis. Le bas du dos sous lui reste neutre. */
    dorsal:
      'M 65.8 45.4 C 64.8 49.4 63.8 54 63 58.6 C 62.4 63 61.9 67.2 61.5 70.6' +
      ' C 58.2 72.2 54.2 73 50.4 73 C 50.4 68 50.4 62 50.4 57.4' +
      ' C 53.6 56.4 56.8 54 59.4 51 C 61.6 48.4 64 46 65.8 45.4 Z',
    /* Le bras : la masse occupe TOUTE la largeur du segment entre
       l'insertion du deltoide et le pli du coude. En faire une bande collee
       au bord externe laissait l'interieur du bras neutre, ce qui disait
       qu'il ne travaille pas. */
    bras:
      'M 66.6 45.8 C 69.8 48.8 73.6 51.4 77.4 53.6' +
      ' C 78.8 56.8 79.9 60 80.7 62.8 C 78.4 63.8 75.6 64.2 73 63.8' +
      ' C 72 58.6 69.8 51.6 66.6 45.8 Z',
    /* L'avant-bras : pleine largeur, renfle pres du coude et effile vers le
       poignet, ou il ne reste que des tendons. */
    avb:
      'M 72.6 64.6 C 75.4 65 78.4 64.8 80.9 64' +
      ' C 82.1 68.2 83.3 72.8 84.1 76.8 C 84.5 78.6 84.7 79.9 84.7 80.9' +
      ' C 82.1 81.7 79.1 82 76.9 81.8' +
      ' C 76.3 77.4 75.1 72 73.9 68.2 C 73.5 66.7 73 65.5 72.6 64.6 Z',
    main:
      'M 76.7 82.7 C 79.3 83 82.3 82.7 84.7 82.1' +
      ' C 84.9 85.7 84.4 89.1 83.3 91 C 82 93 79.8 93.5 78.5 91.8' +
      ' C 77.5 90.3 76.9 87.1 76.7 84.3 Z'
  };


  /* Sur quelle vue chaque region se montre. Une region du catalogue absente
     d'ici n'aurait AUCUNE forme sur le buste : sa charge disparaitrait en
     silence. Le banc verifie la correspondance dans les deux sens. */
  var VUE_REGION = {
    epaule: 'deux', main: 'deux',
    torse_av: 'face', bras_av: 'face', avant_bras_av: 'face',
    torse_ar: 'dos',  bras_ar: 'dos',  avant_bras_ar: 'dos'
  };

  function formesDeLaVue(vue) {
    var face = vue === 'face', l = [];
    function paire(id, d) { l.push([id, d]); l.push([id, miroirChemin(d)]); }
    paire('epaule', face ? FORMES_REGION.epauleFace : FORMES_REGION.epauleDos);
    paire(face ? 'torse_av' : 'torse_ar',
          face ? FORMES_REGION.pectoral : FORMES_REGION.dorsal);
    paire(face ? 'bras_av' : 'bras_ar', FORMES_REGION.bras);
    paire(face ? 'avant_bras_av' : 'avant_bras_ar', FORMES_REGION.avb);
    paire('main', FORMES_REGION.main);
    return l;
  }

  /* Du jaune au rouge fonce en cinq paliers, et le GRIS pour ce qui n'a
     JAMAIS servi — c'est une troisieme chose, pas un palier tres pale.

     L'echelle etait bleu -> rouge jusqu'au 2026-10-23, et son palier median
     etait un gris clair : en theme clair il tombait a 43 du gris du
     « jamais », sous le seuil de ~40 ou deux teintes se confondent. Une
     region moyennement chargee se lisait comme une region jamais touchee.
     La rampe chaude est mesuree : 132 au minimum du gris, 50 au minimum
     entre deux paliers voisins.

     Son point faible connu : le rouge fonce ne contraste qu'a 1,77 avec le
     fond sombre. C'est tenable parce que la couleur ne porte JAMAIS
     l'information seule — la forme est cerclee d'un trait, elle porte son
     total au survol, le chiffre est dans le tableau juste en dessous, et
     toucher une region allume sa ligne. */
  var PALIERS_REGION = ['#704b22', '#93602f', '#c9742f', '#f0703a', '#ff4238'];
  function teinteRegion(valeur, maxi) {
    if (!valeur) return null;
    return PALIERS_REGION[Math.min(4, Math.floor(valeur / maxi * 5))];
  }

  function blocRegions(e, periode, refaire) {
    var f = document.createDocumentFragment();
    var parSem = A.m.chargeParSemaine(e, 'region', periode.semaines);
    if (!parSem) return f;

    var totaux = {}, maxi = 0;
    parSem.cles.forEach(function (c) { totaux[c.id] = 0; });
    parSem.semaines.forEach(function (sem) {
      parSem.cles.forEach(function (c) { totaux[c.id] += sem.par[c.id] || 0; });
    });
    parSem.cles.forEach(function (c) { maxi = Math.max(maxi, totaux[c.id]); });

    f.appendChild(section('Régions — ' + periode.nom,
      'Brun : le moins. Rouge vif : le plus. Gris : jamais servi. '
    + 'Touche une région pour filtrer les muscles.'));

    if (!maxi) {
      /* DEUX causes, deux messages. Dire « renseigne tes muscles » a
         quelqu'un dont les muscles SONT renseignes, parce que sa fenetre
         est trop courte, c'est l'envoyer corriger ce qui va bien. On
         regarde donc plus loin que la periode avant d'accuser. */
      var large = A.m.chargeParSemaine(e, 'region', 26);
      var ailleurs = 0;
      if (large) {
        large.semaines.forEach(function (sem) {
          large.cles.forEach(function (c) {
            ailleurs = Math.max(ailleurs, sem.par[c.id] || 0);
          });
        });
      }
      f.appendChild(ailleurs
        ? h('div', { class: 'vide' },
            h('strong', { text: 'Rien sur ' + periode.nom }),
            'Tes régions sont renseignées, mais aucune série ne tombe dans '
          + 'cette période. Choisis-en une plus longue.')
        : h('div', { class: 'vide' },
            h('strong', { text: 'Aucune région renseignée' }),
            'Une région se remplit dès qu’un exercice porte des muscles. '
          + 'Ouvre la fiche d’un exercice pour les renseigner.'));
      return f;
    }

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });

    /* ---- les deux silhouettes ---- */
    var dessin = nsvg('svg', {
      viewBox: '8 0 176 100', class: 'corps-regions', role: 'img',
      'aria-label': 'Charge par région du corps, de face et de dos'
    });
    var defs = nsvg('defs');
    dessin.appendChild(defs);

    ['face', 'dos'].forEach(function (vue, i) {
      var g = nsvg('g', { transform: 'translate(' + (i * 92) + ',0)' });
      var cle = 'decoupe-corps-' + vue;
      defs.appendChild(nsvg('clipPath', { id: cle }, [nsvg('path', { d: CONTOUR })]));
      g.appendChild(nsvg('path', { d: CONTOUR, class: 'peau-corps' }));

      var dedans = nsvg('g', { 'clip-path': 'url(#' + cle + ')' });
      formesDeLaVue(vue).forEach(function (fo) {
        var id = fo[0];
        var c = teinteRegion(totaux[id], maxi);
        var cle2 = parSem.cles.filter(function (x) { return x.id === id; })[0];
        var nom = cle2 ? cle2.nom : id;
        var p = nsvg('path', {
          d: fo[1], fill: c, 'data-region': id,
          class: 'zone-region' + (c ? '' : ' zone-muette')
        });
        var t = nsvg('title');
        var dedansElle = A.m.musclesDeLaRegion(id);
        t.textContent = nom + ' — ' + (totaux[id]
          ? totaux[id] + ' série' + (totaux[id] > 1 ? 's' : '')
          : 'jamais travaillée')
          + (dedansElle.length > 1 ? ' · ' + dedansElle.join(', ') : '');
        p.appendChild(t);
        dedans.appendChild(p);
      });
      g.appendChild(dedans);
      g.appendChild(nsvg('path', { d: CONTOUR, class: 'bord-corps' }));

      /* Les ZONES DE PRISE, par-dessus et hors decoupe : la meme forme avec
         un trait epais transparent. Le dessin reste exact — la main fait
         vraiment 12 px de large a 320 px — et le doigt vise quand meme une
         cible de plus de 24. Grossir le dessin pour atteindre la cible
         aurait menti sur l'anatomie. */
      formesDeLaVue(vue).forEach(function (fo) {
        g.appendChild(nsvg('path', { d: fo[1], class: 'prise-region',
                                     'data-region': fo[0] }));
      });
      g.appendChild(nsvg('path', { class: 'detail-corps', d: vue === 'face'
        ? 'M 43 31 Q 50 34 57 31 M 50 35 L 50 56 M 44 60 Q 50 63 56 60 M 44 68 Q 50 71 56 68'
        : 'M 50 30 L 50 82' }));
      dessin.appendChild(g);
    });
    corps.appendChild(dessin);
    corps.appendChild(h('div', { class: 'vues-corps' },
      h('span', { text: 'de face' }), h('span', { text: 'de dos' })));
    corps.appendChild(h('div', { class: 'echelle-ligne' },
      h('span', { text: 'le moins' }),
      h('span', { class: 'echelle-barre', 'aria-hidden': 'true' }),
      h('span', { text: 'le plus' })));

    /* ---- le tableau, du plus charge au moins ---- */
    var compare = A.m.comparerDeuxPeriodes(e, 'region', periode.semaines) || [];
    var triees = parSem.cles.slice().sort(function (a, b) {
      return totaux[b.id] - totaux[a.id];
    });
    var table = h('table', { class: 'table-regions' });
    table.appendChild(h('tr', {},
      h('th', { text: 'région' }),
      h('th', { class: 'col-n', text: periode.nom }),
      h('th', { class: 'col-n', text: 'écart' })));

    triees.forEach(function (c) {
      var total = totaux[c.id];
      var cmp = compare.filter(function (x) { return x.id === c.id; })[0] || {};
      var ec = cmp.ecart;
      var ou = VUE_REGION[c.id] === 'face' ? 'de face'
             : (VUE_REGION[c.id] === 'dos' ? 'de dos' : 'les deux vues');
      /* Un ecart NUL veut dire « jamais travaillee », pas « stable ». Un
         « = 0 » a cet endroit se lirait comme une stagnation. */
      var txt = ec == null ? 'jamais'
              : (ec > 0 ? '▲ +' + ec : (ec < 0 ? '▼ ' + ec : '= 0'));
      var classe = ec == null ? 'ecart-nul'
                 : (ec > 0 ? 'ecart-haut' : (ec < 0 ? 'ecart-bas' : ''));
      table.appendChild(h('tr', {
          'data-region': c.id, tabindex: '0', role: 'button',
          'aria-label': c.nom + ', ' + (total || 'aucune') + ' séries, ' + ou
        },
        h('td', {},
          h('span', { class: 'carre-region', 'aria-hidden': 'true',
            style: 'background:' + (teinteRegion(total, maxi) || 'var(--trait-fort)') }),
          h('span', { text: c.nom }),
          h('span', { class: 'ou-vue', text: ou })),
        h('td', { class: 'col-n', text: total ? String(total) : '—' }),
        h('td', { class: 'col-n ' + classe, text: txt })));
    });
    corps.appendChild(table);

    /* ---- semaine apres semaine ---- */
    if (periode.semaines < 4) {
      corps.appendChild(h('div', { class: 'item-resume', style: 'margin-top:12px',
        text: 'Sur ' + periode.nom + ', il n’y a pas de semaine après semaine à '
            + 'montrer : une ou deux barres mimeraient une tendance au lieu de '
            + 'la dire. Choisis 1 mois ou plus.' }));
      carte.appendChild(corps);
      f.appendChild(carte);
      brancherVedette(corps, refaire);
      return f;
    }

    corps.appendChild(h('div', { class: 'sous-titre', style: 'margin:16px 0 2px',
                                 text: 'Semaine après semaine' }));
    corps.appendChild(h('div', { class: 'item-resume', style: 'margin:0 0 8px',
      text: 'Une semaine sans séance reste visible, à zéro : la faire disparaître '
          + 'compresserait le temps.' }));
    triees.forEach(function (c) {
      if (!totaux[c.id]) return;
      var vals = parSem.semaines.map(function (x) { return x.par[c.id] || 0; });
      var hmax = Math.max.apply(null, vals) || 1;
      var piste = h('div', { class: 'piste-semaine' });
      vals.forEach(function (v, i) {
        piste.appendChild(h('i', {
          class: v ? '' : 'semaine-vide',
          style: 'height:' + (v ? Math.max(4, Math.round(v / hmax * 26)) : 3) + 'px',
          title: parSem.semaines[i].semaine + ' — ' + v + ' série' + (v > 1 ? 's' : '')
        }));
      });
      corps.appendChild(h('div', { class: 'bloc-piste' },
        h('div', { class: 'item-resume', style: 'margin:0 0 2px', text: c.nom }),
        piste));
    });
    corps.appendChild(h('div', { class: 'bornes-semaines' },
      h('span', { text: 'il y a ' + periode.semaines + ' sem.' }),
      h('span', { text: 'cette semaine' })));

    carte.appendChild(corps);
    f.appendChild(carte);
    brancherVedette(corps, refaire);
    return f;
  }

  /* Toucher une region la met en vedette ET filtre le bloc Muscles sur ses
     muscles. Sans le lien dans les deux sens, deux regions de teinte proche
     ne se distinguent pas — c'est exactement le cas du biceps et du triceps,
     qui sont le meme bras vu des deux cotes. */
  function brancherVedette(corps, refaire) {
    [].forEach.call(corps.querySelectorAll('[data-region]'), function (x) {
      if (regionChoisie && x.getAttribute('data-region') === regionChoisie) {
        x.classList.add('vedette');
      }
    });
    function basculer(ev) {
      var cible = ev.target.closest ? ev.target.closest('[data-region]') : null;
      if (!cible) return false;
      var id = cible.getAttribute('data-region');
      regionChoisie = (id === regionChoisie) ? null : id;
      refaire();
      return true;
    }
    corps.addEventListener('click', basculer);
    corps.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      if (basculer(ev)) ev.preventDefault();
    });
  }

  /* ------------------------------------------------------------------
     CE QUE LE CARNET REMARQUE

     MB, 28/10 : « faire des recommandations d’exercices ou bien des axes
     d’améliorations », puis « je veux de la donnée scientifique et des
     sources précises, soit d’entités ou d’armwrestler pro ».

     CHAQUE REMARQUE PORTE SA SOURCE, ou elle n’existe pas. Et il n’y en a
     que DEUX, parce que deux sources seulement le permettent :

       — la fédération de Toronto sur les extenseurs du poignet, avec une
         conséquence nommée : « an imbalance that leads to elbow pain » ;
       — l’étude de Catanzaro sur le hook et l’épicondyle médial.

     CE QUI N’Y EST PAS, ET POURQUOI. Aucun seuil de volume : la règle des
     10 % par semaine est « widely used as guidance, but its evidence is
     controversial », et RIEN ne porte sur l’avant-bras. Aucune injonction
     à équilibrer les styles : personne de vérifiable ne la recommande, et
     Larratt la combat — « peak performance demands abandoning equilibrium
     entirely ». Le carnet montre l’écart des styles ailleurs ; il ne dit
     jamais de le combler.
     ------------------------------------------------------------------ */
  function blocRemarques(e, periode) {
    var l = A.m.remarques(e, A.m.joursDeLaFenetre(periode.semaines));
    var f = document.createDocumentFragment();

    f.appendChild(section('Ce que le carnet remarque'
      + (l.length ? ' (' + l.length + ')' : ''),
      'Touche une remarque pour voir qui le dit. Le carnet ne prescrit rien.'));

    /* CE QUI EST SURVEILLÉ ET TROUVÉ PROPRE, DIT DANS LES DEUX CAS.

       MB, 28/10 : « Je n'ai pas également les lacunes et ce que je pourrai
       combler. » La phrase existait — mais sous `if (!l.length)`, donc
       seulement quand la liste était ENTIÈREMENT vide. MB a « Ton
       accent » : il ne l'a jamais lue. Mesure dans le bac à sable, avant
       correction : 4 remarques affichées, zéro mention des faits regardés.

       ET LE NOMBRE SE COMPTE. Elle écrivait « Cinq faits » en dur — la
       faute des « DIX-SEPT », payée deux fois. Il vient maintenant de
       `REMARQUES_SURVEILLEES`, qui est aussi ce que `remarques()` suit. */
    function listeSurveillee(ids) {
      return A.m.REMARQUES_SURVEILLEES
        .filter(function (x) { return ids.indexOf(x.id) < 0; })
        .map(function (x) { return x.quoi; });
    }
    function motNombre(n) {
      return ['aucun', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six',
              'sept', 'huit', 'neuf', 'dix'][n] || String(n);
    }

    if (!l.length) {
      var tous = listeSurveillee([]);
      f.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Rien à signaler sur cette période' }),
        motNombre(tous.length).charAt(0).toUpperCase() + motNombre(tous.length).slice(1)
      + ' fait' + (tous.length > 1 ? 's sont' : ' est') + ' surveillé'
      + (tous.length > 1 ? 's' : '') + ' : ' + tous.join(', ') + '.'));
      return f;
    }

    /* QUEL GENRE DE REMARQUE, dit en un mot. « Lacune » et « ton accent »
       ne se lisent pas pareil, et les confondre ferait passer un raccourci
       pour un reproche. */
    var GENRES = { lacune: 'Lacune', positive: 'Ton accent', choix: 'Ta demande' };

    l.forEach(function (r) {
      var carte = h('div', { class: 'carte remarque remarque-' + (r.genre || 'lacune') });

      /* L'EN-TETE PORTE LE FAIT, pas seulement le titre : replié, il faut
         pouvoir lire ce qui est constaté sans ouvrir. C'est la leçon de la
         récup — une ligne repliée qui ne dit rien oblige à tout ouvrir. */
      var chevron = h('span', { class: 'equip-chevron', 'aria-hidden': 'true', text: '▾' });
      var tete = h('button', { type: 'button', class: 'remarque-tete',
                               'aria-expanded': 'false' },
        h('span', { class: 'remarque-chevron' }, chevron),
        h('span', { class: 'remarque-tete-texte' },
          h('span', { class: 'remarque-genre', text: GENRES[r.genre] || GENRES.lacune }),
          h('span', { class: 'remarque-titre', text: r.titre }),
          h('span', { class: 'remarque-fait', text: r.texte }),
          /* ---- LA RÉPONSE NE SE REPLIE PAS, LA SCIENCE SI ----

             MB, 28/10 : « je vois que ça m'indique "Ton accent" c'est le
             toproll, mais je n'ai pas d'exo en lien avec le toproll de
             conseillés ». Les exercices existaient — mesure :
             `exercicesPourStyle('toproll', 4)` rend Rising, Pronation,
             Toproll à la poulie, Curl Zottman. Ils étaient dans le corps
             REPLIÉ, pendant que l'en-tête promettait « Voici ce que ton
             dictionnaire propose ». La promesse visible, la réponse
             cachée.

             Ils montent donc ici. Ce qui reste replié est la citation et
             sa source : c'est ça qu'on consulte parfois, pas la liste
             qu'on est venu chercher. */
          (r.exercices || []).length
            ? h('span', { class: 'remarque-exos-tete' },
                h('b', { text: 'Dans ton dictionnaire : ' }),
                r.exercices.join(' · '))
            : null));

      var corps = h('div', { class: 'carte-corps remarque-corps', hidden: true });

      /* CE QUI LE DIT — ou, pour la remarque de complémentarité, le fait
         qu'elle ne cite personne. Elle ne se déguisera pas en science. */
      if (r.dit) {
        corps.appendChild(h('blockquote', { class: 'remarque-dit', text: '« ' + r.dit + ' »' }));
      }
      if (r.source) {
        corps.appendChild(h('div', { class: 'remarque-qui' },
          h('a', { href: r.source.lien, target: '_blank', rel: 'noopener',
                   text: r.source.qui })));
      }
      if (r.demande) {
        corps.appendChild(h('div', { class: 'remarque-demande' },
          h('b', { text: 'Sans source. ' }), r.demande));
      }
      if (r.contre) {
        corps.appendChild(h('blockquote', { class: 'remarque-dit remarque-contre' },
          h('b', { text: 'Ce qui la contredit : ' }), '« ' + r.contre.dit + ' »'));
        corps.appendChild(h('div', { class: 'remarque-qui' },
          h('a', { href: r.contre.source.lien, target: '_blank', rel: 'noopener',
                   text: r.contre.source.qui })));
      }

      /* Les exercices ne sont plus ici : ils sont dans l'en-tête, visibles
         sans ouvrir. Les répéter ferait lire deux fois la même liste. */

      tete.addEventListener('click', function () {
        var ouvert = tete.getAttribute('aria-expanded') === 'true';
        tete.setAttribute('aria-expanded', ouvert ? 'false' : 'true');
        corps.hidden = ouvert;
      });

      carte.appendChild(tete);
      carte.appendChild(corps);
      f.appendChild(carte);
    });

    /* « REGARDÉ, RIEN À DIRE » EST PARTIE LE 28/10 — MB : « je ne comprends
       pas […] à quoi ça correspond ? Est-ce nécessaire ? »

       ELLE ÉTAIT ILLISIBLE PAR CONSTRUCTION : elle réutilisait les phrases
       de `REMARQUES_SURVEILLEES[].quoi`, qui sont écrites comme des
       CONDITIONS — « des fléchisseurs chargés sans AUCUN extenseur du
       poignet ». Juste dans l'état vide, à CONTRESENS derrière « rien à
       dire » : on y lit un constat là où la ligne dit l'inverse.

       ET ELLE N'ÉTAIT PAS NÉCESSAIRE. Je l'avais ajoutée pour « je n'ai pas
       également les lacunes et ce que je pourrai combler », mais cette
       demande avait déjà ses deux réponses : l'état vide, qui nomme les
       faits surveillés quand il n'y a rien du tout, et les exercices montés
       dans l'en-tête des cartes. Celle-ci était mon ajout EN PLUS.

       `listeSurveillee` reste : l'état vide s'en sert, et ses phrases y
       sont à leur place. */
    return f;
  }

  /* ------------------------------------------------------------------
     LE STYLE QUE LES EXERCICES RÉVÈLENT

     MB, 28/10 : « j’aimerai que le suivi montre quelle technique il
     privilégie dans son entraînement, laquelle il fait le moins ».

     Les mouvements sont DÉDUITS du nom quand la case est vide (choix de MB
     le 28/10), et la table style → mouvements vient du glossaire de la
     fédération de Toronto, déjà citée par le catalogue pour le hook.

     LE PRESS S’AFFICHE DEPUIS LE 28/10, et même à zéro. MB : « relis selon
     la source » — Toronto nomme la BACK pressure pour le hook, donc la side
     pressure n’appartient plus qu’au press, qui devient lisible.

     ET ZÉRO N’EST PLUS UN MENSONGE : ce commentaire disait « Press 0 série
     se lirait tu ne presses jamais, alors que la vérité est le carnet ne
     sait pas le voir ». C’était juste de la première table. Maintenant zéro
     veut dire « tu n’as aucune série de side pressure », ce qui est vrai,
     et la barre se grise comme les autres zéros.

     LES DEUX BRANCHES DE L’ÉCRAN NE TIRENT PLUS — celle du mouvement
     partagé et celle des styles aveugles. Elles restent : elles gardent le
     jour où la table changerait, et un contrôle du banc dit qu’elles sont
     vides aujourd’hui.
     ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------
     TON RÉGIME — ce qui est TENU contre ce qui est MU

     Le régime se LIT des colonnes : des secondes sans reps, c'est une
     tenue. C'est un effet, mesuré sur ce que MB a saisi — jamais une case
     qu'il aurait cochée et qui pourrait démentir ses propres séries.
     ------------------------------------------------------------------ */
  function blocRegime(e, periode) {
    var r = A.m.repartitionRegime(e, A.m.joursDeLaFenetre(periode.semaines));
    var f = document.createDocumentFragment();

    f.appendChild(section('Ton régime — ' + periode.nom,
      'Lu sur tes séries : des secondes sans reps, c’est une tenue.'));

    if (!r.total) {
      f.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Aucune série sur cette période' }),
        'Le régime se lit sur des séries validées en musculation.'));
      return f;
    }

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });
    var barres = h('div', { class: 'barres' });
    var max = Math.max(r.dynamique.series, r.tenue.series) || 1;

    /* DEUX UNITÉS, ET ON NE LES ADDITIONNE PAS. Des reps et des secondes ne
       se comparent pas : la barre compte les SÉRIES, qui sont la seule
       chose commune, et le détail dit l'unité propre à chaque régime. */
    [['Dynamique', r.dynamique.series, r.dynamique.reps + ' reps'],
     ['Tenue', r.tenue.series, A.m.texteDuree(r.tenue.secondes)]
    ].forEach(function (x) {
      barres.appendChild(h('div', { class: 'barre' + (x[1] ? '' : ' barre-vide') },
        h('span', { text: x[0] }),
        h('div', { class: 'barre-piste' },
          h('i', { class: 'gen', style: 'width:' + (x[1] / max * 100) + '%' })),
        h('span', { class: 'barre-val', text: x[1] + ' sér.' })));
    });

    corps.appendChild(barres);
    carte.appendChild(corps);
    f.appendChild(carte);

    f.appendChild(h('div', { class: 'item-resume', style: 'margin:6px 2px 0' },
      h('b', { text: 'Dynamique : ' }),
      r.dynamique.series + ' série' + (r.dynamique.series > 1 ? 's' : '')
      + ' · ' + r.dynamique.reps + ' reps'));
    f.appendChild(h('div', { class: 'item-resume', style: 'margin:2px 2px 0' },
      h('b', { text: 'Tenue : ' }),
      r.tenue.series + ' série' + (r.tenue.series > 1 ? 's' : '')
      + ' · ' + A.m.texteDuree(r.tenue.secondes) + ' sous tension'));

    /* QUELS exercices : « 3 séries tenues » appelle aussitôt « lesquelles ». */
    if (r.tenue.exercices.length) {
      f.appendChild(h('div', { class: 'item-resume', style: 'margin:6px 2px 0' },
        h('b', { text: 'Tenu : ' }), r.tenue.exercices.join(' · ')));
    }

    /* L'ÉTAT VIDE QUI COMPTE, et il sera fréquent : il distingue « tu n'en
       fais pas » de « le carnet ne sait pas les voir ». Sans lui, une
       colonne oubliée se lirait comme une absence d'entraînement. */
    if (!r.tenue.series) {
      f.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Aucune tenue sur cette période' }),
        'Le carnet lit une tenue sur des séries en SECONDES sans reps. Un '
      + 'exercice tenu qui porte encore la colonne Reps est compté '
      + 'dynamique : change ses colonnes dans sa fiche, et il basculera. '
      + '« Cup hold » et « Dead hang » arrivent déjà en secondes.'));
    }

    /* CE QUE LE CARNET NE DIRA PAS, et il le dit. */
    f.appendChild(h('div', { class: 'dit-a-part' },
      h('b', { text: 'Aucune recommandation ici. ' }),
      'Une revue systématique de 2025 ne trouve pas l’isométrique supérieur '
    + 'à l’excentrique sur la tendinopathie du coude, et les données sur le '
    + 'membre supérieur sont minces. Le carnet montre ta répartition ; il ne '
    + 'la juge pas.'));

    return f;
  }

  function blocStyleEntrainement(e, periode) {
    var jours = A.m.joursDeLaFenetre(periode.semaines);
    var r = A.m.repartitionStyles(e, jours);
    var lis = A.m.stylesLisibles();
    var f = document.createDocumentFragment();

    f.appendChild(section('Ton style — ' + periode.nom,
      'Déduit de tes exercices. Tes mouvements cochés à la main gagnent.'));

    if (!r.total) {
      f.appendChild(h('div', { class: 'vide' }, h('strong', { text: 'Aucun style lisible' }),
        'Aucun exercice validé sur cette période ne nomme un mouvement de '
      + 'bras de fer. « Toproll à la poulie », « Wrist curl », « Supination » '
      + 'en portent un ; « Curl marteau », non.'));
      return f;
    }

    var max = 1;
    lis.lisibles.forEach(function (x) {
      max = Math.max(max, r.parStyle[x.style.id]);
    });
    Object.keys(r.partage).forEach(function (k) { max = Math.max(max, r.partage[k]); });

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });
    var barres = h('div', { class: 'barres' });

    lis.lisibles.forEach(function (x) {
      var n = r.parStyle[x.style.id];
      barres.appendChild(h('div', { class: 'barre' + (n ? '' : ' barre-vide') },
        h('span', { text: x.style.nom }),
        h('div', { class: 'barre-piste' },
          h('i', { class: 'gen', style: 'width:' + (n / max * 100) + '%' })),
        h('span', { class: 'barre-val', text: n + ' sér.' })));
    });


    corps.appendChild(barres);
    carte.appendChild(corps);
    f.appendChild(carte);

    /* LE DETAIL PAR MOUVEMENT, SOUS SON STYLE. Il remplace le bloc
       « Mouvements », retire le 28/10 : les six chiffres sont tous la, mais
       chacun sous le style auquel il appartient. On lit d'un coup l'ecart
       ENTRE les styles et l'ecart DANS un style. */
    lis.lisibles.forEach(function (x) {
      var dits = x.propres.map(function (fid) {
        return A.m.nomForce(fid).toLowerCase() + ' ' + (r.parForce[fid] || 0);
      });
      f.appendChild(h('div', { class: 'item-resume', style: 'margin:6px 2px 0' },
        h('b', { text: x.style.nom + ' : ' }), dits.join(' · ')));
    });

    /* ---- ET CEUX QU'AUCUN STYLE NE PORTE, DANS LA MÊME GRAMMAIRE ----

       MB, 28/10 : « pour le side pressure, il fait parti des mêmes
       catégories que rising, pronation, back pressure etc etc ». Il corrige
       mon cadrage, et il a raison : je la traitais comme un CAS — une ligne
       à part, avec une phrase pour expliquer pourquoi elle était à part.
       C'est un mouvement comme les cinq autres.

       Elle se range donc AVEC les lignes de détail, après elles, dans leur
       grammaire exacte : un libellé, puis des « mouvement N ». Ce qui la
       distingue tient en deux mots — aucun style ne la porte — et non en
       une phrase.

       DEUX CAS SOUS UN SEUL LIBELLÉ : porté par plusieurs styles, ou par
       aucun. Les deux veulent dire « ce compte ne désigne pas un style »,
       et c'est tout ce que la ligne a besoin de dire. */
    var horsStyle = Object.keys(r.partage);
    if (horsStyle.length) {
      f.appendChild(h('div', { class: 'item-resume', style: 'margin:6px 2px 0' },
        h('b', { text: 'Hors style : ' }),
        horsStyle.map(function (fid) {
          return A.m.nomForce(fid).toLowerCase() + ' ' + r.partage[fid];
        }).join(' · ')));
    }

    /* LA LIGNE DU PRESS EST PARTIE LE 28/10 — MB : « ce qui est écrit me
       gêne en fait… je me demande si on ne devrait pas l'enlever
       presque ». Troisième fois qu'il demande moins de texte ici ; les deux
       premières j'avais raccourci, cette fois la mesure dit qu'on peut
       retirer.

       CE QUI L'AUTORISE : le press n'est PAS invisible sans elle. Il porte
       sa propre barre dans le sous-onglet SPARRING — « Press 1 sparr. », à
       côté de Hook, Toproll et Mixte. On ne le fait donc pas disparaître du
       Suivi, on le laisse là où il se compte vraiment.

       `lis.aveugles` RESTE CALCULE et n'est plus affiché ici. Le jour où un
       style aveugle apparaît pour une autre raison, il faudra décider quoi
       en dire — et un contrôle du banc dit qu'il n'y en a qu'un
       aujourd'hui, le press. */


    /* L’ÉCART ENTRE LES DEUX CÔTÉS, qui est le fond de la demande : ce
       qu’on travaille contre ce qu’on déclare à la table. */
    var dec = A.m.stylesDeclares(e, jours);
    if (dec.total) {
      var fort = null, faible = null;
      lis.lisibles.forEach(function (x) {
        var n = r.parStyle[x.style.id];
        if (!fort || n > r.parStyle[fort.id]) fort = x.style;
        if (!faible || n < r.parStyle[faible.id]) faible = x.style;
      });
      var spFort = null;
      A.m.STYLES.forEach(function (st) {
        if (!spFort || dec.parStyle[st.id] > dec.parStyle[spFort.id]) spFort = st;
      });
      if (fort && spFort && A.m.slug(fort.nom) !== A.m.slug(spFort.nom)
          && dec.parStyle[spFort.id]) {
        f.appendChild(h('div', { class: 'dit-ecart' },
          'Tu t’entraînes en ', h('b', { text: fort.nom.toUpperCase() }),
          ' (' + r.parStyle[fort.id] + ' séries), tu spares en ',
          h('b', { text: spFort.nom.toUpperCase() }),
          ' (' + dec.parStyle[spFort.id] + ' sur ' + dec.total + ').'));
      } else if (fort) {
        f.appendChild(h('div', { class: 'dit-ecart' },
          'Entraînement et sparring vont dans le même sens : ',
          h('b', { text: fort.nom.toUpperCase() }), '.'));
      }
    }
    return f;
  }

  /* ------------------------------------------------------------------
     LE STYLE DÉCLARÉ EN SPARRING — rien n’est déduit ici
     ------------------------------------------------------------------ */
  function blocStyleSparring(e, periode) {
    var jours = A.m.joursDeLaFenetre(periode.semaines);
    var r = A.m.stylesDeclares(e, jours);
    var f = document.createDocumentFragment();

    f.appendChild(section('Ton style en sparring — ' + periode.nom,
      'Le style que tu as déclaré. Rien n’est deviné ici.'));

    if (!r.total) {
      f.appendChild(h('div', { class: 'vide' }, h('strong', { text: 'Aucun style déclaré' }),
        r.sansStyle
          ? r.sansStyle + ' sparring' + (r.sansStyle > 1 ? 's' : '')
            + ' sur la période, sans style coché. Le style se choisit en haut '
            + 'de la fiche du sparring.'
          : 'Aucun sparring noté sur cette période.'));
      return f;
    }

    var max = 1;
    A.m.STYLES.forEach(function (st) { max = Math.max(max, r.parStyle[st.id]); });
    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });
    var barres = h('div', { class: 'barres' });
    A.m.STYLES.forEach(function (st) {
      var n = r.parStyle[st.id];
      barres.appendChild(h('div', { class: 'barre' + (n ? '' : ' barre-vide') },
        h('span', { text: st.nom }),
        h('div', { class: 'barre-piste' },
          h('i', { class: 'gen', style: 'width:' + (n / max * 100) + '%' })),
        h('span', { class: 'barre-val', text: n + (n > 1 ? ' sparr.' : ' sparr.') })));
    });
    corps.appendChild(barres);
    carte.appendChild(corps);
    f.appendChild(carte);

    if (r.sansStyle) {
      f.appendChild(h('div', { class: 'item-resume', style: 'margin:6px 2px 0',
        text: r.sansStyle + ' sparring' + (r.sansStyle > 1 ? 's' : '')
            + ' sans style coché ' + (r.sansStyle > 1 ? 'ne comptent' : 'ne compte')
            + ' dans aucune barre.' }));
    }

    /* Le PRESS manque aux styles déclarables, et c’est une décision, pas un
       oubli : l’ajouter changerait la fiche de sparring. */
    /* LE PRESS EST DECLARABLE depuis le 28/10. Ce bloc disait qu'il
       manquait ; il ne manque plus, et le dire encore serait faux. */
    return f;
  }

  /* ------------------------------------------------------------------
     CE QU’UN SPARRING PORTE DE MESURABLE

     Trois comptes SÉPARÉS, et pas une moyenne : les rounds et les minutes
     sont saisis à la main, un sparring sans eux compte quand même comme une
     séance. Une moyenne les mélangerait en silence.
     ------------------------------------------------------------------ */
  function blocVolumeSparring(e, periode) {
    var r = A.m.statsSparring(e, A.m.joursDeLaFenetre(periode.semaines));
    var f = document.createDocumentFragment();

    f.appendChild(section('À la table — ' + periode.nom,
      'Un zéro peut vouloir dire « non noté » : rounds et durée sont '
    + 'facultatifs.'));

    if (!r.seances) {
      f.appendChild(h('div', { class: 'vide' }, h('strong', { text: 'Aucun sparring' }),
        'Depuis l’onglet Séance, « + Noter un sparring ».'));
      return f;
    }

    var carte = h('div', { class: 'carte' });
    var corps = h('div', { class: 'carte-corps' });
    /* `totaux` et `chiffre` : les classes que le bloc Récup emploie déjà.
       J'avais écrit « chiffres », qui n'existe pas — le `dl` serait tombé
       sans style, et aucun contrôle ne l'aurait dit. */
    var dl = h('dl', { class: 'totaux' },
      h('div', {}, h('dt', { text: 'sparrings' }),
        h('dd', { class: 'chiffre', text: String(r.seances) })),
      h('div', {}, h('dt', { text: 'rounds' }),
        h('dd', { class: 'chiffre', text: String(r.rounds) })),
      h('div', { class: 'aw' }, h('dt', { text: 'minutes' }),
        h('dd', { class: 'chiffre', text: String(r.minutes) })));
    corps.appendChild(dl);
    carte.appendChild(corps);
    f.appendChild(carte);

    var dits = [];
    if (r.droite || r.gauche) dits.push('Bras droit ' + r.droite + ' · gauche ' + r.gauche);
    if (r.avecDouleur) dits.push(r.avecDouleur + ' avec une douleur notée');
    if (r.partenaires.length) {
      dits.push(r.partenaires.length + ' partenaire'
              + (r.partenaires.length > 1 ? 's' : '') + ' : '
              + r.partenaires.join(', '));
    }
    if (dits.length) {
      f.appendChild(h('div', { class: 'item-resume', style: 'margin:8px 2px 0',
                               text: dits.join('. ') + '.' }));
    }
    return f;
  }

  /* ------------------------------------------------------------------
     OU CA LACHE (1.97.0)

     Ce qui a cede dans les tours perdus, bras par bras, et sous chaque ligne les
     series qui travaillent la meme chose sur la MEME periode. Deux faits cote a
     cote : le carnet ne dit pas que l'un explique l'autre.
     ------------------------------------------------------------------ */
  function blocLache(e, periode) {
    var jours = A.m.joursDeLaFenetre(periode.semaines), r = A.m.ouCaLache(e, jours);
    var f = document.createDocumentFragment();
    f.appendChild(section('Où ça lâche — ' + periode.nom));
    function ditFace(x, cote) {
      function nb(n) { return n + (n > 1 ? ' séries' : ' série') + ' de ' + x.nom; }
      if (!cote) return 'En séance : ' + nb(x.series);
      if (!x.series && x.sansBras) return 'En séance : ' + nb(x.sansBras) + ', bras non noté';
      return 'En séance, bras ' + cote + ' : ' + nb(x.series) + (x.sansBras ? ', plus ' + x.sansBras + ' sans bras noté' : '');
    }
    var perdus = r.gauche.perdus + r.droit.perdus + r[''].perdus;
    if (!perdus) {
      f.appendChild(h('div', { class: 'vide' }, h('strong', { text: 'Aucun tour perdu noté' }),
        'Dans la fiche d’un sparring, « Tes tours » : « Perdu », puis ce qui a lâché.'));
      return f;
    }
    [['droit', 'Bras droit'], ['gauche', 'Bras gauche'], ['', 'Bras non noté']].forEach(function (c) {
      var x = r[c[0]];
      if (!x.perdus) return;
      var corps = h('div', { class: 'carte-corps' }, h('h3', { class: 'lache-titre',
        text: c[1] + ' : ' + x.perdus + (x.perdus > 1 ? ' tours perdus' : ' tour perdu') }));
      if (!x.dits) corps.appendChild(h('p', { class: 'note-exclus', text: 'Aucun ne dit ce qui a lâché.' }));
      A.m.LACHES.filter(function (l) { return x.par[l.id]; })
        .sort(function (a, b) { return x.par[b.id] - x.par[a.id]; }).forEach(function (l) {
          var face = A.m.seriesEnFace(e, l.id, jours, c[0]);
          corps.appendChild(h('div', { class: 'lache' },
            h('div', { class: 'ligne-fait' }, h('span', { text: l.nom }), h('b', { text: x.par[l.id] + ' sur ' + x.dits })),
            h('div', { class: 'barre-piste' }, h('i', { class: 'gen', style: 'width:' + (x.par[l.id] / x.dits * 100) + '%' })),
            face ? h('small', { text: ditFace(face, c[0]) }) : null));
        });
      if (x.dits && x.dits < x.perdus) {
        corps.appendChild(h('p', { class: 'note-exclus', text: (x.perdus - x.dits) + ' sans précision.' }));
      }
      f.appendChild(h('div', { class: 'carte' }, corps));
    });
    return f;
  }

  /* CE QUE LA TABLE A DONNE : des faits, et seulement ceux qui existent. */
  function blocTable(e, periode, refaire) {
    var t = A.m.faitsDeTable(e, A.m.joursDeLaFenetre(periode.semaines));
    var f = document.createDocumentFragment(), l = [];
    function ilYA(j) { return j === 0 ? 'aujourd’hui' : j === 1 ? 'hier' : 'il y a ' + j + ' jours'; }
    if (t.tours) l.push(['Tes tours', A.m.texteBilan(t.bilan)]);
    if (t.fond.droit != null) l.push(['À fond, bras droit', ilYA(t.fond.droit)]);
    if (t.fond.gauche != null) l.push(['À fond, bras gauche', ilYA(t.fond.gauche)]);
    if (t.fond[''] != null) l.push(['À fond, bras non noté', ilYA(t.fond[''])]);
    if (t.plusLongue) l.push(['La plus longue', t.plusLongue.minutes + ' min, ' + A.m.dateCourte(t.plusLongue.date).replace(/ \d{4}$/, '')]);
    if (t.sangle) l.push(['En sangle', t.sangle + ' sur ' + t.departs + (t.departs > 1 ? ' départs notés' : ' départ noté')]);
    if (t.epaule) l.push(['Épaule devant la main', t.epaule + ' fois']);
    var fautes = A.m.FAUTES.filter(function (x) { return t.fautes[x.id]; }).map(function (x) {
      return t.fautes[x.id] + ' ' + x.nb[t.fautes[x.id] > 1 ? 1 : 0];
    });
    if (fautes.length) l.push(['Fautes', fautes.join(', ')]);
    if (t.echauffementDit) l.push(['Échauffé avant', t.echauffes + ' fois sur ' + t.echauffementDit]);
    if (l.length) {
      f.appendChild(section('Ta table — ' + periode.nom));
      f.appendChild(h('div', { class: 'carte' }, h('div', { class: 'carte-corps' }, l.map(function (x) {
        return h('div', { class: 'ligne-fait' }, h('span', { text: x[0] }), h('b', { text: x[1] }));
      }))));
    }

    var a = A.m.adversaires(e);
    if (a.length) {
      f.appendChild(section('Tes adversaires', 'Depuis le début. Touche un nom pour sa fiche.'));
      f.appendChild(h('div', { class: 'carte' }, h('div', { class: 'carte-corps' }, a.map(function (x) {
        var b = h('button', { type: 'button', class: 'ligne-fait ligne-fait-bouton' }, h('span', { text: x.nom }),
          h('b', { text: A.m.texteBilan(A.m.bilanTours(x.tours)) || (x.derniere ? A.m.dateCourte(x.derniere) : 'sa fiche') }));
        b.addEventListener('click', function () { A.vues.sparring.adversaire(x.nom, refaire); });
        return b;
      }))));
    }
    return f;
  }

  /* ------------------------------------------------------------------
     LES TROIS SOUS-ONGLETS

     MB, 28/10 : « une séparation nette entre Suivi des séances, suivi de la
     Récup et suivi des Sparring », puis, devant trois maquettes cliquables,
     « C, les sous-onglets ».

     LE CHOIX NE SURVIT PAS À LA FERMETURE, pour la même raison que la
     région choisie, écrite en tête de ce fichier : c’est un geste de
     LECTURE, pas un réglage. Rouvrir l’app sur « Sparring » donnerait un
     écran filtré sans qu’on se souvienne de l’avoir demandé.
     ------------------------------------------------------------------ */
  var sousOngletChoisi = 'seances';

  var SOUS_ONGLETS = [
    { id: 'seances',  nom: 'Séances' },
    { id: 'recup',    nom: 'Récup' },
    { id: 'sparring', nom: 'Sparring' }
  ];

  function barreSousOnglets(refaire) {
    var barre = h('div', { class: 'sous-onglets', role: 'tablist',
                           'aria-label': 'Ce que le suivi regarde' });
    SOUS_ONGLETS.forEach(function (o) {
      var bt = h('button', { type: 'button', class: 'sous-onglet', text: o.nom,
                             role: 'tab',
                             'aria-pressed': o.id === sousOngletChoisi ? 'true' : 'false',
                             'aria-selected': o.id === sousOngletChoisi ? 'true' : 'false' });
      bt.addEventListener('click', function () {
        if (o.id === sousOngletChoisi) return;
        sousOngletChoisi = o.id;
        refaire();
      });
      barre.appendChild(bt);
    });
    return barre;
  }

  function rendre(hote) {
    A.ui.vider(hote);
    var e = etat();

    if (!e.seances.length && !(e.releves || []).length && !(e.blessures || []).length) {
      hote.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Rien à recouper' }),
        'Le suivi se construit à partir de tes séances : ancienneté par exercice, douleurs et leurs 72 h, volume AW.'));
      return;
    }

    var btHisto = h('button', { class: 'bt bt-large', style: 'margin-bottom:12px',
                                text: 'Historique par exercice' });
    btHisto.addEventListener('click', function () { A.vues.exercice.choisir(); });
    hote.appendChild(btHisto);
    /* Pendant une seance, l'accueil n'est pas atteignable : ces trois gestes
       doivent aussi s'ouvrir d'ici. */
    var deux = h('div', { class: 'grille-2', style: 'margin-bottom:12px' });
    [['Test de force', 'test'], ['Compétitions', 'competitions']].forEach(function (x) {
      var b = h('button', { class: 'bt', text: x[0] });
      b.addEventListener('click', function () { A.vues.corps[x[1]](function () { rendre(hote); }); });
      deux.appendChild(b);
    });
    hote.appendChild(deux);

    /* Refaire l'ecran sans le faire sauter : on repose la page ou elle
       etait. Un filtre qui renvoie en haut de l'onglet fait perdre ce
       qu'on etait en train de lire. */
    var periode = periodeDe(e);
    function refaire() {
      var y = window.scrollY;
      rendre(hote);
      window.scrollTo(0, y);
    }
    hote.appendChild(barreSousOnglets(refaire));

    /* LA PÉRIODE NE S’AFFICHE QUE LÀ OÙ ELLE AGIT. Les blocs de récup ont
       leurs propres fenêtres — sept jours, puis la semaine — et ne la
       lisent pas : un sélecteur qui ne fait rien est un mensonge d’écran. */
    if (sousOngletChoisi !== 'recup') hote.appendChild(selecteurPeriode(e, refaire));

    if (sousOngletChoisi === 'recup') {
      hote.appendChild(h('div', { class: 'portee',
        text: 'Journées de récupération seulement.' }));
      hote.appendChild(blocRecup(e));
      return;
    }

    if (sousOngletChoisi === 'sparring') {
      hote.appendChild(h('div', { class: 'portee', text: 'Sparrings notés seulement.' }));
      /* PENDANT UNE SEANCE SEULEMENT : le reste du temps, ce geste vit sur Seance. */
      if (e.seanceEnCoursId) {
        var btSpar = h('button', { class: 'bt bt-large', style: 'margin-bottom:10px', text: '+ Noter un sparring' });
        btSpar.addEventListener('click', function () { A.vues.sparring.nouveau(refaire); });
        hote.appendChild(btSpar);
      }
      hote.appendChild(blocLache(e, periode));
      hote.appendChild(blocTable(e, periode, refaire));
      hote.appendChild(blocStyleSparring(e, periode));
      hote.appendChild(blocVolumeSparring(e, periode));
      return;
    }

    /* L'ordre répond à « qu'est-ce que je regarde en ouvrant l'onglet ».
       D'abord ce qui appelle une décision aujourd'hui — la question du
       lendemain, puis la dernière sollicitation par exercice. Ensuite ce
       qu'on travaille : style, volume, mouvements, muscles. Les structures
       et les douleurs ferment la marche : ce sont des recoupements, qu'on va
       chercher quand quelque chose fait mal, pas tous les jours. */
    hote.appendChild(h('div', { class: 'portee',
      text: 'Séances de musculation. Les douleurs, elles, se lisent de partout.' }));
    /* LE CORPS OUVRE L'ONGLET. MB, 27/12 : « Je ne vois plus les muscles du
       corps humain ? » Il etait sixieme, trois ecrans plus bas. L'ordre qu'il
       a pose le 28/10 tient toujours : la derniere sollicitation vient APRES
       les muscles. */
    hote.appendChild(blocRegions(e, periode, refaire));
    hote.appendChild(blocMuscles(e, periode, refaire));
    hote.appendChild(blocVingtQuatre(e, function () { rendre(hote); }));
    hote.appendChild(blocRemarques(e, periode));
    hote.appendChild(blocStyleEntrainement(e, periode));
    hote.appendChild(blocVolume(e));
    /* LE REGIME SUIT LE VOLUME : combien d'abord, de quelle maniere ensuite.
       C'est l'ordre que MB a demande le 28/10 pour cet onglet — ce qu'on
       travaille vient avant ou ca porte. */
    hote.appendChild(blocRegime(e, periode));
    /* DERNIERE SOLLICITATION PASSE APRES MUSCLES, a la demande de MB du
       28/10. Elle repond a « qu'est-ce que je peux refaire aujourd'hui »,
       qui se pose APRES avoir vu ce qu'on travaille — pas avant. */
    hote.appendChild(blocSollicitation(e));
    hote.appendChild(blocBlessures(e, refaire));
    hote.appendChild(blocPentes(e));
    hote.appendChild(blocStructures(e));
    hote.appendChild(blocDouleurs(e, refaire));
  }

  A.vues = A.vues || {};
  A.vues.suivi = { rendre: rendre, lendemain: blocVingtQuatre, titre: function () { return 'Suivi'; } };
})(window.App || (window.App = {}));
