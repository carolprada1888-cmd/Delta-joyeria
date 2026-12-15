/**
 * FACTURERO DE JOYERÍA  ·  GOOGLE SHEETS COMO BASE DE DATOS
 *
 * Este script convierte tu hoja de Google en la base de datos de la app:
 *  - Guarda cada factura, cierre de día y la configuración en la hoja oculta "_Datos" (es la fuente de verdad).
 *  - Mantiene hojas legibles para ti: Facturas · Lineas · Pagos · Devoluciones · Cierres · CierresDetalle · Listas
 *  - Crea la hoja "Contabilidad" con fórmulas (período, dinero por efectivo/cuenta, gramos, vendedores, días).
 *
 * ⚠️ No escribas ni borres filas a mano en las hojas Facturas, Lineas, Pagos, etc.: se reescriben solas.
 *    Si algo se descuadra: menú "Facturero → Reconstruir todas las hojas" (nunca pierde facturas).
 *
 * INSTALACIÓN (la guía completa está en README.md):
 *  1. En tu Google Sheet: Extensiones → Apps Script. Borra lo que haya y pega todo este archivo.
 *  2. Cambia la CLAVE de abajo por una contraseña larga inventada por ti.
 *  3. Implementar → Nueva implementación → Tipo: Aplicación web
 *       Ejecutar como: Yo   ·   Quién tiene acceso: Cualquier persona
 *  4. Copia la URL que termina en /exec y pégala en la app (pantalla "Conectar") junto con la misma CLAVE.
 */

// ⚠️ CAMBIA ESTO: debe ser exactamente la misma clave que escribes en la app.
const CLAVE = 'CAMBIA-ESTA-CLAVE';

const HOJA_DATOS = '_Datos';
const VERSION = 2;
// Formato de cada columna: t = texto, f = fecha, h = hora, m = dinero, g = gramos, n = entero
const HOJAS = {
  Facturas: [
    ['ID', 't'], ['Factura', 't'], ['Tipo', 't'], ['Fecha', 'f'], ['Hora', 'h'], ['Estado', 't'], ['Vendedor', 't'],
    ['Cliente / joyería', 't'], ['Documento', 't'], ['Teléfono', 't'], ['Ciudad', 't'],
    ['Gramos nacional', 'g'], ['Gramos italiano', 'g'], ['Material (g)', 'g'], ['Chatarra (g)', 'g'], ['Total gramos', 'g'],
    ['Total COP', 'm'], ['Pagado', 'm'], ['Saldo', 'm'], ['Formas de pago', 't'], ['Cuentas', 't'],
    ['Pasamano', 't'], ['Valor pasamano', 'm'], ['Valor devuelto', 'm'], ['Medio', 't'], ['Plazo', 't'],
    ['Notas', 't'], ['Actualizado', 't']
  ],
  Lineas: [
    ['ID', 't'], ['Factura', 't'], ['Tipo', 't'], ['Fecha', 'f'], ['Estado', 't'], ['Vendedor', 't'], ['Línea', 'n'],
    ['Código', 't'], ['Producto', 't'], ['Clase', 't'], ['Oro', 't'], ['Cant.', 'n'], ['Gramos', 'g'],
    ['Precio unidad', 'm'], ['Precio por g', 'm'], ['Total línea', 'm']
  ],
  Pagos: [
    ['ID', 't'], ['Factura', 't'], ['Tipo', 't'], ['Fecha pago', 'f'], ['Hora', 'h'], ['Estado', 't'], ['Movimiento', 't'],
    ['Forma de pago', 't'], ['Cuenta', 't'], ['Efectivo / cuenta', 't'], ['Valor', 'm']
  ],
  Devoluciones: [
    ['ID', 't'], ['Factura', 't'], ['Fecha', 'f'], ['Hora', 'h'], ['Estado', 't'], ['Producto', 't'],
    ['Piezas', 'n'], ['Gramos', 'g'], ['Valor devuelto', 'm']
  ],
  Cierres: [
    ['ID', 't'], ['Fecha', 'f'], ['Cerrado el', 't'], ['Ventas (n)', 'n'], ['Ventas COP', 'm'], ['Compras (n)', 'n'], ['Compras COP', 'm'],
    ['Entró', 'm'], ['Salió', 'm'], ['Nota', 't']
  ],
  CierresDetalle: [
    ['ID', 't'], ['Fecha', 'f'], ['Concepto', 't'], ['Esperado', 'g'], ['Contado', 'g'], ['Diferencia', 'g']
  ],
  Listas: [
    ['Formas de pago', 't'], ['Cuentas', 't'], ['Vendedores', 't'], ['Servicios', 't']
  ]
};
const FORMATOS = { t: '@', f: 'dd/mm/yyyy', h: '@', m: '#,##0', g: '#,##0.00', n: '0' };
const UNA_FILA = { Facturas: true, Cierres: true };       // una fila por ID (se actualiza en su sitio)
const VARIAS = ['Lineas', 'Pagos', 'Devoluciones', 'CierresDetalle']; // varias filas por ID (se reemplazan)

/** Abrir la URL del script en el navegador solo confirma que está activo. */
function doGet() {
  return salida_({ ok: true, mensaje: 'Facturero conectado (versión ' + VERSION + '). Este enlace recibe datos desde la app.' });
}

/** Recibe las peticiones de la app. */
function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (CLAVE === 'CAMBIA-ESTA-CLAVE') return salida_({ ok: false, error: 'Falta cambiar la CLAVE dentro del script (línea "const CLAVE").' });
    if (String(req.token || '') !== CLAVE) return salida_({ ok: false, error: 'La clave no coincide con la del script.' });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    switch (req.action) {
      case 'ping': return salida_(conLock_(function () { preparar_(ss); return { ok: true, hoja: ss.getName(), seq: seqActual_(ss), version: VERSION }; }));
      case 'leer': return salida_(leer_(ss, req));
      case 'escribir': return salida_(conLock_(function () { return escribir_(ss, req); }));
      case 'proyectar': return salida_(proyectar_(ss, req));
    }
    return salida_({ ok: false, error: 'Acción desconocida.' });
  } catch (err) {
    return salida_({ ok: false, error: String((err && err.message) || err) });
  }
}

/** Menú dentro de la hoja. */
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('Facturero')
      .addItem('Actualizar hojas', 'menuActualizar')
      .addItem('Reconstruir todas las hojas', 'menuReconstruir')
      .addToUi();
  } catch (x) { /* nada */ }
}
function menuActualizar() { proyectar_(SpreadsheetApp.getActiveSpreadsheet(), {}); }
function menuReconstruir() { proyectar_(SpreadsheetApp.getActiveSpreadsheet(), { todo: true }); }
/** Opcional: ejecútala una vez desde el editor para crear las hojas y autorizar el script. */
function configurar() { conLock_(function () { preparar_(SpreadsheetApp.getActiveSpreadsheet()); return { ok: true }; }); }

// ----------------------------------------------------------------------------------------------
// Utilidades

function salida_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function conLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(28000);
  try { return fn(); } finally { try { lock.releaseLock(); } catch (x) { /* nada */ } }
}
function ahora_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm'); }
function txt_(v) { return (v === null || v === undefined) ? '' : String(v); }
function num_(v) {
  if (v === '' || v === null || v === undefined) return '';
  const n = Number(v);
  return isFinite(n) ? n : '';
}
/** "2026-12-14" → fecha real (a mediodía, para que ninguna zona horaria la corra de día). */
function fecha_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0) : '';
}
function asegurarFilas_(sh, hasta) {
  const max = sh.getMaxRows();
  if (hasta > max) sh.insertRowsAfter(max, hasta - max + 200);
}
function asegurarCols_(sh, n) {
  const max = sh.getMaxColumns();
  if (max < n) sh.insertColumnsAfter(max, n - max);
}

// ----------------------------------------------------------------------------------------------
// Almacén (hoja _Datos): Ruta · Seq · Eliminado · Datos · Vista · Actualizado · Operación

function seqActual_(ss) {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty('SEQ');
  if (s === null || s === undefined) {
    const sh = ss.getSheetByName(HOJA_DATOS);
    let m = 0;
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues().forEach(function (r) { m = Math.max(m, Number(r[0]) || 0); });
    p.setProperty('SEQ', String(m));
    return m;
  }
  return Number(s) || 0;
}
function datos_(ss) {
  let sh = ss.getSheetByName(HOJA_DATOS);
  if (!sh) {
    sh = ss.insertSheet(HOJA_DATOS);
    asegurarCols_(sh, 7);
    sh.getRange(1, 1, 1, 7).setValues([['Ruta', 'Seq', 'Eliminado', 'Datos', 'Vista', 'Actualizado', 'Operación']]);
    ['A', 'D', 'E', 'F', 'G'].forEach(function (c) { sh.getRange(c + ':' + c).setNumberFormat('@'); });
    sh.setFrozenRows(1);
    try { sh.hideSheet(); } catch (x) { /* nada */ }
  }
  return sh;
}

/** Lee los cambios con Seq mayor que `desde`. No usa candado (nunca devuelve algo a medias). */
function leer_(ss, req) {
  const seq = seqActual_(ss);
  let desde = Number(req.desde) || 0;
  let reinicio = false;
  if (desde > seq) { desde = 0; reinicio = true; }
  if (seq <= desde) return { ok: true, seq: seq, cambios: [], mas: false, reinicio: reinicio };
  const sh = ss.getSheetByName(HOJA_DATOS);
  const ult = sh ? sh.getLastRow() : 1;
  if (ult < 2) return { ok: true, seq: seq, cambios: [], mas: false, reinicio: reinicio };
  const sq = sh.getRange(2, 2, ult - 1, 1).getValues();
  const idx = [];
  for (let i = 0; i < sq.length; i++) {
    const s = Number(sq[i][0]);
    if (s > desde && s <= seq) idx.push([s, i + 2]);
  }
  idx.sort(function (a, b) { return a[0] - b[0]; });
  const lim = Math.min(Math.max(Number(req.limite) || 300, 1), 500);
  const tomar = idx.slice(0, lim);
  const mas = idx.length > lim;
  const filas = tomar.map(function (t) { return t[1]; }).sort(function (a, b) { return a - b; });
  const porFila = {};
  let i = 0;
  while (i < filas.length) {
    let j = i;
    while (j + 1 < filas.length && filas[j + 1] === filas[j] + 1) j++;
    const vals = sh.getRange(filas[i], 1, j - i + 1, 4).getValues();
    vals.forEach(function (v, k) { porFila[filas[i] + k] = v; });
    i = j + 1;
  }
  const cambios = tomar.map(function (t) {
    const v = porFila[t[1]];
    const el = Number(v[2]) === 1;
    let data = null;
    if (!el) { try { data = JSON.parse(String(v[3])); } catch (x) { data = null; } }
    return { path: String(v[0]), seq: t[0], eliminado: el || data === null, data: data };
  });
  const hasta = mas ? tomar[tomar.length - 1][0] : seq;
  return { ok: true, seq: hasta, tope: seq, cambios: cambios, mas: mas, reinicio: reinicio };
}

/**
 * ops: [{op:'set'|'create'|'delete', path, data, vista, base}]
 * set    → escribe el documento completo (si trae `base` y alguien lo cambió después, responde conflicto).
 * create → solo si no existe (atómico: dos equipos no pueden tomar el mismo número).
 * delete → lo marca como eliminado.
 */
function escribir_(ss, req) {
  const ops = Array.isArray(req.ops) ? req.ops : [];
  const opId = txt_(req.opId);
  const sh = datos_(ss);
  let seq = seqActual_(ss);
  const ult = sh.getLastRow();
  const fila = {}, info = {};
  if (ult > 1) {
    sh.getRange(2, 1, ult - 1, 3).getValues().forEach(function (r, i) { fila[String(r[0])] = i + 2; info[String(r[0])] = { seq: Number(r[1]) || 0, el: Number(r[2]) === 1 }; });
  }
  let siguiente = ult + 1;
  const nuevas = [];
  const hoy = ahora_();
  const res = [];
  ops.forEach(function (o, k) {
    const path = txt_(o && o.path);
    const marca = opId + ':' + k;
    if (!path || !/^(docs|cierres|config)\/[^\s]+$/.test(path)) { res.push({ path: path, error: 'ruta no válida' }); return; }
    const cur = info[path];
    const vivo = !!cur && !cur.el;
    if (o.op === 'create') {
      if (vivo) {
        // ¿ya lo había creado esta misma operación (reintento tras un corte)?
        const f = fila[path];
        const mismo = f && String(sh.getRange(f, 7).getValue()) === marca;
        res.push({ path: path, creado: !!mismo, seq: cur.seq });
        return;
      }
    } else if (o.op === 'set') {
      if (vivo && o.base !== undefined && o.base !== null && cur.seq > Number(o.base)) { res.push({ path: path, conflicto: true, seq: cur.seq }); return; }
    } else if (o.op === 'delete') {
      if (!vivo) { res.push({ path: path, seq: cur ? cur.seq : 0 }); return; }
    } else { res.push({ path: path, error: 'operación desconocida' }); return; }

    const eliminar = o.op === 'delete';
    const jd = eliminar ? '' : JSON.stringify(o.data === undefined ? {} : o.data);
    let jv = '';
    if (!eliminar) {
      if (o.vista) jv = JSON.stringify(o.vista);
      else if (fila[path] && vivo) jv = String(sh.getRange(fila[path], 5).getValue()); // sin vista nueva: se conserva la anterior
    }
    if (jd.length > 49000 || jv.length > 49000) { res.push({ path: path, error: 'El documento es demasiado grande para una celda de Google Sheets.' }); return; }
    seq++;
    const fila7 = [path, seq, eliminar ? 1 : 0, jd, jv, hoy, marca];
    if (fila[path]) {
      sh.getRange(fila[path], 1, 1, 7).setValues([fila7]);
    } else {
      fila[path] = siguiente++;
      nuevas.push([fila[path], fila7]);
    }
    info[path] = { seq: seq, el: eliminar };
    res.push({ path: path, creado: o.op === 'create' ? true : undefined, seq: seq });
  });
  if (nuevas.length) {
    // las filas nuevas son contiguas al final
    asegurarFilas_(sh, siguiente - 1);
    sh.getRange(nuevas[0][0], 1, nuevas.length, 7).setValues(nuevas.map(function (n) { return n[1]; }));
  }
  PropertiesService.getScriptProperties().setProperty('SEQ', String(seq));
  SpreadsheetApp.flush();
  const sync = leer_(ss, { desde: req.desde, limite: req.limite });
  return { ok: true, res: res, seq: sync.seq, tope: sync.tope, cambios: sync.cambios, mas: sync.mas, reinicio: sync.reinicio };
}

// ----------------------------------------------------------------------------------------------
// Hojas legibles (se reescriben a partir de _Datos)

function preparar_(ss) {
  datos_(ss);
  Object.keys(HOJAS).forEach(function (nombre) {
    const cols = HOJAS[nombre];
    let sh = ss.getSheetByName(nombre);
    const nueva = !sh;
    if (nueva) sh = ss.insertSheet(nombre);
    asegurarCols_(sh, cols.length);
    const enc = sh.getRange(1, 1, 1, cols.length);
    const actual = enc.getValues()[0];
    let igual = true;
    for (let i = 0; i < cols.length; i++) if (String(actual[i]) !== cols[i][0]) { igual = false; break; }
    if (!igual) {
      enc.setValues([cols.map(function (c) { return c[0]; })]);
      enc.setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    if (nueva) {
      const filas = Math.max(sh.getMaxRows() - 1, 1);
      cols.forEach(function (c, i) { sh.getRange(2, i + 1, filas, 1).setNumberFormat(FORMATOS[c[1]]); });
    }
  });
  if (!ss.getSheetByName('Contabilidad')) crearContabilidad_(ss);
}

/** Procesa los cambios pendientes de _Datos hacia las hojas legibles. Lo llama la app después de guardar. */
function proyectar_(ss, req) {
  const t0 = new Date().getTime();
  const props = PropertiesService.getScriptProperties();
  if (req && req.todo) {
    conLock_(function () {
      preparar_(ss);
      props.setProperty('PREP', String(VERSION));
      Object.keys(HOJAS).forEach(function (n) {
        const sh = ss.getSheetByName(n);
        const ult = sh.getLastRow();
        if (ult > 1) sh.getRange(2, 1, ult - 1, HOJAS[n].length).clearContent();
      });
      props.setProperty('PROY', '0');
    });
  }
  if (!(req && req.todo) && (Number(props.getProperty('PROY')) || 0) >= seqActual_(ss)) return { ok: true, procesados: 0, mas: false };
  if (props.getProperty('PREP') !== String(VERSION)) conLock_(function () { preparar_(ss); props.setProperty('PREP', String(VERSION)); });
  let procesados = 0, mas = false;
  while (true) {
    const r = conLock_(function () {
      const sh = datos_(ss);
      const desde = Number(props.getProperty('PROY')) || 0;
      const ult = sh.getLastRow();
      if (ult < 2) return { fin: true };
      const sq = sh.getRange(2, 2, ult - 1, 1).getValues();
      const idx = [];
      for (let i = 0; i < sq.length; i++) { const s = Number(sq[i][0]); if (s > desde) idx.push([s, i + 2]); }
      if (!idx.length) return { fin: true };
      idx.sort(function (a, b) { return a[0] - b[0]; });
      const lote = idx.slice(0, 30);
      const items = lote.map(function (t) {
        const v = sh.getRange(t[1], 1, 1, 5).getValues()[0];
        let vista = null;
        try { vista = v[4] === '' ? null : JSON.parse(String(v[4])); } catch (x) { vista = null; }
        return { path: String(v[0]), eliminado: Number(v[2]) === 1, vista: vista };
      });
      try { proyectarLote_(ss, items); } catch (x) { preparar_(ss); proyectarLote_(ss, items); } // si faltaba una hoja, se recrea y se reintenta una vez
      props.setProperty('PROY', String(lote[lote.length - 1][0]));
      return { fin: false, n: lote.length, quedan: idx.length - lote.length };
    });
    if (r.fin) break;
    procesados += r.n;
    if (r.quedan <= 0) break;
    if (new Date().getTime() - t0 > 90000) { mas = true; break; }
  }
  return { ok: true, procesados: procesados, mas: mas };
}

function proyectarLote_(ss, items) {
  const hoy = ahora_();
  const docs = [], cierres = [];
  let cfg = null;
  items.forEach(function (it) {
    if (it.path.indexOf('docs/') === 0) docs.push(it);
    else if (it.path.indexOf('cierres/') === 0) cierres.push(it);
    else if (it.path === 'config/main') cfg = it;
  });
  if (docs.length) {
    const f = { Facturas: [], Lineas: [], Pagos: [], Devoluciones: [] };
    docs.forEach(function (it) {
      const id = it.path.slice(5);
      const d = it.eliminado ? null : it.vista;
      const r = { Facturas: [], Lineas: [], Pagos: [], Devoluciones: [] };
      if (d) {
        const estado = d.anulada ? 'Anulada' : 'Vigente';
        const c = d.cliente || {}, g = d.gramos || {}, p = d.pasamano || null;
        r.Facturas.push([
          id, txt_(d.etiqueta), txt_(d.tipo), fecha_(d.fecha), txt_(d.hora), estado, txt_(d.vendedor),
          txt_(c.nombre), txt_(c.doc), txt_(c.tel), txt_(c.ciudad),
          num_(g.nac), num_(g.ita), num_(g.mat), num_(g.cha), num_(g.total),
          num_(d.total), num_(d.pagado), num_(d.saldo), txt_(d.formas), txt_(d.cuentas),
          p ? txt_(p.sentido) : '', p ? num_(p.valor) : '', p ? num_(p.devuelto) : '', p ? txt_(p.medio) : '', p ? txt_(p.plazo) : '',
          txt_(d.notas), hoy
        ]);
        (d.lineas || []).forEach(function (l, i) {
          r.Lineas.push([id, txt_(d.etiqueta), txt_(d.tipo), fecha_(d.fecha), estado, txt_(d.vendedor), i + 1,
            txt_(l.codigo), txt_(l.detalle), txt_(l.clase), txt_(l.oro), num_(l.cant), num_(l.gramos),
            num_(l.precioUnidad), num_(l.precioGramo), num_(l.total)]);
        });
        (d.pagos || []).forEach(function (x) {
          r.Pagos.push([id, txt_(d.etiqueta), txt_(d.tipo), fecha_(x.fecha || d.fecha), txt_(x.hora), estado, x.entra ? 'Entra' : 'Sale',
            txt_(x.forma), txt_(x.cuenta), txt_(x.clave), num_(x.valor)]);
        });
        (d.devoluciones || []).forEach(function (x) {
          r.Devoluciones.push([id, txt_(d.etiqueta), fecha_(x.fecha), txt_(x.hora), estado, txt_(x.detalle), num_(x.piezas), num_(x.gramos), num_(x.valor)]);
        });
      }
      Object.keys(f).forEach(function (n) { f[n].push({ id: id, filas: r[n] }); });
    });
    upsertUna_(ss, 'Facturas', f.Facturas);
    ['Lineas', 'Pagos', 'Devoluciones'].forEach(function (n) { reemplazarVarias_(ss, n, f[n]); });
  }
  if (cierres.length) {
    const f = { Cierres: [], CierresDetalle: [] };
    cierres.forEach(function (it) {
      const id = it.path.slice(8);
      const c = it.eliminado ? null : it.vista;
      const r = { Cierres: [], CierresDetalle: [] };
      if (c) {
        r.Cierres.push([id, fecha_(c.fecha || id), txt_(c.cerradoEn), num_(c.ventasN), num_(c.ventasCOP), num_(c.comprasN), num_(c.comprasCOP), num_(c.entro), num_(c.salio), txt_(c.nota)]);
        (c.detalle || []).forEach(function (x) { r.CierresDetalle.push([id, fecha_(c.fecha || id), txt_(x.concepto), num_(x.esperado), num_(x.contado), num_(x.diferencia)]); });
      }
      f.Cierres.push({ id: id, filas: r.Cierres });
      f.CierresDetalle.push({ id: id, filas: r.CierresDetalle });
    });
    upsertUna_(ss, 'Cierres', f.Cierres);
    reemplazarVarias_(ss, 'CierresDetalle', f.CierresDetalle);
  }
  if (cfg && !cfg.eliminado && cfg.vista) {
    const sh = ss.getSheetByName('Listas');
    const cols = [cfg.vista.formas, cfg.vista.cuentas, cfg.vista.vendedores, cfg.vista.servicios].map(function (a) { return (Array.isArray(a) ? a : []).map(txt_).filter(function (x) { return x; }).slice(0, 12); });
    const n = 12, out = [];
    for (let i = 0; i < n; i++) out.push(cols.map(function (c) { return i < c.length ? c[i] : ''; }));
    sh.getRange(2, 1, n, 4).setValues(out);
  }
  SpreadsheetApp.flush();
}

/** Hojas de una fila por ID: si el ID existe se actualiza esa fila; si no, se agrega. Sin filas → se borra. */
function upsertUna_(ss, nombre, items) {
  const sh = ss.getSheetByName(nombre);
  const nCol = HOJAS[nombre].length;
  const ult = sh.getLastRow();
  const fila = {};
  if (ult > 1) sh.getRange(2, 1, ult - 1, 1).getValues().forEach(function (r, i) { fila[String(r[0])] = i + 2; });
  const nuevas = [], borrar = {};
  items.forEach(function (it) {
    const f = it.filas[0];
    const donde = fila[String(it.id)];
    if (!f) { if (donde) borrar[String(it.id)] = true; return; }
    if (donde) sh.getRange(donde, 1, 1, nCol).setValues([f]); else nuevas.push(f);
  });
  if (nuevas.length) {
    const ini = Math.max(sh.getLastRow(), 1) + 1;
    asegurarFilas_(sh, ini + nuevas.length - 1);
    sh.getRange(ini, 1, nuevas.length, nCol).setValues(nuevas);
  }
  borrarPorId_(sh, borrar);
}

/** Hojas de varias filas por ID: se borran las filas viejas de esos IDs y se escriben las actuales. */
function reemplazarVarias_(ss, nombre, items) {
  const sh = ss.getSheetByName(nombre);
  const ids = {}, filas = [];
  items.forEach(function (it) { ids[String(it.id)] = true; it.filas.forEach(function (f) { filas.push(f); }); });
  borrarPorId_(sh, ids);
  if (filas.length) {
    const ini = Math.max(sh.getLastRow(), 1) + 1;
    asegurarFilas_(sh, ini + filas.length - 1);
    sh.getRange(ini, 1, filas.length, HOJAS[nombre].length).setValues(filas);
  }
}

/** Borra de una hoja todas las filas cuya columna A (ID) esté en `ids`, por tramos, de abajo hacia arriba. */
function borrarPorId_(sh, ids) {
  if (!Object.keys(ids).length) return;
  const ult = sh.getLastRow();
  if (ult < 2) return;
  const col = sh.getRange(2, 1, ult - 1, 1).getValues();
  let fin = -1;
  for (let i = col.length - 1; i >= -1; i--) {
    const coincide = i >= 0 && ids[String(col[i][0])] === true;
    if (coincide) { if (fin < 0) fin = i; }
    else if (fin >= 0) { sh.deleteRows(i + 3, fin - i); fin = -1; }
  }
}

// ----------------------------------------------------------------------------------------------
// Hoja "Contabilidad" (fórmulas; se crea una sola vez y después puedes cambiarle lo que quieras)

function crearContabilidad_(ss) {
  const sh = ss.insertSheet('Contabilidad', 0);
  asegurarCols_(sh, 8);
  const F = 'Facturas!', P = 'Pagos!', L = 'Lineas!';
  const rango = function (hoja, colFecha) { return hoja + '$' + colFecha + ':$' + colFecha + ',">="&$B$3,' + hoja + '$' + colFecha + ':$' + colFecha + ',"<"&($B$4+1)'; };
  const rF = rango(F, 'D'), rP = rango(P, 'D'), rL = rango(L, 'D');
  const vig = function (hoja) { const c = hoja === L ? 'E' : 'F'; return hoja + '$' + c + ':$' + c + ',"Vigente"'; };
  const filas = {}; // "A1" -> contenido
  const put = function (r, c, v) { filas[r + ',' + c] = v; };
  const formatos = []; // [fila, col, nFilas, nCols, formato]

  put(1, 1, 'CONTABILIDAD');
  put(3, 1, 'Desde'); put(3, 2, '=DATE(YEAR(TODAY()),MONTH(TODAY()),1)');
  put(4, 1, 'Hasta'); put(4, 2, '=TODAY()');
  put(5, 1, 'Cambia las fechas de B3 y B4 para ver otro período. Las facturas anuladas no cuentan. Esta hoja se calcula sola con las hojas Facturas, Lineas y Pagos.');
  formatos.push([3, 2, 2, 1, 'dd/mm/yyyy']);

  // Dinero
  const pg = function (mov, extra) { return '=SUMIFS(' + P + '$K:$K,' + P + '$G:$G,"' + mov + '",' + vig(P) + ',' + rP + (extra || '') + ')'; };
  put(7, 1, 'DINERO'); put(7, 2, 'Entró'); put(7, 3, 'Salió'); put(7, 4, 'Neto');
  put(8, 1, 'Total'); put(8, 2, pg('Entra')); put(8, 3, pg('Sale')); put(8, 4, '=B8-C8');
  put(9, 1, 'Efectivo'); put(9, 2, pg('Entra', ',' + P + '$J:$J,"Efectivo"')); put(9, 3, pg('Sale', ',' + P + '$J:$J,"Efectivo"')); put(9, 4, '=B9-C9');
  put(10, 1, 'Cuentas (bancos, apps, etc.)'); put(10, 2, '=B8-B9'); put(10, 3, '=C8-C9'); put(10, 4, '=B10-C10');
  formatos.push([8, 2, 3, 3, '#,##0']);

  // Por efectivo / cuenta
  put(12, 1, 'POR EFECTIVO / CUENTA'); put(12, 2, 'Entró'); put(12, 3, 'Salió'); put(12, 4, 'Neto');
  put(13, 1, 'Efectivo'); put(13, 2, '=B9'); put(13, 3, '=C9'); put(13, 4, '=B13-C13');
  for (let i = 0; i < 12; i++) {
    const r = 14 + i;
    put(r, 1, '=IF(Listas!$B$' + (2 + i) + '="","",Listas!$B$' + (2 + i) + ')');
    put(r, 2, '=IF($A' + r + '="","",' + pg('Entra', ',' + P + '$J:$J,$A' + r).slice(1) + ')');
    put(r, 3, '=IF($A' + r + '="","",' + pg('Sale', ',' + P + '$J:$J,$A' + r).slice(1) + ')');
    put(r, 4, '=IF($A' + r + '="","",B' + r + '-C' + r + ')');
  }
  put(26, 1, 'Otras cuentas (no están en Configuración)'); put(26, 2, '=B8-B13-SUM(B14:B25)'); put(26, 3, '=C8-C13-SUM(C14:C25)'); put(26, 4, '=B26-C26');
  formatos.push([13, 2, 14, 3, '#,##0']);

  // Oro
  const cnt = function (tipo, extra) { return '=COUNTIFS(' + F + '$C:$C,"' + tipo + '",' + vig(F) + ',' + rF + (extra || '') + ')'; };
  const sf = function (col, tipo, extra) { return 'SUMIFS(' + F + '$' + col + ':$' + col + ',' + F + '$C:$C,"' + tipo + '",' + vig(F) + ',' + rF + (extra || '') + ')'; };
  const sl = function (col, tipo, extra) { return 'SUMIFS(' + L + '$' + col + ':$' + col + ',' + L + '$C:$C,"' + tipo + '",' + vig(L) + ',' + rL + (extra || '') + ')'; };
  const rec = ',' + F + '$V:$V,"Recibido"';
  put(28, 1, 'ORO'); put(28, 2, 'Facturas'); put(28, 3, 'Gramos'); put(28, 4, 'Valor COP');
  put(29, 1, 'Vendido'); put(29, 2, cnt('Venta')); put(29, 3, '=' + sf('P', 'Venta')); put(29, 4, '=' + sf('Q', 'Venta'));
  put(30, 1, '   Nacional'); put(30, 3, '=' + sf('L', 'Venta'));
  put(31, 1, '   Italiano'); put(31, 3, '=' + sf('M', 'Venta'));
  put(32, 1, 'Comprado (productos, con pasamanos recibidos)');
  put(32, 2, cnt('Compra') + '+COUNTIFS(' + F + '$C:$C,"Pasamano",' + vig(F) + ',' + rF + rec + ')');
  put(32, 3, '=' + sl('M', 'Compra', ',' + L + '$J:$J,"Producto"') + '+' + sf('P', 'Pasamano', rec));
  put(32, 4, '=' + sl('P', 'Compra', ',' + L + '$J:$J,"Producto"') + '+' + sf('Q', 'Pasamano', rec));
  put(33, 1, '   Nacional');
  put(33, 3, '=' + sl('M', 'Compra', ',' + L + '$J:$J,"Producto",' + L + '$K:$K,"Nacional"') + '+' + sf('L', 'Pasamano', rec));
  put(34, 1, '   Italiano');
  put(34, 3, '=' + sl('M', 'Compra', ',' + L + '$J:$J,"Producto",' + L + '$K:$K,"Italiano"') + '+' + sf('M', 'Pasamano', rec));
  put(35, 1, 'Material comprado'); put(35, 3, '=' + sl('M', 'Compra', ',' + L + '$J:$J,"Material"')); put(35, 4, '=' + sl('P', 'Compra', ',' + L + '$J:$J,"Material"'));
  put(36, 1, 'Chatarra comprada'); put(36, 3, '=' + sl('M', 'Compra', ',' + L + '$J:$J,"Chatarra"')); put(36, 4, '=' + sl('P', 'Compra', ',' + L + '$J:$J,"Chatarra"'));
  formatos.push([29, 2, 8, 1, '0']); formatos.push([29, 3, 8, 1, '#,##0.00']); formatos.push([29, 4, 8, 1, '#,##0']);

  // Pasamanos pendientes (a hoy)
  const pend = function (sent) { return F + '$V:$V,"' + sent + '",' + vig(F); };
  put(38, 1, 'PASAMANOS PENDIENTES (a hoy)'); put(38, 2, 'Cantidad'); put(38, 3, 'Valor COP');
  put(39, 1, 'Por cobrar (entregados)'); put(39, 2, '=COUNTIFS(' + pend('Entregado') + ',' + F + '$S:$S,">0.004")'); put(39, 3, '=SUMIFS(' + F + '$S:$S,' + pend('Entregado') + ')');
  put(40, 1, 'Por pagar (recibidos)'); put(40, 2, '=COUNTIFS(' + pend('Recibido') + ',' + F + '$S:$S,">0.004")'); put(40, 3, '=SUMIFS(' + F + '$S:$S,' + pend('Recibido') + ')');
  formatos.push([39, 2, 2, 1, '0']); formatos.push([39, 3, 2, 1, '#,##0']);

  // Por vendedor (ventas del período)
  put(42, 1, 'POR VENDEDOR (ventas)'); put(42, 2, 'Ventas'); put(42, 3, 'Total COP'); put(42, 4, 'Gramos');
  for (let i = 0; i < 12; i++) {
    const r = 43 + i, v = ',' + F + '$G:$G,$A' + r;
    put(r, 1, '=IF(Listas!$C$' + (2 + i) + '="","",Listas!$C$' + (2 + i) + ')');
    put(r, 2, '=IF($A' + r + '="","",' + cnt('Venta', v).slice(1) + ')');
    put(r, 3, '=IF($A' + r + '="","",' + sf('Q', 'Venta', v) + ')');
    put(r, 4, '=IF($A' + r + '="","",' + sf('P', 'Venta', v) + ')');
  }
  put(55, 1, 'Otros / sin vendedor'); put(55, 2, '=B29-SUM(B43:B54)'); put(55, 3, '=D29-SUM(C43:C54)'); put(55, 4, '=C29-SUM(D43:D54)');
  formatos.push([43, 2, 13, 1, '0']); formatos.push([43, 3, 13, 1, '#,##0']); formatos.push([43, 4, 13, 1, '#,##0.00']);

  // Por día (hasta 62 días del período)
  put(57, 1, 'POR DÍA'); put(57, 2, 'Ventas'); put(57, 3, 'Ventas COP'); put(57, 4, 'Gramos vendidos'); put(57, 5, 'Compras COP'); put(57, 6, 'Entró'); put(57, 7, 'Salió'); put(57, 8, 'Neto');
  for (let i = 0; i < 62; i++) {
    const r = 58 + i, dia = ',' + F + '$D:$D,">="&$A' + r + ',' + F + '$D:$D,"<"&($A' + r + '+1)', diaP = ',' + P + '$D:$D,">="&$A' + r + ',' + P + '$D:$D,"<"&($A' + r + '+1)';
    put(r, 1, '=IF($B$3+' + i + '>$B$4,"",$B$3+' + i + ')');
    put(r, 2, '=IF($A' + r + '="","",COUNTIFS(' + F + '$C:$C,"Venta",' + vig(F) + dia + '))');
    put(r, 3, '=IF($A' + r + '="","",SUMIFS(' + F + '$Q:$Q,' + F + '$C:$C,"Venta",' + vig(F) + dia + '))');
    put(r, 4, '=IF($A' + r + '="","",SUMIFS(' + F + '$P:$P,' + F + '$C:$C,"Venta",' + vig(F) + dia + '))');
    put(r, 5, '=IF($A' + r + '="","",SUMIFS(' + F + '$Q:$Q,' + F + '$C:$C,"Compra",' + vig(F) + dia + '))');
    put(r, 6, '=IF($A' + r + '="","",SUMIFS(' + P + '$K:$K,' + P + '$G:$G,"Entra",' + vig(P) + diaP + '))');
    put(r, 7, '=IF($A' + r + '="","",SUMIFS(' + P + '$K:$K,' + P + '$G:$G,"Sale",' + vig(P) + diaP + '))');
    put(r, 8, '=IF($A' + r + '="","",F' + r + '-G' + r + ')');
  }
  formatos.push([58, 1, 62, 1, 'dd/mm/yyyy']); formatos.push([58, 2, 62, 1, '0']); formatos.push([58, 3, 62, 1, '#,##0']);
  formatos.push([58, 4, 62, 1, '#,##0.00']); formatos.push([58, 5, 62, 4, '#,##0']);

  const nF = 119, nC = 8;
  asegurarFilas_(sh, nF);
  const grid = [];
  for (let r = 1; r <= nF; r++) { const row = []; for (let c = 1; c <= nC; c++) { const v = filas[r + ',' + c]; row.push(v === undefined ? '' : v); } grid.push(row); }
  sh.getRange(1, 1, nF, nC).setValues(grid);
  formatos.forEach(function (f) { sh.getRange(f[0], f[1], f[2], f[3]).setNumberFormat(f[4]); });
  [1, 7, 12, 28, 38, 42, 57].forEach(function (r) { sh.getRange(r, 1, 1, nC).setFontWeight('bold'); });
  sh.setColumnWidth(1, 330);
  sh.setFrozenRows(0);
}
