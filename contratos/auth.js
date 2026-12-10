/* Acesso ao módulo de contratos: o mesmo login e a mesma lista de usuários do painel de propostas.
   Sem sessão, volta para a tela de login do painel e retorna para cá depois de entrar. */
(function () {
  'use strict';
  var A = window.ContratosAuth = { db: null, auth: null, user: null };

  function gate(html) {
    var g = document.getElementById('gate'); g.hidden = false;
    document.getElementById('gateBody').innerHTML = html;
  }
  A.signOut = function () {
    (A.auth ? A.auth.signOut() : Promise.resolve()).then(function () { location.href = '/'; });
  };
  A.start = function (onReady) {
    if (typeof firebase === 'undefined' || !window.FIREBASE_CONFIG) {
      gate('<h3>Sem conexão</h3><p>Não foi possível carregar o login. Verifique a internet e recarregue a página.</p>' +
           '<button class="btn btn-primary" onclick="location.reload()">Tentar de novo</button>');
      return;
    }
    var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.FIREBASE_CONFIG);
    A.auth = firebase.auth(app); A.db = firebase.firestore(app);
    var started = false;
    A.auth.onAuthStateChanged(function (u) {
      if (!u) {
        var volta = '/contratos/' + (location.hash || '');
        location.replace('/?next=' + encodeURIComponent(volta));
        return;
      }
      A.db.collection('users').doc(u.uid).get().then(function (snap) {
        if (!snap.exists || snap.data().ativo === false) {
          gate('<h3>Acesso não liberado</h3><p>A conta ' + (u.email || '') + ' não tem permissão no painel. Peça a um administrador da Conteq para liberar.</p>' +
               '<button class="btn btn-ghost" onclick="ContratosAuth.signOut()">Sair</button>');
          return;
        }
        A.user = Object.assign({ uid: u.uid, email: u.email }, snap.data());
        document.getElementById('gate').hidden = true;
        var foot = document.getElementById('userFoot');
        if (foot) {
          foot.innerHTML = '';
          var b = document.createElement('b'); b.textContent = A.user.nome || A.user.email; foot.appendChild(b);
          var r = document.createElement('span'); r.className = 'role'; r.textContent = A.user.role === 'admin' ? 'Administrador' : 'Comercial'; foot.appendChild(r);
          var s = document.createElement('button'); s.type = 'button'; s.textContent = 'Sair'; s.onclick = A.signOut; foot.appendChild(s);
        }
        if (!started) { started = true; onReady(A.user); }
      }).catch(function (e) {
        if (window.console) console.error('perfil', e);
        gate('<h3>Não foi possível verificar seu acesso</h3><p>Verifique a conexão e tente de novo.</p>' +
             '<button class="btn btn-primary" onclick="location.reload()">Tentar de novo</button>');
      });
    });
  };
})();
