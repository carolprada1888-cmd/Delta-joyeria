// Arranque de la versión independiente: la base de datos es tu hoja de Google (a través de un script de Apps Script).
// Expone a la app (app.js) la misma interfaz que usa dentro de Claude: claude.use('db') y claude.use('downloads').
const $ = s => document.querySelector(s);
const KEY = 'facturero_conn';      // formato anterior (una sola joyería); se migra solo
const KEYS = 'facturero_conns';    // varias joyerías: {activa, lista: [{id, url, token, nombre}]}
const KTAB = 'facturero_tab';      // joyería abierta en esta pestaña (sessionStorage): al recargar no cambia sola
const URL_RE = /^https:\/\/script\.google\.com\/(a\/macros\/[^\/\s]+\/|macros\/)s\/[^\/\s]+\/exec$/;
const POLL_MS = 20000;

const login = $('#login'), form = $('#lgForm'), lgMsg = $('#lgMsg');
const showLogin = on => { login.hidden = !on; document.body.classList.toggle('locked', on); };
const setMsg = (t, ok) => { lgMsg.textContent = t || ''; lgMsg.className = 'msg' + (t ? (ok ? ' ok' : ' err') : ''); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const idDe = url => hash(url);
function leerConns() {
  let o = null; try { o = JSON.parse(localStorage.getItem(KEYS) || 'null'); } catch (e) { /* nada */ }
  if (!o || !Array.isArray(o.lista)) o = {activa: '', lista: []};
  o.lista = o.lista.filter(c => c && URL_RE.test(c.url) && c.token).map(c => ({id: idDe(c.url), url: c.url, token: c.token, nombre: c.nombre || ''}));
  if (!o.lista.length) {        // migración: la conexión única de la versión anterior
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && URL_RE.test(v.url) && v.token) { o.lista.push({id: idDe(v.url), url: v.url, token: v.token, nombre: ''}); o.activa = idDe(v.url); } } catch (e) { /* nada */ }
  }
  if (!o.lista.some(c => c.id === o.activa)) o.activa = o.lista.length ? o.lista[0].id : '';
  return o;
}
const guardarConns = o => { try { localStorage.setItem(KEYS, JSON.stringify(o)); localStorage.removeItem(KEY); } catch (e) { /* nada */ } };
const tabId = () => { try { return sessionStorage.getItem(KTAB) || ''; } catch (e) { return ''; } };
const setTab = id => { try { if (id) sessionStorage.setItem(KTAB, id); else sessionStorage.removeItem(KTAB); } catch (e) { /* nada */ } };
const loadConn = () => { const o = leerConns(), t = tabId(); return o.lista.find(c => c.id === t) || o.lista.find(c => c.id === o.activa) || null; };
function saveConn(c, nombre) {
  const o = leerConns(), id = idDe(c.url), i = o.lista.findIndex(x => x.id === id);
  const e = {id, url: c.url, token: c.token, nombre: nombre || (i >= 0 ? o.lista[i].nombre : '')};
  if (i >= 0) o.lista[i] = e; else o.lista.push(e);
  o.activa = id; guardarConns(o); setTab(id);
}
function abrirJoyeria(id) { const o = leerConns(); if (!o.lista.some(c => c.id === id)) return; o.activa = id; guardarConns(o); setTab(id); location.reload(); }
async function quitarJoyeria(id, borrarCopia = true) {
  const o = leerConns(); o.lista = o.lista.filter(c => c.id !== id);
  if (o.activa === id) o.activa = o.lista.length ? o.lista[0].id : '';
  guardarConns(o); if (tabId() === id) setTab('');
  if (borrarCopia) await idbClear('facturero-' + id);
}
const nombreDe = (c, i) => c.nombre || 'Joyería ' + (i + 1);

// ---------- Llamadas al script ----------
class ErrRed extends Error {}      // sin internet / sin respuesta: se puede reintentar
async function rpc(conn, payload, ms) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms || 40000);
  let txt;
  try {
    const r = await fetch(conn.url, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(Object.assign({token: conn.token}, payload)), signal: ctl.signal, redirect: 'follow'});
    txt = await r.text();
    if (!r.ok && !txt) throw new ErrRed('Google respondió con el error ' + r.status + '.');
  } catch (e) {
    if (e instanceof ErrRed) throw e;
    throw new ErrRed(e && e.name === 'AbortError' ? 'Google tardó demasiado en responder.' : 'Sin conexión con Google. Revisa tu internet.');
  } finally { clearTimeout(tm); }
  let j;
  try { j = JSON.parse(txt); } catch (e) {
    throw new Error('La URL no respondió como aplicación web. Revisa que la implementación diga "Quién tiene acceso: Cualquier persona" y que copiaste la URL que termina en /exec.');
  }
  if (j && j.ok === false && /lock|candado|too many|demasiad|timed? ?out|tiempo/i.test(String(j.error || ''))) throw new ErrRed('Google está ocupado. Reintentando…');
  if (!j || j.ok === false) throw Object.assign(new Error((j && j.error) || 'Error desconocido del script.'), {servidor: true});
  return j;
}

// ---------- Caché local (IndexedDB) ----------
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const idb = name => new Promise(res => {
  try {
    const q = indexedDB.open(name, 1);
    q.onupgradeneeded = () => q.result.createObjectStore('d', {keyPath: 'p'});
    q.onsuccess = () => res(q.result);
    q.onerror = () => res(null); q.onblocked = () => res(null);
  } catch (e) { res(null); }
});
const idbAll = (db) => new Promise(res => { try { const q = db.transaction('d').objectStore('d').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); } catch (e) { res([]); } });
const idbPut = (db, puts, dels) => new Promise(res => {
  try {
    const tx = db.transaction('d', 'readwrite'), st = tx.objectStore('d');
    puts.forEach(x => st.put(x)); dels.forEach(p => st.delete(p));
    tx.oncomplete = () => res(true); tx.onerror = () => res(false); tx.onabort = () => res(false);
  } catch (e) { res(false); }
});
const idbClear = name => new Promise(res => { try { const q = indexedDB.deleteDatabase(name); q.onsuccess = q.onerror = q.onblocked = () => res(); } catch (e) { res(); } });

// ---------- Base de datos: misma interfaz que claude.use('db') ----------
function crearDb(conn) {
  const dbName = 'facturero-' + hash(conn.url);
  const store = new Map();          // ruta -> {data, seq}
  let lastSeq = 0, synced = false, estadoCb = () => {}, cache = null;
  const listeners = new Set();
  const dirty = new Set(), pendPuts = new Map(), pendDels = new Set();
  let persistTm = 0;

  const prefijo = p => p.split('/')[0];
  const mkDoc = (path, e) => ({id: path.slice(path.indexOf('/') + 1), exists: !!e, data: () => (e ? e.data : undefined), metadata: {fromCache: !synced, hasPendingWrites: false}});
  let ultSynced = false;
  const emit = () => {
    const flip = synced !== ultSynced;
    if (!dirty.size && !flip) return;
    ultSynced = synced;
    const d = new Set(dirty); dirty.clear();
    listeners.forEach(l => { if (flip || (l.kind === 'doc' ? d.has(l.path) || d.has('*') : d.has(l.name) || d.has('*'))) l.fire(); });
  };
  const evaluar = (v, op, x) => (op === '==' ? v === x : op === '!=' ? v !== x : op === '<' ? v < x : op === '<=' ? v <= x : op === '>' ? v > x : op === '>=' ? v >= x : false);
  const consulta = (name, filtros, ord, lim) => {
    let docs = [];
    store.forEach((e, p) => { if (p.indexOf(name + '/') === 0) docs.push([p, e]); });
    docs = docs.filter(([, e]) => filtros.every(f => evaluar(e.data[f[0]], f[1], f[2])));
    if (ord) docs.sort((a, b) => { const x = a[1].data[ord[0]], y = b[1].data[ord[0]]; return (x < y ? -1 : x > y ? 1 : 0) * (ord[1] === 'desc' ? -1 : 1); });
    if (lim) docs = docs.slice(0, lim);
    const arr = docs.map(([p, e]) => mkDoc(p, e));
    return {docs: arr, size: arr.length, empty: !arr.length, metadata: {fromCache: !synced, hasPendingWrites: false}};
  };

  const programarGuardado = () => {
    if (!cache || persistTm) return;
    persistTm = setTimeout(async () => {
      persistTm = 0;
      const puts = Array.from(pendPuts.values()), dels = Array.from(pendDels);
      pendPuts.clear(); pendDels.clear();
      puts.push({p: '\u0000meta', seq: lastSeq});
      await idbPut(cache, puts, dels);
    }, 700);
  };
  const aplicar = r => {
    if (r.reinicio) { store.forEach((_, p) => { dirty.add(prefijo(p)); dirty.add(p); pendDels.add(p); }); store.clear(); pendPuts.clear(); }
    (r.cambios || []).forEach(c => {
      dirty.add(prefijo(c.path)); dirty.add(c.path);
      if (c.eliminado) { store.delete(c.path); pendDels.add(c.path); pendPuts.delete(c.path); }
      else { store.set(c.path, {data: c.data, seq: c.seq}); pendPuts.set(c.path, {p: c.path, s: c.seq, d: c.data}); pendDels.delete(c.path); }
    });
    if (typeof r.seq === 'number') lastSeq = r.reinicio ? r.seq : Math.max(lastSeq, r.seq);
    programarGuardado();
  };

  // Una sola cola de peticiones al script: nada se mezcla ni se desordena.
  let cola = Promise.resolve();
  const enCola = fn => { const p = cola.then(fn, fn); cola = p.catch(() => {}); return p; };

  const leerTodo = async () => {
    for (let i = 0; i < 100; i++) {
      const r = await rpc(conn, {action: 'leer', desde: lastSeq});
      if (r.reinicio) lastSeq = 0;
      aplicar(r);
      if (!r.mas) break;
    }
  };
  let sincronizando = null;
  const sync = () => {
    if (sincronizando) return sincronizando;
    sincronizando = enCola(async () => {
      try { await leerTodo(); synced = true; emit(); estadoCb('ok'); }
      catch (e) { estadoCb(e instanceof ErrRed ? 'red' : 'error', e.message); throw e; }
    }).finally(() => { sincronizando = null; });
    sincronizando.catch(() => {});
    return sincronizando;
  };

  const vistaDe = (path, data) => { try { return window.__facturero ? window.__facturero.vista(path, data) : null; } catch (e) { return null; } };
  const enviar = async ops => {
    const body = {action: 'escribir', opId: uid(), desde: lastSeq, limite: 300, ops: ops.map(o => ({op: o.op, path: o.path, base: o.base, data: o.data, vista: o.op === 'delete' ? undefined : vistaDe(o.path, o.data)}))};
    let ultimo;
    for (let intento = 0; intento < 3; intento++) {
      if (intento) await sleep(intento === 1 ? 1500 : 4000);
      try {
        const r = await rpc(conn, body, 40000);
        if (r.reinicio) lastSeq = 0;
        aplicar(r);
        if (r.mas) await leerTodo();
        synced = true; emit(); estadoCb('ok');
        pedirProyeccion();
        r.res.forEach(x => { if (x.error) throw new Error(x.error); });
        return r.res;
      } catch (e) {
        ultimo = e;
        if (!(e instanceof ErrRed)) break;      // si fue un corte, se reintenta con el MISMO opId (el script no duplica)
      }
    }
    if (ultimo instanceof ErrRed) {
      estadoCb('red', ultimo.message);
      setTimeout(() => sync().catch(() => {}), 2500);   // por si el script sí alcanzó a guardar
      if (navigator.onLine !== false) {
        throw new Error(ops.some(o => o.op === 'create')
          ? 'No se pudo confirmar que la factura se guardó (Google no respondió). Revisa el Historial antes de repetirla.'
          : 'No se pudo confirmar el guardado (Google no respondió). Inténtalo de nuevo.');
      }
      throw new Error('Sin conexión con Google. Revisa tu internet e inténtalo de nuevo.');
    }
    throw ultimo;
  };
  const escribir = ops => enCola(() => enviar(ops));

  // Hojas legibles (Facturas, Contabilidad…): se actualizan aparte, sin hacer esperar al guardado.
  let proyEnCurso = false, proyOtra = false, proyTm = 0, proyPend = false, estadoProy = () => {};
  const proyectar = async todo => {
    if (proyEnCurso) { proyOtra = true; return; }
    proyEnCurso = true; proyPend = true; estadoProy('trabajando');
    try {
      for (let i = 0; i < 40; i++) { const r = await rpc(conn, {action: 'proyectar', todo: todo && i === 0 ? true : undefined}, 120000); if (!r.mas) break; }
      proyPend = false; estadoProy('ok');
    } catch (e) { estadoProy('error', e.message); }
    finally { proyEnCurso = false; if (proyOtra) { proyOtra = false; pedirProyeccion(); } }
  };
  function pedirProyeccion() { proyPend = true; clearTimeout(proyTm); proyTm = setTimeout(() => proyectar(false), 900); }

  const docApi = path => ({
    id: path.split('/').pop(), path,
    get: async () => mkDoc(path, store.get(path)),
    set: async d => { const cur = store.get(path); const r = await escribir([{op: 'set', path, data: d, base: undefined}]); return r[0]; },
    update: async patch => {
      for (let i = 0; i < 4; i++) {
        const cur = store.get(path);
        if (!cur) throw new Error('El documento ya no existe.');
        const r = await escribir([{op: 'set', path, data: Object.assign({}, cur.data, patch), base: cur.seq}]);
        if (!r[0].conflicto) return;
      }
      throw new Error('Otro equipo cambió este documento al mismo tiempo. Intenta de nuevo.');
    },
    delete: async () => { await escribir([{op: 'delete', path}]); },
    create: async d => { const r = await escribir([{op: 'create', path, data: d}]); return r[0].creado === true; },
    onSnapshot: (next, err) => {
      const l = {kind: 'doc', path, fire: () => next(mkDoc(path, store.get(path)))};
      listeners.add(l); Promise.resolve().then(() => { if (listeners.has(l)) l.fire(); });
      return () => listeners.delete(l);
    },
  });
  const colApi = name => {
    const mk = (filtros, ord, lim) => ({
      where: (f, o, v) => mk(filtros.concat([[f, o, v]]), ord, lim),
      orderBy: (f, d) => mk(filtros, [f, d || 'asc'], lim),
      limit: n => mk(filtros, ord, n),
      get: async () => consulta(name, filtros, ord, lim),
      onSnapshot: (next, err) => {
        const l = {kind: 'col', name, fire: () => next(consulta(name, filtros, ord, lim))};
        listeners.add(l); Promise.resolve().then(() => { if (listeners.has(l)) l.fire(); });
        return () => listeners.delete(l);
      },
    });
    return Object.assign(mk([], null, 0), {path: name, doc: id => docApi(name + '/' + id)});
  };
  // Restaurar copias de seguridad: muchos documentos en pocas peticiones.
  const setMany = async items => {
    for (let i = 0; i < items.length; i += 20) {
      await escribir(items.slice(i, i + 20).map(x => ({op: 'set', path: x.path, data: x.data})));
    }
  };

  const db = {atomic: true, doc: docApi, collection: colApi, setMany};

  const iniciar = async () => {
    cache = await idb(dbName);
    if (cache) {
      const filas = await idbAll(cache);
      filas.forEach(f => { if (f.p === '\u0000meta') lastSeq = Number(f.seq) || 0; else store.set(f.p, {data: f.d, seq: f.s}); });
      if (store.size) { dirty.add('*'); }
    }
    let t = 0;
    const tic = () => { if (document.visibilityState === 'visible' && navigator.onLine !== false) sync().catch(() => {}); };
    t = setInterval(tic, POLL_MS);
    document.addEventListener('visibilitychange', tic);
    window.addEventListener('online', () => { tic(); if (proyPend) pedirProyeccion(); });
    window.addEventListener('focus', tic);
    setInterval(() => { if (proyPend && !proyEnCurso && navigator.onLine !== false) proyectar(false); }, 60000);
    setTimeout(() => { if (!proyEnCurso) proyectar(false); }, 5000);
    return sync().catch(() => {});
  };
  return {db, iniciar, sync, proyectar: todo => proyectar(!!todo), onEstado: f => { estadoCb = f; }, onProy: f => { estadoProy = f; }, rpc: (p, ms) => enCola(() => rpc(conn, p, ms)), borrarCache: () => idbClear(dbName), emitirCache: () => { emit(); }};
}

// ---------- Descargas: archivo normal del navegador ----------
const dl = {
  save: async ({filename, data}) => {
    const type = /\.html?$/i.test(filename) ? 'text/html;charset=utf-8' : /\.csv$/i.test(filename) ? 'text/csv;charset=utf-8' : /\.jsonl?$/i.test(filename) ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
    const url = URL.createObjectURL(new Blob([data], {type}));
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display = 'none';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return {status: 'saved'};
  },
};

// ---------- Arranque ----------
let started = false;
function arrancar(conn, nombreHoja) {
  if (started) return; started = true;
  const D = crearDb(conn);
  window.claude = {use: async n => (n === 'db' ? D.db : n === 'downloads' ? dl : null)};
  showLogin(false);
  document.body.classList.add('standalone');
  const miId = idDe(conn.url), ent0 = leerConns().lista.find(c => c.id === miId);
  const miNombre = nombreHoja || (ent0 && ent0.nombre) || '';
  const hayVarias = () => leerConns().lista.length > 1 && !!miNombre;
  if (hayVarias()) document.title = miNombre + ' · ' + document.title;
  // El nombre de la joyería va en su propio texto, junto al estado: la app reescribe el estado y no debe borrarlo.
  const cn0 = $('#conn'), nmEl = document.createElement('b'); nmEl.id = 'cxName'; nmEl.style.cssText = 'margin-left:4px;font-size:12px';
  if (cn0) cn0.insertAdjacentElement('afterend', nmEl);
  const pintarNombre = () => { nmEl.textContent = hayVarias() ? '· ' + miNombre : ''; };
  pintarNombre();
  const chip = $('#shStat');
  const proy = (e, m) => { if (!chip) return; if (e === 'ok') { chip.hidden = true; chip.textContent = ''; return; } chip.hidden = false; chip.className = 'shs' + (e === 'error' ? ' bad' : ''); chip.textContent = e === 'error' ? 'Hojas: reintentar' : 'Hojas: actualizando…'; chip.title = m || ''; };
  D.onProy(proy);
  const dot = $('#dot'), cn = $('#conn');
  D.onEstado((e, m) => {
    if (!dot || !cn) return;
    if (e === 'ok') { dot.className = 'dot ok'; cn.textContent = 'Conectado a Google Sheets'; }
    else if (e === 'red') { dot.className = 'dot bad'; cn.textContent = 'Sin conexión con Google · reintentando'; cn.title = m || ''; }
    else { dot.className = 'dot bad'; cn.textContent = 'Error con Google Sheets'; cn.title = m || ''; }
  });
  if (chip) chip.addEventListener('click', () => D.proyectar(false));
  const info = $('#cxInfo'), cxMsg = $('#cxMsg');
  const say = (t, k) => { if (cxMsg) { cxMsg.textContent = t || ''; cxMsg.className = 'msg' + (t ? (k ? ' ' + k : '') : ''); } };
  if (info) info.textContent = 'Conectado' + (miNombre ? ' a la hoja "' + miNombre + '"' : '') + '.';
  const pintarJoyerias = () => {
    if (!info) return;
    let box = $('#cxStores'); if (!box) { box = document.createElement('div'); box.id = 'cxStores'; info.insertAdjacentElement('afterend', box); }
    box.textContent = ''; pintarNombre();
    const mk = (tag, txt, css) => { const e = document.createElement(tag); if (txt) e.textContent = txt; if (css) e.style.cssText = css; return e; };
    box.append(mk('h3', 'Joyerías en este equipo', 'margin:12px 0 4px;font-size:14px'));
    box.append(mk('p', 'Cada joyería es una hoja de Google distinta, con su propio script y su clave: sus facturas, su numeración y su contabilidad no se mezclan. Mira arriba, junto al punto verde, a cuál estás conectado antes de facturar.', 'font-size:13px;color:var(--muted);margin:0 0 6px'));
    const w = mk('div'); w.className = 'tblwrap'; const t = mk('table'); t.className = 'tbl'; const tb = mk('tbody');
    leerConns().lista.forEach((c, i) => {
      const tr = mk('tr'), a = mk('td'), z = mk('td'); z.style.textAlign = 'right';
      a.textContent = nombreDe(c, i) + (c.id === miId ? '  (en uso)' : '');
      if (c.id !== miId) {
        const ab = mk('button', 'Abrir'); ab.type = 'button'; ab.className = 'btn'; ab.addEventListener('click', () => abrirJoyeria(c.id));
        const qb = mk('button', 'Quitar de este equipo'); qb.type = 'button'; qb.className = 'btn'; qb.style.marginLeft = '6px';
        qb.addEventListener('click', async () => {
          if (!window.confirm('¿Quitar "' + nombreDe(c, i) + '" de este equipo? Sus datos siguen en su hoja de Google; solo se borra la conexión y la copia de este navegador.')) return;
          await quitarJoyeria(c.id); pintarJoyerias();
        });
        z.append(ab, qb);
      }
      tr.append(a, z); tb.append(tr);
    });
    t.append(tb); w.append(t); box.append(w);
    const ad = mk('div', '', 'margin-top:6px'); ad.className = 'actions';
    const nb = mk('button', 'Agregar otra joyería'); nb.type = 'button'; nb.className = 'btn';
    nb.addEventListener('click', () => { try { sessionStorage.setItem('facturero_agregar', '1'); } catch (e) { /* nada */ } location.reload(); });
    ad.append(nb); box.append(ad);
  };
  pintarJoyerias();
  const on = (id, fn) => { const b = $(id); if (b) b.addEventListener('click', fn); };
  on('#btnCxSync', async () => { say('Sincronizando…'); try { await D.sync(); say('Datos al día.', 'ok'); } catch (e) { say(e.message, 'err'); } });
  on('#btnCxRebuild', async () => { say('Reconstruyendo las hojas… puede tardar un poco.'); try { await D.proyectar(true); say('Hojas reconstruidas.', 'ok'); } catch (e) { say(e.message, 'err'); } });
  on('#btnCxCopy', async () => {
    const t = location.origin + location.pathname + '#c=' + btoa(unescape(encodeURIComponent(JSON.stringify({u: conn.url, t: conn.token}))));
    try { await navigator.clipboard.writeText(t); say('Enlace copiado. Quien lo tenga puede ver y cambiar todas tus facturas: envíalo solo a tus equipos.', 'ok'); }
    catch (e) { window.prompt('Copia este enlace (da acceso total a tus datos):', t); }
  });
  on('#btnCxOut', async () => {
    if (!window.confirm('¿Quitar ' + (miNombre ? '"' + miNombre + '"' : 'esta joyería') + ' de este equipo? Tus datos siguen en Google Sheets; solo se borra la conexión y la copia de este navegador.')) return;
    await D.borrarCache(); await quitarJoyeria(miId, false); location.reload();
  });
  window.__cx = D;
  const s = document.createElement('script'); s.src = 'app.js?v=28bc41e6'; document.body.append(s);
  D.iniciar();
}

function pintarLogin(agregando) {
  const viejo = $('#lgStores'); if (viejo) viejo.remove();
  const o = leerConns(); if (!o.lista.length) return;
  const caja = document.createElement('div'); caja.id = 'lgStores'; caja.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:6px';
  const t = document.createElement('p'); t.textContent = agregando ? 'Para agregar otra joyería, pega arriba su URL y su clave. O abre una de las ya guardadas:' : 'Joyerías guardadas en este equipo:';
  caja.append(t);
  o.lista.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Abrir: ' + nombreDe(c, i); b.addEventListener('click', () => abrirJoyeria(c.id)); caja.append(b); });
  if (agregando) { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn'; x.textContent = 'Cancelar'; x.addEventListener('click', () => location.reload()); caja.append(x); }
  form.append(caja);
}

async function conectar(url, token, auto) {
  setMsg('', true);
  const btn = $('#cxBtn'); btn.disabled = true; setMsg(auto ? 'Conectando…' : 'Conectando (la primera vez crea las hojas y puede tardar ~10 s)…', true);
  try {
    const j = await rpc({url, token}, {action: 'ping'}, 60000);
    saveConn({url, token}, j.hoja);
    arrancar({url, token}, j.hoja);
  } catch (e) {
    if (auto && e instanceof ErrRed) { arrancar({url, token}, ''); }   // sin internet al abrir: se trabaja con la copia guardada en este equipo
    else { setMsg(e.message); showLogin(true); pintarLogin(false); if (auto) { $('#cxUrl').value = url; $('#cxTok').value = ''; } }
  } finally { btn.disabled = false; }
}

function main() {
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const url = $('#cxUrl').value.trim(), tok = $('#cxTok').value.trim();
    if (!URL_RE.test(url)) { setMsg('La URL debe ser la de "Aplicación web" y terminar en /exec (no la del editor de scripts).'); return; }
    if (!tok) { setMsg('Escribe la clave.'); return; }
    conectar(url, tok, false);
  });
  // enlace de conexión para otro equipo: ...#c=<datos>
  const m = /^#c=([A-Za-z0-9+\/=_-]+)$/.exec(location.hash || '');
  if (m) {
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
      history.replaceState(null, '', location.pathname + location.search);
      if (o && URL_RE.test(o.u) && o.t) { $('#cxUrl').value = o.u; conectar(o.u, o.t, false); return; }
    } catch (e) { /* enlace dañado: sigue el flujo normal */ }
  }
  let agregando = false;
  try { agregando = sessionStorage.getItem('facturero_agregar') === '1'; sessionStorage.removeItem('facturero_agregar'); } catch (e) { /* nada */ }
  const c = loadConn();
  if (c && !agregando) { showLogin(true); conectar(c.url, c.token, true); return; }
  showLogin(true); pintarLogin(agregando); $('#cxUrl').focus();
}
main();
