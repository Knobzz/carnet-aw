/* Service worker — hors ligne en salle.
   Les fichiers de l'app sont mis en cache à l'installation ; ensuite la page
   est servie depuis le cache dès que le réseau manque. Aucune donnée
   d'entraînement ne passe par ici : elle ne quitte jamais le téléphone. */

var CACHE = 'carnet-aw-v2.2.0';

var FICHIERS = [
  './',
  'index.html',
  'css/app.css',
  'js/store.js',
  'js/model.js',
  'js/ui.js',
  /* ENTRE LE 04/11, et il manquait depuis le 31/10 23h55. Hors ligne,
     index.html venait du cache et reclamait un script absent : l'onglet
     des gestes cassait la ou le carnet sert le plus. Troisieme liste de
     scripts tenue a la main qui oublie un fichier — un controle du banc
     confronte desormais cette liste a index.html, au lieu de la relire. */
  'js/gestes.js',
  'js/panneau.js',
  'js/vue-seance.js',
  'js/vue-recup.js',
  'js/vue-programmes.js',
  'js/vue-sparring.js',
  'js/vue-corps.js',
  'js/vue-journal.js',
  'js/vue-exercice.js',
  'js/vue-suivi.js',
  'js/vue-reglages.js',
  'js/app.js',
  'manifest.webmanifest',
  'icones/icone.svg',
  'icones/icone-192.png',
  'icones/icone-512.png',
  'icones/icone-maskable-512.png'
];

/* ---------- CE QUI SE SERT D'OU (1.99.0) ----------

   LE CACHE D'ABORD pour la page et ses fichiers. Reseau d'abord, un reseau
   MAUVAIS — celui d'une salle en sous-sol — faisait attendre chaque fichier
   jusqu'a l'abandon : l'app restait blanche alors qu'elle etait deja la.

   CE QUE CA EXIGE : un cache est une version ENTIERE ou n'existe pas. Il
   s'installe a cote de l'ancien, puis ATTEND ; c'est la page qui dit quand
   changer (js/app.js). Jamais un fichier d'une version avec ceux d'une autre. */
var VERSION = CACHE.replace('carnet-aw-v', '');
var RACINE = new URL('./', self.location.href).pathname;
/* Sur cette machine, on developpe : le reseau d'abord, comme avant, sinon les
   bancs mesureraient la version d'hier. */
var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname);

/* L'EMPREINTE DE CHAQUE FICHIER, ecrite par outils/version.py — jamais a la main.

   Le cache de GitHub Pages IGNORE `?v=` (mesure le 27/12 : une adresse jamais
   demandee repond deja « HIT »). Juste apres une livraison il peut donc rendre un
   ANCIEN fichier, qui entrait dans la version neuve et y restait. Le navigateur
   compare a l'empreinte ; si ca ne colle pas l'installation echoue, l'ancienne
   version reste entiere, et l'essai recommence a l'ouverture suivante. */
var EMPREINTES = {/*EMPREINTES*/
  'index.html': 'sha256-oEI+jfS+lbCrg/U00n0GH3+UHaYlMb7eRqdZh2i7ryM=',
  'css/app.css': 'sha256-brEeg0vVsCCRWsnMl/TDFVG5id+SFBw+ygvu3/ZeA/o=',
  'js/store.js': 'sha256-4T24BqPHxS+YSVUoaOSGw5lsgZQNQu6Tu0SwIbJX970=',
  'js/model.js': 'sha256-1neFwpuKBSX72UFHu4krd7azAvHLQ4Eu5G7x2pqqP3U=',
  'js/ui.js': 'sha256-C0JXuPREGmX0KKehnCIClk63yFJmIx+z+mac91f1VoI=',
  'js/gestes.js': 'sha256-zy5pBAUthp/qQ9LaR1cGzNsyQcFAWUP2y+Eyh/LA0PI=',
  'js/panneau.js': 'sha256-eP4CbMRgW+1F9mRRQf3OafWG5BKoLHeXlN3KfW/eflE=',
  'js/vue-seance.js': 'sha256-C2s6Ym1WkBBWDGVrmWdS4s5nCEYYqZoJPipZmSLRAMM=',
  'js/vue-recup.js': 'sha256-+r//K7duaagFVUJqctswPc6jf3MCd96dBTSkv6Er0mo=',
  'js/vue-programmes.js': 'sha256-jkns2KG2ohW0+D7y3JrOK5VtcqBsMZdUWuc3XHqYp+U=',
  'js/vue-sparring.js': 'sha256-gSSr5gjaOReSczknfFguXGFT46iOtlAZxEWHRufeE6A=',
  'js/vue-corps.js': 'sha256-bmhm9ZZWBs8PbSARjXpSP9eUrLL/qqo4G8jWS7dwRVc=',
  'js/vue-journal.js': 'sha256-lbdIPju2QeTuy9zNP4uLwuQ/JZ/JFMVuBfGexu+K8AM=',
  'js/vue-exercice.js': 'sha256-LrhY0OXqHWL5D/xVs1tIdzyh6S+Q65GOBkgRQjM4TuA=',
  'js/vue-suivi.js': 'sha256-tKIJ/IB3QV8k9uy4/GQivl00kGWIZ8OtRzPPn1MQUm8=',
  'js/vue-reglages.js': 'sha256-fCuotiVf+FvcFkZaThm1vr+SY0p1wUQ28/mVtzXcOrg=',
  'js/app.js': 'sha256-7dItBTtkR5bG0smUBGY4tlWMCPKzGfLajZJ5wRJq68U=',
  'manifest.webmanifest': 'sha256-pj6b3LkjFECEkBq+2cVGGeYQQIgvp60UMQABKZF0Vvs=',
  'icones/icone.svg': 'sha256-7U1KTSCmFcwOTh3swYL48qVAHKW0ioQMr8YeIHGa+hQ=',
  'icones/icone-192.png': 'sha256-e3Ms5gzUYFBtD9nXgTKcq4DUng0HvPBDyxDsY+yJ6CY=',
  'icones/icone-512.png': 'sha256-lFt1gaVFWdGAuvEx21yxWZVIQ+RKOmDSP4myQo10Ykw=',
  'icones/icone-maskable-512.png': 'sha256-cSYjdIC49QeiD4HyY/uPdHhizFYI8F5LNOScvV0Ts6o='
/*FIN*/};

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(FICHIERS.map(function (f) {
      /* `reload` passe outre le cache du navigateur. */
      var nom = f === './' ? 'index.html' : f, options = { cache: 'reload' };
      if (EMPREINTES[nom]) options.integrity = EMPREINTES[nom];
      return fetch(new Request(nom + '?v=' + VERSION, options)).then(function (r) {
        if (!r || !r.ok) throw new Error('absent : ' + f);
        if (f !== './' && f !== 'index.html') return c.put(f, r);
        /* UNE PAGE D'UNE AUTRE VERSION dans ce cache y resterait jusqu'a la
           suivante. On echoue, et le navigateur reessaiera. */
        return r.clone().text().then(function (t) {
          if (t.indexOf('?v=' + VERSION) < 0) throw new Error('page perimee');
          return c.put(f, r);
        });
      });
    }));
  }));
});

/* La page est prete a changer : voir `suivreLesVersions` dans js/app.js. */
self.addEventListener('message', function (e) {
  if (e.data === 'passer') self.skipWaiting();
});

/* La fin de repos, touchee : on revient a l'app. */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    return l.length ? l[0].focus() : self.clients.openWindow('./');
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (cles) {
    return caches.open(CACHE).then(function (neuf) {
      return Promise.all(cles.filter(function (k) { return k !== CACHE; }).map(function (k) {
        /* LES PLANCHES DE MUSCLES SUIVENT : elles ne sont pas dans la liste, et
           chaque mise a jour les effacait — hors ligne, elles manquaient. */
        return caches.open(k).then(function (vieux) {
          return vieux.keys().then(function (l) {
            return Promise.all(l.filter(function (q) { return new URL(q.url).pathname.indexOf(RACINE + 'icones/') === 0; }).map(function (q) {
              return neuf.match(q).then(function (deja) {
                return deja ? null : vieux.match(q).then(function (r) { return r && neuf.put(q, r); });
              });
            }));
          });
        }).then(function () { return caches.delete(k); }, function () { return caches.delete(k); });
      }));
    });
  }).then(function () { return self.clients.claim(); }));
});

function sorte(req, url) {
  if (LOCAL) return 'reseau';
  var chemin = url.pathname.slice(RACINE.length);
  if (req.mode === 'navigate' && (chemin === '' || chemin === 'index.html')) return 'cache';
  if (url.searchParams.get('v') === VERSION) return 'cache';
  if (chemin.indexOf('icones/') === 0) return 'image';
  return 'reseau';
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  /* Une seule entree par fichier : index.html?v=3 et index.html sont le meme
     fichier, et doivent partager leur place en cache. */
  var cle = new Request(url.origin + url.pathname, { credentials: 'same-origin' });
  var quoi = sorte(e.request, url);

  /* Le cache HTTP du navigateur peut servir un ancien fichier a la place du
     reseau : on force la revalidation. 304 si rien n'a change. */
  function parLeReseau() {
    var req;
    try { req = new Request(e.request, { cache: 'no-cache' }); } catch (err) { req = e.request; }
    return fetch(req).then(function (r) {
      /* Le fichier d'une AUTRE version ne prend pas la place de celui d'ici. */
      var v = url.searchParams.get('v');
      if (r && r.ok && (!v || v === VERSION || LOCAL)) {
        var copie = r.clone();
        return caches.open(CACHE).then(function (c) { return c.put(cle, copie); }).then(function () { return r; }, function () { return r; });
      }
      return r;
    });
  }
  function duCache() {
    return caches.open(CACHE).then(function (c) { return c.match(cle, { ignoreSearch: true }); });
  }
  function secours() {
    return duCache().then(function (c) {
      if (c) return c;
      /* Navigation hors ligne vers une route inconnue : on sert la page. */
      if (e.request.mode === 'navigate') return caches.match('index.html');
      return Response.error();
    });
  }

  if (quoi === 'reseau') { e.respondWith(parLeReseau().catch(secours)); return; }
  e.respondWith(duCache().then(function (c) {
    if (!c) return parLeReseau().catch(secours);
    /* Une image se sert tout de suite et se rafraichit derriere. */
    if (quoi === 'image') e.waitUntil(parLeReseau().catch(function () {}));
    return c;
  }));
});
