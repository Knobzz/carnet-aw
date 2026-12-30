/* Ton corps et ta force (1.98.0) : une douleur notée sans séance, une blessure
   suivie du premier jour à la reprise, un test de force, une compétition.

   LE CARNET MONTRE, IL NE PRESCRIT PAS. Aucun seuil, aucun diagnostic, aucun
   plan : des faits datés, et ce qu'il faut pour les montrer à un soignant.

   Ces écrans s'ouvrent en panneau, depuis Séance et depuis Suivi. */
(function (A) {
  'use strict';
  var h = A.ui.h;

  function etat() { return A.store.etat(); }
  function sauver(i) { A.store.sauver(i); }
  function jourMois(iso) { return A.m.dateCourte(iso).replace(/ \d{4}$/, ''); }
  function ilYA(j) { return j === 0 ? 'aujourd’hui' : j === 1 ? 'hier' : 'il y a ' + j + ' jours'; }
  function duree(j) {
    if (j < 14) return j <= 1 ? j + ' jour' : j + ' jours';
    return Math.round(j / 7) + ' semaines';
  }
  function fait(texte, valeur) {
    return h('div', { class: 'ligne-fait' }, h('span', { text: texte }), h('b', { text: valeur }));
  }
  function bouton(texte, valeur, action) {
    var b = h('button', { type: 'button', class: 'ligne-fait ligne-fait-bouton' }, h('span', { text: texte }), h('b', { text: valeur }));
    b.addEventListener('click', action);
    return b;
  }
  function carte() {
    var c = h('div', { class: 'carte-corps' });
    Array.prototype.slice.call(arguments).forEach(function (n) { if (n) c.appendChild(n); });
    return h('div', { class: 'carte' }, c);
  }
  function titre(t) { return h('div', { class: 'sous-titre', text: t }); }
  function fermerSeul() { return [{ nom: 'Fermer', classe: 'bt-primaire', action: function (fermer) { fermer(); } }]; }
  function nomZone(zone, cote) { return A.m.nomZone(zone) + (cote ? ', ' + A.m.nomCote(cote).toLowerCase() : ''); }

  /* Un champ qui écrit à la frappe. */
  function champ(objet, cle, opts, apres) {
    var c = h(opts.long ? 'textarea' : 'input', { class: 'champ', placeholder: opts.vide || '' });
    if (!opts.long) c.type = opts.type || 'text';
    if (opts.clavier) c.setAttribute('inputmode', opts.clavier);
    c.value = objet[cle] == null ? '' : objet[cle];
    c.addEventListener('input', function () { objet[cle] = c.value; sauver(); if (apres) apres(); });
    return c;
  }

  /* ------------------------------------------------------------------
     NOTER UNE DOULEUR, sans séance

     `releve` : celle qu'on corrige, ou null. Rien n'est écrit avant
     « Enregistrer » : une douleur notée par erreur poserait une question
     demain matin.
     ------------------------------------------------------------------ */
  var brouillon = null;      // une douleur fermee sans « Enregistrer », le jour meme
  function douleur(releve, surFin) {
    var fini = false;
    if (brouillon && brouillon.jour !== A.m.aujourdHui()) brouillon = null;
    var d = releve ? { date: releve.date, zone: releve.zone, cote: releve.cote, intensite: releve.intensite,
                       quand: releve.quand || '', signes: (releve.signes || []).slice(), gene: releve.gene || '' }
                   : brouillon ? brouillon.d : { date: A.m.aujourdHui(), zone: '', cote: null, intensite: null, quand: '', signes: [], gene: '' };
    var ouverte = JSON.stringify(d);
    function enregistrer() {
      if (!d.zone) { A.ui.toast('Dis d’abord où ça fait mal.'); return null; }
      var r = A.m.noterDouleur(etat(), d, releve && releve.id);
      fini = true;
      if (!releve) brouillon = null;
      sauver(true);
      return r;
    }
    A.panneau.ouvrir(releve ? 'Douleur du ' + jourMois(releve.date) : 'Noter une douleur', function (c, fermer) {
      var suite = h('div');
      function rendreSuite() {
        A.ui.vider(suite);
        if (!d.zone) return;
        var b = A.m.blessureOuverte(etat(), d.zone, d.cote);
        if (b) {
          suite.appendChild(carte(bouton(nomZone(b.zone, b.cote), 'suivie depuis ' + duree(A.m.joursDepuis(b.debut)),
            function () { blessure(b, rendreSuite); })));
          return;
        }
        var bt = h('button', { type: 'button', class: 'bt bt-large', text: 'Enregistrer et suivre comme une blessure' });
        bt.addEventListener('click', function () {
          if (!enregistrer()) return;
          var neuve = A.m.ouvrirBlessure(etat(), d.zone, d.cote, d.date);
          sauver(true);
          fermer();
          blessure(neuve, surFin);
        });
        suite.appendChild(bt);
      }

      c.appendChild(A.ui.groupe('Où ?', A.ui.selecteurUnique(A.m.ZONES.filter(function (z) { return z.id !== 'aucune'; }),
        d.zone, function (v) { d.zone = v || ''; rendreSuite(); })));
      c.appendChild(A.ui.groupe('Quel bras ?', A.ui.selecteurCote(d.cote, function (v) { d.cote = v; rendreSuite(); })));

      var grille = h('div', { class: 'popo-echelle' });
      function marquer() {
        Array.prototype.forEach.call(grille.children, function (n, i) { n.setAttribute('aria-pressed', d.intensite === i ? 'true' : 'false'); });
      }
      for (var i = 0; i <= 10; i++) {
        (function (v) {
          var b = h('button', { type: 'button', class: 'echelon', text: String(v), dataset: { niveau: v < 4 ? 'bas' : v < 7 ? 'moyen' : 'haut' } });
          b.addEventListener('click', function () { d.intensite = d.intensite === v ? null : v; marquer(); });
          grille.appendChild(b);
        })(i);
      }
      marquer();
      c.appendChild(A.ui.groupe('Combien ?', grille, '0 : rien. 3 : je la sens. 6 : elle gêne le geste. 9 : je dois arrêter.'));
      c.appendChild(A.ui.groupe('Quand ?', A.ui.selecteurUnique(A.m.MOMENTS, d.quand, function (v) { d.quand = v || ''; })));

      var signes = h('div', { class: 'enrobe' });
      A.m.SIGNES.forEach(function (s) {
        var b = h('button', { type: 'button', class: 'puce puce-douleur', text: s.nom, 'aria-pressed': d.signes.indexOf(s.id) >= 0 ? 'true' : 'false' });
        b.addEventListener('click', function () {
          var k = d.signes.indexOf(s.id);
          if (k >= 0) d.signes.splice(k, 1); else d.signes.push(s.id);
          b.setAttribute('aria-pressed', k < 0 ? 'true' : 'false');
        });
        signes.appendChild(b);
      });
      c.appendChild(A.ui.groupe('Avec quels signes ?', signes,
        'Le carnet note la date et la durée, il ne nomme aucune blessure. Montre-le à un soignant si un signe dure.'));
      c.appendChild(A.ui.groupe('Cette semaine, ça t’a gêné ?', A.ui.selecteurUnique(A.m.GENES, d.gene, function (v) { d.gene = v || ''; })));

      var date = h('input', { class: 'champ', type: 'date', value: d.date, max: A.m.aujourdHui() });
      date.addEventListener('input', function () { if (date.value) d.date = date.value; });
      c.appendChild(A.ui.groupe('Date', date));

      rendreSuite();
      c.appendChild(suite);
      if (releve) {
        c.appendChild(A.ui.confirmer2(
          h('button', { type: 'button', class: 'bt bt-large bt-danger', style: 'margin-top:8px', text: 'Supprimer cette douleur' }),
          'Appuyer encore pour supprimer', function () {
            A.m.supprimerReleve(etat(), releve.id);
            fini = true;
            sauver(true);
            fermer();
            A.ui.toast('Douleur supprimée.');
          }));
      }
    }, [{ nom: 'Enregistrer', classe: 'bt-primaire', action: function (fermer) {
      if (!enregistrer()) return;
      fermer();
      A.ui.toast('Douleur notée.');
    } }], function () {
      /* LA CROIX N'ENREGISTRE PAS, MAIS ELLE LE DIT, et la saisie attend. */
      if (!fini && releve && JSON.stringify(d) !== ouverte) A.ui.toast('Correction non enregistrée.');
      if (!fini && !releve && (d.zone || d.intensite != null || d.signes.length)) {
        brouillon = { jour: A.m.aujourdHui(), d: d };
        A.ui.toast('Pas enregistrée. « Noter une douleur » reprend où tu en étais.');
      }
      if (surFin) surFin();
    });
  }

  /* ------------------------------------------------------------------
     UNE BLESSURE, du premier jour à la reprise
     ------------------------------------------------------------------ */
  function blessure(b, surFin) {
    A.panneau.ouvrir(nomZone(b.zone, b.cote), function (c, fermer) {
      var haut = h('div'), finChamp = null;
      c.appendChild(haut);
      function rendreHaut() {
        A.ui.vider(haut);
        var r = A.m.bilanBlessure(etat(), b);
        var l = [fait(b.fin ? 'A duré' : 'Ouverte depuis', duree(r.jours))];
        if (r.depuisTable != null) l.push(fait('Dernière table' + (b.cote && b.cote !== 'deux' ? ', bras ' + A.m.nomCote(b.cote).toLowerCase() : ''), ilYA(r.depuisTable)));
        if (r.tableSansBras != null && (r.depuisTable == null || r.tableSansBras < r.depuisTable)) l.push(fait('Table sans bras noté', ilYA(r.tableSansBras)));
        haut.appendChild(carte.apply(null, l));
        if (r.sansBras) {
          haut.appendChild(h('p', { class: 'note-exclus', text: r.sansBras + (r.sansBras > 1 ? ' douleurs notées' : ' douleur notée') + ' ici sans dire quel bras : pas comptée' + (r.sansBras > 1 ? 's' : '') + '.' }));
        }

        if (r.points.length) {
          haut.appendChild(titre('L’évolution'));
          var pente = h('div', { class: 'evolution', role: 'img', 'aria-label': r.points.length + ' relevés' });
          r.points.slice(-12).forEach(function (p) {
            var i = p.intensite;
            pente.appendChild(h('div', {}, h('b', { text: i == null ? '?' : String(i) }),
              h('i', { style: 'height:' + (i == null ? 4 : 4 + i * 7) + 'px', dataset: { niveau: i == null ? 'inconnu' : i < 4 ? 'bas' : i < 7 ? 'moyen' : 'haut' } })));
          });
          var pts = r.points.slice(-12);
          haut.appendChild(carte(pente, h('div', { class: 'evolution-dates' },
            h('span', { text: jourMois(pts[0].date) }), h('span', { text: pts.length > 1 ? jourMois(pts[pts.length - 1].date) : '' }))));
        }
        if (r.signes.length) {
          haut.appendChild(titre('Les signes'));
          haut.appendChild(carte.apply(null, r.signes.map(function (s) {
            return fait(s.nom, s.fois + ' fois, ' + (s.fois > 1 ? 'du ' + jourMois(s.premiere) + ' au ' + jourMois(s.derniere) : 'le ' + jourMois(s.premiere)));
          })));
        }
        if (r.genes.length) {
          haut.appendChild(titre('Ce que ça t’a empêché'));
          haut.appendChild(carte.apply(null, r.genes.slice(0, 8).map(function (g) { return fait('Semaine du ' + jourMois(g.semaine), g.nom); })));
        }
        if (r.avant.length) {
          haut.appendChild(titre('Déjà arrivé au même endroit'));
          haut.appendChild(carte.apply(null, r.avant.map(function (x) {
            return bouton(A.m.dateCourte(x.debut).replace(/^\d+ /, ''), duree(A.m.joursEntre(x.debut, x.fin)), function () { blessure(x, rendreHaut); });
          })));
        }
      }
      rendreHaut();

      c.appendChild(titre('Ce que tu en sais'));
      /* CORRIGEABLES : une zone touchee de travers obligeait a tout retaper. */
      function renommer() { var p = c.closest('.panneau'); if (p) p.querySelector('h2').textContent = nomZone(b.zone, b.cote); }
      var ou = A.ui.selecteurUnique(A.m.ZONES.filter(function (z) { return z.id !== 'aucune'; }), b.zone, function (v) {
        /* Une blessure a toujours un endroit : retoucher le sien le garde. */
        if (!v) { Array.prototype.forEach.call(ou.children, function (n) { if (n.textContent === A.m.nomZone(b.zone)) setTimeout(function () { n.click(); }, 0); }); return; }
        b.zone = v; sauver(true); rendreHaut(); renommer();
      });
      c.appendChild(A.ui.groupe('Où ?', ou));
      c.appendChild(A.ui.groupe('Quel bras ?', A.ui.selecteurCote(b.cote, function (v) { b.cote = v; sauver(true); rendreHaut(); renommer(); })));
      c.appendChild(A.ui.groupe('Venue', A.ui.selecteurUnique([{ id: 'coup', nom: 'D’un coup' }, { id: 'peu', nom: 'Peu à peu' }], b.venue,
        function (v) { b.venue = v || ''; sauver(); })));
      c.appendChild(A.ui.groupe('Geste en cause', champ(b, 'geste', { vide: 'Hook, curl lourd…' })));
      c.appendChild(h('div', { class: 'grille-2' },
        A.ui.groupe('Depuis le', dateDe(b, 'debut', true)), A.ui.groupe('Arrêt de la table', dateDe(b, 'arret'))));
      c.appendChild(h('div', { class: 'grille-2' },
        A.ui.groupe('Première reprise', dateDe(b, 'reprise')), A.ui.groupe('Finie le', dateDe(b, 'fin'))));
      c.appendChild(A.ui.groupe('Note', champ(b, 'note', { long: true, vide: 'Ce qui soulage, ce qu’a dit le soignant…' })));

      function dateDe(o, cle, obligee) {
        var x = h('input', { class: 'champ', type: 'date', value: o[cle] || '', max: A.m.aujourdHui() });
        x.addEventListener('change', function () {
          if (!x.value && obligee) { x.value = o[cle]; return; }
          /* UNE FIN AVANT LE DEBUT rendrait une durée négative. */
          if (cle === 'fin' && x.value && x.value < o.debut || cle === 'debut' && o.fin && x.value > o.fin) {
            A.ui.toast('La fin ne peut pas être avant le début.'); x.value = o[cle] || ''; return;
          }
          o[cle] = x.value || '';
          sauver(true); rendreHaut(); rendreClore();
        });
        if (cle === 'fin') finChamp = x;
        return x;
      }
      var clore = h('button', { type: 'button', class: 'bt bt-large' });
      function rendreClore() { clore.textContent = b.fin ? 'La rouvrir' : 'Clore cette blessure'; }
      clore.addEventListener('click', function () {
        b.fin = b.fin ? '' : A.m.aujourdHui();
        finChamp.value = b.fin;
        sauver(true); rendreHaut(); rendreClore();
        A.ui.toast(b.fin ? 'Close. Elle reste dans ton suivi.' : 'Rouverte.');
      });
      rendreClore();
      c.appendChild(clore);
      c.appendChild(A.ui.confirmer2(
        h('button', { type: 'button', class: 'bt bt-large bt-danger', style: 'margin-top:8px', text: 'Supprimer ce suivi' }),
        'Appuyer encore pour supprimer', function () {
          retirer(etat().blessures, b);
          sauver(true);
          fermer();
          A.ui.toast('Suivi supprimé. Les douleurs notées restent.');
        }));
    }, fermerSeul(), function () { sauver(true); if (surFin) surFin(); });
  }
  function retirer(liste, x) { var i = liste.indexOf(x); if (i >= 0) liste.splice(i, 1); }

  /* ------------------------------------------------------------------
     LE TEST DE FORCE : refait à l'identique, il ne se compare qu'à toi

     Pas de barème : les groupes étudiés sont trop petits pour en faire une
     norme (CHANTIERS §10).
     ------------------------------------------------------------------ */
  function dire(v, unite) { return A.m.fmt2(v) + (unite === 's' ? ' s' : ' kg'); }
  function ecart(d, unite) { return d === 0 ? '=' : (d > 0 ? '+' : '−') + dire(Math.abs(d), unite); }

  function test(surFin) {
    A.panneau.ouvrir('Test de force', function (c) {
      function rendre() {
        A.ui.vider(c);
        var l = A.m.testsTries(etat()), bt = h('button', { type: 'button', class: 'bt bt-large bt-primaire', text: 'Nouveau test' });
        bt.addEventListener('click', function () {
          var t = A.m.nouveauTest(etat());
          etat().tests.push(t);
          sauver(true);
          editerTest(t, true, rendre);
        });
        if (!l.length) {
          c.appendChild(h('div', { class: 'vide' }, h('strong', { text: 'Aucun test' }),
            'Quelques mouvements, ta charge maximale de chaque bras. Refais-le dans deux mois avec la même poignée et le même angle : tu verras ce qui a bougé.'));
          c.appendChild(bt);
          return;
        }
        var t = l[0], pe = A.m.poidsAuJour(etat(), t.date);
        c.appendChild(h('p', { class: 'note-exclus', text: 'Le ' + A.m.dateCourte(t.date) + (t.montage ? '. ' + t.montage : '') + '.' }));
        var table = h('div', { class: 'carte records', style: '--bras:2' }, h('div', { class: 'records-tete' }, h('span'), h('span', { text: 'Gauche' }), h('span', { text: 'Droit' })));
        t.lignes.forEach(function (x) {
          if (A.m.nombre(x.gauche) == null && A.m.nombre(x.droit) == null) return;
          table.appendChild(h('div', { class: 'records-ligne' }, h('b', { text: x.nom }), ['gauche', 'droit'].map(function (k) {
            var v = A.m.nombre(x[k]);
            if (v == null) return h('span', { text: '—' });
            var p = A.m.testPrecedent(etat(), t, x, k), bouts = [];
            if (p) bouts.push(ecart(v - p.valeur, x.unite));
            if (pe && x.unite !== 's') bouts.push(Math.round(v / pe.poids * 100) + ' %');
            return h('span', { text: dire(v, x.unite) }, h('small', { text: bouts.join(' · ') || 'premier' }));
          })));
        });
        c.appendChild(table);
        c.appendChild(h('p', { class: 'note-exclus', text: (l.length > 1 ? 'L’écart est avec ton test d’avant. ' : '')
          + (pe ? 'Le pourcentage est celui de ton poids (' + A.m.fmt2(pe.poids) + ' kg).' : '') }));
        c.appendChild(bt);
        c.appendChild(titre('Tous tes tests'));
        c.appendChild(carte.apply(null, l.map(function (x) {
          var n = x.lignes.filter(function (y) { return A.m.nombre(y.gauche) != null || A.m.nombre(y.droit) != null; }).length;
          return bouton(A.m.dateCourte(x.date), n + (n > 1 ? ' mouvements' : ' mouvement'), function () { editerTest(x, false, rendre); });
        })));
      }
      rendre();
    }, fermerSeul(), function () { if (surFin) surFin(); });
  }

  function editerTest(t, neuf, surFin) {
    A.panneau.ouvrir(neuf ? 'Nouveau test' : 'Test du ' + jourMois(t.date), function (c, fermer) {
      var date = h('input', { class: 'champ', type: 'date', value: t.date, max: A.m.aujourdHui() });
      date.addEventListener('input', function () { if (date.value) { t.date = date.value; sauver(); rendre(); } });
      c.appendChild(A.ui.groupe('Date', date));
      c.appendChild(A.ui.groupe('Montage', champ(t, 'montage', { vide: 'Poignée, angle, hauteur de poulie' }),
        'Refais-le à l’identique : le chiffre ne vaut que contre toi-même.'));
      var liste = h('div');
      c.appendChild(liste);
      function rendre() {
        A.ui.vider(liste);
        t.lignes.forEach(function (x) {
          var nom = champ(x, 'nom', { vide: 'Mouvement' });
          nom.setAttribute('aria-label', 'Nom du mouvement');
          var unite = h('button', { type: 'button', class: 'bt bt-petit', text: x.unite === 's' ? 'secondes' : 'kg', 'aria-label': 'Unité : ' + (x.unite === 's' ? 'secondes' : 'kilos') });
          unite.addEventListener('click', function () { x.unite = x.unite === 's' ? 'kg' : 's'; sauver(); rendre(); });
          var ote = h('button', { type: 'button', class: 'bt-icone', text: '✕', 'aria-label': 'Retirer ce mouvement' });
          ote.addEventListener('click', function () {
            function partir() { retirer(t.lignes, x); sauver(true); rendre(); }
            if (!x.gauche && !x.droit) { partir(); return; }
            A.ui.feuille('Retirer « ' + (x.nom || 'ce mouvement') + ' » et ses chiffres ?', [{ nom: 'Oui, retirer', classe: 'bt-danger arme', action: partir }]);
          });
          var valeurs = h('div', { class: 'grille-2' });
          ['gauche', 'droit'].forEach(function (k) {
            var dit = h('div', { class: 'item-resume' });
            function maj() {
              var v = A.m.nombre(x[k]), p = A.m.testPrecedent(etat(), t, x, k);
              dit.textContent = !p ? '' : 'Avant : ' + dire(p.valeur, x.unite) + (v == null ? '' : ', ' + ecart(v - p.valeur, x.unite));
            }
            var ch = champ(x, k, { clavier: 'decimal', vide: '—' }, maj);
            maj();
            var g = A.ui.groupe(A.m.nomCote(k), ch);
            g.appendChild(dit);
            valeurs.appendChild(g);
          });
          liste.appendChild(carte(h('div', { class: 'test-tete' }, nom, unite, ote), valeurs));
        });
      }
      rendre();
      var plus = h('button', { type: 'button', class: 'bt bt-large', text: '+ Ajouter un mouvement' });
      plus.addEventListener('click', function () {
        t.lignes.push({ nom: '', unite: 'kg', gauche: '', droit: '' });
        sauver(); rendre();
        var n = liste.querySelectorAll('.test-tete input'); n[n.length - 1].focus();
      });
      c.appendChild(plus);
      if (!neuf) {
        c.appendChild(A.ui.confirmer2(
          h('button', { type: 'button', class: 'bt bt-large bt-danger', style: 'margin-top:8px', text: 'Supprimer ce test' }),
          'Appuyer encore pour supprimer', function () { retirer(etat().tests, t); sauver(true); fermer(); A.ui.toast('Test supprimé.'); }));
      }
    }, [{ nom: neuf ? 'Enregistrer le test' : 'Fermer', classe: 'bt-primaire', action: function (fermer) { fermer(); } }], function () {
      /* AUCUN CHIFFRE : ouvert par erreur, il ne laisse rien. */
      if (neuf && A.m.testVierge(t)) retirer(etat().tests, t);
      sauver(true);
      if (surFin) surFin();
    });
  }

  /* ------------------------------------------------------------------
     UNE COMPETITION : l'échéance, la pesée, les phases que TU poses, puis
     le palmarès
     ------------------------------------------------------------------ */
  function competitions(surFin) {
    A.panneau.ouvrir('Compétitions', function (c) {
      function rendre() {
        A.ui.vider(c);
        var l = A.m.competitionsTriees(etat()), bt = h('button', { type: 'button', class: 'bt bt-large bt-primaire', text: '+ Ajouter une compétition' });
        bt.addEventListener('click', function () {
          var x = A.m.nouvelleCompetition();
          etat().competitions.push(x);
          sauver(true);
          editerCompetition(x, true, rendre);
        });
        if (l.aVenir.length) {
          c.appendChild(titre('À venir'));
          c.appendChild(carte.apply(null, l.aVenir.map(function (x) {
            return bouton(x.nom || 'Sans nom', A.m.texteEcheance(x), function () { editerCompetition(x, false, rendre); });
          })));
        }
        c.appendChild(bt);
        if (l.passees.length) {
          c.appendChild(titre('Ton palmarès'));
          c.appendChild(carte.apply(null, l.passees.map(function (x) {
            return bouton((x.nom || 'Sans nom') + (x.date ? ', ' + A.m.dateCourte(x.date) : ''), A.m.texteResultat(x) || 'à remplir', function () { editerCompetition(x, false, rendre); });
          })));
        }
      }
      rendre();
    }, fermerSeul(), function () { if (surFin) surFin(); });
  }

  function editerCompetition(x, neuve, surFin) {
    A.panneau.ouvrir(neuve ? 'Nouvelle compétition' : x.nom || 'Compétition', function (c, fermer) {
      var faits = h('div'), apres = h('div');
      function rendre() {
        A.ui.vider(faits);
        var l = [];
        if (x.date) l.push(fait(A.m.dateCourte(x.date), A.m.texteEcheance(x)));
        if (x.inscription && x.date >= A.m.aujourdHui()) {
          var j = A.m.joursEntre(A.m.aujourdHui(), x.inscription);
          l.push(fait('Inscription', j < 0 ? 'close depuis le ' + jourMois(x.inscription) : j === 0 ? 'dernier jour' : 'encore ' + duree(j)));
        }
        var m = A.m.margeCategorie(etat(), x);
        if (m) {
          l.push(fait('Ta pesée du ' + jourMois(m.date), A.m.fmt2(m.poids) + ' kg'));
          l.push(fait('Catégorie ' + A.m.fmt2(m.limite) + ' kg', m.marge >= 0 ? 'marge de ' + A.m.fmt2(m.marge) + ' kg' : A.m.fmt2(-m.marge) + ' kg au-dessus'));
        }
        if (l.length) faits.appendChild(carte.apply(null, l));
        var ph = A.m.phasesCompetition(x);
        if (ph.length) {
          faits.appendChild(h('div', { class: 'phases' }, ph.map(function (p) {
            return h('span', { class: p.encours ? 'la' : '', style: 'flex:' + p.semaines }, h('b', { text: p.nom }), h('small', { text: jourMois(p.debut) }));
          })));
        }
        apres.hidden = !x.date || x.date > A.m.aujourdHui();
      }
      function dateDe(cle) {
        var i = h('input', { class: 'champ', type: 'date', value: x[cle] || '' });
        i.addEventListener('input', function () { x[cle] = i.value; sauver(); rendre(); });
        return i;
      }
      c.appendChild(faits);
      c.appendChild(A.ui.groupe('Nom', champ(x, 'nom', { vide: 'Open régional' })));
      c.appendChild(h('div', { class: 'grille-2' }, A.ui.groupe('Date', dateDe('date')), A.ui.groupe('Inscription avant le', dateDe('inscription'))));
      c.appendChild(A.ui.groupe('Bras engagés', A.ui.selecteurCote(x.cote, function (v) { x.cote = v; sauver(); })));
      c.appendChild(h('div', { class: 'grille-2' },
        A.ui.groupe('Limite de poids (kg)', champ(x, 'limite', { clavier: 'decimal', vide: '80' }, rendre)),
        A.ui.groupe('Règlement', champ(x, 'reglement', { vide: 'WAF, FFForce…' }))));

      apres.appendChild(titre('Le résultat'));
      apres.appendChild(h('div', { class: 'grille-2' },
        A.ui.groupe('Matchs gagnés', champ(x, 'gagnes', { clavier: 'numeric', vide: '0' }, rendre)),
        A.ui.groupe('Matchs perdus', champ(x, 'perdus', { clavier: 'numeric', vide: '0' }, rendre))));
      apres.appendChild(h('div', { class: 'grille-2' },
        A.ui.groupe('Place', champ(x, 'place', { vide: '3e' }, rendre)),
        A.ui.groupe('Poids à la pesée', champ(x, 'pesee', { clavier: 'decimal', vide: '79,2' }, rendre))));
      apres.appendChild(A.ui.groupe('À retenir', champ(x, 'retenir', { long: true, vide: 'Deux coudes levés au départ.' })));
      c.appendChild(apres);

      c.appendChild(titre('Ta préparation, en semaines'));
      c.appendChild(h('div', { class: 'item-resume', style: 'margin:-3px 2px 9px', text: 'C’est toi qui poses les phases. La dernière finit le jour J.' }));
      c.appendChild(h('div', { class: 'grille-phases' }, A.m.PHASES.map(function (p) {
        return A.ui.groupe(p.nom, champ(x.phases, p.id, { clavier: 'numeric', vide: '0' }, rendre));
      })));
      rendre();
      if (!neuve) {
        c.appendChild(A.ui.confirmer2(
          h('button', { type: 'button', class: 'bt bt-large bt-danger', style: 'margin-top:8px', text: 'Supprimer cette compétition' }),
          'Appuyer encore pour supprimer', function () { retirer(etat().competitions, x); sauver(true); fermer(); A.ui.toast('Compétition supprimée.'); }));
      }
    }, [{ nom: neuve ? 'Enregistrer' : 'Fermer', classe: 'bt-primaire', action: function (fermer) { fermer(); } }], function () {
      if (neuve && A.m.competitionVierge(x)) retirer(etat().competitions, x);
      sauver(true);
      if (surFin) surFin();
    });
  }

  A.vues = A.vues || {};
  A.vues.corps = { douleur: douleur, blessure: blessure, test: test, competitions: competitions,
                   competition: function (x, surFin) { editerCompetition(x, false, surFin); }, duree: duree, nomZone: nomZone };
})(window.App || (window.App = {}));
