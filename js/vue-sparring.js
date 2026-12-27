/* Sparring — formulaire par séance. Même modèle de douleurs que la muscu,
   pour que le recoupement 72 h traite les deux dans une seule liste. */
(function (A) {
  'use strict';
  var h = A.ui.h;

  function etat() { return A.store.etat(); }

  /* ------------------------------------------------------------------
     LES TOURS

     LE RESULTAT ENREGISTRE LE TOUR, tout de suite ; le reste le precise. Un
     tour garde en brouillon se perdrait des que l'ecran s'eteint entre deux
     prises. Trois appuis : « Perdu », « Poignet », « Tour suivant ».
     ------------------------------------------------------------------ */
  function blocTours(sp, surPartenaires) {
    if (!Array.isArray(sp.tours)) sp.tours = [];
    var boite = h('div', { class: 'carte tours' }), courant = null, deplie = false, ouvertA = 0;
    function sauver() { A.store.sauver(true); }

    /* Une question, ses puces, et la reponse ecrite a l'appui. */
    function question(texte, liste, valeur, poser) {
      return h('div', { class: 'tour-question' }, h('div', { class: 'tour-titre', text: texte }),
        A.ui.selecteurUnique(liste, valeur, function (v) { poser(v); sauver(); rendreListe(); }));
    }
    var liste = h('div'), zone = h('div'), resultats = h('div', { class: 'tour-resultats' });
    var titreAjout = h('div', { class: 'tour-titre' });

    function rendreListe() {
      A.ui.vider(liste);
      var b = A.m.texteBilan(A.m.bilanTours(sp.tours));
      if (b) liste.appendChild(h('p', { class: 'tour-bilan', text: b }));
      sp.tours.forEach(function (t, i) {
        var qui = [t.cote ? A.m.nomCote(t.cote) : '', t.avec ? 'contre ' + t.avec : ''].filter(Boolean).join(', ');
        var bt = h('button', { type: 'button', class: 'tour' + (t === courant ? ' la' : ''),
                               'aria-pressed': t === courant ? 'true' : 'false' },
          h('b', { text: String(i + 1) }), h('span', { text: qui || 'Tour ' + (i + 1) }),
          h('span', { class: 'tour-dit ' + t.resultat, text: A.m.texteTour(t) }));
        bt.addEventListener('click', function () { courant = t === courant ? null : t; ouvertA = 0; rendre(); });
        liste.appendChild(bt);
      });
      titreAjout.textContent = courant ? 'Tour ' + (sp.tours.indexOf(courant) + 1) : 'Ajouter un tour';
      Array.prototype.forEach.call(resultats.children, function (n, i) {
        n.setAttribute('aria-pressed', courant && courant.resultat === A.m.RESULTATS[i].id ? 'true' : 'false');
      });
    }

    A.m.RESULTATS.forEach(function (r) {
      var b = h('button', { type: 'button', class: 'bt tour-' + r.id, text: r.nom, 'aria-pressed': 'false' });
      b.addEventListener('click', function () {
        /* LE TELEPHONE REPOSE, REPRIS APRES UNE PRISE : ce resultat est celui du
           tour d'apres, pas une correction du precedent. Un tour qu'on vient
           d'ouvrir (90 s) ou qu'on a rouvert depuis la liste se corrige. */
        if (courant && ouvertA && Date.now() - ouvertA > 90000) courant = null;
        if (!courant) { courant = A.m.nouveauTour(sp, r.id); sp.tours.push(courant); ouvertA = Date.now(); }
        else if (courant.resultat !== r.id) { courant.resultat = r.id; courant.fin = ''; }
        sauver(); rendre();
      });
      resultats.appendChild(b);
    });

    function rendreZone() {
      A.ui.vider(zone);
      var t = courant;
      if (!t) return;
      if (t.resultat === 'perdu') zone.appendChild(question('Ce qui a lâché en premier', A.m.LACHES, t.fin, function (v) { t.fin = v || ''; }));
      if (t.resultat === 'gagne') zone.appendChild(question('Fini par', A.m.FINS, t.fin, function (v) { t.fin = v || ''; }));
      /* BRAS ET ADVERSAIRE DEJA CONNUS : « Tour suivant » vient tout de suite, les
         trois appuis se suivent sans faire defiler. */
      var place = h('div');
      if (t.cote && t.avec) zone.appendChild(place);
      zone.appendChild(question('Bras', A.m.COTES.slice(0, 2), t.cote, function (v) { t.cote = v; }));

      /* CONTRE QUI : ceux de ce sparring d'abord, puis les derniers vus. */
      var noms = A.m.partenairesDuSparring(sp).map(A.m.sansParenthese);
      A.m.adversaires(etat()).slice(0, 8).forEach(function (a) { noms.push(a.nom); });
      noms = noms.filter(A.m.estUnNom);
      /* CELUI DU TOUR EST TOUJOURS LA, si long soit-il : sans sa puce, on ne
         pouvait plus le retirer. */
      if (t.avec) noms.unshift(t.avec);
      var vus = {};
      noms = noms.filter(function (n) {
        var s = A.m.clePersonne(n), ok = !vus[s];
        vus[s] = true;
        return ok;
      }).slice(0, 8);
      var autre = h('input', { class: 'champ', placeholder: noms.length ? 'Un autre nom' : 'Son nom', 'aria-label': 'Nom de l’adversaire', enterkeyhint: 'done' });
      var qui = h('div', { class: 'tour-question' }, h('div', { class: 'tour-titre', text: 'Contre' }));
      if (noms.length) {
        qui.appendChild(A.ui.selecteurUnique(noms.map(function (n) { return { id: n, nom: n }; }), t.avec, function (v) {
          t.avec = v || ''; autre.value = ''; sauver(); rendreListe(); rendreNote();
        }));
      }
      var ok = h('button', { type: 'button', class: 'bt bt-petit', text: 'Ajouter' });
      /* A LA FRAPPE, comme tout le reste de la fiche : taper « Marc » puis toucher
         « Tour suivant » sans passer par « Ajouter » perdait le nom. */
      var avantNom = t.avec;
      autre.addEventListener('input', function () {
        t.avec = autre.value.replace(/[,;]/g, ' ').trim() || avantNom;
        A.store.sauver(); rendreListe();
      });
      function ajouter() {
        if (!A.m.clePersonne(autre.value)) { autre.focus(); return; }
        t.avec = autre.value.replace(/[,;]/g, ' ').trim();
        sauver(); rendre();
      }
      ok.addEventListener('click', ajouter);
      autre.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } });
      qui.appendChild(h('div', { class: 'disques-ajout', style: 'margin-top:8px' }, autre, ok));
      var note = h('div');
      function rendreNote() {
        A.ui.vider(note);
        if (!t.avec) return;
        var f = A.m.ficheAdversaire(etat(), t.avec);
        /* SA NOTE SE RELIT ICI, juste avant de retirer. */
        if (f && f.note) note.appendChild(h('div', { class: 'consigne', style: 'margin:8px 0 0', text: f.note }));
        var b = h('button', { type: 'button', class: 'bt bt-petit bt-fantome', text: 'Fiche de ' + t.avec });
        b.addEventListener('click', function () { adversaire(t.avec, function () { surPartenaires(); rendre(); }); });
        note.appendChild(b);
      }
      rendreNote();
      qui.appendChild(note);
      zone.appendChild(qui);

      var suivant = h('button', { type: 'button', class: 'bt bt-large bt-primaire', text: 'Tour suivant' });
      suivant.addEventListener('click', function () {
        courant = null; rendre();
        if (resultats.scrollIntoView) resultats.scrollIntoView({ block: 'center' });
      });
      if (!place.parentNode) zone.appendChild(place);
      place.appendChild(suivant);

      /* LE RESTE SE DEPLIE, et reste deplie pour les tours d'apres : trois
         appuis par tour, sauf pour qui veut en dire plus. */
      var plus = h('div', { hidden: !deplie });
      var btPlus = h('button', { type: 'button', class: 'bt bt-large bt-fantome', 'aria-expanded': deplie ? 'true' : 'false',
                                 text: 'Style, départ, fautes ' + (deplie ? '▴' : '▾') });
      btPlus.addEventListener('click', function () {
        deplie = !deplie;
        plus.hidden = !deplie;
        btPlus.setAttribute('aria-expanded', deplie ? 'true' : 'false');
        btPlus.textContent = 'Style, départ, fautes ' + (deplie ? '▴' : '▾');
      });
      zone.appendChild(btPlus);
      zone.appendChild(plus);
      plus.appendChild(question('Style essayé', A.m.stylesDeTour(), t.style, function (v) { t.style = v || ''; }));
      plus.appendChild(question('Départ', A.m.DEPARTS, t.depart, function (v) { t.depart = v || ''; }));

      var fautes = h('div', { class: 'enrobe' });
      A.m.FAUTES.forEach(function (f) {
        var b = h('button', { type: 'button', class: 'puce', text: f.nom, 'aria-pressed': t.fautes.indexOf(f.id) >= 0 ? 'true' : 'false' });
        b.addEventListener('click', function () {
          var i = t.fautes.indexOf(f.id);
          if (i >= 0) t.fautes.splice(i, 1); else t.fautes.push(f.id);
          b.setAttribute('aria-pressed', i < 0 ? 'true' : 'false');
          sauver();
        });
        fautes.appendChild(b);
      });
      plus.appendChild(h('div', { class: 'tour-question' }, h('div', { class: 'tour-titre', text: 'Tes fautes' }), fautes));

      /* LA SEULE POSITION QU'ON NOMME : epaule passee devant la main. Sources
         dans CHANTIERS §10 (PMC13397782, reglement WAF). Un fait, sans consigne. */
      var ep = h('button', { type: 'button', class: 'tour-epaule', 'aria-pressed': t.epaule ? 'true' : 'false' },
        h('b', { text: 'Épaule passée devant la main' }),
        h('small', { text: 'La position la plus souvent décrite dans les fractures du bras.' }));
      ep.addEventListener('click', function () {
        t.epaule = !t.epaule;
        ep.setAttribute('aria-pressed', t.epaule ? 'true' : 'false');
        sauver();
      });
      plus.appendChild(ep);

      zone.appendChild(A.ui.confirmer2(
        h('button', { type: 'button', class: 'bt bt-large bt-danger', style: 'margin-top:8px', text: 'Supprimer ce tour' }),
        'Appuyer encore pour supprimer', function () {
          sp.tours.splice(sp.tours.indexOf(t), 1);
          courant = null; sauver(); rendre();
        }));
    }
    function rendre() { rendreListe(); rendreZone(); }

    boite.appendChild(h('div', { class: 'carte-corps' }, liste, titreAjout, resultats, zone));
    rendre();
    return boite;
  }

  /* ------------------------------------------------------------------
     LA FICHE D'UN ADVERSAIRE : ce qui marche contre lui, puis le bilan.
     Elle n'est creee qu'au premier mot ecrit.
     ------------------------------------------------------------------ */
  function adversaire(nom, surFin) {
    var neuve = { id: A.m.uid('ad'), nom: nom, note: '', brasFort: null, style: '', poids: '' };
    function fiche() { return A.m.ficheAdversaire(etat(), nom) || neuve; }
    function ecrire(k, v) {
      var f = fiche();
      f[k] = v;
      if (f === neuve) etat().adversaires.push(f);
      A.store.sauver();
    }
    A.panneau.ouvrir(nom, function (c, fermer) {
      var f = fiche();
      var note = h('textarea', { class: 'champ', placeholder: 'Partir vite en toproll. Attend le hook.' });
      note.value = f.note || '';
      note.addEventListener('input', function () { ecrire('note', note.value); });
      c.appendChild(A.ui.groupe('Ce qui marche contre ' + nom, note, 'Se relit pendant le sparring, quand tu choisis ce nom.'));

      var a = A.m.adversaires(etat()).filter(function (x) { return x.slug === A.m.clePersonne(nom); })[0];
      var tours = a ? a.tours : [];
      if (tours.length) {
        var corps = h('div', { class: 'carte-corps' });
        function rang(texte, l) {
          var b = A.m.bilanTours(l);
          if (l.length) corps.appendChild(h('div', { class: 'ligne-fait' }, h('span', { text: texte }), h('b', { text: A.m.texteBilan(b) })));
        }
        rang('Bras droit', tours.filter(function (t) { return t.cote === 'droit'; }));
        rang('Bras gauche', tours.filter(function (t) { return t.cote === 'gauche'; }));
        rang('Bras non noté', tours.filter(function (t) { return !t.cote; }));
        A.m.stylesDeTour().forEach(function (s) {
          rang('En ' + s.nom.toLowerCase(), tours.filter(function (t) { return t.style === s.id; }));
        });
        c.appendChild(h('div', { class: 'sous-titre', text: 'Bilan' }));
        c.appendChild(h('div', { class: 'carte' }, corps));
      }
      if (a && a.derniere) {
        c.appendChild(h('p', { class: 'note-exclus', text: 'Dernière rencontre : ' + A.m.dateCourte(a.derniere) + '.' }));
      }

      c.appendChild(A.ui.groupe('Son bras fort', A.ui.selecteurUnique(A.m.COTES.slice(0, 2), f.brasFort, function (v) { ecrire('brasFort', v); })));
      c.appendChild(A.ui.groupe('Son style habituel', A.ui.selecteurUnique(A.m.stylesDeTour(), f.style, function (v) { ecrire('style', v || ''); })));
      var poids = h('input', { class: 'champ', value: f.poids || '', placeholder: '85 kg' });
      poids.addEventListener('input', function () { ecrire('poids', poids.value); });
      c.appendChild(A.ui.groupe('Poids ou catégorie', poids));

      var champNom = h('input', { class: 'champ', value: nom });
      var btNom = h('button', { type: 'button', class: 'bt bt-petit', text: 'Renommer' });
      btNom.addEventListener('click', function () {
        var n = champNom.value.replace(/[,;]/g, ' ').trim();
        if (n === nom) return;
        if (!A.m.clePersonne(n)) { A.ui.toast('Donne un nom.'); return; }
        function faire() {
          if (!A.m.renommerAdversaire(etat(), nom, n)) { A.ui.toast('« ' + n + ' » a déjà sa fiche.'); return; }
          A.store.sauver(true);
          fermer();
          A.ui.toast('Renommé partout : ' + n + '.');
        }
        /* REUNIR DEUX NOMS NE SE DEFAIT PAS : utile pour une faute de frappe,
           desastreux entre deux Marc. */
        var deja = A.m.adversaires(etat()).filter(function (x) {
          return x.slug === A.m.clePersonne(n) && x.slug !== A.m.clePersonne(nom);
        })[0];
        if (!deja) { faire(); return; }
        A.ui.feuille('« ' + deja.nom + ' » existe déjà. C’est la même personne ?', [
          { nom: 'Oui, réunir leurs ' + (deja.tours.length + tours.length) + ' tours', classe: 'bt-danger', action: faire }
        ]);
      });
      c.appendChild(A.ui.groupe('Nom', h('div', { class: 'disques-ajout' }, champNom, btNom)));

      if (f !== neuve) {
        c.appendChild(A.ui.confirmer2(
          h('button', { type: 'button', class: 'bt bt-large bt-danger', text: 'Effacer cette fiche' }),
          'Appuyer encore pour effacer', function () {
            var l = etat().adversaires, i = l.indexOf(fiche());
            if (i >= 0) l.splice(i, 1);
            A.store.sauver(true);
            fermer();
            A.ui.toast('Fiche effacée. Les tours restent.');
          }));
      }
    }, [
      { nom: 'Fermer', classe: 'bt-primaire', action: function (fermer) { fermer(); } }
    ], function () { A.store.sauver(true); if (surFin) surFin(); });
  }

  function editer(sp, estNeuf, surFin, auxTours) {
    var supprime = false;
    A.panneau.ouvrir(estNeuf ? 'Nouveau sparring' : 'Sparring du ' + A.m.dateCourte(sp.date),
      function (c, fermerPanneau) {
        var date = h('input', { class: 'champ', type: 'date', value: sp.date });
        date.addEventListener('input', function () { if (date.value) { sp.date = date.value; A.store.sauver(); } });

        var club = h('input', { class: 'champ', value: sp.club || '', placeholder: 'Nom du club' });
        club.addEventListener('input', function () { sp.club = club.value; A.store.sauver(); });

        c.appendChild(A.ui.groupe('Date', date));
        c.appendChild(A.ui.groupe('Club', club));

        var duree = h('input', { class: 'champ', type: 'number', min: '0', inputmode: 'numeric',
                                 value: sp.dureeMin == null ? '' : sp.dureeMin, placeholder: '90' });
        duree.addEventListener('input', function () {
          var n = parseInt(duree.value, 10); sp.dureeMin = isFinite(n) ? n : null; A.store.sauver();
        });
        var rounds = h('input', { class: 'champ', type: 'number', min: '0', inputmode: 'numeric',
                                  value: sp.rounds == null ? '' : sp.rounds, placeholder: '12' });
        rounds.addEventListener('input', function () {
          var n = parseInt(rounds.value, 10); sp.rounds = isFinite(n) ? n : null; A.store.sauver();
        });
        c.appendChild(h('div', { class: 'grille-2' },
          A.ui.groupe('Durée (min)', duree), A.ui.groupe('Rounds', rounds)));

        c.appendChild(h('label', { text: 'Style travaillé' }));
        var puces = h('div', { class: 'enrobe', style: 'margin-bottom:12px' });
        A.m.STYLES.forEach(function (s) {
          var b = h('button', { type: 'button', class: 'puce', text: s.nom,
                                'aria-pressed': sp.style === s.id ? 'true' : 'false' });
          b.addEventListener('click', function () {
            sp.style = (sp.style === s.id) ? '' : s.id;
            Array.prototype.forEach.call(puces.children, function (n, i) {
              n.setAttribute('aria-pressed', A.m.STYLES[i].id === sp.style ? 'true' : 'false');
            });
            A.store.sauver();
          });
          puces.appendChild(b);
        });
        c.appendChild(puces);

        /* De quel bras. Un sparring charge un coude, pas deux — sauf si on a
           tiré des deux côtés, ce que « Les deux » dit. */
        c.appendChild(h('label', { text: 'Bras' }));
        var cotes = A.ui.selecteurCote(sp.cote, function (v) { sp.cote = v; A.store.sauver(); });
        cotes.style.marginBottom = '12px';
        c.appendChild(cotes);

        var part = h('input', { class: 'champ', value: sp.partenaires || '',
                                placeholder: 'Marc, Julien' });
        part.addEventListener('input', function () { sp.partenaires = part.value; A.store.sauver(); });
        c.appendChild(A.ui.groupe('Partenaires', part));

        c.appendChild(h('label', { text: 'Intensité' }));
        var inten = A.ui.selecteurUnique(A.m.INTENSITES, sp.intensite, function (v) { sp.intensite = v || ''; A.store.sauver(); });
        inten.style.marginBottom = '12px';
        c.appendChild(inten);
        c.appendChild(h('label', { text: 'Échauffé avant' }));
        var ech = A.ui.selecteurUnique([{ id: 'oui', nom: 'Oui' }, { id: 'non', nom: 'Non' }],
          sp.echauffe == null ? null : sp.echauffe ? 'oui' : 'non',
          function (v) { sp.echauffe = v == null ? null : v === 'oui'; A.store.sauver(); });
        ech.style.marginBottom = '12px';
        c.appendChild(ech);

        var titreTours = h('div', { class: 'sous-titre', text: 'Tes tours' });
        c.appendChild(titreTours);
        c.appendChild(blocTours(sp, function () { part.value = sp.partenaires || ''; }));
        if (auxTours) setTimeout(function () { titreTours.scrollIntoView({ block: 'start' }); }, 60);

        var tech = h('textarea', { class: 'champ',
          placeholder: 'Ce que j’ai travaillé : départ, pression latérale, tenue du poignet…' });
        tech.value = sp.technique || '';
        tech.addEventListener('input', function () { sp.technique = tech.value; A.store.sauver(); });
        c.appendChild(A.ui.groupe('Points techniques travaillés', tech));

        var res = h('textarea', { class: 'champ', placeholder: 'Comment ça a répondu, ce qui a lâché, ce qui a tenu.' });
        res.value = sp.ressenti || '';
        res.addEventListener('input', function () { sp.ressenti = res.value; A.store.sauver(); });
        c.appendChild(A.ui.groupe('Ressenti', res));

        c.appendChild(h('label', { text: 'Douleurs ressenties' }));
        c.appendChild(A.ui.selecteurDouleurs(sp.douleurs, function (v) { sp.douleurs = v; A.store.sauver(true); }));
        c.appendChild(h('div', { class: 'item-resume', style: 'margin:6px 0 12px',
          text: 'Suivi recoupera cette ligne avec les séances des 72 h précédentes.' }));

        var note = h('textarea', { class: 'champ', placeholder: 'Autre chose à retenir.' });
        note.value = sp.note || '';
        note.addEventListener('input', function () { sp.note = note.value; A.store.sauver(); });
        c.appendChild(A.ui.groupe('Note', note));

        if (!estNeuf) {
          var sup = A.ui.confirmer2(
            h('button', { class: 'bt bt-large bt-danger', style: 'margin-top:12px', text: 'Supprimer ce sparring' }),
            'Appuyer encore pour supprimer',
            function () {
              var l = etat().seances, i = -1;
              for (var k = 0; k < l.length; k++) if (l[k].id === sp.id) i = k;
              if (i >= 0) l.splice(i, 1);
              A.store.sauver(true);
              supprime = true;
              fermerPanneau();
              A.ui.toast('Sparring supprimé.');
            });
          c.appendChild(sup);
        }
      },
      [{ nom: estNeuf ? 'Enregistrer' : 'Fermer', classe: 'bt-primaire', action: function (fermer) {
          A.store.sauver(true);
          fermer();
        } }],
      /* RIEN D'ECRIT, RIEN DE GARDE — MB, 27/10. C'est le QUATRIEME
         argument de `panneau.ouvrir`, celui qui s'execute au DEMONTAGE :
         le seul chemin que la croix, le Retour d'Android et le bouton
         « Enregistrer » traversent tous les trois. Ecrit dans l'action du
         bouton seul, la croix serait passee a cote — et la croix est
         justement le geste de celui qui a appuye par erreur. */
      function () {
        if (estNeuf && A.m.sparringVierge(sp)) {
          var l = etat().seances;
          for (var k = 0; k < l.length; k++) {
            if (l[k].id === sp.id) { l.splice(k, 1); break; }
          }
        }
        A.store.sauver(true);
        /* L'ECRAN D'EN DESSOUS SE REFAIT D'ICI, par la croix comme par le bouton :
           sinon « Reprendre le sparring du jour » manquait, et on en ouvrait un
           second. */
        surFin && surFin(supprime);
      });
  }

  function nouveau(surFin) {
    var sp = A.m.seanceSparring();
    etat().seances.push(sp);
    A.store.sauver(true);
    editer(sp, true, function (supprime) {
      /* Le nettoyage a deja eu lieu au demontage : on regarde si le
         sparring a SURVECU, plutot que de refaire le test. Annoncer
         « enregistre » pour une ligne qu'on vient de retirer serait un
         mensonge poli. */
      var garde = etat().seances.some(function (x) { return x.id === sp.id; });
      if (!supprime && garde) A.ui.toast('Sparring enregistré.');
      surFin && surFin();
    });
  }

  A.vues = A.vues || {};
  A.vues.sparring = { editer: editer, nouveau: nouveau, adversaire: adversaire };
})(window.App || (window.App = {}));
