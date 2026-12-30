/* Historique d'un exercice.

   PRÉCÉDENT ne montre que la séance d'avant : c'est ce qu'il faut sous les
   doigts pendant une série. Sur trois mois, la pente est invisible — c'est ce
   que cet écran rend.

   Il n'a pas d'onglet : il s'ouvre depuis l'exercice lui-même, en séance ou
   depuis Suivi. Un sixième onglet aurait coûté de la place à 375 px pour un
   écran qu'on consulte, pas qu'on habite. */
(function (A) {
  'use strict';
  var h = A.ui.h;

  function etat() { return A.store.etat(); }

  /* Record : la série la plus lourde jamais faite, et quand.
     N'a de sens que si la charge est chiffrée — un gripper n'a pas de record
     au tonnage, et on ne fait pas semblant. */
  function record(lignes) {
    var best = null;
    lignes.forEach(function (l) {
      if (!l.meilleure) return;
      if (!best || l.meilleure.charge > best.charge
          || (l.meilleure.charge === best.charge && l.meilleure.reps > best.reps)) {
        best = { charge: l.meilleure.charge, reps: l.meilleure.reps, date: l.date };
      }
    });
    return best;
  }

  function ouvrir(exoSlug, nomAffiche) {
    var lignes = A.m.historiqueExercice(etat(), exoSlug);
    var nom = nomAffiche || (lignes[0] && lignes[0].programme) || exoSlug;
    if (lignes.length) {
      // le nom tel qu'il a été saisi la dernière fois
      var cat = A.m.trouverCatalogue(etat(), exoSlug);
      if (cat) nom = cat.nom;
    }

    A.panneau.ouvrir(nom, function (c) {
      if (!lignes.length) {
        c.appendChild(h('div', { class: 'vide' },
          h('strong', { text: 'Aucune série validée' }),
          'Cet exercice n’a pas encore d’historique. Valide des séries en séance : elles apparaîtront ici.'));
        return;
      }

      var tc = A.m.typeCharge(lignes[0].typeCharge);
      /* UN RECORD PAR BRAS des que l'exercice en a connu plusieurs : le droit
         masquait sinon toute la progression du gauche. */
      var bras = [];
      lignes.forEach(function (l) { if (bras.indexOf(l.cote) < 0) bras.push(l.cote); });
      var plusieurs = bras.length > 1;
      var recs = {};
      bras.forEach(function (b) { recs[b] = record(lignes.filter(function (l) { return l.cote === b; })); });
      function brasDe(l) { return plusieurs ? ' ' + (A.m.courtCote(l.cote) || '–') : ''; }
      var rec = record(lignes);
      var tonnages = lignes.filter(function (l) { return l.tonnage != null; });

      var tableaux = A.m.tableauxRecords(etat(), exoSlug);

      /* --- l'essentiel en trois chiffres --- */
      var derniere = lignes[0];
      c.appendChild(h('dl', { class: 'totaux' },
        h('div', {}, h('dt', { text: 'Séances' }), h('dd', { class: 'chiffre',
          /* Les SEANCES, pas les lignes : gauche et droit en font deux. */
          text: String(lignes.filter(function (l, i) {
            return lignes.findIndex(function (y) { return y.seanceId === l.seanceId; }) === i;
          }).length) })),
        h('div', {}, h('dt', { text: 'Depuis' }),
          h('dd', { class: 'chiffre', text: A.m.joursDepuis(lignes[lignes.length - 1].date) + ' j' })),
        h('div', { class: 'aw' }, h('dt', { text: 'Vu il y a' }),
          h('dd', { class: 'chiffre', text: A.m.joursDepuis(derniere.date) + ' j' }))));

      if (rec) {
        bras.forEach(function (b) {
          var r = recs[b];
          if (!r) return;
          c.appendChild(h('p', { class: 'note-exclus',
            text: 'Meilleure série' + (plusieurs ? ' (' + A.m.nomCote(b).toLowerCase() + ')' : '') + ' : '
                + A.m.fmt2(r.charge) + (tc.unite ? ' ' + tc.unite : '')
                + ' × ' + r.reps + ', le ' + A.m.dateCourte(r.date) + '.' }));
        });
      } else if (!tableaux.length) {
        c.appendChild(h('p', { class: 'note-exclus',
          text: 'Charge non chiffrée : pas de record au tonnage, les séries sont comptées telles quelles.' }));
      }

      tableaux.forEach(function (t) { c.appendChild(blocRecords(t, tableaux.length > 1)); });

      /* --- la pente du tonnage, quand il y en a un --- */
      if (tonnages.length >= 2) {
        c.appendChild(h('div', { class: 'sous-titre', text: 'Volume par séance' }));
        var max = tonnages.reduce(function (m, l) { return Math.max(m, l.tonnage); }, 0) || 1;
        var carte = h('div', { class: 'carte' });
        var corps = h('div', { class: 'carte-corps' });
        var barres = h('div', { class: 'barres barres-serrees' });
        /* du plus ancien au plus récent : une pente se lit de gauche à droite,
           et une liste antéchronologique l'inverserait visuellement. */
        tonnages.slice().reverse().forEach(function (l) {
          barres.appendChild(h('div', { class: 'barre' },
            h('span', { class: 'tab-num', text: A.m.dateCourte(l.date).replace(/ \d{4}$/, '') + brasDe(l) }),
            h('div', { class: 'barre-piste' },
              h('i', { class: 'gen', style: 'width:' + (l.tonnage / max * 100) + '%' })),
            h('span', { class: 'barre-val', text: A.m.fmt(Math.round(l.tonnage)) })));
        });
        corps.appendChild(barres);
        carte.appendChild(corps);
        c.appendChild(carte);
      }

      /* --- chaque séance, dans le détail --- */
      c.appendChild(h('div', { class: 'sous-titre', text: 'Séance par séance' }));
      var liste = h('div', { class: 'carte' });
      var corpsL = h('div', { class: 'carte-corps' });

      lignes.forEach(function (l) {
        var rb = recs[l.cote];
        var estRecord = rb && l.meilleure
          && l.meilleure.charge === rb.charge && l.meilleure.reps === rb.reps && l.date === rb.date;

        var detail = l.detail.map(function (s) {
          var t = s.texte;
          if (s.type !== 'normale') t = A.m.TYPES_SERIE[s.type].lettre + ' ' + t;
          if (s.rpe != null) t += '@' + s.rpe;
          return t;
        }).join('   ');

        corpsL.appendChild(h('div', { class: 'histo-ligne' },
          h('span', { class: 'histo-date', text: A.m.dateCourte(l.date).replace(/ \d{4}$/, '') + brasDe(l) }),
          h('span', { class: 'histo-series' + (estRecord ? ' histo-record' : ''), text: detail }),
          h('span', { class: 'histo-total',
                      text: l.tonnage != null ? A.m.fmt(Math.round(l.tonnage)) + ' kg'
                            : l.tempsSousTension != null ? A.m.texteDuree(l.tempsSousTension)
                            : l.series + ' sér.' })));
      });

      corpsL.appendChild(h('div', { class: 'item-resume', style: 'margin-top:10px',
        text: 'Dg dégressive · E à l’échec · @ le RPE noté.' }));
      liste.appendChild(corpsL);
      c.appendChild(liste);
    }, [
      { nom: 'Fermer', classe: 'bt-primaire', action: function (fermer) { fermer(); } }
    ]);
  }

  /* ---------- TES RECORDS : une ligne par charge, une colonne par bras ----------

     Toucher une charge montre sa courbe. D'abord : la charge la plus lourde de
     chaque seance ; pour une tenue, le temps a la charge la plus souvent tenue —
     c'est lui qui progresse. */
  function blocRecords(t, plusieurs) {
    var boite = h('div'), tenue = t.nature === 'duree', avecCharge = A.m.aColonne(t.modele, 'charge');
    var unite = A.m.typeCharge(t.modele.typeCharge).unite;
    var choisie = null, tout = false;
    function val(v) { return tenue ? A.m.texteDuree(v) : String(v); }
    function kg(n) { return !n && t.modele.typeCharge === 'poids_corps' ? 'Sans lest' : A.m.fmt2(n) + (unite ? ' ' + unite : ''); }
    function nombreDePoints(charge) {
      return A.m.courbeRecord(etat(), t, charge).reduce(function (m, x) { return m + x.points.length; }, 0);
    }
    if (!avecCharge) choisie = 0;
    else if (tenue) {
      t.lignes.forEach(function (l) { if (choisie == null || nombreDePoints(l.charge) > nombreDePoints(choisie)) choisie = l.charge; });
    }

    var table = h('div', { class: 'carte records', style: '--bras:' + t.cotes.length });
    var courbe = h('div');
    function rendreTable() {
      A.ui.vider(table);
      table.appendChild(h('div', { class: 'records-tete' },
        h('span', { text: avecCharge ? 'Charge' : '' }), t.cotes.map(function (c) {
          return h('span', { text: c ? A.m.nomCote(c) : t.cotes.length > 1 ? 'Sans bras noté' : tenue ? 'Tenue' : 'Reps' });
        })));
      (tout ? t.lignes : t.lignes.slice(0, 5)).forEach(function (l) {
        var r = h('button', { type: 'button', class: 'records-ligne', 'aria-pressed': choisie === l.charge ? 'true' : 'false' },
          h('b', { text: avecCharge ? kg(l.charge) : tenue ? 'Le plus long' : 'Le plus' }), t.cotes.map(function (c) {
            var b = l.par[c || ''];
            return h('span', { text: b ? val(b.valeur) : '—' }, b ? h('small', { text: A.m.dateCourte(b.date).replace(/ \d{4}$/, '') }) : null);
          }));
        r.addEventListener('click', function () {
          choisie = avecCharge && choisie === l.charge ? null : l.charge;
          rendreTable(); rendreCourbe();
        });
        table.appendChild(r);
      });
      if (!tout && t.lignes.length > 5) {
        var plus = h('button', { type: 'button', class: 'bt bt-petit bt-fantome', text: 'Voir les ' + t.lignes.length + ' charges' });
        plus.addEventListener('click', function () { tout = true; rendreTable(); });
        table.appendChild(plus);
      }
    }

    function rendreCourbe() {
      A.ui.vider(courbe);
      var titre = choisie == null ? 'Charge la plus lourde, séance par séance'
        : (avecCharge ? 'À ' + kg(choisie) + ', ' : '') + (tenue ? 'temps tenu' : 'reps') + ', séance par séance';
      var l = A.m.courbeRecord(etat(), t, choisie).filter(function (x) { return x.points.length; });
      if (!l.some(function (x) { return x.points.length > 1; })) {
        if (choisie != null && avecCharge) courbe.appendChild(h('p', { class: 'note-exclus', text: titre + ' : une seule séance, pas encore de courbe.' }));
        return;
      }
      var tous = [].concat.apply([], l.map(function (x) { return x.points; }));
      var t0 = A.m.joursDepuis(tous.reduce(function (m, p) { return p.date < m ? p.date : m; }, tous[0].date)) || 1;
      var t1 = A.m.joursDepuis(tous.reduce(function (m, p) { return p.date > m ? p.date : m; }, tous[0].date));
      var hi = Math.max.apply(null, tous.map(function (p) { return p.valeur; }));
      var lo = Math.min.apply(null, tous.map(function (p) { return p.valeur; }));
      function dire(v) { return choisie == null ? kg(v) : tenue ? A.m.texteDuree(v) : v + ' reps'; }
      var lignes = l.map(function (x) {
        return '<polyline class="courbe-' + (x.cote || 'tous') + '" points="' + x.points.map(function (p) {
          return ((t0 - A.m.joursDepuis(p.date)) / Math.max(1, t0 - t1) * 100).toFixed(2) + ','
               + (hi === lo ? 50 : 94 - (p.valeur - lo) / (hi - lo) * 88).toFixed(2);
        }).join(' ') + '"/>';
      }).join('');
      var dessin = h('div', { class: 'courbe', role: 'img', 'aria-label': titre });
      dessin.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + lignes + '</svg>';
      courbe.appendChild(h('div', { class: 'sous-titre', text: titre }));
      courbe.appendChild(h('div', { class: 'carte' }, h('div', { class: 'carte-corps' }, dessin,
        l.map(function (x) {
          var p = x.points;
          return h('div', { class: 'courbe-legende' },
            h('i', { class: 'courbe-' + (x.cote || 'tous') }),
            h('b', { text: x.cote ? A.m.nomCote(x.cote) : l.length > 1 ? 'Sans bras noté' : A.m.dateCourte(p[0].date) }),
            h('span', { text: p.length > 1 ? dire(p[0].valeur) + ' → ' + dire(p[p.length - 1].valeur) : dire(p[0].valeur) }));
        }))));
    }
    boite.appendChild(h('div', { class: 'sous-titre', text: 'Tes records' + (!plusieurs ? '' : tenue ? ', en tenue' : ', en reps') }));
    var g = t.lignes.filter(function (l) { return l.par.gauche; })[0], d = t.lignes.filter(function (l) { return l.par.droit; })[0];
    if (avecCharge && g && d) {
      boite.appendChild(h('p', { class: 'note-exclus', text: g.charge === d.charge
        ? 'Même charge maximale aux deux bras : ' + kg(g.charge) + '.'
        : 'Au plus lourd : gauche ' + kg(g.charge) + ', droit ' + kg(d.charge) + '. Écart ' + kg(Math.abs(g.charge - d.charge)) + '.' }));
    }
    boite.appendChild(table);
    boite.appendChild(courbe);
    rendreTable(); rendreCourbe();
    return boite;
  }

  /* ---------- LES DISQUES ----------
     `exo` null : seulement la liste des tiens (Réglages). */
  function disques(exo, charge, onFin) {
    A.panneau.ouvrir(exo ? 'Disques, ' + exo.nom : 'Mes disques', function (c) {
      var res = h('p', { class: 'disques-dit', role: 'status' });
      function maj() {
        var t = exo ? A.m.texteDisques(etat(), exo, charge) : '';
        res.textContent = t && A.m.nombre(charge) != null ? String(charge).replace('.', ',') + ' kg. ' + t : t;
        res.hidden = !t;
      }
      c.appendChild(res);

      if (exo) {
        var cat = A.m.trouverCatalogue(etat(), exo.slug) || A.m.majCatalogue(etat(), exo);
        /* `var m` relu a chaque fois : c'est le catalogue qui fait foi. */
        function poser(k, v) {
          cat.montage = cat.montage || {};
          cat.montage[k] = v;
          A.store.sauver(true); maj();
        }
        var m = A.m.montageDisques(etat(), exo);
        function puce(texte, vrai, k, inverse) {
          var b = h('button', { type: 'button', class: 'puce', text: texte, 'aria-pressed': vrai ? 'true' : 'false' });
          b.addEventListener('click', function () {
            var v = b.getAttribute('aria-pressed') !== 'true';
            b.setAttribute('aria-pressed', v ? 'true' : 'false');
            poser(k, inverse ? !v : v);
          });
          return b;
        }
        c.appendChild(A.ui.groupe('Pour cet exercice', h('div', { class: 'enrobe' },
          puce('Montrer les disques', !m.cache, 'cache', true),
          puce('Des deux côtés de la barre', m.deux, 'deux')),
          'Ils s’affichent tout seuls quand l’équipement choisi est une barre.'));
        var support = h('input', { class: 'champ', type: 'text', inputmode: 'decimal', placeholder: '20',
                                   value: m.support == null ? '' : A.m.fmt2(m.support) });
        support.addEventListener('input', function () { poser('support', support.value.trim()); });
        c.appendChild(A.ui.groupe('Poids de la barre ou du support (kg)', support,
          'Compté dans la charge. Mets 0 si tu ne notes que les disques.'));
      }

      var boite = h('div', { class: 'enrobe' });
      function rendreListe() {
        A.ui.vider(boite);
        var miens = A.m.mesDisques(etat());
        A.m.DISQUES_CONNUS.concat(miens.filter(function (n) { return A.m.DISQUES_CONNUS.indexOf(n) < 0; }))
          .sort(function (a, b) { return b - a; }).forEach(function (n) {
            var b = h('button', { type: 'button', class: 'puce', text: A.m.fmt2(n) + ' kg',
                                  'aria-pressed': miens.indexOf(n) >= 0 ? 'true' : 'false' });
            b.addEventListener('click', function () {
              var l = A.m.mesDisques(etat());
              etat().reglages.disques = A.m.disquesValides(l.indexOf(n) >= 0 ? l.filter(function (x) { return x !== n; }) : l.concat(n));
              A.store.sauver(true); rendreListe(); maj();
            });
            boite.appendChild(b);
          });
      }
      rendreListe();
      c.appendChild(A.ui.groupe('Les disques que tu as', boite));

      var autre = h('input', { class: 'champ', type: 'text', inputmode: 'decimal', placeholder: '7,5' });
      var btAutre = h('button', { type: 'button', class: 'bt bt-petit', text: '+ Ajouter un disque' });
      btAutre.addEventListener('click', function () {
        var n = A.m.nombre(autre.value);
        if (n == null || !A.m.disquesValides([n]).length) { A.ui.toast('Donne un poids en kilos, par exemple 7,5.'); return; }
        etat().reglages.disques = A.m.disquesValides(A.m.mesDisques(etat()).concat(n));
        autre.value = '';
        A.store.sauver(true); rendreListe(); maj();
      });
      c.appendChild(A.ui.groupe('Un autre poids (kg)', h('div', { class: 'disques-ajout' }, autre, btAutre)));
      maj();
    }, [
      { nom: 'Fermer', classe: 'bt-primaire', action: function (fermer) { fermer(); } }
    ], function () { if (onFin) onFin(); });
  }

  /* Liste de tous les exercices pratiqués, pour entrer dans l'historique
     sans passer par une séance. */
  function choisir() {
    var l = A.m.exercicesPratiques(etat());
    if (!l.length) {
      A.ui.toast('Aucun exercice n’a encore de série validée.');
      return;
    }
    A.panneau.ouvrir('Historique par exercice', function (c) {
      var carte = h('div', { class: 'carte' });
      var corps = h('div', { class: 'carte-corps' });
      l.forEach(function (x) {
        var j = A.m.joursDepuis(x.derniere);
        var ligne = h('div', { class: 'item-ligne', style: 'align-items:center;padding:7px 0;cursor:pointer' },
          h('b', { text: x.nom }),
          x.aw ? h('span', { class: 'jeton', text: 'AW' }) : null,
          h('span', { class: 'delai', dataset: { zone: A.m.zoneDelai(j) },
                      text: j === 0 ? 'auj.' : (j === 1 ? 'hier' : j + ' j') }));
        ligne.addEventListener('click', function () { ouvrir(x.slug, x.nom); });
        corps.appendChild(ligne);
      });
      carte.appendChild(corps);
      c.appendChild(carte);
    }, [
      { nom: 'Fermer', classe: 'bt-primaire', action: function (fermer) { fermer(); } }
    ]);
  }

  A.vues = A.vues || {};
  A.vues.exercice = { ouvrir: ouvrir, choisir: choisir, disques: disques };
})(window.App || (window.App = {}));
