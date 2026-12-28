/* Programmes — composition libre. Aucun programme n'est livré avec l'app.
   L'édition est vivante : chaque geste écrit dans le modèle et sauve.
   Comme en séance : on insère / retire / déplace UN nœud, jamais un conteneur. */
(function (A) {
  'use strict';
  var h = A.ui.h;

  function etat() { return A.store.etat(); }
  function sauver(i) { A.store.sauver(i); }

  /* ------------------------------------------------------------------
     éditeur d'un programme
     ------------------------------------------------------------------ */
  var enEdition = null;   // le programme ouvert dans l'editeur, a ne pas elaguer

  /* Un programme cree puis abandonne (sans nom et sans exercice) ne doit pas
     s'accumuler dans la liste. On l'elague au rendu plutot qu'a la fermeture :
     c'est le seul endroit qui attrape AUSSI les sorties par la croix, par
     Echap et par un changement d'onglet. */
  function elaguerVides(e) {
    for (var i = e.programmes.length - 1; i >= 0; i--) {
      var p = e.programmes[i];
      if (p !== enEdition && !p.nom.trim() && !p.exercices.length) e.programmes.splice(i, 1);
    }
  }

  function editer(prog, surFermeture) {
    enEdition = prog;
    A.panneau.ouvrir(prog.nom || 'Nouveau programme', function (c, fermer) {

      var champNom = h('input', { class: 'champ', value: prog.nom, placeholder: 'Poussée + poignet' });
      champNom.addEventListener('input', function () { prog.nom = champNom.value; sauver(); });
      c.appendChild(A.ui.groupe('Nom', champNom));

      var champDesc = h('textarea', { class: 'champ',
        placeholder: 'À quoi sert ce programme, quand il tombe dans la semaine, ce qu’il charge.' });
      champDesc.value = prog.description || '';
      champDesc.addEventListener('input', function () { prog.description = champDesc.value; sauver(); });
      c.appendChild(A.ui.groupe('Description', champDesc));

      c.appendChild(h('div', { class: 'sous-titre', text: 'Exercices' }));
      var listeExos = h('div');
      c.appendChild(listeExos);

      var vide = h('div', { class: 'vide' },
        h('strong', { text: 'Aucun exercice' }),
        'Ajoute le premier ci-dessous. Chaque exercice porte ses séries planifiées, avec reps et charge cibles.');

      function majVide() {
        var y = listeExos.contains(vide);
        if (!prog.exercices.length && !y) listeExos.appendChild(vide);
        if (prog.exercices.length && y) listeExos.removeChild(vide);
      }

      /* UN EXERCICE = UN BLOC, meme bras par bras. MB, 28/12 : « j'aurai aime que
         tout soit sur le meme et unique exo […] via programme, ca double ».
         Le modele garde deux exercices, un par bras (voir « les deux bras » dans
         model.js) : c'est l'ECRAN qui les reunit, comme en seance.

         `eps` : [l'exercice], ou [gauche, droit]. */

      /* --- une ligne de série planifiée : le même rang, un bras ou les deux --- */
      function lignePlan(eps, i, refaireSeries) {
        var ep = eps[0], deux = eps.length === 2, tc = A.m.typeCharge(ep.typeCharge), cols = A.m.colonnes(ep);
        var ligne = h('div', { class: 'plan-ligne' + (deux ? ' plan-deux' : ''), 'data-cols': String(cols.length) });
        var ici = eps.filter(function (x) { return x.series[i]; });

        var num = h('button', { type: 'button', class: 'serie-num' });
        num.addEventListener('click', function () {
          A.ui.feuille('Type de série' + (ici.length === 2 ? ', les deux bras' : ''), A.m.ORDRE_TYPES.map(function (t) {
            return { lettre: A.m.TYPES_SERIE[t].lettre || '#', nom: A.m.TYPES_SERIE[t].nom,
                     action: function () { ici.forEach(function (x) { x.series[i].type = t; }); refaireSeries(); sauver(); } };
          }));
        });
        ligne.appendChild(num);
        /* Un type propre a UN bras (« à l'échec » au droit) se dit a cote de lui :
           le numero, commun, ne peut pas le porter. */
        var differe = ici.length === 2 && ici[0].series[i].type !== ici[1].series[i].type;

        eps.forEach(function (x) {
          var sp = x.series[i];
          var ou = deux ? h('div', { class: 'plan-bras', 'data-cols': String(cols.length) },
            h('b', { text: A.m.courtCote(x.cote) + (differe && sp.type !== 'normale' ? ' ' + A.m.TYPES_SERIE[sp.type].lettre : ''),
                     title: A.m.nomCote(x.cote) + (differe ? ', ' + A.m.TYPES_SERIE[sp.type].nom.toLowerCase() : '') })) : ligne;
          if (deux && sp) ligne.appendChild(ou);
          if (sp) cols.forEach(function (id) {
            var def = A.m.colonne(id);
            var champ = h('input', { class: 'serie-saisie', type: 'text', inputmode: def.mode(tc),
                                     value: sp[def.cible] || '', placeholder: def.label(tc),
                                     'aria-label': def.label(tc) + ' cible' + (deux ? ', série ' + (i + 1) + ', ' + A.m.nomCote(x.cote).toLowerCase() : '') });
            champ.addEventListener('input', function () {
              sp[def.cible] = champ.value;
              sauver();
            });
            ou.appendChild(champ);
          });
        });

        var sup = h('button', { class: 'bt-icone', text: '✕', 'aria-label': 'Retirer cette série' });
        sup.addEventListener('click', function () {
          var l = ici.filter(function (x) { return x.series.length > 1; });
          if (!l.length) { A.ui.toast('Un exercice garde au moins une série.'); return; }
          l.forEach(function (x) { x.series.splice(i, 1); });
          if (l.length < ici.length) A.ui.toast('Retirée au ' + A.m.nomCote(l[0].cote).toLowerCase() + ' seulement : l’autre bras garde au moins une série.');
          refaireSeries();
          sauver();
        });
        ligne.appendChild(sup);
        return ligne;
      }

      function renumPlan(eps, listeNoeud) {
        var n = 0;
        Array.prototype.forEach.call(listeNoeud.children, function (ligne, i) {
          var s = eps[0].series[i] || (eps[1] && eps[1].series[i]);
          if (!s) return;
          var bt = ligne.querySelector('.serie-num');
          if (s.type === 'normale') { n += 1; bt.textContent = String(n); }
          else bt.textContent = A.m.TYPES_SERIE[s.type].lettre;
          bt.dataset.type = s.type;
          bt.title = A.m.TYPES_SERIE[s.type].nom;
        });
      }

      /* --- un exercice du programme --- */
      function blocExo(groupe) {
        var eps = groupe.length === 2 ? A.m.gaucheDAbord(groupe) : groupe, ep = eps[0], deux = eps.length === 2;
        var bloc = h('div', { class: 'exo' });
        var tc = A.m.typeCharge(ep.typeCharge);

        var titre = h('h3', { text: ep.nom });
        var jetons = h('span', { class: 'enrobe' });
        if (ep.aw) jetons.appendChild(h('span', { class: 'jeton', text: 'AW' }));
        if (tc.id !== 'kg') jetons.appendChild(h('span', { class: 'jeton jeton-neutre', text: tc.nom }));

        var menu = h('button', { class: 'bt-icone', text: '⋯', 'aria-label': 'Options de ' + ep.nom });
        bloc.appendChild(h('div', { class: 'exo-entete' },
          h('div', {}, h('div', { class: 'exo-titre' }, titre, jetons)), menu));

        /* Deux bras peuvent avoir deux consignes ou deux repos : on montre les deux
           des qu'ils different, sinon une seule fois. */
        function pareil(lire) { return !deux || lire(eps[0]) === lire(eps[1]); }
        var dit = pareil(function (x) { return x.consigne || ''; }) ? ep.consigne || ''
          : eps.filter(function (x) { return x.consigne; }).map(function (x) { return A.m.nomCote(x.cote) + ' : ' + x.consigne; }).join('\n');
        if (dit) bloc.appendChild(h('div', { class: 'consigne', text: dit }));

        function metaDe(ep) {
          var meta = h('div', { class: 'exo-meta' });
          meta.appendChild(h('span', { text: 'Repos ' + ep.reposSecondes + ' s' }));
          if (ep.cote && !deux) meta.appendChild(h('span', { class: 'jeton jeton-cote', text: A.m.nomCote(ep.cote) }));
          if (ep.prise) meta.appendChild(h('span', { class: 'jeton', text: 'Prise ' + A.m.nomPrise(ep.prise).toLowerCase() }));
          (ep.outils || []).forEach(function (o) {
            meta.appendChild(h('span', { class: 'jeton jeton-outil', text: A.m.outilDit(ep, o) }));
          });
          if ((ep.structures || []).length) {
            meta.appendChild(h('span', { text: ep.structures.map(A.m.nomStructure).join(' · ') }));
          }
          if ((ep.forces || []).length) meta.appendChild(h('span', { text: ep.forces.map(A.m.nomForce).join(' · ') }));
          return meta;
        }
        if (pareil(function (x) { return metaDe(x).textContent; })) bloc.appendChild(metaDe(ep));
        else eps.forEach(function (x) {
          var m = metaDe(x);
          m.insertBefore(h('b', { text: A.m.nomCote(x.cote) }), m.firstChild);
          bloc.appendChild(m);
        });

        var zone = h('div', { class: 'series' });
        var enteteSeries = h('div', { class: 'plan-entete' + (deux ? ' plan-deux' : ''), 'data-cols': String(A.m.colonnes(ep).length) });
        enteteSeries.appendChild(h('span', { text: 'Série' }));
        var ouCols = deux ? enteteSeries.appendChild(h('div', { class: 'plan-bras', 'data-cols': String(A.m.colonnes(ep).length) }, h('b'))) : enteteSeries;
        A.m.colonnes(ep).forEach(function (id) {
          ouCols.appendChild(h('span', { text: A.m.colonne(id).label(tc) + ' cible' }));
        });
        enteteSeries.appendChild(h('span'));
        zone.appendChild(enteteSeries);

        var listeSeries = h('div');
        function refaireSeries() {
          A.ui.vider(listeSeries);
          var n = eps.reduce(function (m, x) { return Math.max(m, x.series.length); }, 0);
          for (var i = 0; i < n; i++) listeSeries.appendChild(lignePlan(eps, i, refaireSeries));
          renumPlan(eps, listeSeries);
        }
        refaireSeries();
        zone.appendChild(listeSeries);

        var plus = h('button', { class: 'bt bt-petit bt-fantome', text: '+ Série' });
        plus.addEventListener('click', function () {
          eps.forEach(function (x) {
            var d = x.series[x.series.length - 1];
            x.series.push(A.m.serieProgramme(d ? { type: d.type, repsCible: d.repsCible,
                                                   chargeCible: d.chargeCible,
                                                   dureeCible: d.dureeCible } : {}));
          });
          refaireSeries();
          sauver();
        });
        zone.appendChild(h('div', { class: 'serie-actions' }, plus));
        bloc.appendChild(zone);

        menu.addEventListener('click', function () {
          var groupes = A.m.groupesBras(prog.exercices), i = 0;
          groupes.forEach(function (g, k) { if (g.indexOf(ep) >= 0) i = k; });
          /* Les deux bras se deplacent ensemble : separes par un autre exercice,
             ils en redeviendraient deux. */
          function deplacer(delta) {
            return function () {
              var g = groupes.splice(i, 1)[0];
              groupes.splice(i + delta, 0, g);
              var l = [].concat.apply([], groupes);
              prog.exercices.splice.apply(prog.exercices, [0, prog.exercices.length].concat(l));
              A.m.garderPaires(prog.exercices, groupes);
              A.m.renumeroter(prog.exercices); refaireListe(); sauver(true);
            };
          }
          A.ui.feuille(ep.nom, [
            { nom: 'Modifier l’exercice', action: function () {
                /* TOUTE LA LISTE : renommer peut changer aussi l'autre bras. Le
                   panneau vient de se fermer, personne ne tape. */
                var g = A.m.groupesBras(prog.exercices).filter(function (x) { return x.indexOf(ep) >= 0; })[0];
                var fait = g.length === 2 ? 'bras' : A.m.autreBras(ep.cote) ? 'seul' : 'mains';
                var avant = A.m.photoExercice(ep), separe = g.length === 1 && A.m.jumeauDe(prog.exercices, ep);
                A.panneau.editerExercice(ep, { bras: fait }, function (x, voulu) {
                  function fini() {
                    /* Le nom ne retient pas UN bras : le prochain ajout les vaut tous. */
                    var cat = fait === 'bras' || voulu === 'bras' ? A.m.trouverCatalogue(A.store.etat(), A.m.slug(ep.nom)) : null;
                    if (cat) cat.cote = null;
                    sauver(true); refaireListe();
                  }
                  /* Une seule fiche pour les deux bras : ce qui vient d'y changer vaut
                     pour les deux. Rappele apres un renommage, c'est deja fait. */
                  var autre = g[0] === ep ? g[1] : g[0], propres = [];
                  if (voulu && g.length === 2) propres = A.m.copierChangements(avant, ep, autre, A.m.exerciceProgramme);
                  if (!voulu || voulu === fait) {
                    fini();
                    A.panneau.demanderAutreBras(propres, autre, function () {
                      A.m.copierChangements(avant, ep, autre, A.m.exerciceProgramme, true); fini();
                    });
                    return;
                  }
                  if (voulu === 'bras') {
                    if (separe && prog.exercices.indexOf(separe) >= 0) A.m.copierChangements(avant, ep, separe, A.m.exerciceProgramme);
                    if (!A.m.reunirBras(prog.exercices, ep)) A.m.dedoublerBras(prog.exercices, ep, 'gauche', A.m.exerciceProgramme);
                  } else if (g.length === 2) {
                    /* C'EST `ep` QU'ON GARDE, lui qui vient d'etre modifie ; du bras
                       choisi, on ne prend que les series. */
                    A.panneau.garderQuelBras(g, function (garde) {
                      ep.series = garde.series;
                      A.m.fusionnerBras(prog.exercices, ep, g[0] === ep ? g[1] : g[0]); fini();
                    });
                  } else { ep.cote = null; A.m.majCatalogue(A.store.etat(), ep); }
                  fini();
                });
              } },
            { nom: A.m.groupesBras(prog.exercices).some(function (g) { return g.length === 2 && g.indexOf(ep) >= 0; })
                ? 'Séparer les deux bras'
                : A.m.jumeauDe(prog.exercices, ep) ? 'Réunir les deux bras' : 'Faire les deux bras',
              action: function () {
                var g = A.m.groupesBras(prog.exercices).filter(function (x) { return x.indexOf(ep) >= 0; })[0];
                if (g.length === 2) A.m.separerBras(g);
                else if (!A.m.reunirBras(prog.exercices, ep)) {
                  A.m.dedoublerBras(prog.exercices, ep, 'gauche', A.m.exerciceProgramme);
                }
                sauver(true); refaireListe();
              } },
            ep.cote && !A.m.jumeauDe(prog.exercices, ep) ? { nom: 'Ne plus préciser le bras', action: function () {
                ep.cote = null; sauver(true); refaireListe();
              } } : null,
            { nom: 'Dupliquer l’exercice', action: function () {
                var j = Math.max.apply(null, eps.map(function (x) { return prog.exercices.indexOf(x); }));
                groupe.forEach(function (x, k) { prog.exercices.splice(j + 1 + k, 0, A.m.exerciceProgramme(x)); });
                A.m.renumeroter(prog.exercices);
                refaireListe();
                sauver(true);
                A.ui.toast('Exercice dupliqué.');
              } },
            i > 0 ? { nom: 'Monter', action: deplacer(-1) } : null,
            i < groupes.length - 1 ? { nom: 'Descendre', action: deplacer(1) } : null,
            { nom: 'Supprimer l’exercice', classe: 'bt-danger', action: function () {
                function oter(l) {
                  return function () {
                    var avantG = A.m.groupesBras(prog.exercices);
                    l.forEach(function (x) { var j = prog.exercices.indexOf(x); if (j >= 0) prog.exercices.splice(j, 1); });
                    A.m.garderPaires(prog.exercices, avantG);
                    A.m.renumeroter(prog.exercices);
                    refaireListe();
                    sauver(true);
                  };
                }
                A.ui.feuille('Supprimer « ' + ep.nom + ' » du programme ?', [
                  { nom: deux ? 'Oui, les deux bras' : 'Oui, supprimer', classe: 'bt-danger arme', action: oter(eps) }
                ].concat(deux ? eps.map(function (x) {
                  return { nom: 'Seulement le ' + A.m.nomCote(x.cote).toLowerCase(), classe: 'bt-danger', action: oter([x]) };
                }) : []));
              } }
          ]);
        });

        return bloc;
      }

      function refaireListe() {
        /* La fiche garde sa place : videe puis refaite, elle remonterait. */
        var p = listeExos, y = 0;
        while (p && !p.scrollTop) p = p.parentElement;
        if (p) y = p.scrollTop;
        A.ui.vider(listeExos);
        A.m.groupesBras(prog.exercices).forEach(function (g) { listeExos.appendChild(blocExo(g)); });
        majVide();
        if (p) p.scrollTop = y;
      }
      refaireListe();

      var btAjout = h('button', { class: 'bt bt-large', text: '+ Ajouter un exercice' });
      btAjout.addEventListener('click', function () {
        var brouillon = A.m.exerciceProgramme({});
        A.panneau.editerExercice(brouillon, { titre: 'Ajouter un exercice', bras: 'mains', neuf: true }, function (x, voulu) {
          var ep = A.m.exerciceProgramme(brouillon);
          ep.series = [A.m.serieProgramme({})];
          prog.exercices.push(ep);
          A.m.renumeroter(prog.exercices);
          if (voulu === 'bras') A.m.dedoublerBras(prog.exercices, ep, 'gauche', A.m.exerciceProgramme);
          majVide();
          refaireListe();
          sauver(true);
        });
      });
      c.appendChild(btAjout);

      c.appendChild(h('div', { class: 'item-resume', style: 'margin-top:14px',
        text: 'Les modifications sont enregistrées à mesure. Un programme modifié ne réécrit jamais une séance déjà faite : chaque séance en est une copie.' }));

    }, [
      { nom: 'Fermer', classe: 'bt-primaire', action: function (fermer) { fermer(); } }
    ], function () {
      enEdition = null;
      A.store.sauver(true);
      surFermeture && surFermeture();
    });
  }

  /* ------------------------------------------------------------------
     liste
     ------------------------------------------------------------------ */
  function rendre(hote) {
    A.ui.vider(hote);
    var e = etat();
    elaguerVides(e);

    var btNeuf = h('button', { class: 'bt bt-large bt-primaire', style: 'margin-bottom:12px',
                               text: '+ Nouveau programme' });
    btNeuf.addEventListener('click', function () {
      var p = A.m.programme('');
      e.programmes.push(p);
      sauver(true);
      editer(p, function () { rendre(hote); });
    });
    hote.appendChild(btNeuf);

    if (!e.programmes.length) {
      hote.appendChild(h('div', { class: 'vide' },
        h('strong', { text: 'Aucun programme' }),
        'Le carnet démarre vide. Crée ton premier programme : tu y mettras tes exercices, et pour chacun ses séries avec reps et charge cibles.'));
      return;
    }

    var actifs = e.programmes.filter(function (p) { return !p.archive; });
    var archives = e.programmes.filter(function (p) { return p.archive; });

    function carte(p) {
      var groupes = A.m.groupesBras(p.exercices), nExos = groupes.length;
      var nSeries = p.exercices.reduce(function (t, x) { return t + x.series.length; }, 0);
      var it = h('div', { class: 'item' + (p.archive ? ' archive' : '') });

      var tete = h('div', { class: 'item-titre' },
        h('h3', { text: p.nom || 'Sans nom' }),
        p.archive ? h('span', { class: 'jeton jeton-neutre', text: 'Archivé' }) : null);
      it.appendChild(tete);

      if (p.description) it.appendChild(h('div', { class: 'item-resume', text: p.description }));
      it.appendChild(h('div', { class: 'item-resume',
        text: nExos + (nExos > 1 ? ' exercices' : ' exercice') + ' · ' + nSeries + (nSeries > 1 ? ' séries' : ' série') }));

      if (nExos) {
        var lignes = h('div', { class: 'item-lignes' });
        groupes.slice(0, 4).forEach(function (g) {
          var ep = g[0], deux = g.length === 2;
          /* LE RESUME VIENT DU MODELE depuis le 18/11 : il lisait ici les
             seuls `repsCible`, ce qui rendait les charges invisibles et
             affichait « ?/?/? » sur un exercice en duree. L'ecriture — la
             charge d'abord, en plage — est celle que MB a choisie sur
             simulation, parce qu'elle est la seule a montrer les charges
             SANS amputer le nom : `revue/simulation-charges-programme.html`. */
          lignes.appendChild(h('div', { class: 'item-ligne' },
            h('b', { text: ep.nom + (!deux && ep.cote ? ' ' + A.m.courtCote(ep.cote) : '') }),
            h('span', { class: deux ? 'deux-bras' : '' }, A.m.gaucheDAbord(g).map(function (x) {
              return h('span', { text: (deux ? A.m.courtCote(x.cote) + '  ' : '') + A.m.resumeCiblesExercice(x) });
            }))));
        });
        if (nExos > 4) lignes.appendChild(h('div', { class: 'item-ligne' },
          h('b', { text: '+ ' + (nExos - 4) + ' autre(s)' })));
        it.appendChild(lignes);
      }

      var actions = h('div', { class: 'enrobe', style: 'margin-top:10px' });

      if (!p.archive) {
        var lancer = h('button', { class: 'bt bt-petit bt-primaire', text: 'Lancer une séance' });
        lancer.addEventListener('click', function () {
          if (!nExos) { A.ui.toast('Ce programme n’a pas encore d’exercice.'); return; }
          if (e.seanceEnCoursId) {
            A.ui.feuille('Une séance est déjà en cours', [
              { nom: 'Reprendre celle en cours', classe: 'bt-primaire', action: function () { A.app.aller('seance'); } },
              { nom: 'La laisser et en lancer une neuve', action: function () { A.vues.seance.lancer(p); } }
            ]);
            return;
          }
          A.vues.seance.lancer(p);
        });
        actions.appendChild(lancer);
      }

      var mod = h('button', { class: 'bt bt-petit', text: 'Modifier' });
      mod.addEventListener('click', function () { editer(p, function () { rendre(hote); }); });
      actions.appendChild(mod);

      var plus = h('button', { class: 'bt bt-petit', text: '⋯' });
      plus.addEventListener('click', function () {
        A.ui.feuille(p.nom || 'Programme', [
          { nom: 'Dupliquer le programme', action: function () {
              e.programmes.push(A.m.dupliquerProgramme(p));
              sauver(true); rendre(hote);
              A.ui.toast('Programme dupliqué — la version précédente est intacte.');
            } },
          { nom: p.archive ? 'Désarchiver' : 'Archiver', action: function () {
              p.archive = !p.archive; sauver(true); rendre(hote);
              A.ui.toast(p.archive
                ? 'Archivé. Les séances qui y renvoient gardent leur historique.'
                : 'Désarchivé.');
            } },
          { nom: 'Supprimer définitivement', classe: 'bt-danger', action: function () {
              A.ui.feuille('Supprimer « ' + (p.nom || 'Sans nom') + ' » ?', [
                { nom: 'Oui, supprimer', classe: 'bt-danger arme', action: function () {
                    var i = e.programmes.indexOf(p);
                    if (i >= 0) e.programmes.splice(i, 1);
                    sauver(true); rendre(hote);
                    A.ui.toast('Programme supprimé. Les séances passées restent au journal.');
                  } },
                { nom: 'Archiver plutôt', action: function () {
                    p.archive = true; sauver(true); rendre(hote);
                  } }
              ]);
            } }
        ]);
      });
      actions.appendChild(plus);

      it.appendChild(actions);
      return it;
    }

    actifs.forEach(function (p) { hote.appendChild(carte(p)); });

    if (archives.length) {
      hote.appendChild(h('div', { class: 'sous-titre', text: 'Archivés' }));
      archives.forEach(function (p) { hote.appendChild(carte(p)); });
    }
  }

  A.vues = A.vues || {};
  A.vues.programmes = { rendre: rendre, editer: editer, titre: function () { return 'Programmes'; } };
})(window.App || (window.App = {}));
