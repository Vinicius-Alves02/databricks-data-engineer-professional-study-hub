/* =====================================================================
   Databricks Data Engineer Professional — Study Hub  (app.js)
   Módulos: STORAGE_MANAGER · APP_STATE · THEME_MANAGER · PROGRESS_MANAGER
            BOOKMARK_MANAGER · NAVIGATION · SEARCH_ENGINE · RENDERERS
   Sem dependências externas. Funciona via file://.
   Não contém QUESTION_BANK / QUIZ_ENGINE / pontuação (fora do escopo).
   ===================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------ DATA */
  var DATA;
  try { DATA = JSON.parse(document.getElementById('hub-data').textContent); }
  catch (e) { document.getElementById('main').innerHTML = '<p class="notice">Falha ao carregar os dados embutidos: ' + e.message + '</p>'; return; }
  var TOPICS = DATA.topics, DOMAINS = DATA.domains;
  var TOPIC = {}; TOPICS.forEach(function (t) { TOPIC[t.id] = t; });
  var DOMAIN = {}; DOMAINS.forEach(function (d) { DOMAIN[d.id] = d; });
  var OBJ = {}; DOMAINS.forEach(function (d) { d.objectives.forEach(function (o) { OBJ[o.id] = { d: d, o: o }; }); });
  var DOMAIN_TOPICS = function (id) { return TOPICS.filter(function (t) { return t.domain === id && t.section === 'domain'; }); };
  var REF_TOPICS = TOPICS.filter(function (t) { return t.section === 'ref'; });
  var ORDERED = []; DOMAINS.forEach(function (d) { ORDERED = ORDERED.concat(DOMAIN_TOPICS(d.id)); }); ORDERED = ORDERED.concat(REF_TOPICS);

  /* ------------------------------------------------------------ helpers */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function fmtDate(ts) { try { return new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200); }
  function domBadge(d) { return '<span class="badge dom" style="background:' + d.color + '">D' + d.id + ' · ' + d.weight + '%</span>'; }

  /* ------------------------------------------------------------ STORAGE_MANAGER */
  var STORAGE_MANAGER = (function () {
    var KEY = 'dbx-de-pro-study-hub:v1', mem = null, ok = false;
    try { var k = '__t'; window.localStorage.setItem(k, '1'); window.localStorage.removeItem(k); ok = true; } catch (e) { ok = false; }
    function blank() { return { v: 1, studied: {}, fav: {}, review: {}, visited: {}, recent: [], theme: null, last: null }; }
    function load() {
      if (!ok) { mem = mem || blank(); return mem; }
      try { var raw = window.localStorage.getItem(KEY); var s = raw ? JSON.parse(raw) : blank(); return sanitize(s) || blank(); }
      catch (e) { return blank(); }
    }
    function save(s) {
      if (!ok) { mem = s; return false; }
      try { window.localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { ok = false; mem = s; return false; }
    }
    function sanitize(s) {
      if (!s || typeof s !== 'object' || s.v !== 1) return null;
      var out = blank();
      ['studied', 'fav', 'review', 'visited'].forEach(function (k) {
        if (s[k] && typeof s[k] === 'object') Object.keys(s[k]).forEach(function (id) { if (TOPIC[id] && typeof s[k][id] === 'number') out[k][id] = s[k][id]; });
      });
      if (Array.isArray(s.recent)) out.recent = s.recent.filter(function (id) { return typeof id === 'string' && TOPIC[id]; }).slice(0, 12);
      if (s.theme === 'dark' || s.theme === 'light') out.theme = s.theme;
      if (typeof s.last === 'string') out.last = s.last.slice(0, 200);
      return out;
    }
    return { load: load, save: save, sanitize: sanitize, blank: blank, persistent: function () { return ok; }, KEY: KEY };
  })();

  /* ------------------------------------------------------------ APP_STATE */
  var APP_STATE = STORAGE_MANAGER.load();
  function commit() { STORAGE_MANAGER.save(APP_STATE); }

  /* ------------------------------------------------------------ THEME_MANAGER */
  var THEME_MANAGER = {
    init: function () {
      var t = APP_STATE.theme;
      if (!t) { try { t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) { t = 'light'; } }
      this.apply(t);
      $('#themeBtn').addEventListener('click', function () { THEME_MANAGER.toggle(); });
    },
    apply: function (t) { document.documentElement.setAttribute('data-theme', t); var b = $('#themeBtn'); if (b) { b.textContent = t === 'dark' ? '☀' : '☾'; b.setAttribute('aria-label', t === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'); } },
    toggle: function () {
      var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      this.apply(t); APP_STATE.theme = t; commit(); toast(t === 'dark' ? 'Tema escuro' : 'Tema claro');
    }
  };

  /* ------------------------------------------------------------ PROGRESS_MANAGER / BOOKMARK_MANAGER */
  var PROGRESS_MANAGER = {
    isStudied: function (id) { return !!APP_STATE.studied[id]; },
    toggleStudied: function (id) { if (APP_STATE.studied[id]) delete APP_STATE.studied[id]; else APP_STATE.studied[id] = Date.now(); commit(); },
    visit: function (id) {
      APP_STATE.visited[id] = Date.now();
      APP_STATE.recent = [id].concat(APP_STATE.recent.filter(function (x) { return x !== id; })).slice(0, 12);
      commit();
    },
    domain: function (did) {
      var ts = DOMAIN_TOPICS(did); var n = ts.filter(function (t) { return APP_STATE.studied[t.id]; }).length;
      return { done: n, total: ts.length, pct: ts.length ? Math.round(100 * n / ts.length) : 0 };
    },
    overall: function () {
      var ts = TOPICS; var n = ts.filter(function (t) { return APP_STATE.studied[t.id]; }).length;
      return { done: n, total: ts.length, pct: ts.length ? Math.round(100 * n / ts.length) : 0 };
    },
    /* progresso ponderado pelo peso oficial de cada domínio (só leitura/estudo, não desempenho) */
    weighted: function () {
      var s = 0; DOMAINS.forEach(function (d) { s += d.weight * PROGRESS_MANAGER.domain(d.id).pct / 100; }); return Math.round(s);
    }
  };
  var BOOKMARK_MANAGER = {
    toggle: function (kind, id) { var m = APP_STATE[kind]; if (m[id]) delete m[id]; else m[id] = Date.now(); commit(); return !!m[id]; },
    has: function (kind, id) { return !!APP_STATE[kind][id]; },
    list: function (kind) { var m = APP_STATE[kind]; return Object.keys(m).filter(function (id) { return TOPIC[id]; }).sort(function (a, b) { return m[b] - m[a]; }); }
  };

  /* ------------------------------------------------------------ NAVIGATION */
  var NAVIGATION = {
    buildSidebar: function () {
      var cur = location.hash;
      var h = '<div class="nav">';
      h += '<div class="nav-group">Visão geral</div>';
      h += link('#/home', '⌂', 'Dashboard') + link('#/blueprint', '▤', 'Exam Blueprint') + link('#/course', '▶', 'Trilha do curso Udemy');
      h += '<div class="nav-group">Domínios oficiais</div>';
      DOMAINS.forEach(function (d) {
        var p = PROGRESS_MANAGER.domain(d.id);
        var open = cur.indexOf('#/domain/' + d.id) === 0 || DOMAIN_TOPICS(d.id).some(function (t) { return cur.indexOf('#/topic/' + t.id) === 0; });
        h += '<details' + (open ? ' open' : '') + '><summary data-href="#/domain/' + d.id + '"><span class="dnum" style="background:' + d.color + '">' + d.id + '</span><span class="dname">' + esc(d.short) + '</span><span class="dw">' + d.weight + '%</span></summary>';
        h += '<div class="mini-bar" title="' + p.done + '/' + p.total + ' estudados"><i style="width:' + p.pct + '%"></i></div>';
        h += '<div class="sub"><a href="#/domain/' + d.id + '" data-r="#/domain/' + d.id + '"><span class="chk"></span>Visão do domínio</a>';
        DOMAIN_TOPICS(d.id).forEach(function (t) {
          h += '<a href="#/topic/' + t.id + '" data-r="#/topic/' + t.id + '"><span class="chk" aria-label="' + (PROGRESS_MANAGER.isStudied(t.id) ? 'estudado' : '') + '">' + (PROGRESS_MANAGER.isStudied(t.id) ? '✓' : '') + '</span>' + esc(t.title) + '</a>';
        });
        h += '</div></details>';
      });
      h += '<div class="nav-group">Referência</div>';
      var refOpen = REF_TOPICS.some(function (t) { return cur.indexOf('#/topic/' + t.id) === 0; });
      h += '<details' + (refOpen ? ' open' : '') + '><summary><span aria-hidden="true">◈</span><span class="dname">Fundamentos e referências</span></summary><div class="sub">';
      REF_TOPICS.forEach(function (t) { h += '<a href="#/topic/' + t.id + '" data-r="#/topic/' + t.id + '"><span class="chk">' + (PROGRESS_MANAGER.isStudied(t.id) ? '✓' : '') + '</span>' + esc(t.title) + '</a>'; });
      h += '</div></details>';
      h += link('#/api', '{ }', 'Catálogo de APIs e comandos') + link('#/glossary', 'Aa', 'Glossário e nomenclatura') + link('#/compare', '⇄', 'Comparativos e decisões') + link('#/diagrams', '◫', 'Diagramas') + link('#/sources', '↗', 'Referências oficiais');
      h += '<div class="nav-group">Pessoal</div>';
      h += link('#/saved', '★', 'Favoritos e revisão') + link('#/data', '⇅', 'Progresso e dados locais');
      h += '</div>';
      $('#sidebar').innerHTML = h;
      $$('#sidebar summary[data-href]').forEach(function (s) {
        s.addEventListener('dblclick', function () { location.hash = s.getAttribute('data-href'); });
      });
      this.markActive();
      function link(href, icon, label) { return '<a href="' + href + '" data-r="' + href + '"><span aria-hidden="true" style="width:22px;text-align:center">' + icon + '</span>' + esc(label) + '</a>'; }
    },
    markActive: function () {
      var cur = location.hash || '#/home';
      $$('#sidebar a').forEach(function (a) {
        var r = a.getAttribute('data-r'); var on = r && (cur === r || cur.indexOf(r + '/') === 0);
        a.classList.toggle('active', !!on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
    },
    parse: function () {
      var h = decodeURIComponent((location.hash || '#/home').slice(2)); var parts = h.split('/');
      return { view: parts[0] || 'home', arg: parts[1] || '', anchor: parts.slice(2).join('/') };
    },
    go: function () {
      var r = this.parse(); var main = $('#main'); var fn = RENDERERS[r.view] || RENDERERS.notfound;
      $('#suggest').hidden = true; document.body.classList.remove('nav-open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); $('#scrim').hidden = true;
      try { main.innerHTML = fn(r.arg, r.anchor); }
      catch (e) { main.innerHTML = '<div class="page"><p class="notice">Erro ao renderizar esta página: ' + esc(e.message) + '</p></div>'; if (window.console) console.error(e); }
      APP_STATE.last = location.hash; commit();
      if (RENDERERS['after_' + r.view]) RENDERERS['after_' + r.view](r.arg, r.anchor);
      enhance(main);
      var target = r.anchor || (r.view === 'blueprint' ? r.arg : '');
      if (target) { var el = document.getElementById(target); if (el) { el.scrollIntoView(); } else window.scrollTo(0, 0); }
      else window.scrollTo(0, 0);
      NAVIGATION.buildSidebar();
      main.focus({ preventScroll: true });
    }
  };

  /* ------------------------------------------------------------ SEARCH_ENGINE */
  var SEARCH_ENGINE = (function () {
    var IDX = null;
    var KINDS = { topic: 'Tópico', section: 'Seção', gloss: 'Glossário', api: 'API / comando', obj: 'Objetivo', cmp: 'Comparativo', dg: 'Diagrama', nom: 'Nomenclatura' };
    function build() {
      IDX = [];
      TOPICS.forEach(function (t) {
        IDX.push({ k: 'topic', t: t.title, a: [t.sub, t.tech.join(' '), t.classes.join(' '), t.course.join(' ')].join(' '), b: t.text, href: '#/topic/' + t.id, d: t.domain, tech: t.tech, id: t.id });
        t.toc.forEach(function (s) { IDX.push({ k: 'section', t: s.t, a: t.title, b: '', href: '#/topic/' + t.id + '/' + s.id, d: t.domain, tech: t.tech, id: t.id, ctx: t.title }); });
      });
      DATA.glossary.forEach(function (g) { IDX.push({ k: 'gloss', t: g.term, a: [g.abbr, g.old, g.also].join(' '), b: g.pt, href: '#/glossary/' + slug(g.term), d: g.domain || 0, tech: [] }); });
      DATA.api.forEach(function (x) { IDX.push({ k: 'api', t: x.name, a: [x.ns, x.scope, x.syntax].join(' '), b: [x.purpose, x.notes].join(' '), href: '#/api/' + slug(x.name), d: x.domain || 0, tech: [x.scope] }); });
      DOMAINS.forEach(function (d) { d.objectives.forEach(function (o) { IDX.push({ k: 'obj', t: o.id + ' — ' + o.pt, a: d.name, b: '', href: '#/blueprint/obj-' + o.id.replace('.', '-'), d: d.id, tech: [] }); }); });
      DATA.compares.forEach(function (c) { IDX.push({ k: 'cmp', t: c.title, a: '', b: c.html.replace(/<[^>]+>/g, ' '), href: '#/topic/' + c.topic + '/' + c.id, d: TOPIC[c.topic] ? TOPIC[c.topic].domain : 0, tech: [] }); });
      DATA.diagrams.forEach(function (c) { IDX.push({ k: 'dg', t: c.title, a: '', b: '', href: '#/topic/' + c.topic + '/' + c.id, d: TOPIC[c.topic] ? TOPIC[c.topic].domain : 0, tech: [] }); });
      DATA.nomenclature.forEach(function (n) { IDX.push({ k: 'nom', t: n.current, a: n.previous, b: n.rule, href: '#/glossary', d: 0, tech: [] }); });
      IDX.forEach(function (e) { e._t = norm(e.t); e._a = norm(e.a); e._b = norm(e.b); });
    }
    function query(q) {
      if (!IDX) build();
      var toks = norm(q).split(/\s+/).filter(function (x) { return x.length > 1 || /\d/.test(x); });
      if (!toks.length) return [];
      var res = [];
      IDX.forEach(function (e) {
        var score = 0, all = true;
        toks.forEach(function (tk) {
          var s = 0;
          if (e._t.indexOf(tk) >= 0) s += (e._t.indexOf(tk) === 0 ? 14 : 10);
          if (e._a.indexOf(tk) >= 0) s += 5;
          if (e._b) { var c = count(e._b, tk); if (c) s += Math.min(6, 1 + Math.log2(c + 1)); }
          if (!s) all = false; score += s;
        });
        if (all && score) { var w = { topic: 1.3, api: 1.2, gloss: 1.15, section: 1.0, obj: 1.0, cmp: 1.05, dg: .9, nom: 1.1 }[e.k] || 1; res.push({ e: e, s: score * w }); }
      });
      res.sort(function (a, b) { return b.s - a.s; });
      return res.map(function (r) { return r.e; });
    }
    function count(hay, n) { var c = 0, i = hay.indexOf(n); while (i >= 0 && c < 50) { c++; i = hay.indexOf(n, i + n.length); } return c; }
    function snippet(e, q) {
      var src = e.b || e.a || ''; if (!src) return e.ctx ? 'em: ' + e.ctx : '';
      var tk = norm(q).split(/\s+/).filter(Boolean)[0] || ''; var i = norm(src).indexOf(tk);
      var s = i < 0 ? src.slice(0, 160) : (i > 60 ? '…' : '') + src.slice(Math.max(0, i - 60), i + 120) + '…';
      return s;
    }
    function hl(text, q) {
      var out = esc(text); norm(q).split(/\s+/).filter(function (x) { return x.length > 1; }).forEach(function (tk) {
        // destaque aproximado (sem acentos): percorre texto normalizado mantendo índices
        var n = norm(out), idx = n.indexOf(tk); if (idx < 0) return;
        if (n.length !== out.length) return; // segurança: só destaca se o mapeamento 1:1 é preservado
        out = out.slice(0, idx) + '<mark>' + out.slice(idx, idx + tk.length) + '</mark>' + out.slice(idx + tk.length);
      });
      return out;
    }
    return { query: query, snippet: snippet, hl: hl, KINDS: KINDS };
  })();
  function slug(s) { return norm(s).replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); }

  /* ------------------------------------------------------------ RENDERERS */
  var RENDERERS = {};

  RENDERERS.home = function () {
    var ov = PROGRESS_MANAGER.overall();
    var h = '<div class="page wide">';
    if (!STORAGE_MANAGER.persistent()) h += '<div class="notice">O navegador bloqueou o <code>localStorage</code> neste contexto (comum em alguns navegadores ao abrir via <code>file://</code>). O progresso fica apenas nesta sessão — use <a href="#/data">Exportar JSON</a> para guardar.</div>';
    h += '<p class="crumbs">Exam Guide de ' + esc(fmtGuide()) + ' · conferido em ' + esc(DATA.exam.checked) + '</p>';
    h += '<h1>' + esc(DATA.exam.name) + '</h1>';
    h += '<p class="lead">Central de estudo e consulta técnica, organizada pelos 9 domínios oficiais do Exam Guide. Conteúdo explicativo, exemplos, diagramas e referências oficiais — sem simulados ou pontuação.</p>';
    h += '<div class="cards">';
    h += '<div class="card"><div class="k">Tópicos estudados</div><div class="stat">' + ov.done + ' / ' + ov.total + '</div><div class="pbar"><i style="width:' + ov.pct + '%"></i></div></div>';
    h += '<div class="card"><div class="k">Cobertura ponderada pelos pesos</div><div class="stat">' + PROGRESS_MANAGER.weighted() + '%</div><p>Soma de (peso do domínio × % de tópicos estudados). Mede leitura, não desempenho.</p></div>';
    h += '<a class="card" href="#/saved"><div class="k">Favoritos · Revisar depois</div><div class="stat">' + BOOKMARK_MANAGER.list('fav').length + ' · ' + BOOKMARK_MANAGER.list('review').length + '</div><p>Abrir lista pessoal</p></a>';
    h += '<a class="card" href="#/blueprint"><div class="k">Objetivos oficiais rastreados</div><div class="stat">' + coveredCount() + ' / ' + objCount() + '</div><p>Ver blueprint e cobertura</p></a>';
    h += '</div>';

    h += '<div class="topic-grid" style="grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);max-width:none;gap:28px">';
    h += '<section><h2 style="margin-top:10px">Domínios e pesos oficiais</h2>';
    DOMAINS.forEach(function (d) {
      var p = PROGRESS_MANAGER.domain(d.id);
      h += '<a class="weight-row" href="#/domain/' + d.id + '"><span class="dnum" style="display:grid;place-items:center;width:26px;height:26px;border-radius:7px;color:#fff;font-weight:700;background:' + d.color + '">' + d.id + '</span>';
      h += '<span><strong style="font-size:14.5px">' + esc(d.name) + '</strong><br><span class="small muted">' + esc(d.pt) + ' · estudado ' + p.done + '/' + p.total + '</span>';
      h += '<div class="wbar"><i style="width:' + (d.weight / 23 * 100) + '%;background:' + d.color + '"></i></div></span>';
      h += '<span style="text-align:right;font-weight:700">' + d.weight + '%</span></a>';
    });
    h += '<p class="small muted">Prioridade de estudo: domínios 1 (23%) e 5 (15%) são críticos. Os demais exigem cobertura integral dos objetivos.</p></section>';

    h += '<section><h2 style="margin-top:10px">Continuar</h2>';
    if (APP_STATE.recent.length) {
      h += '<ul>'; APP_STATE.recent.slice(0, 6).forEach(function (id) { var t = TOPIC[id]; h += '<li><a href="#/topic/' + id + '">' + esc(t.title) + '</a> <span class="small muted">' + fmtDate(APP_STATE.visited[id]) + '</span></li>'; }); h += '</ul>';
    } else h += '<p class="muted">Nenhum tópico acessado ainda. Sugestão: comece pelo <a href="#/domain/1">Domínio 1</a> ou pelos <a href="#/topic/ref-spark-fundamentals">fundamentos de Spark</a>.</p>';
    h += '<h2>Atalhos de maior peso</h2><div class="cards" style="grid-template-columns:1fr">';
    [1, 5].forEach(function (id) { var d = DOMAIN[id]; h += '<a class="card" href="#/domain/' + id + '">' + domBadge(d) + '<h3 style="margin-top:8px">' + esc(d.name) + '</h3><p>' + DOMAIN_TOPICS(id).length + ' tópicos · ' + d.objectives.length + ' objetivos</p></a>'; });
    h += '</div>';
    var rv = BOOKMARK_MANAGER.list('review');
    if (rv.length) { h += '<h2>Marcados para revisar</h2><ul>'; rv.slice(0, 6).forEach(function (id) { h += '<li><a href="#/topic/' + id + '">' + esc(TOPIC[id].title) + '</a></li>'; }); h += '</ul>'; }
    h += '</section></div>';
    h += '<hr><p class="small muted">Como usar: <kbd>/</kbd> foca a busca · marque tópicos como <em>Estudado</em>, <em>Favorito</em> ou <em>Revisar depois</em> · exporte seu progresso em <a href="#/data">Progresso e dados locais</a>. Os exemplos de código são para execução em ambiente Databricks/Spark real; nenhuma saída exibida aqui foi executada no navegador.</p>';
    h += '<p class="small muted">Build ' + esc(DATA.meta.version) + ' · ' + esc(DATA.meta.built) + '</p></div>';
    return h;
  };
  function fmtGuide() { var p = DATA.exam.guide_date.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function objCount() { var n = 0; DOMAINS.forEach(function (d) { n += d.objectives.length; }); return n; }
  function coveredCount() { var n = 0; DOMAINS.forEach(function (d) { d.objectives.forEach(function (o) { if ((DATA.coverage[o.id] || []).length) n++; }); }); return n; }

  RENDERERS.blueprint = function () {
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Exam Blueprint</p><h1>Exam Blueprint</h1>';
    h += '<p class="lead">Os nove domínios na ordem oficial, com pesos e objetivos (paráfrases em português) e os tópicos do Study Hub que explicam cada um.</p>';
    h += '<div class="meta-box"><dl>';
    h += '<dt>Guia de referência</dt><dd><a href="' + esc(DATA.exam.guide_url) + '" target="_blank" rel="noopener">' + esc(DATA.exam.guide_label) + '</a> (PDF oficial)</dd>';
    h += '<dt>Página oficial</dt><dd><a href="' + esc(DATA.exam.page_url) + '" target="_blank" rel="noopener">databricks.com/learn/certification/data-engineer-professional</a></dd>';
    h += '<dt>Conferido em</dt><dd>' + esc(DATA.exam.checked) + '</dd>';
    DATA.exam.format.forEach(function (f) { h += '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>'; });
    h += '</dl></div>';
    h += '<aside class="callout c-info"><div class="callout-title">Sobre os textos dos objetivos</div><p>Os objetivos abaixo são paráfrases fiéis em português; para a redação exata consulte o PDF. A numeração X.Y é do Study Hub e acompanha a ordem do guia. A Databricks não publica um percentual fixo de aprovação, e este Study Hub não estima nota.</p></aside>';
    DOMAINS.forEach(function (d) {
      h += '<h2 id="dom-' + d.id + '">' + domBadge(d) + ' ' + esc(d.name) + '</h2><p class="muted small">' + esc(d.pt) + ' · prioridade ' + esc(d.priority) + '</p>';
      d.objectives.forEach(function (o) {
        var ts = DATA.coverage[o.id] || [];
        h += '<div class="obj-row" id="obj-' + o.id.replace('.', '-') + '"><span class="oid">' + o.id + '</span><div>' + esc(o.pt) + ' <span class="cov ' + (ts.length ? 'ok' : 'no') + '">' + (ts.length ? '● rastreado' : '○ sem tópico') + '</span><div class="links">';
        ts.forEach(function (id) { var t = TOPIC[id]; h += '<a href="#/topic/' + id + '">' + (PROGRESS_MANAGER.isStudied(id) ? '✓ ' : '') + esc(t.title) + '</a>'; });
        h += '</div></div></div>';
      });
    });
    return h + '</div>';
  };

  RENDERERS.course = function () {
    var c = DATA.course;
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Trilha do curso</p><h1>Trilha do curso Udemy</h1>';
    h += '<p class="lead">' + esc(c.intro) + '</p>';
    h += '<div class="meta-box"><dl><dt>Curso</dt><dd><a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.name) + '</a></dd><dt>Carga informada</dt><dd>' + esc(c.size) + '</dd><dt>Papel no projeto</dt><dd>' + esc(c.role) + '</dd></dl></div>';
    h += '<aside class="callout c-warn"><div class="callout-title">Organização temática</div><p>' + esc(c.disclaimer) + '</p></aside>';
    c.blocks.forEach(function (b) {
      h += '<h2>' + esc(b.title) + '</h2>';
      h += '<div class="table-wrap"><table class="content"><thead><tr><th>Aula / assunto</th><th>Domínio(s)</th><th>Tópico(s) no Study Hub</th></tr></thead><tbody>';
      b.lessons.forEach(function (l) {
        h += '<tr><td>' + esc(l.title) + (l.note ? '<br><span class="small muted">' + esc(l.note) + '</span>' : '') + '</td><td>' + (l.domains || []).map(function (x) { return x ? 'D' + x : 'Ctx'; }).join(', ') + '</td><td>';
        h += (l.topics || []).map(function (id) { return TOPIC[id] ? '<a href="#/topic/' + id + '">' + esc(TOPIC[id].title) + '</a>' : ''; }).join('<br>') || '<span class="muted">—</span>';
        h += '</td></tr>';
      });
      h += '</tbody></table></div>';
    });
    if (c.gaps && c.gaps.length) {
      h += '<h2>Lacunas do curso em relação ao Exam Guide</h2><p>Objetivos oficiais sem aula correspondente evidente na ementa informada; o Study Hub cobre com conteúdo complementar:</p><ul>';
      c.gaps.forEach(function (g) { h += '<li><strong>' + esc(g.obj) + '</strong> — ' + esc(g.text) + (g.topic && TOPIC[g.topic] ? ' → <a href="#/topic/' + g.topic + '">' + esc(TOPIC[g.topic].title) + '</a>' : '') + '</li>'; });
      h += '</ul>';
    }
    return h + '</div>';
  };

  RENDERERS.domain = function (arg) {
    var d = DOMAIN[parseInt(arg, 10)]; if (!d) return RENDERERS.notfound();
    var p = PROGRESS_MANAGER.domain(d.id), ts = DOMAIN_TOPICS(d.id);
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Domínio ' + d.id + '</p>';
    h += '<div class="badges">' + domBadge(d) + '<span class="badge">Prioridade ' + esc(d.priority) + '</span><span class="badge">' + p.done + '/' + p.total + ' estudados</span></div>';
    h += '<h1>' + esc(d.name) + '</h1><p class="lead">' + esc(d.pt) + '</p>';
    h += '<div class="pbar" style="margin-bottom:20px"><i style="width:' + p.pct + '%"></i></div>';
    h += '<h2>Objetivos oficiais</h2>';
    d.objectives.forEach(function (o) {
      var tt = DATA.coverage[o.id] || [];
      h += '<div class="obj-row"><span class="oid">' + o.id + '</span><div>' + esc(o.pt) + '<div class="links">' + tt.map(function (id) { return '<a href="#/topic/' + id + '">' + esc(TOPIC[id].title) + '</a>'; }).join('') + '</div></div></div>';
    });
    h += '<h2>Tópicos</h2><div class="cards">';
    ts.forEach(function (t) {
      h += '<a class="card" href="#/topic/' + t.id + '"><div class="k">' + t.objectives.join(' · ') + (PROGRESS_MANAGER.isStudied(t.id) ? ' · ✓ estudado' : '') + '</div><h3>' + esc(t.title) + '</h3><p>' + esc(t.sub) + '</p></a>';
    });
    if (!ts.length) h += '<div class="empty">Conteúdo deste domínio ainda não implementado.</div>';
    return h + '</div></div>';
  };

  RENDERERS.topic = function (arg) {
    var t = TOPIC[arg]; if (!t) return RENDERERS.notfound();
    PROGRESS_MANAGER.visit(t.id);
    var d = DOMAIN[t.domain];
    var idx = ORDERED.indexOf(t), prev = ORDERED[idx - 1], next = ORDERED[idx + 1];
    var h = '<div class="topic-grid"><article class="page content" style="margin:0;max-width:none">';
    h += '<p class="crumbs"><a href="#/home">Início</a> › ' + (d ? '<a href="#/domain/' + d.id + '">Domínio ' + d.id + ' — ' + esc(d.short) + '</a>' : 'Referência') + '</p>';
    h += '<h1>' + esc(t.title) + '</h1>' + (t.sub ? '<p class="lead">' + esc(t.sub) + '</p>' : '');
    h += '<div class="badges">' + (d ? domBadge(d) : '') + t.classes.map(function (c) { return '<span class="badge cls-' + esc(c) + '">' + esc(c) + '</span>'; }).join('') + t.tech.map(function (c) { return '<span class="badge tech">' + esc(c) + '</span>'; }).join('') + '</div>';
    h += '<div class="actions" data-topic="' + t.id + '">';
    h += '<button type="button" class="btn st' + (PROGRESS_MANAGER.isStudied(t.id) ? ' on' : '') + '" data-act="studied" aria-pressed="' + PROGRESS_MANAGER.isStudied(t.id) + '">✓ ' + (PROGRESS_MANAGER.isStudied(t.id) ? 'Estudado' : 'Marcar como estudado') + '</button>';
    h += '<button type="button" class="btn fav' + (BOOKMARK_MANAGER.has('fav', t.id) ? ' on' : '') + '" data-act="fav" aria-pressed="' + BOOKMARK_MANAGER.has('fav', t.id) + '">★ Favorito</button>';
    h += '<button type="button" class="btn rev' + (BOOKMARK_MANAGER.has('review', t.id) ? ' on' : '') + '" data-act="review" aria-pressed="' + BOOKMARK_MANAGER.has('review', t.id) + '">↻ Revisar depois</button>';
    h += '</div>';
    h += '<div class="meta-box"><dl>';
    if (t.objectives.length) h += '<dt>Objetivos oficiais</dt><dd><ul class="obj-list">' + t.objectives.map(function (o) { return OBJ[o] ? '<li><a href="#/blueprint/obj-' + o.replace('.', '-') + '"><strong>' + o + '</strong></a> ' + esc(OBJ[o].o.pt) + '</li>' : ''; }).join('') + '</ul></dd>';
    if (t.course.length) h += '<dt>Curso Udemy</dt><dd>' + t.course.map(esc).join(' · ') + '</dd>';
    if (t.priority) h += '<dt>Prioridade</dt><dd>' + esc(t.priority) + (t.level ? ' · profundidade: ' + esc(t.level) : '') + '</dd>';
    h += '<dt>Validação</dt><dd>' + esc(t.status) + (t.validated ? ' · fontes conferidas em ' + esc(t.validated) : '') + '</dd>';
    h += '</dl></div>';
    h += t.html;
    if (t.reflect && t.reflect.length) {
      h += '<section class="reflect" aria-labelledby="reflect-h"><h2 id="reflect-h">Para refletir</h2><p class="small muted">Perguntas abertas para consolidar o raciocínio. Não há pontuação — abra os pontos-chave só depois de pensar.</p>';
      t.reflect.forEach(function (q, i) { h += '<div class="q">' + q.q + (q.a ? '<details><summary>Pontos-chave para comparar</summary><div>' + q.a + '</div></details>' : '') + '</div>'; });
      h += '</section>';
    }
    if (t.refs.length) { h += '<section class="refs"><h2 id="referencias">Referências oficiais</h2><ul>' + t.refs.map(function (r) { return '<li><a href="' + esc(r.u) + '" target="_blank" rel="noopener">' + esc(r.t) + '</a></li>'; }).join('') + '</ul></section>'; }
    if (t.related.length) { h += '<section><h2 id="relacionados">Tópicos relacionados</h2><p>' + t.related.filter(function (r) { return TOPIC[r]; }).map(function (r) { return '<a class="badge" href="#/topic/' + r + '">' + esc(TOPIC[r].title) + '</a>'; }).join(' ') + '</p></section>'; }
    h += '<nav class="pager" aria-label="Tópico anterior e próximo">' + (prev ? '<a href="#/topic/' + prev.id + '"><small>← Anterior</small>' + esc(prev.title) + '</a>' : '<span></span>') + (next ? '<a class="next" href="#/topic/' + next.id + '"><small>Próximo →</small>' + esc(next.title) + '</a>' : '<span></span>') + '</nav>';
    h += '</article><aside class="toc" aria-label="Nesta página"><div class="k">Nesta página</div>';
    t.toc.forEach(function (s) { h += '<a class="l' + s.l + '" href="#/topic/' + t.id + '/' + s.id + '" data-sec="' + s.id + '">' + esc(s.t) + '</a>'; });
    if (t.reflect && t.reflect.length) h += '<a class="l2" href="#/topic/' + t.id + '/reflect-h" data-sec="reflect-h">Para refletir</a>';
    h += '</aside></div>';
    return h;
  };
  RENDERERS.after_topic = function (arg) {
    $$('.actions .btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-act'), id = arg, on;
        if (act === 'studied') { PROGRESS_MANAGER.toggleStudied(id); on = PROGRESS_MANAGER.isStudied(id); b.innerHTML = '✓ ' + (on ? 'Estudado' : 'Marcar como estudado'); toast(on ? 'Marcado como estudado' : 'Marcação removida'); }
        else { on = BOOKMARK_MANAGER.toggle(act, id); toast(on ? (act === 'fav' ? 'Adicionado aos favoritos' : 'Marcado para revisar') : 'Removido'); }
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
        NAVIGATION.buildSidebar();
      });
    });
    // scrollspy do sumário
    if ('IntersectionObserver' in window) {
      var links = {}; $$('.toc a').forEach(function (a) { links[a.getAttribute('data-sec')] = a; });
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting && links[e.target.id]) { $$('.toc a.cur').forEach(function (x) { x.classList.remove('cur'); }); links[e.target.id].classList.add('cur'); } });
      }, { rootMargin: '-70px 0px -70% 0px' });
      $$('.content h2[id], .content h3[id]').forEach(function (h) { io.observe(h); });
    }
  };

  RENDERERS.saved = function () {
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Favoritos e revisão</p><h1>Favoritos e revisão</h1>';
    [['fav', '★ Favoritos'], ['review', '↻ Revisar depois'], ['studied', '✓ Estudados']].forEach(function (k) {
      var l = BOOKMARK_MANAGER.list(k[0]);
      h += '<h2>' + k[1] + ' <span class="muted small">(' + l.length + ')</span></h2>';
      if (!l.length) h += '<div class="empty">Nada aqui ainda.</div>';
      else { h += '<ul>'; l.forEach(function (id) { var t = TOPIC[id]; h += '<li><a href="#/topic/' + id + '">' + esc(t.title) + '</a> <span class="small muted">' + (t.domain ? 'D' + t.domain + ' · ' : '') + fmtDate(APP_STATE[k[0]][id]) + '</span></li>'; }); h += '</ul>'; }
    });
    return h + '</div>';
  };

  RENDERERS.data = function () {
    var ov = PROGRESS_MANAGER.overall();
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Progresso e dados locais</p><h1>Progresso e dados locais</h1>';
    h += '<p class="lead">Seu progresso de <strong>estudo</strong> (tópicos estudados, favoritos, revisão, histórico e tema) fica apenas neste navegador.</p>';
    h += '<div class="meta-box"><dl><dt>Persistência</dt><dd>' + (STORAGE_MANAGER.persistent() ? '✓ localStorage disponível (chave <code>' + STORAGE_MANAGER.KEY + '</code>)' : '⚠ localStorage indisponível — dados apenas nesta sessão') + '</dd>';
    h += '<dt>Estudados</dt><dd>' + ov.done + ' de ' + ov.total + ' tópicos</dd><dt>Sincronização</dt><dd>Não há sincronização entre navegadores/dispositivos. Use exportar/importar.</dd></dl></div>';
    h += '<h2>Por domínio</h2><div class="table-wrap"><table class="content"><thead><tr><th>Domínio</th><th>Peso</th><th>Estudados</th><th style="width:40%">Progresso</th></tr></thead><tbody>';
    DOMAINS.forEach(function (d) { var p = PROGRESS_MANAGER.domain(d.id); h += '<tr><td><a href="#/domain/' + d.id + '">D' + d.id + ' — ' + esc(d.short) + '</a></td><td>' + d.weight + '%</td><td>' + p.done + '/' + p.total + '</td><td><div class="pbar"><i style="width:' + p.pct + '%"></i></div></td></tr>'; });
    h += '</tbody></table></div>';
    h += '<h2>Exportar / importar</h2><div class="actions"><button class="btn primary" id="expBtn" type="button">⇩ Exportar JSON</button><label class="btn" for="impFile">⇧ Importar JSON</label><input id="impFile" type="file" accept="application/json,.json" class="sr-only"></div>';
    h += '<p class="small muted">A importação valida o formato e descarta IDs de tópicos inexistentes. Ela substitui o progresso atual.</p>';
    h += '<h2>Apagar progresso</h2><p>Remove estudados, favoritos, revisão e histórico deste navegador.</p><div class="actions"><button class="btn danger" id="resetBtn" type="button">Apagar progresso…</button></div>';
    return h + '</div>';
  };
  RENDERERS.after_data = function () {
    $('#expBtn').addEventListener('click', function () {
      var payload = JSON.stringify({ app: 'dbx-de-pro-study-hub', exported: new Date().toISOString(), state: APP_STATE }, null, 2);
      try {
        var blob = new Blob([payload], { type: 'application/json' }); var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'study-hub-progresso-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('Arquivo exportado');
      } catch (e) { toast('Falha ao exportar: ' + e.message); }
    });
    $('#impFile').addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var obj = JSON.parse(rd.result); var st = STORAGE_MANAGER.sanitize(obj && obj.state ? obj.state : obj);
          if (!st || obj.app && obj.app !== 'dbx-de-pro-study-hub') throw new Error('formato não reconhecido');
          APP_STATE = st; commit(); THEME_MANAGER.apply(APP_STATE.theme || document.documentElement.getAttribute('data-theme'));
          toast('Progresso importado'); NAVIGATION.go();
        } catch (e) { toast('Importação recusada: ' + e.message); }
      };
      rd.onerror = function () { toast('Não foi possível ler o arquivo'); };
      rd.readAsText(f);
    });
    var rb = $('#resetBtn'), armed = false, tm;
    rb.addEventListener('click', function () {
      if (!armed) { armed = true; rb.textContent = 'Clique novamente para confirmar'; tm = setTimeout(function () { armed = false; rb.textContent = 'Apagar progresso…'; }, 5000); return; }
      clearTimeout(tm); var theme = APP_STATE.theme; APP_STATE = STORAGE_MANAGER.blank(); APP_STATE.theme = theme; commit(); toast('Progresso apagado'); NAVIGATION.go();
    });
  };

  RENDERERS.search = function (arg) {
    var q = arg || ''; $('#q').value = q;
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Busca</p><h1>Busca</h1>';
    h += '<div class="filters" id="sfilters"><input type="text" id="sq" value="' + esc(q) + '" aria-label="Termo de busca" style="flex:1;min-width:200px">';
    h += '<select id="sk" aria-label="Tipo de conteúdo"><option value="">Todos os tipos</option>' + Object.keys(SEARCH_ENGINE.KINDS).map(function (k) { return '<option value="' + k + '">' + SEARCH_ENGINE.KINDS[k] + '</option>'; }).join('') + '</select>';
    h += '<select id="sd" aria-label="Domínio"><option value="">Todos os domínios</option>' + DOMAINS.map(function (d) { return '<option value="' + d.id + '">D' + d.id + ' — ' + esc(d.short) + '</option>'; }).join('') + '<option value="0">Referência/geral</option></select>';
    h += '<select id="st" aria-label="Tecnologia"><option value="">Todas as tecnologias</option>' + techList().map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select>';
    h += '<select id="ss" aria-label="Situação de estudo"><option value="">Qualquer situação</option><option value="studied">Estudados</option><option value="not">Não estudados</option><option value="fav">Favoritos</option><option value="review">Revisar depois</option></select>';
    h += '</div><div id="sres"></div></div>';
    return h;
  };
  RENDERERS.after_search = function () {
    var run = function () {
      var q = $('#sq').value.trim(), k = $('#sk').value, d = $('#sd').value, tc = $('#st').value, s = $('#ss').value;
      var res = q ? SEARCH_ENGINE.query(q) : [];
      res = res.filter(function (e) {
        if (k && e.k !== k) return false;
        if (d !== '' && String(e.d) !== d) return false;
        if (tc && (!e.tech || e.tech.indexOf(tc) < 0)) return false;
        if (s) { if (!e.id) return false; if (s === 'studied' && !APP_STATE.studied[e.id]) return false; if (s === 'not' && APP_STATE.studied[e.id]) return false; if (s === 'fav' && !APP_STATE.fav[e.id]) return false; if (s === 'review' && !APP_STATE.review[e.id]) return false; }
        return true;
      });
      var h = '<p class="muted small">' + (q ? res.length + ' resultado(s) para “' + esc(q) + '”' : 'Digite um termo. A busca ignora acentos e encontra nomes atuais e antigos (ex.: “DLT”, “APPLY CHANGES”, “Asset Bundles”).') + '</p>';
      res.slice(0, 120).forEach(function (e) {
        h += '<div class="result"><span class="badge">' + SEARCH_ENGINE.KINDS[e.k] + '</span> ' + (e.d ? '<span class="badge">D' + e.d + '</span> ' : '') + '<a class="t" href="' + e.href + '">' + SEARCH_ENGINE.hl(e.t, q) + '</a><div class="s">' + SEARCH_ENGINE.hl(SEARCH_ENGINE.snippet(e, q), q) + '</div></div>';
      });
      $('#sres').innerHTML = h;
    };
    ['sq', 'sk', 'sd', 'st', 'ss'].forEach(function (id) { $('#' + id).addEventListener(id === 'sq' ? 'input' : 'change', run); });
    run();
  };
  function techList() { var s = {}; TOPICS.forEach(function (t) { t.tech.forEach(function (x) { s[x] = 1; }); }); return Object.keys(s).sort(); }

  RENDERERS.glossary = function (arg) {
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Glossário e nomenclatura</p><h1>Glossário e nomenclatura</h1>';
    h += '<p class="lead">Termos em inglês com explicação em português, siglas e nomes atuais/anteriores. Nomes antigos aparecem em cursos e questões: reconheça-os, mas use a nomenclatura vigente.</p>';
    h += '<h2 id="nomenclatura">Evolução de nomenclatura</h2><div class="table-wrap"><table class="content"><thead><tr><th>Nome atual / vigente</th><th>Nome anterior ou relacionado</th><th>Como interpretar</th><th>Validado</th></tr></thead><tbody>';
    DATA.nomenclature.forEach(function (n) { h += '<tr><td><strong>' + esc(n.current) + '</strong></td><td>' + esc(n.previous) + '</td><td>' + esc(n.rule) + (n.ref ? ' <a href="' + esc(n.ref) + '" target="_blank" rel="noopener">↗</a>' : '') + '</td><td>' + esc(n.validated) + '</td></tr>'; });
    h += '</tbody></table></div>';
    h += '<h2 id="termos">Termos</h2><div class="filters"><input type="text" id="gq" placeholder="Filtrar termos…" aria-label="Filtrar glossário" style="flex:1"><select id="gd" aria-label="Domínio"><option value="">Todos os domínios</option>' + DOMAINS.map(function (d) { return '<option value="' + d.id + '">D' + d.id + ' — ' + esc(d.short) + '</option>'; }).join('') + '</select></div><div id="glist">';
    var letters = {};
    DATA.glossary.slice().sort(function (a, b) { return a.term.localeCompare(b.term); }).forEach(function (g) {
      var L = norm(g.term.charAt(0)).toUpperCase();
      h += '<div class="gloss-item" id="' + slug(g.term) + '" data-d="' + (g.domain || 0) + '" data-s="' + esc(norm([g.term, g.abbr, g.old, g.also, g.pt].join(' '))) + '"' + (letters[L] ? '' : ' data-l="' + L + '"') + '><h3>' + esc(g.term) + (g.abbr ? ' <span class="alias">(' + esc(g.abbr) + ')</span>' : '') + '</h3>';
      letters[L] = 1;
      if (g.old) h += '<div class="alias">Nome anterior / relacionado: ' + esc(g.old) + '</div>';
      h += g.pt_html;
      h += '<div class="small muted">' + (g.domain ? 'Domínio ' + g.domain + ' · ' : '') + (g.topics || []).filter(function (x) { return TOPIC[x]; }).map(function (x) { return '<a href="#/topic/' + x + '">' + esc(TOPIC[x].title) + '</a>'; }).join(' · ') + (g.ref ? ' · <a href="' + esc(g.ref) + '" target="_blank" rel="noopener">doc oficial ↗</a>' : '') + '</div></div>';
    });
    return h + '</div></div>';
  };
  RENDERERS.after_glossary = function (arg) {
    var f = function () { var q = norm($('#gq').value), d = $('#gd').value; $$('#glist .gloss-item').forEach(function (el) { el.hidden = (q && el.getAttribute('data-s').indexOf(q) < 0) || (d && el.getAttribute('data-d') !== d); }); };
    $('#gq').addEventListener('input', f); $('#gd').addEventListener('change', f);
    if (arg) { var el = document.getElementById(arg); if (el) setTimeout(function () { el.scrollIntoView(); el.style.outline = '2px solid var(--focus)'; }, 30); }
  };

  RENDERERS.api = function (arg) {
    var groups = {}; DATA.api.forEach(function (a) { (groups[a.group] = groups[a.group] || []).push(a); });
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Catálogo de APIs e comandos</p><h1>Catálogo de APIs, SQL e comandos</h1>';
    h += '<p class="lead">Referência rápida e pesquisável. Cada entrada indica escopo (Apache Spark, Delta Lake, Databricks, Lakeflow, Unity Catalog), compatibilidade e fonte oficial.</p>';
    h += '<div class="filters"><input type="text" id="aq" placeholder="Filtrar (nome, finalidade, sintaxe)…" aria-label="Filtrar APIs" style="flex:1"><select id="ag" aria-label="Grupo"><option value="">Todos os grupos</option>' + Object.keys(groups).map(function (g) { return '<option>' + esc(g) + '</option>'; }).join('') + '</select></div>';
    h += '<p class="small">' + Object.keys(groups).map(function (g) { return '<a class="badge" href="#/api/grp-' + slug(g) + '">' + esc(g) + ' (' + groups[g].length + ')</a>'; }).join(' ') + '</p><div id="alist">';
    Object.keys(groups).forEach(function (g) {
      h += '<h2 id="grp-' + slug(g) + '" data-g="' + esc(g) + '">' + esc(g) + '</h2>';
      groups[g].forEach(function (a) {
        h += '<div class="api-item" id="' + slug(a.name) + '" data-g="' + esc(g) + '" data-s="' + esc(norm([a.name, a.ns, a.purpose, a.syntax, a.notes].join(' '))) + '"><h3><code>' + esc(a.name) + '</code></h3>';
        h += '<div class="badges"><span class="badge cls-' + (a.scope === 'Apache Spark' ? 'APACHE-SPARK' : a.scope === 'Delta Lake' ? 'DELTA-LAKE' : 'PLATAFORMA') + '">' + esc(a.scope) + '</span>' + (a.domain ? '<span class="badge">D' + a.domain + '</span>' : '') + (a.ns ? '<span class="badge tech">' + esc(a.ns) + '</span>' : '') + '</div>';
        h += a.purpose_html || '';
        if (a.syntax) h += '<div class="sig">' + esc(a.syntax) + '</div>';
        h += '<dl>';
        if (a.params) h += '<dt>Parâmetros</dt><dd>' + (Array.isArray(a.params) ? '<ul style="margin:0;padding-left:1.1em">' + a.params.map(function (p) { return '<li><code>' + esc(p[0]) + '</code> — ' + esc(p[1]) + '</li>'; }).join('') + '</ul>' : esc(a.params)) + '</dd>';
        if (a.returns) h += '<dt>Retorno</dt><dd>' + esc(a.returns) + '</dd>';
        if (a.notes_html) h += '<dt>Notas</dt><dd>' + a.notes_html + '</dd>';
        if (a.compat_html) h += '<dt>Compatib.</dt><dd>' + a.compat_html + '</dd>';
        if (a.topic && TOPIC[a.topic]) h += '<dt>Estudo</dt><dd><a href="#/topic/' + a.topic + '">' + esc(TOPIC[a.topic].title) + '</a></dd>';
        if (a.ref) h += '<dt>Fonte</dt><dd><a href="' + esc(a.ref) + '" target="_blank" rel="noopener">documentação oficial ↗</a></dd>';
        h += '</dl>' + (a.example_html || '') + '</div>';
      });
    });
    return h + '</div></div>';
  };
  RENDERERS.after_api = function (arg) {
    var f = function () { var q = norm($('#aq').value), g = $('#ag').value; $$('#alist .api-item').forEach(function (el) { el.hidden = (q && el.getAttribute('data-s').indexOf(q) < 0) || (g && el.getAttribute('data-g') !== g); }); $$('#alist h2').forEach(function (h2) { h2.hidden = g && h2.getAttribute('data-g') !== g; }); };
    $('#aq').addEventListener('input', f); $('#ag').addEventListener('change', f);
    if (arg) { var el = document.getElementById(arg); if (el) setTimeout(function () { el.scrollIntoView(); }, 30); }
  };

  RENDERERS.compare = function () {
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Comparativos</p><h1>Comparativos e decisões arquiteturais</h1>';
    h += '<p class="lead">Todas as tabelas comparativas do Study Hub em um só lugar. Nenhuma alternativa é universalmente superior: leia os critérios de escolha e siga para o tópico de origem para o contexto completo.</p>';
    h += '<div class="filters"><input type="text" id="cq" placeholder="Filtrar comparativos…" aria-label="Filtrar comparativos" style="flex:1"></div><div id="clist">';
    h += '<ul>' + DATA.compares.map(function (c) { return '<li data-s="' + esc(norm(c.title)) + '"><a href="#/compare/' + c.id + '">' + esc(c.title) + '</a> <span class="small muted">— ' + esc(TOPIC[c.topic].title) + '</span></li>'; }).join('') + '</ul>';
    DATA.compares.forEach(function (c) {
      h += '<div class="compare content" id="' + c.id + '" data-s="' + esc(norm(c.title + ' ' + c.html.replace(/<[^>]+>/g, ' '))) + '"><h2 style="font-size:18px">⇄ ' + esc(c.title) + '</h2><p class="small">Origem: <a href="#/topic/' + c.topic + '/' + c.id + '">' + esc(TOPIC[c.topic].title) + '</a></p><div class="table-wrap">' + c.html + '</div></div>';
    });
    return h + '</div></div>';
  };
  RENDERERS.after_compare = function (arg) {
    $('#cq').addEventListener('input', function () { var q = norm(this.value); $$('#clist [data-s]').forEach(function (el) { el.hidden = q && el.getAttribute('data-s').indexOf(q) < 0; }); });
    if (arg) { var el = document.getElementById(arg); if (el) setTimeout(function () { el.scrollIntoView(); }, 30); }
  };

  RENDERERS.diagrams = function () {
    var h = '<div class="page wide"><p class="crumbs"><a href="#/home">Início</a> › Diagramas</p><h1>Diagramas</h1><p class="lead">Diagramas SVG que explicam arquitetura, fluxo e relações. Clique no título para abrir o tópico com a explicação.</p><div class="gallery">';
    DATA.diagrams.forEach(function (d) { h += '<figure class="diagram"><div class="dg-wrap">' + d.svg + '</div><figcaption><a href="#/topic/' + d.topic + '/' + d.id + '">' + esc(d.title) + '</a><br><span class="small">' + esc(TOPIC[d.topic].title) + '</span></figcaption></figure>'; });
    return h + '</div></div>';
  };

  RENDERERS.sources = function () {
    var h = '<div class="page"><p class="crumbs"><a href="#/home">Início</a> › Referências oficiais</p><h1>Referências oficiais</h1>';
    h += '<p class="lead">Hierarquia de autoridade: Exam Guide vigente → documentação Databricks → Apache Spark → Delta Lake → curso Udemy (trilha complementar). Os links abrem a internet; o Study Hub continua funcionando offline.</p>';
    DATA.sources.groups.forEach(function (g) {
      h += '<h2>' + esc(g.title) + '</h2><ul>';
      g.items.forEach(function (s) { h += '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' + (s.note ? ' — <span class="muted">' + esc(s.note) + '</span>' : '') + (s.checked ? ' <span class="small muted">(conferido em ' + esc(s.checked) + ')</span>' : '') + '</li>'; });
      h += '</ul>';
    });
    h += '<h2>Referências por tópico</h2><p class="small muted">Lista consolidada a partir dos tópicos.</p>';
    ORDERED.forEach(function (t) { if (t.refs.length) h += '<details class="more"><summary>' + (t.domain ? 'D' + t.domain + ' · ' : '') + esc(t.title) + ' (' + t.refs.length + ')</summary><div class="more-body"><ul>' + t.refs.map(function (r) { return '<li><a href="' + esc(r.u) + '" target="_blank" rel="noopener">' + esc(r.t) + '</a></li>'; }).join('') + '</ul></div></details>'; });
    return h + '</div>';
  };

  RENDERERS.notfound = function () { return '<div class="page"><h1>Página não encontrada</h1><p><a href="#/home">Voltar ao início</a></p></div>'; };

  /* ------------------------------------------------------------ enhancers (copy, links) */
  function enhance(root) {
    $$('.copy', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.closest('.code').querySelector('pre').innerText;
        var done = function () { b.textContent = 'Copiado ✓'; setTimeout(function () { b.textContent = 'Copiar'; }, 1500); };
        var fallback = function () {
          var ta = document.createElement('textarea'); ta.value = code; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } ta.remove();
          if (ok) done(); else toast('Cópia bloqueada pelo navegador — selecione o texto manualmente');
        };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(code).then(done, fallback); else fallback();
      });
    });
  }

  /* ------------------------------------------------------------ search box (topbar) */
  (function () {
    var inp = $('#q'), box = $('#suggest'), sel = -1, items = [];
    function close() { box.hidden = true; sel = -1; inp.setAttribute('aria-expanded', 'false'); }
    function render() {
      var q = inp.value.trim(); if (q.length < 2) { close(); return; }
      items = SEARCH_ENGINE.query(q).slice(0, 8);
      var h = items.map(function (e, i) { return '<a role="option" id="sg' + i + '" href="' + e.href + '"><span class="s-kind">' + SEARCH_ENGINE.KINDS[e.k] + '</span>' + SEARCH_ENGINE.hl(e.t, q) + '<span class="s-snip">' + esc(SEARCH_ENGINE.snippet(e, q)) + '</span></a>'; }).join('');
      h += '<a class="s-all" href="#/search/' + encodeURIComponent(q) + '">Ver todos os resultados e filtros →</a>';
      box.innerHTML = items.length ? h : '<div class="muted small" style="padding:8px">Nada encontrado.</div>' + h;
      box.hidden = false; sel = -1; inp.setAttribute('aria-expanded', 'true');
    }
    inp.setAttribute('aria-controls', 'suggest'); inp.setAttribute('aria-autocomplete', 'list');
    inp.addEventListener('input', render);
    inp.addEventListener('keydown', function (e) {
      var links = $$('#suggest a');
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(links.length - 1, sel + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(-1, sel - 1); }
      else if (e.key === 'Escape') { close(); return; }
      else return;
      links.forEach(function (a, i) { a.setAttribute('aria-selected', String(i === sel)); });
      if (sel >= 0) inp.setAttribute('aria-activedescendant', links[sel].id || '');
    });
    $('#searchForm').addEventListener('submit', function (e) {
      e.preventDefault(); var links = $$('#suggest a');
      if (sel >= 0 && links[sel]) location.hash = links[sel].getAttribute('href');
      else if (inp.value.trim()) location.hash = '#/search/' + encodeURIComponent(inp.value.trim());
      close(); inp.blur();
    });
    box.addEventListener('click', function () { setTimeout(close, 0); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.search')) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); inp.focus(); inp.select(); }
    });
  })();

  /* ------------------------------------------------------------ boot */
  $('#menuBtn').addEventListener('click', function () {
    var open = !document.body.classList.contains('nav-open');
    document.body.classList.toggle('nav-open', open); this.setAttribute('aria-expanded', String(open)); $('#scrim').hidden = !open;
  });
  $('#scrim').addEventListener('click', function () { document.body.classList.remove('nav-open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); this.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) $('#scrim').click(); });
  THEME_MANAGER.init();
  window.addEventListener('hashchange', function () { NAVIGATION.go(); });
  if (!location.hash && APP_STATE.last && APP_STATE.last !== '#/home') { /* retoma a última posição */ try { history.replaceState(null, '', APP_STATE.last); } catch (e) { /* file:// em alguns navegadores */ } }
  NAVIGATION.go();
  // expõe apenas para diagnóstico/testes (sem efeitos colaterais)
  window.__STUDY_HUB__ = { version: DATA.meta.version, topics: TOPICS.length, persistent: STORAGE_MANAGER.persistent() };
})();
