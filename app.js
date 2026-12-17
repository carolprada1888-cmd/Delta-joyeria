(function(){
'use strict';
const TZ='America/Bogota';
const TIPOS={
  venta:{label:'Venta',pref:'V',titulo:'CERTIFICADO DE GARANTÍA',party:'Cliente (Señor/es)',vacio:'Consumidor final'},
  compra:{label:'Compra',pref:'C',titulo:'FACTURA DE COMPRA',party:'Proveedor o vendedor',vacio:'Particular'},
  pasamano:{label:'Pasamano',pref:'P',titulo:'PASAMANO',party:'Joyería',vacio:'—'}
};
const CLASES=['Producto','Material','Chatarra'];
const DEF_FORMAS=['Efectivo','Transferencia','Nequi','Daviplata','Tarjeta'];
const DEF_SERV=['Tejida de manilla','Reparación','Soldadura','Limpieza y pulida','Grabado','Otro'];
const isEfectivo=f=>/^efectivo$/i.test(String(f||'').trim());
const pagoTxt=p=>{p=p||{};return [p.forma,isEfectivo(p.forma)?'':p.cuenta].filter(Boolean).join(' · ')+(p.pendiente?' (pendiente)':'');};
const pagoCorto=p=>isEfectivo(p.forma)?'Efectivo':(p.cuenta||p.forma||'');
const r2=x=>Math.round(x*100)/100;
function pagosDe(d){
  if(Array.isArray(d.pagos)&&d.pagos.length)return d.pagos.map(p=>({forma:p.forma||'',cuenta:isEfectivo(p.forma)?'':(p.cuenta||''),valor:Number(p.valor)||0,fecha:p.fecha||'',hora:p.hora||''}));
  if(d.pago&&d.pago.forma)return [{forma:d.pago.forma,cuenta:isEfectivo(d.pago.forma)?'':(d.pago.cuenta||''),valor:Number(d.totalCOP)||0,pendiente:d.pago.estado==='Pendiente'}];
  return [];
}
/* Pasamano: valor, pagos/abonos y saldo pendiente */
const devsDe=d=>Array.isArray(d&&d.devoluciones)?d.devoluciones:[];
const devValor=d=>r2(devsDe(d).reduce((a,x)=>a+(Number(x.valor)||0),0));
const valorPas=d=>d&&d.tipo==='pasamano'?r2(Math.max(0,(Number(d.valor)||0)-devValor(d))):0;
const pagadoPas=d=>r2(pagosDe(d).reduce((a,p)=>a+p.valor,0));
const pendPas=d=>{const v=valorPas(d);return v>0?Math.max(0,r2(v-pagadoPas(d))):0;};
const porTxt=d=>d.sentido==='recibo'?'por pagar':'por cobrar';
const pasaPago=d=>(d.sentido==='recibo'?'Recibido':'Entregado')+(devsDe(d).length?' · Con devolución':'')+(valorPas(d)>0?' · '+(pendPas(d)>0.004?'Pendiente '+fM(pendPas(d)):'Pagado'):'');
function venceDe(d){
  const m=/(\d+)/.exec(String(d.plazo||''));if(!m||!d.fecha)return '';
  const q=String(d.fecha).split('-').map(Number);if(q.length<3||q.some(isNaN))return '';
  return new Date(Date.UTC(q[0],q[1]-1,q[2]+Number(m[1]))).toISOString().slice(0,10);
}
const pagosTabla=d=>{const ps=pagosDe(d);return ps.length===1?pagoTxt(ps[0]):ps.map(pagoCorto).join(' + ');};
const lines=t=>{const seen=new Set();return String(t||'').split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!seen.has(x.toLowerCase())&&seen.add(x.toLowerCase()));};
const $=(s,r)=>(r||document).querySelector(s);
const $$=(s,r)=>Array.from((r||document).querySelectorAll(s));
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(4,'0');
const num=v=>{if(typeof v==='number')return isFinite(v)?v:0;const s=String(v==null?'':v).trim().replace(/\s/g,'').replace(',','.');if(!s)return 0;const n=parseFloat(s);return isFinite(n)?n:0;};
const isServ=l=>String(l&&l.codigo||'').trim().toLowerCase()==='servicio';
const money=v=>{if(typeof v==='number')return isFinite(v)?v:0;const s=String(v==null?'':v).replace(/[^0-9,\-]/g,'').replace(',','.');const n=parseFloat(s);return isFinite(n)?n:0;};
const nf2=new Intl.NumberFormat('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2});
const nf0=new Intl.NumberFormat('es-CO',{maximumFractionDigits:0});
const fG=n=>nf2.format(Math.round((n||0)*100)/100);
const fM=n=>{n=Math.round(n||0);return (n<0?'-':'')+'$'+nf0.format(Math.abs(n));};
const dF=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'});
const tF=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const nowP=()=>{const d=new Date();return {fecha:dF.format(d),hora:tF.format(d)};};
const showDate=f=>f?String(f).split('-').reverse().join('/'):'';

/* ---------- Ticket (80 mm). Un solo origen para la vista previa y el archivo que se imprime ---------- */
function ticketCss(w){
  w=Number(w)>=40&&Number(w)<=80?Number(w):72;
  return '.tk{width:'+w+'mm;box-sizing:border-box;margin:0 auto;padding:3mm 0 5mm;color:#000;background:#fff;font:12px/1.35 Arial,Helvetica,sans-serif}'+
  '.tk *{box-sizing:border-box}.tk .c{text-align:center}.tk .shop{font-size:17px;font-weight:700;text-transform:uppercase;letter-spacing:.3px;text-align:center}'+
  '.tk .sm{font-size:11px}.tk .ctr{text-align:center}.tk .pl{white-space:pre-line;overflow-wrap:anywhere}.tk .msg{font-size:11px;font-style:italic;text-align:center;margin:2px 0}.tk hr{border:0;border-top:1px dashed #000;margin:5px 0}'+
  '.tk .ttl{font-size:15px;font-weight:700;text-align:center;letter-spacing:.5px}.tk .big{font-size:20px;font-weight:700;text-align:center;margin:1px 0 2px}'+
  '.tk .kv{display:flex;justify-content:space-between;gap:6px}.tk .kv b{font-weight:700;text-align:right}'+
  '.tk .it{margin:5px 0}.tk .it .r1{font-weight:700;overflow-wrap:anywhere}'+
  '.tk .it .r2{display:flex;justify-content:space-between;gap:6px;font-size:11.5px}'+
  '.tk .tot{font-size:16px;font-weight:700}.tk .sig{margin-top:16px;display:flex;gap:10px}'+
  '.tk .sig div{flex:1;border-top:1px solid #000;text-align:center;font-size:10.5px;padding-top:2px}.tk .feed{height:8mm}';
}
function devLinea(d,i){let c=0,g=0;devsDe(d).forEach(x=>(x.lineas||[]).forEach(l=>{if(l.i===i){c+=Number(l.cant)||0;g+=Number(l.gramos)||0;}}));return {cant:c,gramos:r2(g)};}
function restoLinea(d,i){const l=(d.lineas||[])[i]||{},v=devLinea(d,i);return {cant:Math.max(0,(Number(l.cant)||1)-v.cant),gramos:Math.max(0,r2((Number(l.gramos)||0)-v.gramos))};}
function pagadoTodo(d){return valorPas(d)>0&&pendPas(d)<0.005;}
function pendGram(d){
  const o={nac:0,ita:0,sin:0,g:0,piezas:0};
  if(!d||d.tipo!=='pasamano'||d.sentido==='recibo'||d.anulada||pagadoTodo(d))return o;
  (d.lineas||[]).forEach((l,i)=>{const r=restoLinea(d,i);if(r.gramos<=0.004&&r.cant<=0)return;o.piezas+=r.cant;o.g+=r.gramos;if(l.oro==='Nacional')o.nac+=r.gramos;else if(l.oro==='Italiano')o.ita+=r.gramos;else o.sin+=r.gramos;});
  o.nac=r2(o.nac);o.ita=r2(o.ita);o.sin=r2(o.sin);o.g=r2(o.g);return o;
}
function calc(d){
  const o={nac:0,ita:0,mat:0,cha:0,matN:0,matI:0,chaN:0,chaI:0,sin:0,gramos:0,total:0,lineas:[]};
  (d.lineas||[]).forEach(l=>{
    const cant=l.cant===''||l.cant==null?1:(num(l.cant)||1);
    // Solo el formulario trae gmodo: allí lo escrito puede ser "gramos de cada pieza". Las facturas guardadas ya traen el total de la línea.
    const pp=d.gmodo==='pieza'&&cant>1,g0=num(l.gramos),g=pp?r2(g0*cant):g0,gxp=pp?g0:(num(l.gxp)||0);
    let precio=money(l.precio),pm=l.pm||(d.modo==='gramo'?'g':'u');
    if(d.tipo==='venta'&&money(l.precioG)>0){precio=money(l.precioG);pm='g';}
    const cl=d.tipo==='compra'?(l.clase||'Producto'):'Producto';
    let total=0;
    if(d.tipo!=='pasamano'){
      const mt=l.total===undefined||l.total===''||l.total==null?0:money(l.total);
      total=mt>0?mt:Math.round((pm==='g'?g*precio:cant*precio)*100)/100;
    }
    if(cl==='Material'){o.mat+=g;if(l.oro==='Nacional')o.matN+=g;else if(l.oro==='Italiano')o.matI+=g;}
    else if(cl==='Chatarra'){o.cha+=g;if(l.oro==='Nacional')o.chaN+=g;else if(l.oro==='Italiano')o.chaI+=g;}
    else if(l.oro==='Nacional') o.nac+=g; else if(l.oro==='Italiano') o.ita+=g; else o.sin+=g;
    o.gramos+=g; o.total+=total;
    o.lineas.push({codigo:l.codigo||'',detalle:l.detalle||'',clase:cl,oro:l.oro||'',cant:cant,gramos:g,gxp:gxp,precio:precio,pm:pm,total:total});
  });
  o.total=Math.round(o.total*100)/100;
  return o;
}
function ticketInner(d,cfg,o){
  o=o||{};
  const T=TIPOS[d.tipo],c=calc(d),t=d.tercero||{};
  const numTxt=T.pref+'-'+pad(d.numero||o.next||1);
  const fecha=d.fecha||o.fecha||'',hora=d.hora||o.hora||'';
  let h='<div class="tk"><div class="shop">'+esc(cfg.nombre||'Nombre de la joyería')+'</div>';
  if(cfg.nit)h+='<div class="ctr sm">NIT '+esc(cfg.nit)+'</div>';
  const ub=[cfg.dir,cfg.ciudad].filter(Boolean).join(' · ');
  if(ub)h+='<div class="ctr sm">'+esc(ub)+'</div>';
  if(cfg.tel)h+='<div class="ctr sm">Tel. '+esc(cfg.tel)+'</div>';
  h+='<hr><div class="ttl">'+T.titulo+'</div>';
  if(d.tipo==='pasamano')h+='<div class="ctr sm">'+(d.sentido==='recibo'?'Recibo de otra joyería':'Entrego a otra joyería')+'</div>';
  h+='<div class="big">Nº '+numTxt+'</div>';
  if(d.anulada)h+='<div class="ttl">*** ANULADA ***</div>';
  h+='<div class="kv"><span>Fecha</span><b>'+esc(showDate(fecha))+' '+esc(hora)+'</b></div><hr>';
  if(d.tipo==='venta'&&String(cfg.top||'').trim())h+='<div class="msg pl">'+esc(String(cfg.top).trim())+'</div><hr>';
  h+='<div class="sm">'+esc(T.party.toUpperCase())+'</div><div><b>'+esc(t.nombre||T.vacio)+'</b></div>';
  if(t.doc)h+='<div class="sm">C.C./NIT: '+esc(t.doc)+'</div>';
  if(t.tel)h+='<div class="sm">Tel. '+esc(t.tel)+'</div>';
  const ud=[t.dir,t.ciudad].filter(Boolean).join(', ');
  if(ud)h+='<div class="sm">'+esc(ud)+'</div>';
  if(d.vendedor)h+='<div class="sm">'+(d.tipo==='venta'?'Vendedor':'Elaboró')+': <b>'+esc(d.vendedor)+'</b></div>';
  h+='<hr>';
  if(!c.lineas.length)h+='<div class="ctr sm">Agrega productos para verlos aquí</div>';
  c.lineas.forEach(l=>{
    if(d.tipo==='venta'&&isServ(l)){h+='<div class="it"><div class="r1">Servicio: '+esc(l.detalle||'—')+'</div><div class="r2"><span></span><span><b>'+fM(l.total)+'</b></span></div></div>';return;}
    const bits=[];
    if(d.tipo==='compra')bits.push(l.clase);
    if(l.oro&&d.tipo!=='venta')bits.push(l.oro);
    bits.push(fG(l.gramos)+' g');
    h+='<div class="it"><div class="r1">'+(l.codigo?'['+esc(l.codigo)+'] ':'')+esc(l.detalle||'Sin detalle')+'</div>';
    h+='<div class="r2"><span>'+esc(bits.join(' · '))+'</span><span>'+(d.tipo==='pasamano'?'':'<b>'+fM(l.total)+'</b>')+'</span></div>';
    if(d.tipo==='pasamano'){if(l.cant>1)h+='<div class="r2 sm"><span>'+l.cant+' piezas'+(l.gxp?' de '+fG(l.gxp)+' g':'')+'</span></div>';}
    else{
      if(l.gxp&&l.cant>1)h+='<div class="r2 sm"><span>'+l.cant+' piezas de '+fG(l.gxp)+' g</span></div>';
      if(l.precio>0)h+='<div class="r2 sm"><span>'+(l.pm==='g'?fG(l.gramos)+' g x '+fM(l.precio)+' por g':l.cant+' x '+fM(l.precio))+'</span></div>';
    }
    h+='</div>';
  });
  h+='<hr>';
  const rows=[];
  if(d.tipo==='pasamano'){rows.push(['Oro nacional',fG(c.nac)+' g']);rows.push(['Oro italiano',fG(c.ita)+' g']);}
  else if(d.tipo==='compra'){if(c.nac)rows.push(['Oro nacional',fG(c.nac)+' g']);if(c.ita)rows.push(['Oro italiano',fG(c.ita)+' g']);}
  const split=(lab,t,n,i)=>{
    if(!t)return;
    if(n)rows.push([lab+' nacional',fG(n)+' g']);
    if(i)rows.push([lab+' italiano',fG(i)+' g']);
    const r=Math.round((t-n-i)*100)/100;
    if(r>0)rows.push([n||i?lab+' sin oro':lab,fG(r)+' g']);
  };
  split('Material',c.mat,c.matN,c.matI);
  split('Chatarra',c.cha,c.chaN,c.chaI);
  rows.forEach(r=>{h+='<div class="kv"><span>'+r[0]+'</span><span>'+r[1]+'</span></div>';});
  if(!(d.tipo==='venta'&&!c.gramos))h+='<div class="kv"><span><b>Total gramos</b></span><b>'+fG(c.gramos)+' g</b></div>';
  if(d.tipo!=='pasamano'){
    h+='<hr><div class="kv tot"><span>TOTAL</span><span>'+fM(c.total)+'</span></div>';
    const ps=pagosDe(d);
    if(ps.length===1)h+='<div class="kv sm"><span>Pago</span><span>'+esc(pagoTxt(ps[0]))+'</span></div>';
    else if(ps.length>1){h+='<div class="sm"><b>Formas de pago</b></div>';ps.forEach(p=>{h+='<div class="kv sm"><span>'+esc(pagoTxt(p))+'</span><b>'+fM(p.valor)+'</b></div>';});}
  }else{
    const v=valorPas(d),ps=pagosDe(d),pa=r2(ps.reduce((a,p)=>a+p.valor,0)),pe=v>0?Math.max(0,r2(v-pa)):0;
    if(v>0||d.medio||d.plazo)h+='<hr>';
    if(v>0)h+='<div class="kv tot"><span>VALOR</span><span>'+fM(v)+'</span></div>';
    if(d.medio)h+='<div class="kv sm"><span>Medio de pago</span><b>'+esc(d.medio)+'</b></div>';
    if(d.plazo)h+='<div class="kv sm"><span>Plazo</span><b>'+esc(d.plazo)+'</b></div>';
    if(v>0){
      ps.forEach(p=>{h+='<div class="kv sm"><span>Pago '+esc(showDate(p.fecha||fecha))+' · '+esc(pagoCorto(p))+'</span><b>'+fM(p.valor)+'</b></div>';});
      h+=pe>0.004?'<div class="kv"><span><b>Saldo pendiente</b></span><b>'+fM(pe)+'</b></div>':'<div class="ctr"><b>PAGADO</b></div>';
    }
    h+='<div class="sig"><div>Entrega</div><div>Recibe</div></div>';
  }
  h+='<hr><div class="ctr sm pl">'+esc(String(cfg.pie||'').trim()||'Documento provisional')+'</div><div class="feed"></div></div>';
  return h;
}
function ticketFile(d,cfg){
  const T=TIPOS[d.tipo];
  const w=Number(cfg.ancho)>=40&&Number(cfg.ancho)<=80?Number(cfg.ancho):72;
  return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+T.label+' '+T.pref+'-'+pad(d.numero)+'</title><style>'+
  '@page{margin:0}html,body{margin:0;background:#fff}'+ticketCss(w)+
  '@media screen{body{background:#e6e6e6;padding:16px;font-family:Arial,Helvetica,sans-serif}.tk{box-shadow:0 1px 6px rgba(0,0,0,.25)}.bar{max-width:420px;margin:0 auto 14px;font-size:14px}.bar button{padding:8px 16px;font-size:14px;cursor:pointer;margin-right:8px}}'+
  '@media print{.bar{display:none}}</style></head><body><div class="bar"><button onclick="window.print()">Imprimir</button>Impresora DIG-E200I, papel de 80 mm, márgenes en ninguno, escala 100 %.</div>'+
  ticketInner(d,cfg)+'<script>window.addEventListener("load",function(){var t=document.querySelector(".tk"),mm=Math.ceil(t.getBoundingClientRect().height*25.4/96)+3,s=document.createElement("style");s.textContent="@page{size:80mm "+mm+"mm;margin:0}";document.head.appendChild(s);setTimeout(function(){window.print()},500)});<\/script></body></html>';
}

/* ---------- Estado ---------- */
const S={gmodo:'total',invSel:null,invF:'stock',pagado:'no',abFor:null,abSig:'',abBusy:false,tipo:'venta',modo:'pieza',sentido:'entrego',lines:[],db:null,dl:null,cfg:{},docs:new Map(),cierres:new Map(),clSig:'',loaded:false,view:'nueva',fechaEdit:false,sel:null,per:'mes',cfgDirty:false,busy:false,holder:'h'+Math.random().toString(36).slice(2,10)};
const gLabel=()=>S.gmodo==='pieza'?'Gramos c/u *':'Gramos *';
const newLine=prev=>({codigo:'',detalle:'',clase:'Producto',oro:prev?prev.oro:'',cant:'',gramos:'',precio:'',precioG:'',total:''});
const vacia=l=>!String(l.codigo).trim()&&!String(l.detalle).trim()&&!num(l.gramos)&&!money(l.precio)&&!money(l.precioG)&&!money(l.total);
const gramosReq=l=>!(S.tipo==='venta'&&isServ(l));
const gramosFalta=l=>gramosReq(l)&&!(num(l.gramos)>0);
const primeraSinGramos=()=>{for(let i=0;i<S.lines.length;i++){if(gramosFalta(S.lines[i]))return i;}return -1;};
const priceLabel=()=>S.modo==='gramo'?'Precio por g':'Precio unidad';
function el(tag,props,kids){const e=document.createElement(tag);Object.keys(props||{}).forEach(k=>{const v=props[k];if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else if(k.slice(0,2)==='on')e.addEventListener(k.slice(2),v);else e.setAttribute(k,v);});(kids||[]).forEach(c=>e.append(c));return e;}
function msg(id,text,kind){const m=$('#'+id);m.textContent=text||'';m.className='msg'+(kind?' '+kind:'');}
function status(text,kind){$('#conn').textContent=text;$('#dot').className='dot'+(kind?' '+kind:'');}
function banner(text){const b=$('#banner');b.textContent=text||'';b.classList.toggle('on',!!text);}

/* ---------- Formulario ---------- */
function readForm(){
  const t=S.tipo,v=id=>($('#'+id).value||'').trim();
  const d={tipo:t,tercero:{nombre:v('tNombre'),doc:t==='pasamano'?'':v('tDoc'),tel:v('tTel'),dir:t==='pasamano'?'':v('tDir'),ciudad:v('tCiudad')},notas:v('fNotas'),lineas:S.lines.map(l=>Object.assign({},l))};
  if(t==='pasamano'){d.sentido=S.sentido;d.valor=r2(money($('#pValor').value));d.medio=$('#pMedio').value;d.plazo=$('#pPlazo').value;d.pagado=S.pagado==='si';d.pagos=d.pagado&&S.pagoEd?S.pagoEd.values():[];}
  else{d.pagos=S.pagoEd?S.pagoEd.values():[];d.modo=S.modo;}
  d.vendedor=v('tVend');d.gmodo=S.gmodo;
  return d;
}
function refreshPreview(){
  const d=readForm();d.lineas=d.lineas.filter(l=>!vacia(l));
  const p=S.fechaEdit?{fecha:$('#fFecha').value,hora:$('#fHora').value}:nowP();
  $('#tkNew').innerHTML=ticketInner(d,S.cfg,{next:nextNumber(S.tipo),fecha:p.fecha,hora:p.hora});
}
function updateTotals(){
  const d=readForm(),c=calc(d);
  $$('#lines .ln').forEach((row,i)=>{
    const o=c.lineas[i],l=S.lines[i],e=row._els&&row._els.total;
    if(!e||!l||!o||document.activeElement===e)return;
    if(String(l.total||'').trim()==='')e.value=d.tipo==='pasamano'||!o.total?'':String(o.total);
  });
  const parts=[['Oro nacional',fG(c.nac)+' g']];
  parts.push(['Oro italiano',fG(c.ita)+' g']);
  if(d.tipo==='compra'){
    const sub=(n,i)=>(n||i)?'Nac. '+fG(n)+' · Ita. '+fG(i):'';
    parts.push(['Material',fG(c.mat)+' g',sub(c.matN,c.matI)]);
    parts.push(['Chatarra',fG(c.cha)+' g',sub(c.chaN,c.chaI)]);
  }
  parts.push(['Total gramos',fG(c.gramos)+' g']);
  let h=parts.map(p=>'<div><small>'+p[0]+'</small><b>'+p[1]+'</b>'+(p[2]?'<small>'+p[2]+'</small>':'')+'</div>').join('');
  if(d.tipo!=='pasamano')h+='<div class="grand"><small>Total</small><b>'+fM(c.total)+'</b></div>';
  $('#totals').innerHTML=h;
  if(S.pagoEd)S.pagoEd.sync(d.tipo==='pasamano'?(d.pagado?d.valor:0):c.total);
  if(d.tipo==='pasamano')pasaUi();
}
function onChange(){updateTotals();refreshPreview();}
function pasaUi(){
  const rec=S.sentido==='recibo';
  $('#lPagado').textContent=rec?'¿Ya les pagaste?':'¿Ya te pagaron?';
  $('#sentidoNote').textContent=rec?'Es una compra a esa joyería: sus gramos (nacional / italiano) cuentan como comprados y las piezas entran a tu inventario.':'Los gramos y piezas que entregas salen de tus existencias e inventario y quedan pendientes en esa joyería hasta que los devuelvan o el pasamano se pague. Registra las devoluciones desde el Historial.';
  const v=r2(money($('#pValor').value));
  $('#pasaHint').textContent=S.pagado==='si'?'Registra cómo se pagó. Los pagos deben sumar el valor del pasamano.':(v>0?'Queda '+porTxt({sentido:S.sentido})+' '+fM(v)+' en Contabilidad. Registra los abonos desde el Historial.':'Si escribes un valor y no se ha pagado, queda pendiente en Contabilidad y puedes registrar abonos desde el Historial.');
}
function setPagado(v){S.pagado=v;$('#f').dataset.pagado=v;$$('#pagoSeg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pago===v)));onChange();}
function buildLines(){
  const box=$('#lines');box.dataset.tipo=S.tipo;box.replaceChildren();
  const hd=el('div',{class:'lh'});
  [['c-codigo',S.tipo==='venta'?'Código *':'Código'],['c-detalle','Producto'],['c-clase','Clase'],['c-oro','Oro'],['c-cant','Cant.'],['c-gramos',gLabel()],['c-precio',priceLabel()],['c-preciog','Precio por g'],['c-total','Precio total']].forEach(x=>hd.append(el('div',{class:'cell '+x[0],text:x[1]})));
  hd.append(el('div'));box.append(hd);
  S.lines.forEach((l,i)=>box.append(lineRow(l,i)));
  updateTotals();
}
function lineRow(l,i){
  const row=el('div',{class:'ln'});
  const els={};
  const inp=(field,cls,lab,attrs,mode)=>{
    const e=el('input',Object.assign({type:'text',autocomplete:'off'},attrs||{}));e.value=l[field]||'';
    e.addEventListener('input',()=>{e.classList.remove('bad');if(field==='gramos')msg('lnMsg','');l[field]=e.value;if(field==='codigo')svcSync();if(S.tipo==='venta'&&e.value.trim()!==''){if(field==='precio'&&els.precioG){l.precioG='';els.precioG.value='';}if(field==='precioG'&&els.precio){l.precio='';els.precio.value='';}}if(field==='cant'||field==='precio'||field==='precioG'||(field==='gramos'&&(S.modo==='gramo'||money(l.precioG)>0)))l.total='';onChange();});
    if(mode)e.addEventListener('change',()=>autofill(l,field,i));
    row.append(el('label',{class:'cell '+cls},[el('span',{class:'lab',text:lab}),e]));els[field]=e;return e;
  };
  inp('codigo','c-codigo',S.tipo==='venta'?'Código *':'Código',{list:'dlCodigos'},true);
  inp('detalle','c-detalle','Producto',{placeholder:'Anillo, cadena, dije…'});
  const sc=el('select');CLASES.forEach(c=>sc.append(el('option',{text:c})));sc.value=l.clase||'Producto';
  const so=el('select');[['','Elegir'],['Nacional','Nacional'],['Italiano','Italiano']].forEach(o=>so.append(el('option',{value:o[0],text:o[1]})));so.value=l.oro||'';
  const syncOro=()=>{so.disabled=false;};
  sc.addEventListener('change',()=>{l.clase=sc.value;syncOro();onChange();});
  so.addEventListener('change',()=>{l.oro=so.value;onChange();});
  row.append(el('label',{class:'cell c-clase'},[el('span',{class:'lab',text:'Clase'}),sc]));
  row.append(el('label',{class:'cell c-oro'},[el('span',{class:'lab',text:'Oro'}),so]));
  syncOro();
  inp('cant','c-cant','Cant.',{inputmode:'numeric',placeholder:'1'});
  inp('gramos','c-gramos',gLabel(),{inputmode:'decimal',placeholder:'0,00'});
  inp('precio','c-precio',priceLabel(),{inputmode:'decimal',placeholder:S.modo==='gramo'?'Por gramo':'Por unidad'});
  inp('precioG','c-preciog','Precio por g',{inputmode:'decimal',placeholder:'Por gramo'});
  inp('total','c-total','Precio total',{inputmode:'decimal',placeholder:'Se calcula'});
  els.total.addEventListener('change',updateTotals);
  Object.keys(els).forEach(k=>els[k].addEventListener('change',()=>{const t=!vacia(l)||String(l.cant).trim()!=='';els.gramos.classList.toggle('bad',t&&gramosFalta(l));}));
  function svcSync(){
    const s=S.tipo==='venta'&&isServ(l);
    if(s&&!row.classList.contains('svc')){l.cant='';l.gramos='';l.precio='';l.precioG='';l.oro='';els.cant.value='';els.gramos.value='';els.precio.value='';els.precioG.value='';so.value='';}
    row.classList.toggle('svc',s);if(s)els.gramos.classList.remove('bad');
    if(s)els.detalle.setAttribute('list','dlServ');else els.detalle.removeAttribute('list');
    els.detalle.placeholder=s?'¿Qué servicio es?':'Anillo, cadena, dije…';
    els.total.placeholder=s?'Valor':'Se calcula';
  }
  svcSync();
  row._els=els;
  row._sync=()=>{els.detalle.value=l.detalle||'';els.precio.value=l.precio||'';els.precioG.value=l.precioG||'';so.value=l.oro||'';sc.value=l.clase||'Producto';syncOro();};
  row.append(el('button',{type:'button',class:'xbtn','aria-label':'Quitar línea '+(i+1),title:'Quitar línea',text:'×',onclick:()=>{S.lines.splice(i,1);if(!S.lines.length)S.lines.push(newLine());buildLines();refreshPreview();}}));
  return row;
}
function catalog(){
  const m=new Map();
  Array.from(S.docs.values()).sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))).forEach(d=>{(d.lineas||[]).forEach(l=>{if(l.codigo)m.set(d.tipo+'|'+l.codigo,{detalle:l.detalle,oro:l.oro,clase:l.clase,precio:l.precio,modo:d.modo||'',pm:l.pm||''});});});
  return m;
}
function autofill(l,field,i){
  if(field!=='codigo'||!l.codigo)return;
  if(S.tipo==='venta'&&isServ(l))return;
  const c=catalog().get(S.tipo+'|'+l.codigo)||(S.tipo!=='compra'?invFind(l.codigo):null);if(!c)return;
  if(!String(l.detalle).trim())l.detalle=c.detalle||'';
  if(!l.oro&&c.oro)l.oro=c.oro;
  if(S.tipo==='compra'&&c.clase)l.clase=c.clase;
  if(S.tipo==='venta'){if(!money(l.precio)&&!money(l.precioG)&&c.precio){if(c.pm==='g'||(!c.pm&&c.modo==='gramo'))l.precioG=String(c.precio);else l.precio=String(c.precio);}}
  else if(!money(l.precio)&&c.precio&&c.modo===S.modo)l.precio=String(c.precio);
  const row=$$('#lines .ln')[i];if(row&&row._sync)row._sync();
  onChange();
}
function formasList(){const f=S.cfg&&Array.isArray(S.cfg.formas)?S.cfg.formas.filter(Boolean):[];return f.length?f:DEF_FORMAS;}
function cuentasList(){
  const out=[],seen=new Set();
  const add=a=>{a=String(a||'').trim();if(a&&!seen.has(a.toLowerCase())){seen.add(a.toLowerCase());out.push(a);}};
  (S.cfg&&Array.isArray(S.cfg.cuentas)?S.cfg.cuentas:[]).forEach(add);
  S.docs.forEach(d=>pagosDe(d).forEach(p=>add(p.cuenta)));
  return out;
}
/* Editor de pagos: una o varias formas de pago que deben sumar el total */
function PagoEditor(rowsEl,statEl,addBtn,onChange){
  const E={rows:[],total:0,sig:'',dom:[]};
  const blank=()=>({forma:formasList()[0],cuenta:'',valor:'',manual:false});
  const sigNow=()=>formasList().join('|')+'#'+cuentasList().join('|');
  const sum=()=>E.rows.reduce((a,p)=>a+money(p.valor),0);
  function auto(){
    const r=E.rows,n=r.length;if(!n)return;
    if(n===1){if(!r[0].manual)r[0].valor=E.total>0?String(E.total):'';}
    else{const last=r[n-1];if(!last.manual){const o=r.slice(0,-1).reduce((a,p)=>a+money(p.valor),0);const rem=r2(E.total-o);last.valor=(o>0&&rem>0)?String(rem):'';}}
  }
  function paint(){
    E.rows.forEach((p,i)=>{const x=E.dom[i];if(!x)return;if(document.activeElement!==x.iv)x.iv.value=p.valor;x.cw.hidden=isEfectivo(p.forma);x.xb.hidden=E.rows.length<2;});
    const t=r2(E.total),s=r2(sum()),diff=r2(t-s);
    if(t<=0){statEl.textContent='';statEl.className='pstat';}
    else if(Math.abs(diff)<0.005){statEl.textContent='Pagos '+fM(s)+' de '+fM(t)+'. Cuadra.';statEl.className='pstat ok';}
    else{statEl.textContent='Pagos '+fM(s)+' de '+fM(t)+'. '+(diff>0?'Faltan ':'Sobran ')+fM(Math.abs(diff))+'.';statEl.className='pstat bad';}
  }
  function render(){
    E.sig=sigNow();rowsEl.replaceChildren();E.dom=[];
    const formas=formasList(),cuentas=cuentasList();
    E.rows.forEach((p,i)=>{
      const fl=formas.slice();if(p.forma&&!fl.some(f=>f.toLowerCase()===String(p.forma).toLowerCase()))fl.push(p.forma);
      const cl=cuentas.slice();if(p.cuenta&&!cl.includes(p.cuenta))cl.push(p.cuenta);
      const sf=el('select');fl.forEach(f=>sf.append(el('option',{value:f,text:f})));sf.value=p.forma;
      const sc=el('select');sc.append(el('option',{value:'',text:cl.length?'Elegir cuenta':'Sin cuentas: agrégalas en Configuración'}));
      cl.forEach(c=>sc.append(el('option',{value:c,text:c})));sc.value=p.cuenta||'';
      const iv=el('input',{type:'text',inputmode:'decimal',autocomplete:'off',placeholder:'Valor'});iv.value=p.valor;
      const xb=el('button',{type:'button',class:'xbtn','aria-label':'Quitar forma de pago '+(i+1),title:'Quitar',text:'×'});
      const cw=el('label',{class:'pcell'},[el('span',{class:'lab',text:'Cuenta'}),sc]);
      sf.addEventListener('change',()=>{p.forma=sf.value;if(isEfectivo(p.forma)){p.cuenta='';sc.value='';}paint();onChange();});
      sc.addEventListener('change',()=>{p.cuenta=sc.value;onChange();});
      iv.addEventListener('input',()=>{p.valor=iv.value;p.manual=iv.value.trim()!=='';auto();paint();onChange();});
      xb.addEventListener('click',()=>{E.rows.splice(i,1);E.rows[E.rows.length-1].manual=false;render();auto();paint();onChange();});
      rowsEl.append(el('div',{class:'prow'},[el('label',{class:'pcell'},[el('span',{class:'lab',text:'Forma de pago'}),sf]),cw,el('label',{class:'pcell pv'},[el('span',{class:'lab',text:'Valor'}),iv]),xb]));
      E.dom.push({sf,sc,iv,cw,xb});
    });
    paint();
  }
  addBtn.addEventListener('click',()=>{E.rows.forEach(p=>{p.valor='';p.manual=false;});E.rows.push(blank());render();auto();paint();onChange();if(E.dom[0])E.dom[0].iv.focus();});
  E.values=()=>E.rows.map(p=>({forma:p.forma,cuenta:isEfectivo(p.forma)?'':(p.cuenta||''),valor:r2(money(p.valor))}));
  E.sync=total=>{E.total=r2(total||0);auto();paint();};
  E.set=(ps,total)=>{E.total=r2(total||0);E.rows=ps&&ps.length?ps.map(p=>({forma:p.forma,cuenta:p.cuenta||'',valor:String(p.valor||''),manual:true})):[blank()];E.rows[E.rows.length-1].manual=false;render();auto();paint();};
  E.reset=()=>{E.rows=[blank()];render();auto();paint();};
  E.refresh=()=>{if(sigNow()!==E.sig){render();auto();paint();}};
  E.validate=total=>{
    const cu=cuentasList().length>0;
    for(let i=0;i<E.rows.length;i++){
      const p=E.rows[i],n=i+1;
      if(!p.forma)return 'Forma de pago '+n+': elige la forma de pago.';
      if(!(money(p.valor)>0))return 'Forma de pago '+n+': escribe el valor.';
      if(!isEfectivo(p.forma)&&cu&&!p.cuenta)return 'Forma de pago '+n+': elige la cuenta.';
    }
    const s=r2(sum()),t=r2(total),diff=r2(t-s);
    if(Math.abs(diff)>=0.005)return 'Los pagos suman '+fM(s)+' y el total es '+fM(t)+' ('+(diff>0?'faltan ':'sobran ')+fM(Math.abs(diff))+').';
    return null;
  };
  E.rows=[blank()];
  return E;
}
/* ---------- Inventario ---------- */
function invKey(l){const c=String(l.codigo||'').trim().toLowerCase();return c?'c|'+c:'p|'+String(l.detalle||'').trim().toLowerCase()+'|'+String(l.oro||'').toLowerCase();}
function invMovs(){
  const out=[];
  S.docs.forEach(d=>{
    if(d.anulada)return;
    let dir=-1,src='Venta';
    if(d.tipo==='compra'){dir=1;src='Compra';}
    else if(d.tipo==='pasamano'){dir=d.sentido==='recibo'?1:-1;src=d.sentido==='recibo'?'Pasamano recibido':'Pasamano entregado';}
    (d.lineas||[]).forEach(l=>{
      if(d.tipo==='compra'&&(l.clase||'Producto')!=='Producto')return;
      if(d.tipo==='venta'&&isServ(l))return;
      out.push({d:d,l:l,dir:dir,src:src,cant:Number(l.cant)||1,g:Number(l.gramos)||0,key:invKey(l)});
    });
    if(d.tipo==='pasamano'&&d.sentido!=='recibo')devsDe(d).forEach(x=>(x.lineas||[]).forEach(dl=>{const l=(d.lineas||[])[dl.i];if(!l)return;out.push({d:d,l:l,dir:1,src:'Devolución de pasamano',f:x.fecha,cant:Number(dl.cant)||0,g:Number(dl.gramos)||0,key:invKey(l)});}));
  });
  return out.sort((a,b)=>((a.f||a.d.fecha)+(a.d.hora||'')+String(a.d.createdAt||'')).localeCompare((b.f||b.d.fecha)+(b.d.hora||'')+String(b.d.createdAt||'')));
}
function invItems(){
  const m=new Map();
  invMovs().forEach(e=>{
    let it=m.get(e.key);
    if(!it){it={key:e.key,codigo:'',detalle:'',oro:'',in:0,out:0,gIn:0,gOut:0,last:null};m.set(e.key,it);}
    if(e.l.codigo)it.codigo=String(e.l.codigo).trim();
    if(e.l.detalle)it.detalle=e.l.detalle;
    if(e.l.oro)it.oro=e.l.oro;
    if(e.dir>0){it.in+=e.cant;it.gIn+=e.g;it.last={f:e.f||e.d.fecha,src:e.src};}else{it.out+=e.cant;it.gOut+=e.g;}
  });
  return Array.from(m.values()).map(it=>Object.assign(it,{ex:it.in-it.out,gEx:r2(it.gIn-it.gOut)}));
}
function invFind(cod){const k='c|'+String(cod||'').trim().toLowerCase();const it=invItems().find(x=>x.key===k);return it?{detalle:it.detalle,oro:it.oro,clase:'Producto',precio:'',modo:''}:null;}
function serviciosList(){
  if(S.cfg&&Array.isArray(S.cfg.servicios))return lines((S.cfg.servicios||[]).join('\n'));
  return DEF_SERV.slice();
}
function serviciosTodos(){
  const seen=new Set(),out=[];
  serviciosList().forEach(n=>{if(!seen.has(n.toLowerCase())){seen.add(n.toLowerCase());out.push(n);}});
  S.docs.forEach(d=>{if(d.tipo==='venta')(d.lineas||[]).forEach(l=>{const n=isServ(l)?String(l.detalle||'').trim():'';if(n&&!seen.has(n.toLowerCase())){seen.add(n.toLowerCase());out.push(n);}});});
  return out;
}
const vKey=s=>String(s||'').trim().toLowerCase();
function docVendors(){const m=new Map();S.docs.forEach(d=>{const n=String(d.vendedor||'').trim();if(n&&!m.has(vKey(n)))m.set(vKey(n),n);});return Array.from(m.values()).sort((x,y)=>x.localeCompare(y,'es'));}
function vendedoresList(){
  if(S.cfg&&Array.isArray(S.cfg.vendedores))return lines((S.cfg.vendedores||[]).join('\n'));
  return docVendors();
}
function vendOptions(sel,current,firstLabel){
  const list=vendedoresList(),cur=String(current||'').trim();
  const opts=[['',list.length?firstLabel:'Sin vendedores: agrégalos en Configuración']];
  list.forEach(n=>opts.push([n,n]));
  if(cur&&!list.some(n=>vKey(n)===vKey(cur)))opts.push([cur,cur+' (no está en la lista)']);
  sel.replaceChildren(...opts.map(o=>el('option',{value:o[0],text:o[1]})));
  const hit=opts.find(o=>vKey(o[0])===vKey(cur));sel.value=hit?hit[0]:'';
}
function fillVend(){
  const sig=vendedoresList().join('|')+'#'+docVendors().join('|');
  if(S.vSig===sig)return;S.vSig=sig;
  const tv=$('#tVend').value;vendOptions($('#tVend'),vendedoresList().some(n=>vKey(n)===vKey(tv))?tv:'','Elegir vendedor');
  const f=$('#hVendF'),cur=f.value,names=[];
  const seen=new Set();vendedoresList().concat(docVendors()).forEach(n=>{if(!seen.has(vKey(n))){seen.add(vKey(n));names.push(n);}});
  f.replaceChildren(...[['','Todos'],...names.map(n=>[n,n]),['__none','Sin vendedor']].map(o=>el('option',{value:o[0],text:o[1]})));
  f.value=Array.from(f.options).some(o=>o.value===cur)?cur:'';
}
function fillDatalists(){
  fillVend();
  const cod=new Map();catalog().forEach((v,k)=>{if(k.split('|')[0]===S.tipo)cod.set(k.split('|').slice(1).join('|'),v.detalle);});
  if(S.tipo!=='compra')invItems().forEach(it=>{if(it.codigo&&it.ex>0&&!cod.has(it.codigo))cod.set(it.codigo,it.detalle);});
  const codL=Array.from(cod).filter(x=>!(S.tipo==='venta'&&x[0].trim().toLowerCase()==='servicio'));
  if(S.tipo==='venta')codL.unshift(['SERVICIO','Solo servicio y valor']);
  $('#dlCodigos').replaceChildren(...codL.map(x=>el('option',{value:x[0],label:x[1]||''})));
  $('#dlServ').replaceChildren(...serviciosTodos().map(n=>el('option',{value:n})));
  const nm=new Set();S.docs.forEach(d=>{if(d.tipo===S.tipo&&d.tercero&&d.tercero.nombre)nm.add(d.tercero.nombre);});
  $('#dlTerceros').replaceChildren(...Array.from(nm).sort().map(n=>el('option',{value:n})));
}
function terceroAuto(){
  const n=$('#tNombre').value.trim();if(!n)return;
  const ds=Array.from(S.docs.values()).filter(d=>d.tipo===S.tipo&&d.tercero&&d.tercero.nombre===n).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  if(!ds.length)return;const t=ds[0].tercero;
  [['tDoc','doc'],['tTel','tel'],['tDir','dir'],['tCiudad','ciudad']].forEach(p=>{const e=$('#'+p[0]);if(!e.value&&t[p[1]])e.value=t[p[1]];});
  refreshPreview();
}
function nextNumber(t){let m=0;S.docs.forEach(d=>{if(d.tipo===t&&d.numero>m)m=d.numero;});const st=Number(S.cfg&&S.cfg.start&&S.cfg.start[t])||1;return Math.max(m+1,st);}
function renderNext(){const T=TIPOS[S.tipo];$('#nextNum').textContent=T.pref+'-'+pad(nextNumber(S.tipo));$('#nextLabel').textContent='Próximo número de '+T.label.toLowerCase();}
function setTipo(t){
  const prevModo=S.modo;S.tipo=t;S.modo=t==='compra'?'gramo':'pieza';
  if(prevModo!==S.modo)S.lines.forEach(l=>{l.precio='';l.precioG='';l.total='';});
  $('#f').dataset.tipo=t;
  $$('#tipoSeg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tipo===t)));
  $$('#modoSeg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.modo===S.modo)));
  $('#lVend').textContent=t==='venta'?'Vendedor':'Elaboró';
  $('#lNombre').textContent=TIPOS[t].party;$('#tNombre').placeholder=TIPOS[t].vacio==='—'?'Nombre de la joyería':TIPOS[t].vacio;
  $('#secLineas').textContent=t==='pasamano'?'Productos del pasamano':'Productos';
  renderNext();fillDatalists();buildLines();refreshPreview();
}
function limpiar(keepMsg){
  ['tNombre','tDoc','tTel','tDir','tCiudad','fNotas'].forEach(id=>{$('#'+id).value='';});
  S.pagoEd.reset();['pValor','pMedio','pPlazo'].forEach(id=>{$('#'+id).value='';});
  S.gmodo='total';$$('#gmodoSeg button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.g==='total')));
  S.lines=[newLine()];S.fechaEdit=false;$('#dtEdit').style.display='none';$('#dtAuto').style.display='';
  buildLines();setPagado('no');refreshPreview();if(!keepMsg)msg('msg','');msg('lnMsg','');
}
function marcar(idx,field){
  $$('#lines .bad').forEach(e=>e.classList.remove('bad'));
  const row=$$('#lines .ln')[idx],e=row&&row._els&&row._els[field];
  if(e){e.classList.add('bad');e.focus();try{e.scrollIntoView({block:'center',behavior:'smooth'});}catch(_){}}
}
function validar(d){
  $$('#lines .bad').forEach(e=>e.classList.remove('bad'));$('#tVend').classList.remove('bad');
  const ls=[];d.lineas.forEach((l,i)=>{if(!vacia(l)||String(l.cant).trim()!=='')ls.push({l:l,i:i});});
  if(!ls.length){marcar(0,d.tipo==='venta'?'codigo':'detalle');return d.tipo==='venta'?'Agrega al menos una línea con código y gramos.':'Agrega al menos una línea con producto y gramos.';}
  if(d.tipo==='pasamano'&&!d.tercero.nombre)return 'Escribe la joyería del pasamano.';
  let hayServ=false;
  for(let k=0;k<ls.length;k++){
    const l=ls[k].l,ix=ls[k].i,n=ix+1,cl=d.tipo==='compra'?l.clase:'Producto';
    if(d.tipo==='venta'&&isServ(l)){
      hayServ=true;
      if(!String(l.detalle).trim()){marcar(ix,'detalle');return 'Línea '+n+': escribe qué servicio es.';}
      if(!(money(l.total)>0)){marcar(ix,'total');return 'Línea '+n+': escribe el valor del servicio.';}
      continue;
    }
    if(d.tipo==='venta'){if(!String(l.codigo).trim()){marcar(ix,'codigo');return 'Línea '+n+': el código es obligatorio.';}}
    else if(!String(l.detalle).trim()&&!String(l.codigo).trim()){marcar(ix,'detalle');return 'Línea '+n+': escribe el producto o el código.';}
    if(!(num(l.gramos)>0)){marcar(ix,'gramos');return 'Línea '+n+': los gramos son obligatorios.';}
    if(cl==='Producto'&&!l.oro)return 'Línea '+n+': elige oro Nacional o Italiano.';
    if(d.tipo!=='pasamano'&&!(money(l.precio)>0)&&!(money(l.precioG)>0)&&!(money(l.total)>0)){marcar(ix,d.tipo==='venta'?'precio':'precio');return 'Línea '+n+': escribe '+(d.tipo==='venta'?'el precio unidad, el precio por gramo':(S.modo==='gramo'?'el precio por gramo':'el precio unidad'))+' o el precio total.';}
  }
  if(hayServ&&!String(d.vendedor||'').trim()){
    const sv=$('#tVend');sv.classList.add('bad');sv.focus();
    return vendedoresList().length?'Elige el vendedor: es obligatorio en los servicios.':'Los servicios necesitan vendedor: agrégalos en Configuración.';
  }
  if(S.fechaEdit&&!$('#fFecha').value)return 'Escribe la fecha.';
  if(d.tipo==='pasamano'){
    if(d.pagado){
      if(!(d.valor>0))return 'Escribe el valor del pasamano para registrar el pago.';
      const e=S.pagoEd.validate(d.valor);if(e)return e;
    }
  }else{const e=S.pagoEd.validate(calc(d).total);if(e)return e;}
  return null;
}
async function claim(doc){
  const col=S.db.collection('docs'),t=doc.tipo;
  let maxN=0;
  const local=()=>{S.docs.forEach(d=>{if(d.tipo===t&&d.numero>maxN)maxN=d.numero;});};
  if(S.db.atomic)local();
  else{try{const q=await col.where('tipo','==',t).orderBy('numero','desc').limit(1).get();if(!q.empty)maxN=q.docs[0].data().numero||0;}catch(e){local();}}
  let n=Math.max(maxN+1,Number(S.cfg&&S.cfg.start&&S.cfg.start[t])||1);
  for(let i=0;i<25;i++,n++){
    const id=t+'-'+pad(n),ref=S.db.doc('docs/'+id);
    const full=Object.assign({},doc,{id:id,numero:n,createdAt:new Date().toISOString(),anulada:false});
    if(typeof ref.create==='function'){if(await ref.create(full))return full;continue;}
    const lease=await ref.acquire({holder:S.holder,ttlMs:8000});
    if(!lease.acquired)continue;
    const s=await ref.get();
    if(s.exists&&s.data()&&s.data().numero)continue;
    await ref.set(full);
    return full;
  }
  throw new Error('No se pudo asignar un número. Intenta de nuevo.');
}
async function guardar(print){
  if(S.busy)return;msg('msg','');
  if(!S.db){msg('msg','No hay conexión con el almacenamiento. Abre la página desde tu cuenta de Claude.','err');return;}
  const d=readForm(),err=validar(d);if(err){msg('msg',err,'err');return;}
  {const sf=S.fechaEdit?$('#fFecha').value:nowP().fecha;if(locked(sf)){msg('msg',lockMsg(sf),'err');return;}}
  S.busy=true;$('#btnSavePrint').disabled=$('#btnSave').disabled=true;msg('msg','Guardando…');
  try{
    const stamp=S.fechaEdit?{fecha:$('#fFecha').value,hora:$('#fHora').value}:nowP();
    const c=calc(d);
    const doc={tipo:d.tipo,fecha:stamp.fecha,hora:stamp.hora,tercero:d.tercero,vendedor:d.vendedor,notas:d.notas,
      lineas:c.lineas.filter(l=>l.detalle||l.codigo||l.gramos).map(l=>{const o={codigo:l.codigo,detalle:l.detalle,clase:l.clase,oro:l.oro,cant:l.cant,gramos:l.gramos,precio:l.precio,pm:l.pm,total:l.total};if(l.gxp)o.gxp=l.gxp;return o;}),
      gramosTotal:Math.round(c.gramos*100)/100,totalCOP:c.total};
    if(d.tipo==='pasamano'){doc.sentido=d.sentido;doc.valor=d.valor;doc.medio=d.medio;doc.plazo=d.plazo;doc.pagos=d.pagos.map(p=>Object.assign({},p,{fecha:stamp.fecha,hora:stamp.hora}));}
    else{doc.pagos=d.pagos;doc.modo=d.modo;}
    const saved=await claim(doc);
    S.docs.set(saved.id,saved);renderAll();
    const label=TIPOS[saved.tipo].pref+'-'+pad(saved.numero);
    limpiar(true);
    msg('msg','Guardada '+label+'.','ok');
    if(print)await descargar(saved,'msg',label);
  }catch(e){msg('msg',(e&&e.message)||'No se pudo guardar. Revisa la conexión e intenta de nuevo.','err');}
  finally{S.busy=false;$('#btnSavePrint').disabled=$('#btnSave').disabled=false;}
}
async function descargar(doc,msgId,label){
  if(!S.dl){msg(msgId,(label?'Guardada '+label+'. ':'')+'Este navegador no permite descargar desde aquí. Abre la página en Chrome o Safari.','err');return;}
  const T=TIPOS[doc.tipo],name=T.label+'-'+pad(doc.numero)+'.html';
  try{await S.dl.save({filename:name,data:ticketFile(doc,S.cfg)});msg(msgId,(label?'Guardada '+label+'. ':'')+'Ticket descargado ('+name+'). Ábrelo para imprimir.','ok');}
  catch(e){
    const c=e&&e.code,pre=label?'Guardada '+label+'. ':'';
    msg(msgId,pre+(c==='declined'?'Descarga cancelada. Puedes reimprimirla desde el Historial.':c==='host_unavailable'?'Esta app no puede guardar archivos. Abre la página en un navegador.':c==='rate_limited'?'Hay otra descarga pendiente. Espera un momento y reimprime desde el Historial.':'No se pudo descargar el ticket. Reintenta desde el Historial.'),'err');
  }
}

/* ---------- Historial ---------- */
function renderHist(){
  const tipo=$('#hTipo').value,q=$('#hBuscar').value.trim().toLowerCase();
  const vf=$('#hVendF').value;
  let ds=Array.from(S.docs.values()).filter(d=>!tipo||d.tipo===tipo).filter(d=>!vf||(vf==='__none'?!String(d.vendedor||'').trim():vKey(d.vendedor)===vKey(vf)));
  if(q)ds=ds.filter(d=>{const T=TIPOS[d.tipo];const hay=[T.pref+'-'+pad(d.numero),String(d.numero),d.tercero&&d.tercero.nombre,d.vendedor,pagosDe(d).map(pagoTxt).join(' ')].concat((d.lineas||[]).map(l=>(l.codigo||'')+' '+(l.detalle||''))).join(' ').toLowerCase();return hay.indexOf(q)>=0;});
  ds.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const tb=$('#hBody');tb.replaceChildren();
  $('#hEmpty').style.display=S.docs.size?'none':'block';
  ds.forEach(d=>{
    const T=TIPOS[d.tipo];
    const tr=el('tr',{class:'click'+(S.sel===d.id?' sel':'')+(d.anulada?' anul':'')});
    const td=(t,cls)=>el('td',{class:cls||'',text:t});
    const pill=el('td');pill.append(el('span',{class:'pill '+d.tipo,text:T.label}));
    tr.append(td(T.pref+'-'+pad(d.numero)),pill,td(showDate(d.fecha)),td((d.tercero&&d.tercero.nombre)||T.vacio),td(d.vendedor||''),td(fG(d.gramosTotal)+' g','num'),td(d.tipo==='pasamano'?(valorPas(d)>0?fM(valorPas(d)):'—'):fM(d.totalCOP),'num'),td(d.tipo==='pasamano'?pasaPago(d):pagosTabla(d),d.tipo==='pasamano'?'wrapok':''));
    tr.addEventListener('click',()=>{S.sel=d.id;S.editFor=null;msg('hMsg','');renderHist();});
    tb.append(tr);
  });
  const d=S.sel&&S.docs.get(S.sel);
  if(d){
    $('#hTitle').textContent=TIPOS[d.tipo].label+' '+TIPOS[d.tipo].pref+'-'+pad(d.numero);
    $('#tkHist').innerHTML=ticketInner(d,S.cfg);$('#hActions').style.display='flex';$('#btnAnular').textContent=d.anulada?'Restaurar':'Anular';
    renderDatos(d);fillEdit(d);renderAbonos(d);renderDevol(d);
  }else{
    $('#hAbBox').hidden=true;$('#hDevBox').hidden=true;$('#hTitle').textContent='Detalle';$('#hData').replaceChildren();$('#hEdit').style.display='none';
    $('#tkHist').innerHTML='<div class="empty" style="color:#333">Elige una factura de la lista.</div>';$('#hActions').style.display='none';
  }
  lockUi();
}
function renderDatos(d){
  const T=TIPOS[d.tipo],t=d.tercero||{},dl=$('#hData');dl.replaceChildren();
  const add=(k,v)=>{if(v===undefined||v===null||String(v).trim()==='')return;dl.append(el('dt',{text:k}),el('dd',{text:String(v)}));};
  add('Fecha',showDate(d.fecha)+' '+(d.hora||''));
  add(T.party.replace(' (Señor/es)',''),t.nombre||T.vacio);
  add('C.C. / NIT',t.doc);add('Teléfono',t.tel);add('Dirección',[t.dir,t.ciudad].filter(Boolean).join(', '));
  add(d.tipo==='venta'?'Vendedor':'Elaboró',d.vendedor);
  if(d.tipo==='pasamano'){
    add('Sentido',d.sentido==='recibo'?'Recibido de otra joyería':'Entregado a otra joyería');
    add('Inventario',d.sentido==='recibo'?'Las piezas entraron al inventario':'Las piezas salieron del inventario');
    if(d.sentido!=='recibo'){
      const gd=r2(devsDe(d).reduce((a,x)=>a+(x.lineas||[]).reduce((t,l)=>t+(Number(l.gramos)||0),0),0));
      if(gd>0)add('Devuelto',fG(gd)+' g en '+devsDe(d).length+' devolución'+(devsDe(d).length===1?'':'es'));
      const pg=pendGram(d);add('Gramos pendientes',pg.g>0?fG(pg.g)+' g (Nac. '+fG(pg.nac)+' · Ita. '+fG(pg.ita)+')':(pagadoTodo(d)?'Ninguno (pasamano pagado)':'Ninguno'));
    }
    add('Medio de pago',d.medio);add('Plazo',d.plazo);
    const v=valorPas(d),pe=pendPas(d);
    if(v>0){
      add('Valor',fM(v));add('Abonado',fM(pagadoPas(d)));
      if(pe>0.004){add('Pendiente '+porTxt(d),fM(pe));const ve=venceDe(d);if(ve)add('Vence',showDate(ve));}else add('Estado de pago','Pagado');
    }
  }else{
    const ps=pagosDe(d);
    ps.forEach((p,i)=>add(ps.length>1?'Pago '+(i+1):'Pago',pagoTxt(p)+(ps.length>1?' — '+fM(p.valor):'')));
    add('Total',fM(d.totalCOP));
  }
  add('Gramos',fG(d.gramosTotal)+' g');
  add('Notas',d.notas);
  if(d.anulada)add('Estado','Anulada');
}
function fillEdit(d){
  const box=$('#hEdit');box.style.display='block';
  if(S.editFor===d.id)return;
  S.editFor=d.id;
  const pas=d.tipo==='pasamano';
  $('#hPagosBox').hidden=pas;$('#hPasaBox').hidden=!pas;
  $('#hEditTitle').textContent=pas?'Editar valor, medio de pago y vendedor':'Editar pago y vendedor';
  if(!pas)S.hEd.set(pagosDe(d),Number(d.totalCOP)||0);
  else{$('#hValor').value=valorPas(d)>0?String(valorPas(d)):'';$('#hMedio').value=d.medio||'';$('#hPlazo').value=d.plazo||'';}
  vendOptions($('#hVend'),d.vendedor,'Sin vendedor');
  $('#lHVend').textContent=d.tipo==='venta'?'Vendedor':'Elaboró';
}
async function guardarEdit(){
  const d=S.sel&&S.docs.get(S.sel);if(!d||!S.db)return;
  if(locked(d.fecha)){msg('hMsg',lockMsg(d.fecha),'err');return;}
  const upd={vendedor:$('#hVend').value.trim()};
  if(d.tipo==='pasamano'){
    const v=r2(money($('#hValor').value)),pa=pagadoPas(d);
    if(v<=0&&pa>0){msg('hMsg','Hay pagos registrados: el valor no puede quedar vacío.','err');return;}
    if(v>0&&v<pa-0.004){msg('hMsg','El valor no puede ser menor a lo ya abonado ('+fM(pa)+').','err');return;}
    upd.valor=r2(v+devValor(d));upd.medio=$('#hMedio').value;upd.plazo=$('#hPlazo').value;
  }else{const e=S.hEd.validate(Number(d.totalCOP)||0);if(e){msg('hMsg',e,'err');return;}upd.pagos=S.hEd.values();}
  try{await S.db.doc('docs/'+d.id).update(upd);S.editFor=null;msg('hMsg','Cambios guardados.','ok');}
  catch(e){msg('hMsg','No se pudieron guardar los cambios. Intenta de nuevo.','err');}
}
const abCuentaVis=()=>{$('#abCuentaW').hidden=isEfectivo($('#abForma').value);};
function abonoSelects(){
  const sig=formasList().join('|')+'#'+cuentasList().join('|');
  if(S.abSig===sig)return;S.abSig=sig;
  const sf=$('#abForma'),sc=$('#abCuenta'),pf=sf.value,pc=sc.value,cl=cuentasList();
  sf.replaceChildren(...formasList().map(f=>el('option',{value:f,text:f})));
  sc.replaceChildren(el('option',{value:'',text:cl.length?'Elegir cuenta':'Sin cuentas: agrégalas en Configuración'}),...cl.map(c=>el('option',{value:c,text:c})));
  if(pf&&Array.from(sf.options).some(o=>o.value===pf))sf.value=pf;
  if(pc&&Array.from(sc.options).some(o=>o.value===pc))sc.value=pc;
  abCuentaVis();
}
function renderAbonos(d){
  const box=$('#hAbBox');box.hidden=d.tipo!=='pasamano';
  if(box.hidden)return;
  abonoSelects();
  if(S.abFor!==d.id){S.abFor=d.id;$('#abValor').value='';$('#abFecha').value=nowP().fecha;$('#abForma').selectedIndex=0;$('#abCuenta').value='';abCuentaVis();msg('abMsg','');}
  const v=valorPas(d),pa=pagadoPas(d),pe=pendPas(d),st=$('#hAbStat');
  $('#hAbTitle').textContent=d.sentido==='recibo'?'Pagos y abonos (por pagar)':'Pagos y abonos (por cobrar)';
  if(v<=0&&devValor(d)>0){st.textContent='Saldo en $0: devolvieron piezas por '+fM(devValor(d))+' del valor del pasamano.';st.className='pstat ok';}
  else if(v<=0){st.textContent='Este pasamano no tiene valor. Escríbelo en "Editar" para llevar sus abonos.';st.className='pstat';}
  else if(pe<0.005){st.textContent='Pagado: '+fM(pa)+' de '+fM(v)+'.';st.className='pstat ok';}
  else{st.textContent='Abonado '+fM(pa)+' de '+fM(v)+'. Pendiente '+porTxt(d)+': '+fM(pe)+'.';st.className='pstat';}
  const list=$('#hAbList');list.replaceChildren();
  (Array.isArray(d.pagos)?d.pagos:[]).forEach((p,i)=>{
    const b=el('button',{type:'button',class:'btn sm',text:'Quitar'});
    b.addEventListener('click',()=>quitarAbono(d.id,i,b));
    list.append(el('div',{class:'abl'},[el('span',{class:'t',text:showDate(p.fecha||d.fecha)+' · '+pagoTxt(p)}),el('span',{class:'v',text:fM(Number(p.valor)||0)}),b]));
  });
  $('#hAbForm').hidden=v<=0||pe<0.005||!!d.anulada;
}
async function addAbono(){
  const d=S.sel&&S.docs.get(S.sel);if(!d||d.tipo!=='pasamano'||!S.db||S.abBusy)return;
  const v=valorPas(d),pe=pendPas(d),val=r2(money($('#abValor').value)),forma=$('#abForma').value,cuenta=isEfectivo(forma)?'':$('#abCuenta').value,fecha=$('#abFecha').value;
  const err=v<=0?'Este pasamano no tiene valor.':!(val>0)?'Escribe el valor del abono.':val>pe+0.004?'El abono ('+fM(val)+') supera el saldo pendiente ('+fM(pe)+').':!forma?'Elige la forma de pago.':(!isEfectivo(forma)&&cuentasList().length&&!cuenta)?'Elige la cuenta.':!fecha?'Escribe la fecha.':'';
  if(err){msg('abMsg',err,'err');return;}
  if(locked(fecha)){msg('abMsg',lockMsg(fecha),'err');return;}
  const raw=Array.isArray(d.pagos)?d.pagos.slice():[];
  raw.push({forma:forma,cuenta:cuenta,valor:val,fecha:fecha,hora:nowP().hora});
  S.abBusy=true;
  try{await S.db.doc('docs/'+d.id).update({pagos:raw});$('#abValor').value='';$('#abFecha').value=nowP().fecha;msg('abMsg','Abono registrado: '+fM(val)+'.','ok');}
  catch(e){msg('abMsg','No se pudo registrar el abono. Intenta de nuevo.','err');}
  finally{S.abBusy=false;}
}
function quitarAbono(id,i,btn){
  if(btn.dataset.sure!=='1'){btn.dataset.sure='1';btn.textContent='¿Quitar?';setTimeout(()=>{if(btn.isConnected){btn.dataset.sure='';btn.textContent='Quitar';}},4000);return;}
  const d=S.docs.get(id);if(!d||!S.db)return;
  {const pf=((Array.isArray(d.pagos)?d.pagos:[])[i]||{}).fecha||d.fecha;if(locked(pf)){msg('abMsg',lockMsg(pf),'err');return;}}
  const raw=(Array.isArray(d.pagos)?d.pagos:[]).filter((_,k)=>k!==i);
  S.db.doc('docs/'+id).update({pagos:raw}).then(()=>{msg('abMsg','Abono quitado.','ok');}).catch(()=>msg('abMsg','No se pudo quitar el abono.','err'));
}
function devResumen(d,x){
  const it=(x.lineas||[]).map(dl=>{const l=(d.lineas||[])[dl.i]||{};return (l.codigo||l.detalle||'Pieza')+' ×'+dl.cant+' ('+fG(dl.gramos)+' g)';}).join(', ');
  return showDate(x.fecha)+' · '+it+(Number(x.valor)>0?' · valor devuelto '+fM(x.valor):'');
}
function renderDevol(d){
  const box=$('#hDevBox'),ok=d.tipo==='pasamano'&&d.sentido!=='recibo';
  box.hidden=!ok;if(!ok)return;
  const ls=d.lineas||[],pg=pendGram(d);
  let resto=0,gr=0;ls.forEach((_,i)=>{const r=restoLinea(d,i);resto+=r.cant;gr+=r.gramos;});
  const st=$('#hDevStat');
  if(d.anulada){st.textContent='Pasamano anulado.';st.className='pstat';}
  else if(resto<=0&&gr<=0.004){st.textContent='Devuelto completo: todo regresó a tus existencias.';st.className='pstat ok';}
  else if(pagadoTodo(d)){st.textContent='Pagado: lo que no devolvieron ('+fG(gr)+' g) se toma como vendido. Si te regresan piezas, regístralo aquí.';st.className='pstat ok';}
  else{st.textContent='En poder de la joyería: '+fG(pg.g)+' g en '+pg.piezas+' pieza'+(pg.piezas===1?'':'s')+' (Nac. '+fG(pg.nac)+' · Ita. '+fG(pg.ita)+').';st.className='pstat';}
  const sig=d.id+'|'+ls.map((_,i)=>{const r=restoLinea(d,i);return r.cant+':'+r.gramos;}).join(',')+'|'+devsDe(d).length+'|'+(d.anulada?1:0);
  const form=$('#hDevForm');form.hidden=!!d.anulada||(resto<=0&&gr<=0.004);
  if(S.devSig===sig)return;
  S.devSig=sig;msg('devMsg','');
  $('#dvFecha').value=nowP().fecha;$('#dvValor').value='';
  let h='';
  ls.forEach((l,i)=>{
    const r=restoLinea(d,i),dv=devLinea(d,i),can=r.cant>0&&!d.anulada;
    h+='<div class="dvl" data-i="'+i+'" data-rc="'+r.cant+'" data-rg="'+r.gramos+'"><div class="t">'+esc((l.codigo?l.codigo+' · ':'')+(l.detalle||'Pieza '+(i+1)))+' <span class="sub" style="display:inline">'+esc(l.oro||'')+'</span></div><div class="s">Entregado '+(Number(l.cant)||1)+' pz · '+fG(l.gramos)+' g'+(dv.cant||dv.gramos?' · Devuelto '+dv.cant+' pz · '+fG(dv.gramos)+' g':'')+' · <b>Pendiente '+r.cant+' pz · '+fG(r.gramos)+' g</b></div>'+
      (can?'<div class="prow"><label class="pcell"><span class="lab">Piezas que devuelven</span><input class="dvC" inputmode="numeric" autocomplete="off"></label><label class="pcell"><span class="lab">Gramos</span><input class="dvG" inputmode="decimal" autocomplete="off"></label></div>':'')+'</div>';
  });
  $('#hDevTbl').innerHTML=h;
  $$('#hDevTbl .dvl').forEach(tr=>{
    const c=tr.querySelector('.dvC'),g=tr.querySelector('.dvG');if(!c)return;
    const rc=Number(tr.dataset.rc),rg=Number(tr.dataset.rg);
    c.addEventListener('input',()=>{const n=parseInt(c.value,10);if(!(n>0)){g.value='';return;}const k=Math.min(n,rc);g.value=String(k>=rc?rg:r2(rg*k/rc)).replace('.',',');});
  });
  const list=$('#hDevList');list.replaceChildren();
  if(devsDe(d).length)list.append(el('div',{class:'note',style:'margin:10px 0 2px',text:'Devoluciones registradas'}));
  devsDe(d).forEach((x,i)=>{
    const b=el('button',{type:'button',class:'btn sm',text:'Quitar'});
    b.addEventListener('click',()=>quitarDev(d.id,i,b));
    list.append(el('div',{class:'abl'},[el('span',{class:'t',text:devResumen(d,x)}),b]));
  });
}
async function addDev(){
  const d=S.sel&&S.docs.get(S.sel);if(!d||d.tipo!=='pasamano'||d.sentido==='recibo'||!S.db||S.devBusy)return;
  const items=[];let err='';
  $$('#hDevTbl .dvl').forEach(tr=>{
    if(err)return;const c=tr.querySelector('.dvC'),g=tr.querySelector('.dvG');if(!c)return;
    const i=Number(tr.dataset.i),n=parseInt(c.value,10)||0,gx=r2(num(g.value));if(!n&&!gx)return;
    const r=restoLinea(d,i),ln=i+1;
    if(n<=0)err='Línea '+ln+': escribe cuántas piezas devuelven.';
    else if(!(gx>0))err='Línea '+ln+': escribe los gramos devueltos.';
    else if(n>r.cant)err='Línea '+ln+': solo quedan '+r.cant+' pieza'+(r.cant===1?'':'s')+' pendientes.';
    else if(gx>r.gramos+0.004)err='Línea '+ln+': solo quedan '+fG(r.gramos)+' g pendientes.';
    else if(n===r.cant&&Math.abs(gx-r.gramos)>0.004)err='Línea '+ln+': si devuelven todas las piezas pendientes, los gramos son '+fG(r.gramos)+' g.';
    else items.push({i:i,cant:n,gramos:gx});
  });
  const fecha=$('#dvFecha').value,val=r2(money($('#dvValor').value));
  if(!err&&!items.length)err='Escribe cuántas piezas te devuelven.';
  if(!err&&!fecha)err='Escribe la fecha.';
  if(!err&&locked(fecha))err=lockMsg(fecha);
  if(!err&&val>0){const pe=pendPas(d);if(valorPas(d)<=0)err='Este pasamano no tiene valor: deja vacío el valor devuelto.';else if(val>pe+0.004)err='El valor devuelto ('+fM(val)+') supera el saldo pendiente ('+fM(pe)+'). Si ya te pagaron de más, ajusta primero los abonos.';}
  if(err){msg('devMsg',err,'err');return;}
  const raw=devsDe(d).slice();raw.push({fecha:fecha,hora:nowP().hora,lineas:items,valor:val>0?val:0});
  S.devBusy=true;
  try{await S.db.doc('docs/'+d.id).update({devoluciones:raw});const gt=r2(items.reduce((t,x)=>t+x.gramos,0));msg('devMsg','Devolución registrada: '+fG(gt)+' g vuelven a tus existencias.','ok');}
  catch(e){msg('devMsg','No se pudo registrar la devolución. Intenta de nuevo.','err');}
  finally{S.devBusy=false;}
}
function devTodo(){
  $$('#hDevTbl .dvl').forEach(tr=>{const c=tr.querySelector('.dvC'),g=tr.querySelector('.dvG');if(!c)return;const rc=Number(tr.dataset.rc),rg=Number(tr.dataset.rg);if(rc>0){c.value=String(rc);g.value=String(rg).replace('.',',');}});
}
function quitarDev(id,i,btn){
  if(btn.dataset.sure!=='1'){btn.dataset.sure='1';btn.textContent='¿Quitar?';setTimeout(()=>{if(btn.isConnected){btn.dataset.sure='';btn.textContent='Quitar';}},4000);return;}
  const d=S.docs.get(id);if(!d||!S.db)return;
  {const df=(devsDe(d)[i]||{}).fecha;if(locked(df)){msg('devMsg',lockMsg(df),'err');return;}}
  const raw=devsDe(d).filter((_,k)=>k!==i);
  S.db.doc('docs/'+id).update({devoluciones:raw}).then(()=>{msg('devMsg','Devolución quitada.','ok');}).catch(()=>msg('devMsg','No se pudo quitar la devolución.','err'));
}
async function anular(){
  const d=S.sel&&S.docs.get(S.sel);if(!d||!S.db)return;
  if(locked(d.fecha)){msg('hMsg',lockMsg(d.fecha),'err');return;}
  try{await S.db.doc('docs/'+d.id).update({anulada:!d.anulada});msg('hMsg',d.anulada?'Factura restaurada.':'Factura anulada. El número no se reutiliza.','ok');}
  catch(e){msg('hMsg','No se pudo cambiar el estado. Intenta de nuevo.','err');}
}

/* ---------- Contabilidad ---------- */
function rango(){return rangoPer(S.per,$('#cDesde').value,$('#cHasta').value);}
function rangoPer(per,d1,d2){
  const t=nowP().fecha;
  if(per==='hoy')return [t,t];
  if(per==='mes')return [t.slice(0,7)+'-01',t.slice(0,7)+'-31'];
  if(per==='mespas'){const p=t.split('-').map(Number);const y=p[1]===1?p[0]-1:p[0],m=p[1]===1?12:p[1]-1;const k=y+'-'+String(m).padStart(2,'0');return [k+'-01',k+'-31'];}
  if(per==='todo')return ['0000-00-00','9999-99-99'];
  return [d1||'0000-00-00',d2||'9999-99-99'];
}
function inRange(){const r=rango();return Array.from(S.docs.values()).filter(d=>d.fecha>=r[0]&&d.fecha<=r[1]);}
/* ---------- Cierre de día ---------- */
function cierresList(){return Array.from(S.cierres.values()).sort((a,b)=>a.fecha.localeCompare(b.fecha));}
function baseCierre(){const l=cierresList();return l.length?l[l.length-1]:null;}
function baseFecha(){const c=baseCierre();return c?c.fecha:'';}
const locked=f=>{const bf=baseFecha();return !!bf&&!!f&&f<=bf;};
function lockMsg(f){return 'El día '+showDate(f)+' está cerrado. Reabre el cierre en Contabilidad si necesitas registrar o cambiar algo con esa fecha.';}
function cuentaKey(p){const ef=isEfectivo(p.forma);return ef?'Efectivo':(p.cuenta?p.cuenta:(p.forma||'Sin forma')+' (sin cuenta)');}
function pagoEntries(){
  const out=[];
  S.docs.forEach(d=>{
    if(d.tipo==='venta'||d.tipo==='compra')pagosDe(d).forEach(p=>{if(!p.pendiente)out.push({d:d,p:p,f:d.fecha,entra:d.tipo==='venta'});});
    else if(d.tipo==='pasamano')pagosDe(d).forEach(p=>out.push({d:d,p:p,f:p.fecha||d.fecha,entra:d.sentido!=='recibo'}));
  });
  return out;
}
function cashAgg(A){
  const r=rango();
  pagoEntries().forEach(e=>{
    if(e.d.anulada||!(e.f>=r[0]&&e.f<=r[1]))return;
    const p=e.p,ef=isEfectivo(p.forma),key=ef?'Efectivo':(p.cuenta?p.cuenta:(p.forma||'Sin forma')+' (sin cuenta)');
    const x=A.cash.get(key)||{k:key,ef:ef,entra:0,sale:0};
    if(e.entra){x.entra+=p.valor;A.entra+=p.valor;if(ef)A.entraEf+=p.valor;}
    else{x.sale+=p.valor;A.sale+=p.valor;if(ef)A.saleEf+=p.valor;}
    A.cash.set(key,x);
  });
}
/* Saldo esperado por efectivo y cuenta: saldo inicial + todo lo que entró - todo lo que salió (acumulado, sin período) */
function saldoRows(hasta){
  const bc=baseCierre(),bf=bc?bc.fecha:'',m=new Map(),sal=bc?((bc.contado&&bc.contado.cuentas)||[]).map(x=>({cuenta:x.k,valor:x.v})):(Array.isArray(S.cfg&&S.cfg.saldos)?S.cfg.saldos:[]);
  const get=(k,ef)=>{let x=m.get(k);if(!x){x={k:k,ef:ef?1:0,entra:0,sale:0,ini:0,deb:0};m.set(k,x);}return x;};
  get('Efectivo',true);cuentasList().forEach(c=>get(c,false));
  sal.forEach(x=>{if(x&&x.cuenta)get(String(x.cuenta),isEfectivo(x.cuenta)).ini=Number(x.valor)||0;});
  pagoEntries().forEach(e=>{
    if(e.d.anulada||e.f<=bf||(hasta&&e.f>hasta))return;
    const p=e.p,ef=isEfectivo(p.forma),x=get(ef?'Efectivo':(p.cuenta?p.cuenta:(p.forma||'Sin forma')+' (sin cuenta)'),ef);
    if(e.entra)x.entra+=p.valor;else x.sale+=p.valor;
  });
  const rows=Array.from(m.values());
  rows.forEach(x=>{x.deb=r2(x.ini+x.entra-x.sale);});
  rows.sort((a,b)=>(b.ef-a.ef)||a.k.localeCompare(b.k));
  return rows;
}
function renderSaldos(){
  const tb=$('#cSaldos'),ae=document.activeElement,typing=!!(ae&&ae.dataset&&ae.dataset.k!==undefined&&tb.contains(ae));
  if(typing&&ae.value.trim()!==ae.defaultValue.trim())return;
  const rows=saldoRows(),t={ini:0,entra:0,sale:0,deb:0},kk=typing?ae.dataset.k:null;
  let h='<thead><tr><th>Efectivo / cuenta</th><th class="num">Saldo inicial</th><th class="num">Entró</th><th class="num">Salió</th><th class="num">Debes tener</th></tr></thead><tbody>';
  rows.forEach(x=>{
    t.ini+=x.ini;t.entra+=x.entra;t.sale+=x.sale;t.deb+=x.deb;
    h+='<tr><td>'+esc(x.k)+'</td><td class="num">'+(baseCierre()?fM(x.ini):'<input class="sini" data-k="'+esc(x.k)+'" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Saldo inicial de '+esc(x.k)+'" value="'+(x.ini?esc(String(x.ini)):'')+'">')+'</td><td class="num">'+fM(x.entra)+'</td><td class="num">'+fM(x.sale)+'</td><td class="num'+(x.deb<0?' late':'')+'"><b>'+fM(x.deb)+'</b></td></tr>';
  });
  h+='</tbody><tfoot><tr><td>Total</td><td class="num">'+fM(t.ini)+'</td><td class="num">'+fM(t.entra)+'</td><td class="num">'+fM(t.sale)+'</td><td class="num">'+fM(t.deb)+'</td></tr></tfoot>';
  tb.innerHTML=h;
  if(kk!==null){const n=Array.from(tb.querySelectorAll('input[data-k]')).find(i=>i.dataset.k===kk);if(n){n.focus();try{n.setSelectionRange(n.value.length,n.value.length);}catch(e){}}}
  $('#cSaldosNote').textContent=(baseCierre()?'Desde el cierre del '+showDate(baseFecha())+': el saldo inicial es lo que contaste ese día y solo cuentan los pagos posteriores. ':'')+'Debes tener = saldo inicial + todo lo que entró − todo lo que salió, desde el primer registro hasta hoy. No depende del período. '+(baseCierre()?'Si una cuenta sale en rojo, revisa los pagos registrados.':'Escribe en Saldo inicial lo que había en cada cuenta antes de usar esta app; si una cuenta sale en rojo, seguramente le falta.')+' Solo cuenta ventas, compras y pasamanos: gastos y servicios no están en la app.';
}
async function guardarSaldos(){
  if(!S.db){msg('cMsg','No hay conexión con el almacenamiento.','err');return;}
  const arr=[];
  $$('#cSaldos input[data-k]').forEach(i=>{const v=r2(money(i.value));if(v)arr.push({cuenta:i.dataset.k,valor:v});});
  try{await S.db.doc('config/main').set(Object.assign({},S.cfg,{saldos:arr}));msg('cMsg','Saldo inicial guardado.','ok');}
  catch(e){msg('cMsg','No se pudo guardar el saldo inicial. Intenta de nuevo.','err');}
}
function pasPend(){
  const ls=Array.from(S.docs.values()).filter(d=>d.tipo==='pasamano'&&!d.anulada&&pendPas(d)>0.004).sort((a,b)=>(a.fecha+(a.hora||'')).localeCompare(b.fecha+(b.hora||'')));
  const cob=ls.filter(d=>d.sentido!=='recibo'),pag=ls.filter(d=>d.sentido==='recibo'),sum=a=>r2(a.reduce((t,d)=>t+pendPas(d),0));
  return {ls:ls,cob:cob,pag:pag,tc:sum(cob),tp:sum(pag)};
}
function agg(ds){
  const z=()=>({nac:0,ita:0,g:0,cop:0,cn:0,ci:0});
  const A={ven:z(),com:z(),mat:z(),cha:z(),pe:z(),pr:z(),anul:0,n:0,days:{},cash:new Map(),entra:0,sale:0,entraEf:0,saleEf:0};
  ds.forEach(d=>{
    if(d.anulada){A.anul++;return;}A.n++;
    const day=A.days[d.fecha]||(A.days[d.fecha]={vN:0,vI:0,cN:0,cI:0,mat:0,matN:0,matI:0,cha:0,chaN:0,chaI:0,ven:0,com:0});
    (d.lineas||[]).forEach(l=>{
      const g=Number(l.gramos)||0,tot=Number(l.total)||0,cl=d.tipo==='compra'?(l.clase||'Producto'):'Producto';
      let b=null;
      if(d.tipo==='venta')b=A.ven;else if(d.tipo==='compra')b=cl==='Material'?A.mat:cl==='Chatarra'?A.cha:A.com;else b=d.sentido==='recibo'?A.pr:A.pe;
      b.g+=g;b.cop+=tot;
      if(l.oro==='Nacional'){b.nac+=g;b.cn+=tot;}else if(l.oro==='Italiano'){b.ita+=g;b.ci+=tot;}
      if(d.tipo==='venta'){if(l.oro==='Nacional')day.vN+=g;else if(l.oro==='Italiano')day.vI+=g;day.ven+=tot;}
      if(d.tipo==='compra'){
        if(cl==='Material')day.mat+=g;else if(cl==='Chatarra')day.cha+=g;
        const k=l.oro==='Nacional'?'N':l.oro==='Italiano'?'I':'';
        if(k){day['c'+k]+=g;if(cl==='Material')day['mat'+k]+=g;else if(cl==='Chatarra')day['cha'+k]+=g;}
        day.com+=tot;
      }
      if(d.tipo==='pasamano'&&d.sentido==='recibo'){if(l.oro==='Nacional')day.cN+=g;else if(l.oro==='Italiano')day.cI+=g;}
    });
    if(d.tipo==='pasamano'){const v=valorPas(d);(d.sentido==='recibo'?A.pr:A.pe).cop+=v;if(d.sentido==='recibo')day.com+=v;}
  });
  return A;
}
const STK=[['nac','Oro nacional'],['ita','Oro italiano'],['mat','Material'],['cha','Chatarra']];
function pasPendGram(){
  const ls=[];let nac=0,ita=0,sin=0,g=0;
  S.docs.forEach(d=>{const p=pendGram(d);if(p.g>0.004||p.piezas>0){ls.push({d:d,p:p});nac+=p.nac;ita+=p.ita;sin+=p.sin;g+=p.g;}});
  ls.sort((x,y)=>(x.d.fecha+(x.d.hora||'')).localeCompare(y.d.fecha+(y.d.hora||'')));
  return {ls:ls,nac:r2(nac),ita:r2(ita),sin:r2(sin),g:r2(g)};
}
function stockCalc(hasta){
  const bc=baseCierre(),bf=bc?bc.fecha:'',g=bc?((bc.contado&&bc.contado.gramos)||{}):((S.cfg&&S.cfg.gramos)||{}),tot={},days={};
  const dentro=f=>f>bf&&(!hasta||f<=hasta);
  STK.forEach(s=>{tot[s[0]]={ini:r2(num(g[s[0]])),com:0,pr:0,dev:0,ven:0,pe:0,fin:0};});
  S.docs.forEach(d=>{
    if(d.anulada)return;
    if(dentro(d.fecha))(d.lineas||[]).forEach(l=>{
      const x=Number(l.gramos)||0;if(!x)return;
      const o=l.oro==='Nacional'?'nac':l.oro==='Italiano'?'ita':'';
      let k='',f='';
      if(d.tipo==='venta'){k=o;f='ven';}
      else if(d.tipo==='compra'){const cl=l.clase||'Producto';k=cl==='Material'?'mat':cl==='Chatarra'?'cha':o;f='com';}
      else if(d.tipo==='pasamano'){k=o;f=d.sentido==='recibo'?'pr':'pe';}
      if(!k)return;
      tot[k][f]+=x;
      const dd=days[d.fecha]||(days[d.fecha]={});dd[k]=(dd[k]||0)+((f==='com'||f==='pr')?x:-x);
    });
    if(d.tipo==='pasamano'&&d.sentido!=='recibo')devsDe(d).forEach(x=>(x.lineas||[]).forEach(dl=>{
      const l=(d.lineas||[])[dl.i]||{},o=l.oro==='Nacional'?'nac':l.oro==='Italiano'?'ita':'',gx=Number(dl.gramos)||0;
      if(!o||!gx||!dentro(x.fecha))return;tot[o].dev+=gx;const dd=days[x.fecha]||(days[x.fecha]={});dd[o]=(dd[o]||0)+gx;
    }));
  });
  STK.forEach(s=>{const t=tot[s[0]];t.fin=r2(t.ini+t.com+t.pr+t.dev-t.ven-t.pe);});
  return {tot:tot,days:days};
}
function renderStock(){
  const C=stockCalc(),T=C.tot,neg=v=>v<-0.004;
  const gg=v=>fG(v)+' g',dash='<td class="num">—</td>';
  let h='<thead><tr><th>Concepto</th><th class="num">Inicial</th><th class="num">+ Compras</th><th class="num">+ Pasamano recibido</th><th class="num">+ Devoluciones</th><th class="num">− Ventas</th><th class="num">− Pasamano entregado</th><th class="num">Debes tener</th></tr></thead><tbody>';
  const S0={ini:0,com:0,pr:0,dev:0,ven:0,pe:0,fin:0};
  STK.forEach(s=>{
    const t=T[s[0]],raw=s[0]==='mat'||s[0]==='cha';
    ['ini','com','pr','dev','ven','pe','fin'].forEach(k=>{S0[k]+=t[k];});
    h+='<tr><td>'+s[1]+'</td><td class="num">'+gg(t.ini)+'</td><td class="num">'+gg(t.com)+'</td>'+(raw?dash+dash+dash+dash:'<td class="num">'+gg(t.pr)+'</td><td class="num">'+gg(t.dev)+'</td><td class="num">'+gg(t.ven)+'</td><td class="num">'+gg(t.pe)+'</td>')+'<td class="num'+(neg(t.fin)?' late':'')+'"><b>'+gg(t.fin)+'</b></td></tr>';
  });
  h+='</tbody><tfoot><tr><td>Total gramos</td><td class="num">'+gg(S0.ini)+'</td><td class="num">'+gg(S0.com)+'</td><td class="num">'+gg(S0.pr)+'</td><td class="num">'+gg(S0.dev)+'</td><td class="num">'+gg(S0.ven)+'</td><td class="num">'+gg(S0.pe)+'</td><td class="num">'+gg(S0.fin)+'</td></tr></tfoot>';
  $('#cStock').innerHTML=h;
  {
    const hoy=nowP().fecha,dh=C.days[hoy]||{},mv=m=>m?(m>0?'+':'−')+fG(Math.abs(m))+' g':'';
    const card=(lab,fin,m,cls)=>'<div class="kpi'+(cls||'')+'"><small>'+lab+'</small><b'+(neg(fin)?' style="color:var(--danger)"':'')+'>'+fG(fin)+' g</b><small>'+(m?'Hoy '+mv(m):'Sin movimiento hoy')+'</small></div>';
    let tm=0;STK.forEach(s=>{tm+=dh[s[0]]||0;});
    const PG=pasPendGram();
    $('#kpisStock').innerHTML=card('Existencias totales',S0.fin,r2(tm),' tot')+STK.map(s=>card('Existencias · '+s[1],T[s[0]].fin,r2(dh[s[0]]||0))).join('')+
      '<div class="kpi"><small>En poder de otras joyerías</small><b>'+fG(PG.g)+' g</b><small>'+(PG.ls.length?'Nac. '+fG(PG.nac)+' · Ita. '+fG(PG.ita)+' · no están en tus existencias':'Nada pendiente')+'</small></div>';
  }
  // cierre por día: acumulado desde el primer registro, se muestran los días del período con movimiento
  const r=rango(),ds=Object.keys(C.days).sort(),run={};
  STK.forEach(s=>{run[s[0]]=T[s[0]].ini;});
  const rows=[];
  ds.forEach(f=>{
    const mv=C.days[f],row={f:f,fin:{},mov:{}};let tm=0,tf=0;
    STK.forEach(s=>{const k=s[0],m=r2(mv[k]||0);run[k]=r2(run[k]+m);row.fin[k]=run[k];row.mov[k]=m;tm+=m;tf+=run[k];});
    row.tm=r2(tm);row.tf=r2(tf);rows.push(row);
  });
  cierresList().forEach(c=>{
    const mv=(c.dia&&c.dia.mov)||{},ct=(c.contado&&c.contado.gramos)||{},row={f:c.fecha,fin:{},mov:{},cerr:true};let tm=0,tf=0;
    STK.forEach(s=>{const k=s[0],m=r2(mv[k]||0),f=r2(Number(ct[k])||0);row.fin[k]=f;row.mov[k]=m;tm+=m;tf+=f;});
    row.tm=r2(tm);row.tf=r2(tf);rows.push(row);
  });
  rows.sort((a,b)=>a.f.localeCompare(b.f));
  const vis=rows.filter(x=>x.f>=r[0]&&x.f<=r[1]).reverse();
  const mvTxt=m=>m?'<span class="sub">'+(m>0?'+':'−')+fG(Math.abs(m))+'</span>':'';
  let hd='<thead><tr><th>Fecha</th>'+STK.map(s=>'<th class="num">'+s[1]+'</th>').join('')+'<th class="num">Total</th></tr></thead><tbody>';
  if(!vis.length)hd+='<tr><td colspan="6" class="empty">No hay movimientos de gramos en este período.</td></tr>';
  vis.forEach(x=>{hd+='<tr><td>'+esc(showDate(x.f))+(x.cerr?'<span class="sub">Cerrado · contado</span>':'')+'</td>'+STK.map(s=>'<td class="num'+(neg(x.fin[s[0]])?' late':'')+'"><b>'+fG(x.fin[s[0]])+'</b>'+mvTxt(x.mov[s[0]])+'</td>').join('')+'<td class="num"><b>'+fG(x.tf)+'</b>'+mvTxt(x.tm)+'</td></tr>';});
  $('#cStockDia').innerHTML=hd+'</tbody>';
  $('#cStockNote').textContent=(baseCierre()?'Desde el cierre del '+showDate(baseFecha())+': "Inicial" es lo que contaste al cerrar ese día y solo cuentan los movimientos posteriores. ':'')+'Debes tener = gramos iniciales (se escriben en Configuración) + compras + pasamanos recibidos + devoluciones de pasamanos entregados − ventas − pasamanos entregados, desde el primer registro hasta hoy; no depende del período. En la tabla por día, el número grande es lo que queda al cerrar el día y el pequeño lo que se movió ese día. Material y chatarra se cuentan aparte y solo cambian con las compras (las ventas y los pasamanos van como oro nacional o italiano). Las anuladas no cuentan. Si un número sale en rojo, probablemente falten gramos iniciales.';
}
function servLines(){
  const r=rangoPer($('#svPer').value),fs=$('#svServ').value,fv=$('#svVend').value,out=[];
  S.docs.forEach(d=>{
    if(d.tipo!=='venta'||d.anulada||d.fecha<r[0]||d.fecha>r[1])return;
    if(fv&&(fv==='__none'?String(d.vendedor||'').trim():vKey(d.vendedor)!==vKey(fv)))return;
    (d.lineas||[]).forEach(l=>{
      if(!isServ(l))return;
      const name=String(l.detalle||'').trim()||'Sin nombre';
      if(fs&&vKey(name)!==vKey(fs))return;
      out.push({d:d,name:name,tot:Number(l.total)||0});
    });
  });
  return out;
}
function fillSvSelects(){
  const names=serviciosTodos(),vs=[];const seen=new Set();
  vendedoresList().concat(docVendors()).forEach(n=>{if(!seen.has(vKey(n))){seen.add(vKey(n));vs.push(n);}});
  const sig=names.join('|')+'#'+vs.join('|');
  if(S.svSig===sig)return;S.svSig=sig;
  const f1=$('#svServ'),f2=$('#svVend'),c1=f1.value,c2=f2.value;
  f1.replaceChildren(...[['','Todos'],...names.map(n=>[n,n])].map(o=>el('option',{value:o[0],text:o[1]})));
  f2.replaceChildren(...[['','Todos'],...vs.map(n=>[n,n]),['__none','Sin vendedor']].map(o=>el('option',{value:o[0],text:o[1]})));
  f1.value=Array.from(f1.options).some(o=>o.value===c1)?c1:'';f2.value=Array.from(f2.options).some(o=>o.value===c2)?c2:'';
}
function renderServ(){
  fillSvSelects();
  const rows=servLines(),tot=rows.reduce((t,x)=>t+x.tot,0);
  $('#svKpis').innerHTML='<div class="kpi"><small>Servicios realizados</small><b>'+rows.length+'</b></div><div class="kpi"><small>Total de servicios</small><b>'+fM(tot)+'</b></div>';
  const grp=(keyFn,nameFn)=>{const m=new Map();rows.forEach(x=>{const k=keyFn(x);let g=m.get(k);if(!g){g={name:nameFn(x),n:0,tot:0};m.set(k,g);}g.n++;g.tot+=x.tot;});return Array.from(m.values()).sort((p,q)=>q.tot-p.tot||p.name.localeCompare(q.name,'es'));};
  const tabla=(id,head,gs,vacio)=>{
    let h='<thead><tr><th>'+head+'</th><th class="num">Cantidad</th><th class="num">Total</th></tr></thead><tbody>';
    if(!gs.length)h+='<tr><td colspan="3" class="empty">'+vacio+'</td></tr>';
    gs.forEach(g=>{h+='<tr><td>'+esc(g.name)+'</td><td class="num">'+g.n+'</td><td class="num"><b>'+fM(g.tot)+'</b></td></tr>';});
    h+='</tbody>';if(gs.length)h+='<tfoot><tr><td>Total</td><td class="num">'+rows.length+'</td><td class="num">'+fM(tot)+'</td></tr></tfoot>';
    $(id).innerHTML=h;
  };
  tabla('#svPorServ','Servicio',grp(x=>vKey(x.name),x=>x.name),'No hay servicios en este período.');
  tabla('#svPorVend','Vendedor',grp(x=>String(x.d.vendedor||'').trim()?vKey(x.d.vendedor):'__none',x=>String(x.d.vendedor||'').trim()||'Sin vendedor'),'No hay servicios en este período.');
  rows.sort((p,q)=>(q.d.fecha+(q.d.hora||'')+String(q.d.createdAt||'')).localeCompare(p.d.fecha+(p.d.hora||'')+String(p.d.createdAt||'')));
  let h='<thead><tr><th>Fecha</th><th>Factura</th><th>Servicio</th><th>Cliente</th><th>Vendedor</th><th class="num">Valor</th></tr></thead><tbody>';
  if(!rows.length)h+='<tr><td colspan="6" class="empty">No hay servicios en este período.</td></tr>';
  rows.forEach(x=>{h+='<tr class="click" data-id="'+esc(x.d.id)+'"><td>'+esc(showDate(x.d.fecha))+'</td><td>'+esc(TIPOS.venta.pref+'-'+pad(x.d.numero))+'</td><td>'+esc(x.name)+'</td><td>'+esc((x.d.tercero&&x.d.tercero.nombre)||TIPOS.venta.vacio)+'</td><td>'+esc(x.d.vendedor||'—')+'</td><td class="num"><b>'+fM(x.tot)+'</b></td></tr>';});
  $('#svDet').innerHTML=h+'</tbody>';
  $$('#svDet tr[data-id]').forEach(tr=>tr.addEventListener('click',()=>{S.sel=tr.dataset.id;S.editFor=null;setView('hist');}));
  $('#svNote').textContent='Son las líneas de venta con código SERVICIO (las anuladas no cuentan). Su valor suma a la venta y al total vendido en Contabilidad, pero no mueve gramos ni inventario. La lista de servicios se edita en Configuración. Toca una fila para abrir la factura.';
}
async function csvServ(){
  if(!S.dl){msg('svMsg','Este navegador no permite descargar desde aquí.','err');return;}
  const rows=[['Fecha','Factura','Servicio','Cliente','Vendedor','Valor']];
  servLines().sort((p,q)=>(p.d.fecha+(p.d.hora||'')).localeCompare(q.d.fecha+(q.d.hora||''))).forEach(x=>rows.push([x.d.fecha,TIPOS.venta.pref+'-'+pad(x.d.numero),x.name,(x.d.tercero&&x.d.tercero.nombre)||'',x.d.vendedor||'',x.tot]));
  const text='\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');
  try{await S.dl.save({filename:'servicios-'+nowP().fecha+'.csv',data:text});msg('svMsg','Archivo descargado. Ábrelo con Excel.','ok');}
  catch(e){msg('svMsg',e&&e.code==='declined'?'Descarga cancelada.':'No se pudo descargar el archivo.','err');}
}
function renderVend(ds){
  const rows=new Map(),days={};
  ds.forEach(d=>{
    if(d.tipo!=='venta'||d.anulada)return;
    const raw=String(d.vendedor||'').trim(),k=raw?vKey(raw):'__none';
    let nac=0,ita=0,g=0,tl=0;
    (d.lineas||[]).forEach(l=>{const x=Number(l.gramos)||0;g+=x;tl+=Number(l.total)||0;if(l.oro==='Nacional')nac+=x;else if(l.oro==='Italiano')ita+=x;});
    const tot=Number(d.totalCOP)||tl;
    let r=rows.get(k);if(!r){r={k:k,name:raw||'Sin vendedor',n:0,nac:0,ita:0,g:0,tot:0};rows.set(k,r);}
    r.n++;r.nac+=nac;r.ita+=ita;r.g+=g;r.tot+=tot;
    const dd=days[d.fecha]||(days[d.fecha]={});
    let c=dd[k];if(!c){c={g:0,tot:0};dd[k]=c;}c.g+=g;c.tot+=tot;
  });
  // columnas: lista configurada, luego otros con ventas en el período, luego "Sin vendedor"
  const cols=[],seen=new Set();
  vendedoresList().forEach(n=>{if(!seen.has(vKey(n))){seen.add(vKey(n));cols.push({k:vKey(n),name:n});}});
  Array.from(rows.values()).filter(r=>r.k!=='__none'&&!seen.has(r.k)).sort((x,y)=>x.name.localeCompare(y.name,'es')).forEach(r=>{seen.add(r.k);cols.push({k:r.k,name:r.name});});
  if(rows.has('__none'))cols.push({k:'__none',name:'Sin vendedor'});
  const z={n:0,nac:0,ita:0,g:0,tot:0};
  let h='<thead><tr><th>Vendedor</th><th class="num">Ventas</th><th class="num">Oro nacional</th><th class="num">Oro italiano</th><th class="num">Total gramos</th><th class="num">Total vendido</th></tr></thead><tbody>';
  if(!cols.length)h+='<tr><td colspan="6" class="empty">No hay vendedores ni ventas en este período. Agrega los vendedores en Configuración.</td></tr>';
  const T={n:0,nac:0,ita:0,g:0,tot:0};
  cols.forEach(c=>{const r=rows.get(c.k)||z;T.n+=r.n;T.nac+=r.nac;T.ita+=r.ita;T.g+=r.g;T.tot+=r.tot;h+='<tr><td>'+esc(c.name)+'</td><td class="num">'+r.n+'</td><td class="num">'+fG(r.nac)+' g</td><td class="num">'+fG(r.ita)+' g</td><td class="num"><b>'+fG(r.g)+' g</b></td><td class="num"><b>'+fM(r.tot)+'</b></td></tr>';});
  h+='</tbody>';
  if(cols.length)h+='<tfoot><tr><td>Total</td><td class="num">'+T.n+'</td><td class="num">'+fG(T.nac)+' g</td><td class="num">'+fG(T.ita)+' g</td><td class="num">'+fG(T.g)+' g</td><td class="num">'+fM(T.tot)+'</td></tr></tfoot>';
  $('#cVend').innerHTML=h;
  const dk=Object.keys(days).sort().reverse();
  let hd='<thead><tr><th>Fecha</th>'+cols.map(c=>'<th class="num">'+esc(c.name)+'</th>').join('')+'<th class="num">Total del día</th></tr></thead><tbody>';
  if(!dk.length)hd+='<tr><td colspan="'+(cols.length+2)+'" class="empty">No hay ventas en este período.</td></tr>';
  dk.forEach(f=>{
    let st=0,sg=0;
    hd+='<tr><td>'+esc(showDate(f))+'</td>'+cols.map(c=>{const x=days[f][c.k];if(!x)return '<td class="num">—</td>';st+=x.tot;sg+=x.g;return '<td class="num"><b>'+fM(x.tot)+'</b><span class="sub">'+fG(x.g)+' g</span></td>';}).join('')+'<td class="num"><b>'+fM(st)+'</b><span class="sub">'+fG(sg)+' g</span></td></tr>';
  });
  hd+='</tbody>';
  if(dk.length)hd+='<tfoot><tr><td>Total del período</td>'+cols.map(c=>{const r=rows.get(c.k);return '<td class="num">'+fM(r?r.tot:0)+'</td>';}).join('')+'<td class="num">'+fM(T.tot)+'</td></tr></tfoot>';
  $('#cVendDia').innerHTML=hd;
  $('#cVendNote').textContent='Solo ventas vigentes; las anuladas no cuentan. El total es el valor de la factura. Los vendedores se editan en Configuración; las ventas sin vendedor salen como "Sin vendedor".';
}
const gIn=v=>String(r2(v)).replace('.',',');
function cierreEsperado(fecha){
  const C=stockCalc(fecha),g={};STK.forEach(s=>{g[s[0]]=C.tot[s[0]].fin;});
  const cu=saldoRows(fecha).map(x=>({k:x.k,v:x.deb}));
  return {gramos:g,cuentas:cu,days:C.days};
}
function diaResumen(f){
  const R={ventas:{n:0,cop:0,nac:0,ita:0},compras:{n:0,cop:0,nac:0,ita:0,mat:0,cha:0},entra:0,sale:0,porVendedor:[],porCuenta:[],mov:{}};
  const pv=new Map();
  S.docs.forEach(d=>{
    if(d.anulada||d.fecha!==f)return;
    const c=calc(d);
    if(d.tipo==='venta'){R.ventas.n++;R.ventas.cop+=Number(d.totalCOP)||0;R.ventas.nac+=c.nac;R.ventas.ita+=c.ita;const k=d.vendedor||'Sin vendedor',x=pv.get(k)||{v:k,n:0,cop:0};x.n++;x.cop+=Number(d.totalCOP)||0;pv.set(k,x);}
    else if(d.tipo==='compra'){R.compras.n++;R.compras.cop+=Number(d.totalCOP)||0;R.compras.nac+=c.nac;R.compras.ita+=c.ita;R.compras.mat+=c.mat;R.compras.cha+=c.cha;}
  });
  const pc=new Map();
  pagoEntries().forEach(e=>{
    if(e.d.anulada||e.f!==f)return;
    const k=cuentaKey(e.p),x=pc.get(k)||{k:k,entra:0,sale:0};
    if(e.entra){x.entra+=e.p.valor;R.entra+=e.p.valor;}else{x.sale+=e.p.valor;R.sale+=e.p.valor;}
    pc.set(k,x);
  });
  R.ventas.cop=r2(R.ventas.cop);R.compras.cop=r2(R.compras.cop);R.entra=r2(R.entra);R.sale=r2(R.sale);
  ['nac','ita'].forEach(k=>{R.ventas[k]=r2(R.ventas[k]);R.compras[k]=r2(R.compras[k]);});R.compras.mat=r2(R.compras.mat);R.compras.cha=r2(R.compras.cha);
  R.porVendedor=Array.from(pv.values()).map(x=>({v:x.v,n:x.n,cop:r2(x.cop)})).sort((a,b)=>b.cop-a.cop);
  R.porCuenta=Array.from(pc.values()).map(x=>({k:x.k,entra:r2(x.entra),sale:r2(x.sale)}));
  const mv=stockCalc(f).days[f]||{};STK.forEach(s=>{R.mov[s[0]]=r2(mv[s[0]]||0);});
  return R;
}
function renderCierre(){
  const hoy=nowP().fecha,bf=baseFecha(),stat=$('#clStat'),last=baseCierre();
  stat.className='pstat'+(bf?' ok':'');
  stat.textContent=bf?'Último cierre: '+showDate(bf)+'. Los gramos y saldos de hoy arrancan con lo que contaste ese día.':'Todavía no has cerrado ningún día. Hoy es '+showDate(hoy)+'.';
  $('#btnReabrir').hidden=!last;
  // fecha por defecto
  const fi=$('#clFecha');
  if(!fi.value||S.clFechaAuto!==false){const def=hoy>bf?hoy:'';if(fi.value!==def&&!fi.dataset.t){fi.value=def;}}
  const f=fi.value,ok=!!f&&f>bf&&f<=hoy;
  const form=$('#clForm');
  $('#btnCierre').disabled=!ok;
  if(!f||f<=bf){$('#clTbl').innerHTML='<tbody><tr><td class="empty">'+(f&&f<=bf?'Ese día ya está cerrado.':(bf&&bf>=hoy?'Hoy ya está cerrado. El próximo cierre es desde mañana.':'Elige el día que vas a cerrar.'))+'</td></tr></tbody>';S.clSig='';}
  else if(f>hoy){$('#clTbl').innerHTML='<tbody><tr><td class="empty">No puedes cerrar un día que todavía no llega.</td></tr></tbody>';S.clSig='';}
  else{
    const E=cierreEsperado(f),keys=STK.map(s=>'g:'+s[0]).concat(E.cuentas.map(x=>'c:'+x.k)),sig=f+'|'+keys.join('|');
    if(S.clSig!==sig){
      S.clSig=sig;
      let h='<thead><tr><th>Concepto</th><th class="num">Debes tener</th><th class="num">Cuento</th><th class="num">Diferencia</th></tr></thead><tbody>';
      h+='<tr><td colspan="4"><b>Gramos</b></td></tr>';
      STK.forEach(s=>{h+='<tr data-key="g:'+s[0]+'"><td>'+esc(s[1])+'</td><td class="num esp"></td><td class="num"><input class="sini cnt" inputmode="decimal" autocomplete="off" aria-label="Cuento de '+esc(s[1])+'"></td><td class="num dif"></td></tr>';});
      h+='<tr><td colspan="4"><b>Efectivo y cuentas</b></td></tr>';
      E.cuentas.forEach(x=>{h+='<tr data-key="c:'+esc(x.k)+'"><td>'+esc(x.k)+'</td><td class="num esp"></td><td class="num"><input class="sini cnt" inputmode="decimal" autocomplete="off" aria-label="Cuento de '+esc(x.k)+'"></td><td class="num dif"></td></tr>';});
      $('#clTbl').innerHTML=h+'</tbody>';
      $$('#clTbl input.cnt').forEach(i=>i.addEventListener('input',()=>{i.dataset.t='1';clDif(i.closest('tr'));}));
    }
    const ev=new Map();STK.forEach(s=>ev.set('g:'+s[0],E.gramos[s[0]]));E.cuentas.forEach(x=>ev.set('c:'+x.k,x.v));
    $$('#clTbl tr[data-key]').forEach(tr=>{
      const k=tr.dataset.key,e=ev.get(k)||0,g=k.startsWith('g:');
      tr.dataset.e=String(e);
      tr.querySelector('.esp').textContent=g?fG(e)+' g':fM(e);
      const i=tr.querySelector('input');if(i.dataset.t!=='1')i.value=g?gIn(e):String(r2(e));
      clDif(tr);
    });
  }
  $('#clNote').textContent='Al cerrar, los gramos y las cuentas del día siguiente arrancan con lo que contaste (ya viene lleno con lo que dice el sistema; cámbialo si no coincide). Las facturas de los días cerrados quedan bloqueadas: no se pueden anular ni editar hasta que reabras el último cierre.';
  renderCierreHist();
}
function clDif(tr){
  const g=tr.dataset.key.startsWith('g:'),e=Number(tr.dataset.e)||0,i=tr.querySelector('input'),v=i.value.trim()===''?null:r2(num(i.value)),d=tr.querySelector('.dif');
  if(v===null){d.textContent='—';d.className='num dif';return;}
  const x=r2(v-e);
  d.textContent=Math.abs(x)<0.005?'0':(x>0?'+':'−')+(g?fG(Math.abs(x))+' g':fM(Math.abs(x)));
  d.className='num dif'+(Math.abs(x)<0.005?'':' late');
}
function difTot(c){
  const eg=(c.esperado&&c.esperado.gramos)||{},cg=(c.contado&&c.contado.gramos)||{};let g=0;STK.forEach(s=>{g+=(Number(cg[s[0]])||0)-(Number(eg[s[0]])||0);});
  const ec=new Map(((c.esperado&&c.esperado.cuentas)||[]).map(x=>[x.k,x.v])),cc=new Map(((c.contado&&c.contado.cuentas)||[]).map(x=>[x.k,x.v]));
  let m=0;new Set([...ec.keys(),...cc.keys()]).forEach(k=>{m+=(Number(cc.get(k))||0)-(Number(ec.get(k))||0);});
  return {g:r2(g),m:r2(m)};
}
function renderCierreHist(){
  const ls=cierresList().reverse(),sg=x=>Math.abs(x)<0.005?'0':(x>0?'+':'−');
  let h='<thead><tr><th>Día cerrado</th><th class="num">Ventas</th><th class="num">Entró</th><th class="num">Salió</th><th class="num">Gramos contados</th><th class="num">Dif. gramos</th><th class="num">Dif. dinero</th></tr></thead><tbody>';
  if(!ls.length)h+='<tr><td colspan="7" class="empty">Todavía no hay cierres.</td></tr>';
  ls.forEach(c=>{
    const dt=difTot(c),dd=c.dia||{},v=dd.ventas||{n:0,cop:0},cg=(c.contado&&c.contado.gramos)||{};let tg=0;STK.forEach(s=>{tg+=Number(cg[s[0]])||0;});
    h+='<tr class="click'+(S.clSel===c.fecha?' sel':'')+'" data-f="'+esc(c.fecha)+'"><td>'+esc(showDate(c.fecha))+'</td><td class="num">'+v.n+' · '+fM(v.cop)+'</td><td class="num">'+fM(dd.entra||0)+'</td><td class="num">'+fM(dd.sale||0)+'</td><td class="num">'+fG(tg)+' g</td><td class="num'+(Math.abs(dt.g)<0.005?'':' late')+'">'+(Math.abs(dt.g)<0.005?'0':sg(dt.g)+fG(Math.abs(dt.g))+' g')+'</td><td class="num'+(Math.abs(dt.m)<0.005?'':' late')+'">'+(Math.abs(dt.m)<0.005?'0':sg(dt.m)+fM(Math.abs(dt.m)))+'</td></tr>';
  });
  $('#clHist').innerHTML=h+'</tbody>';
  $$('#clHist tr[data-f]').forEach(tr=>tr.addEventListener('click',()=>{S.clSel=S.clSel===tr.dataset.f?null:tr.dataset.f;renderCierreHist();}));
  const c=S.clSel&&S.cierres.get(S.clSel),box=$('#clDet');
  if(!c){box.innerHTML='';return;}
  const eg=(c.esperado&&c.esperado.gramos)||{},cg=(c.contado&&c.contado.gramos)||{},ec=new Map(((c.esperado&&c.esperado.cuentas)||[]).map(x=>[x.k,x.v])),cc=new Map(((c.contado&&c.contado.cuentas)||[]).map(x=>[x.k,x.v])),dd=c.dia||{};
  const df=(x,g)=>Math.abs(x)<0.005?'0':(x>0?'+':'−')+(g?fG(Math.abs(x))+' g':fM(Math.abs(x)));
  let d='<h3 style="margin:14px 0 4px;font-size:14px">Cierre del '+esc(showDate(c.fecha))+'</h3><div class="tblwrap"><table class="tbl"><thead><tr><th>Concepto</th><th class="num">Debía tener</th><th class="num">Contó</th><th class="num">Diferencia</th></tr></thead><tbody>';
  STK.forEach(s=>{const e=Number(eg[s[0]])||0,v=Number(cg[s[0]])||0;d+='<tr><td>'+esc(s[1])+'</td><td class="num">'+fG(e)+' g</td><td class="num">'+fG(v)+' g</td><td class="num">'+df(r2(v-e),true)+'</td></tr>';});
  new Set([...ec.keys(),...cc.keys()]).forEach(k=>{const e=Number(ec.get(k))||0,v=Number(cc.get(k))||0;d+='<tr><td>'+esc(k)+'</td><td class="num">'+fM(e)+'</td><td class="num">'+fM(v)+'</td><td class="num">'+df(r2(v-e),false)+'</td></tr>';});
  d+='</tbody></table></div>';
  const pv=(dd.porVendedor||[]);
  d+='<p class="note">Ventas del día: '+((dd.ventas&&dd.ventas.n)||0)+' · '+fM((dd.ventas&&dd.ventas.cop)||0)+' · Nac. '+fG((dd.ventas&&dd.ventas.nac)||0)+' g · Ita. '+fG((dd.ventas&&dd.ventas.ita)||0)+' g. Compras: '+((dd.compras&&dd.compras.n)||0)+' · '+fM((dd.compras&&dd.compras.cop)||0)+'.'+(pv.length?' Por vendedor: '+pv.map(x=>esc(x.v)+' '+fM(x.cop)).join(' · ')+'.':'')+(c.nota?' Nota: '+esc(c.nota):'')+'</p>';
  box.innerHTML=d;
}
async function cerrarDia(){
  const btn=$('#btnCierre'),f=$('#clFecha').value,hoy=nowP().fecha,bf=baseFecha();
  if(!S.db){msg('clMsg','No hay conexión con el almacenamiento.','err');return;}
  if(!f||f>hoy||f<=bf){msg('clMsg',f&&f<=bf?'Ese día ya está cerrado.':'Elige un día válido (hoy o anterior).','err');return;}
  const E=cierreEsperado(f),gr={},cu=[];let err='';
  $$('#clTbl tr[data-key]').forEach(tr=>{
    if(err)return;const k=tr.dataset.key,i=tr.querySelector('input'),nm=tr.cells[0].textContent;
    if(i.value.trim()===''){err='Escribe lo que cuentas en '+nm+' (si no hay nada, 0).';return;}
    const v=r2(num(i.value));if(!isFinite(v)){err='"'+nm+'": escribe un número (puede ser negativo).';return;}
    if(k.startsWith('g:'))gr[k.slice(2)]=v;else cu.push({k:k.slice(2),v:v});
  });
  if(err){msg('clMsg',err,'err');return;}
  if(btn.dataset.sure!=='1'){btn.dataset.sure='1';btn.textContent='¿Cerrar el '+showDate(f)+'? Confirma';setTimeout(()=>{if(btn.isConnected){btn.dataset.sure='';btn.textContent='Cerrar día';}},5000);const negs=Object.keys(gr).filter(k=>gr[k]<0).concat(cu.filter(x=>x.v<0).map(x=>x.k));msg('clMsg','Al cerrar, las facturas hasta el '+showDate(f)+' quedan bloqueadas.'+(negs.length?' Ojo: cierras con valores en negativo ('+negs.join(', ')+') y mañana arrancas así.':'')+' Toca otra vez para confirmar.','');return;}
  btn.dataset.sure='';btn.textContent='Cerrar día';
  const doc={fecha:f,cerradoEn:new Date().toISOString(),esperado:{gramos:E.gramos,cuentas:E.cuentas},contado:{gramos:gr,cuentas:cu},dia:diaResumen(f),nota:$('#clNota').value.trim()};
  btn.disabled=true;
  try{await S.db.doc('cierres/'+f).set(doc);S.cierres.set(f,doc);S.clSig='';$('#clNota').value='';$('#clFecha').dataset.t='';msg('clMsg','Día '+showDate(f)+' cerrado. Mañana arrancas con lo que contaste.','ok');renderAll();}
  catch(e){msg('clMsg','No se pudo cerrar el día. Intenta de nuevo.','err');}
  finally{btn.disabled=false;}
}
function reabrirCierre(){
  const btn=$('#btnReabrir'),c=baseCierre();if(!c||!S.db)return;
  if(btn.dataset.sure!=='1'){btn.dataset.sure='1';btn.textContent='¿Reabrir el '+showDate(c.fecha)+'? Confirma';setTimeout(()=>{if(btn.isConnected){btn.dataset.sure='';btn.textContent='Reabrir el último cierre';}},5000);return;}
  btn.dataset.sure='';btn.textContent='Reabrir el último cierre';
  S.db.doc('cierres/'+c.fecha).delete().then(()=>{S.cierres.delete(c.fecha);S.clSig='';S.clSel=null;$('#clFecha').dataset.t='';msg('clMsg','Cierre del '+showDate(c.fecha)+' reabierto. Sus facturas se pueden modificar otra vez.','ok');renderAll();}).catch(()=>msg('clMsg','No se pudo reabrir el cierre.','err'));
}
function lockUi(){
  const p=S.fechaEdit?$('#fFecha').value:nowP().fecha,n=$('#nvLock');
  n.hidden=!locked(p);if(!n.hidden)n.textContent=lockMsg(p);
  const d=S.sel&&S.docs.get(S.sel),l=!!d&&locked(d.fecha);
  $('#hLock').hidden=!l;$('#btnAnular').disabled=l;$('#btnHEdit').disabled=l;
}
function renderConta(){
  const ds=inRange(),A=agg(ds);cashAgg(A);const P=pasPend();
  $('#rDesde').style.display=$('#rHasta').style.display=S.per==='rango'?'':'none';
  $('#kpis').innerHTML=
    '<div class="kpi"><small>Dinero que entró</small><b>'+fM(A.entra)+'</b><small>Efectivo '+fM(A.entraEf)+' · Cuentas '+fM(A.entra-A.entraEf)+'</small></div>'+
    '<div class="kpi"><small>Dinero que salió</small><b>'+fM(A.sale)+'</b><small>Efectivo '+fM(A.saleEf)+' · Cuentas '+fM(A.sale-A.saleEf)+'</small></div>'+
    '<div class="kpi"><small>Pasamanos por cobrar</small><b>'+fM(P.tc)+'</b><small>'+P.cob.length+' pendiente'+(P.cob.length===1?'':'s')+' · a hoy</small></div>'+
    '<div class="kpi"><small>Pasamanos por pagar</small><b>'+fM(P.tp)+'</b><small>'+P.pag.length+' pendiente'+(P.pag.length===1?'':'s')+' · a hoy</small></div>'+
    '<div class="kpi"><small>Vendido</small><b>'+fG(A.ven.g)+' g</b><small>'+fM(A.ven.cop)+'</small></div>'+
    '<div class="kpi"><small>Comprado (productos)</small><b>'+fG(A.com.g+A.pr.g)+' g</b><small>'+fM(A.com.cop+A.pr.cop)+' · con pasamanos recibidos</small></div>'+
    '<div class="kpi"><small>Material comprado</small><b>'+fG(A.mat.g)+' g</b><small>'+fM(A.mat.cop)+'</small></div>'+
    '<div class="kpi"><small>Chatarra comprada</small><b>'+fG(A.cha.g)+' g</b><small>'+fM(A.cha.cop)+'</small></div>';
  renderCierre();
  renderSaldos();
  renderStock();
  renderVend(ds);
  const cr=Array.from(A.cash.values()).sort((a,b)=>(b.ef-a.ef)||(b.entra-a.entra)||a.k.localeCompare(b.k));
  let ch='<thead><tr><th>Efectivo / cuenta</th><th class="num">Entra</th><th class="num">Sale</th><th class="num">Neto</th></tr></thead><tbody>';
  if(!cr.length)ch+='<tr><td colspan="4" class="empty">No hay pagos en este período.</td></tr>';
  cr.forEach(r=>{ch+='<tr><td>'+esc(r.k)+'</td><td class="num">'+fM(r.entra)+'</td><td class="num">'+fM(r.sale)+'</td><td class="num"><b>'+fM(r.entra-r.sale)+'</b></td></tr>';});
  ch+='</tbody>';if(cr.length)ch+='<tfoot><tr><td>Total</td><td class="num">'+fM(A.entra)+'</td><td class="num">'+fM(A.sale)+'</td><td class="num">'+fM(A.entra-A.sale)+'</td></tr></tfoot>';
  $('#cCash').innerHTML=ch;
  $('#cCashNote').textContent='Entra = ventas + pagos de pasamanos entregados. Sale = compras + pagos de pasamanos recibidos. Cada pago cuenta en la fecha de su factura; los abonos de pasamano, en la fecha del abono. Neto = entra menos sale. Las anuladas no cuentan.';
  const hoy=nowP().fecha;
  let ph='<thead><tr><th>Nº</th><th>Fecha</th><th>Joyería</th><th>Tipo</th><th>Medio / plazo</th><th>Vence</th><th class="num">Valor</th><th class="num">Abonado</th><th class="num">Pendiente</th></tr></thead><tbody>';
  if(!P.ls.length)ph+='<tr><td colspan="9" class="empty">No hay pasamanos pendientes.</td></tr>';
  P.ls.forEach(d=>{
    const ve=venceDe(d),late=ve&&ve<hoy;
    ph+='<tr class="click" data-id="'+esc(d.id)+'"><td>'+esc(TIPOS.pasamano.pref+'-'+pad(d.numero))+'</td><td>'+esc(showDate(d.fecha))+'</td><td>'+esc((d.tercero&&d.tercero.nombre)||'—')+'</td><td>'+(d.sentido==='recibo'?'Por pagar':'Por cobrar')+'</td><td>'+esc([d.medio,d.plazo].filter(Boolean).join(' · ')||'—')+'</td><td'+(late?' class="late"':'')+'>'+(ve?esc(showDate(ve))+(late?' (vencido)':''):'—')+'</td><td class="num">'+fM(valorPas(d))+'</td><td class="num">'+fM(pagadoPas(d))+'</td><td class="num"><b>'+fM(pendPas(d))+'</b></td></tr>';
  });
  ph+='</tbody>';
  if(P.ls.length)ph+='<tfoot><tr><td colspan="8">Total por cobrar (te deben)</td><td class="num">'+fM(P.tc)+'</td></tr><tr><td colspan="8">Total por pagar (debes)</td><td class="num">'+fM(P.tp)+'</td></tr></tfoot>';
  $('#cPend').innerHTML=ph;
  {
    const PG=pasPendGram();
    let gh='<thead><tr><th>Nº</th><th>Fecha</th><th>Joyería</th><th class="num">Piezas</th><th class="num">Oro nacional</th><th class="num">Oro italiano</th><th class="num">Total gramos</th><th class="num">Valor pendiente</th></tr></thead><tbody>';
    if(!PG.ls.length)gh+='<tr><td colspan="8" class="empty">No hay gramos pendientes en otras joyerías.</td></tr>';
    let tp=0;
    PG.ls.forEach(x=>{const d=x.d,p=x.p,vp=pendPas(d);tp+=p.piezas;gh+='<tr class="click" data-id="'+esc(d.id)+'"><td>'+esc(TIPOS.pasamano.pref+'-'+pad(d.numero))+'</td><td>'+esc(showDate(d.fecha))+'</td><td>'+esc((d.tercero&&d.tercero.nombre)||'—')+'</td><td class="num">'+p.piezas+'</td><td class="num">'+fG(p.nac)+' g</td><td class="num">'+fG(p.ita)+' g</td><td class="num"><b>'+fG(p.g)+' g</b></td><td class="num">'+(valorPas(d)>0?fM(vp):'—')+'</td></tr>';});
    gh+='</tbody>';
    if(PG.ls.length)gh+='<tfoot><tr><td colspan="3">Total</td><td class="num">'+tp+'</td><td class="num">'+fG(PG.nac)+' g</td><td class="num">'+fG(PG.ita)+' g</td><td class="num">'+fG(PG.g)+' g</td><td></td></tr></tfoot>';
    $('#cPendG').innerHTML=gh;
    $$('#cPendG tr[data-id]').forEach(tr=>tr.addEventListener('click',()=>{S.sel=tr.dataset.id;S.editFor=null;setView('hist');}));
    $('#cPendGNote').textContent='Son los gramos de pasamanos entregados que ya salieron de tus existencias y todavía no regresan ni se han pagado completos. Dejan de estar pendientes cuando los devuelven (registra la devolución en el Historial) o cuando el pasamano queda pagado, que se toma como vendido. A hoy, no depende del período.';
  }
  $$('#cPend tr[data-id]').forEach(tr=>tr.addEventListener('click',()=>{S.sel=tr.dataset.id;S.editFor=null;setView('hist');}));
  $('#cPendNote').textContent='El saldo es a hoy y no depende del período. Toca una fila para registrar abonos en el Historial. En rojo: ya pasó la fecha del plazo.';
  const R=(lab,b,opt)=>'<tr><td>'+lab+'</td><td class="num">'+(opt&&opt.noOro?'—':fG(b.nac)+' g')+'</td><td class="num">'+(opt&&opt.noOro?'—':fG(b.ita)+' g')+'</td><td class="num"><b>'+fG(b.g)+' g</b></td><td class="num">'+(opt&&opt.noCop?'—':fM(b.cop))+'</td></tr>';
  const DV={nac:0,ita:0,g:0,cop:0},rgD=rango();
  S.docs.forEach(d=>{if(d.anulada||d.tipo!=='pasamano'||d.sentido==='recibo')return;devsDe(d).forEach(x=>{if(x.fecha<rgD[0]||x.fecha>rgD[1])return;DV.cop+=Number(x.valor)||0;(x.lineas||[]).forEach(dl=>{const l=(d.lineas||[])[dl.i]||{},gx=Number(dl.gramos)||0;DV.g+=gx;if(l.oro==='Nacional')DV.nac+=gx;else if(l.oro==='Italiano')DV.ita+=gx;});});});
  const tc={nac:A.com.nac+A.pr.nac,ita:A.com.ita+A.pr.ita,g:A.com.g+A.pr.g,cop:A.com.cop+A.pr.cop};
  const dif={nac:tc.nac-A.ven.nac,ita:tc.ita-A.ven.ita,g:tc.g-A.ven.g,cop:0};
  $('#cMatrix').innerHTML='<thead><tr><th>Concepto</th><th class="num">Oro nacional</th><th class="num">Oro italiano</th><th class="num">Total gramos</th><th class="num">Valor (COP)</th></tr></thead><tbody>'+
    R('Vendido',A.ven)+R('Comprado en facturas de compra',A.com)+R('Comprado por pasamano (recibido)',A.pr)+R('<b>Total comprado (productos)</b>',tc)+
    R('Diferencia (total comprado − vendido)',dif,{noCop:true})+
    R('Material comprado',A.mat)+R('Chatarra comprada',A.cha)+
    R('<b>Gran total comprado</b> (productos + pasamano + material + chatarra)',{nac:tc.nac+A.mat.nac+A.cha.nac,ita:tc.ita+A.mat.ita+A.cha.ita,g:tc.g+A.mat.g+A.cha.g,cop:tc.cop+A.mat.cop+A.cha.cop})+
    R('Pasamano entregado (aparte)',A.pe)+R('Devuelto por joyerías (pasamano entregado)',DV)+'</tbody>';
  $('#cNote').textContent=A.n+' facturas'+(A.anul?' ('+A.anul+' anuladas no cuentan)':'')+'. Un pasamano recibido cuenta como compra: sus gramos (nacional / italiano) y su valor suman al total comprado y a la tabla por día. El pasamano entregado se muestra aparte y no cuenta como venta. En material y chatarra, los gramos sin oro elegido suman en el total pero no en nacional ni italiano.';
  try{ // la tabla de promedio nunca debe impedir que se pinte el resto de Contabilidad (p. ej. con un index.html viejo sin sus elementos)
    if(!$('#cProm')){
      const kp=$('#kpisStock');
      if(kp){
        const h2=document.createElement('h2'); h2.style.marginTop='20px'; h2.textContent='Precio promedio por gramo (del período)';
        const w=document.createElement('div'); w.className='tblwrap'; const t=document.createElement('table'); t.className='tbl'; t.id='cProm'; w.appendChild(t);
        const n=document.createElement('p'); n.className='note'; n.id='cPromNote';
        kp.after(h2,w,n);
      }
    }
    const pct=v=>(v*100).toFixed(2).replace('.',',')+' %';
    const sec=(tit,b)=>{
      const gT=b.nac+b.ita,cT=b.cn+b.ci;
      const f=(lab,g,c,bold)=>{const r='<tr><td>'+lab+'</td><td class="num">'+fG(g)+' g</td><td class="num">'+(g>0.004?fM(c/g)+' / g':'—')+'</td><td class="num">'+fM(c)+'</td><td class="num">'+(cT>0.004?pct(c/cT):'—')+'</td></tr>';return bold?r.replace(/<td/g,'<td style="font-weight:700"'):r;};
      return '<tr><td colspan="5" style="font-weight:700;padding-top:10px">'+tit+'</td></tr>'+f('Oro Nacional',b.nac,b.cn)+f('Oro Italiano',b.ita,b.ci)+f('Total general',gT,cT,true);
    };
    if($('#cProm'))$('#cProm').innerHTML='<thead><tr><th>Tipo de oro</th><th class="num">Gramos totales</th><th class="num">Precio promedio final</th><th class="num">Dinero correspondiente</th><th class="num">% del total</th></tr></thead><tbody>'+sec('Vendido',A.ven)+sec('Comprado (productos con precio)',A.com)+'</tbody>';
    if($('#cPromNote'))$('#cPromNote').textContent='Precio promedio = dinero ÷ gramos de esas mismas líneas, por tipo de oro. Sigue el período que elegiste arriba (para un solo día, elige Hoy o Rango). Ventas del período: '+fM(A.ven.cop)+' en total; la tabla solo suma lo que tiene oro nacional o italiano, sin servicios ni piezas sin tipo de oro. Los pasamanos, el material y la chatarra no entran en Comprado.';
  }catch(e){}
  const days=Object.keys(A.days).sort().reverse();
  const sp=(t,n,i)=>fG(t)+((n||i)?'<span class="sub">Nac. '+fG(n)+' · Ita. '+fG(i)+'</span>':'');
  let h='<thead><tr><th>Fecha</th><th class="num">Vendido nac.</th><th class="num">Vendido ita.</th><th class="num">Comprado nac.</th><th class="num">Comprado ita.</th><th class="num">Material</th><th class="num">Chatarra</th><th class="num">Ventas</th><th class="num">Compras</th></tr></thead><tbody>';
  if(!days.length)h+='<tr><td colspan="9" class="empty">No hay movimientos en este período.</td></tr>';
  days.forEach(k=>{const x=A.days[k];h+='<tr><td>'+esc(showDate(k))+'</td><td class="num">'+fG(x.vN)+'</td><td class="num">'+fG(x.vI)+'</td><td class="num"><b>'+fG(x.cN)+'</b></td><td class="num"><b>'+fG(x.cI)+'</b></td><td class="num">'+sp(x.mat,x.matN,x.matI)+'</td><td class="num">'+sp(x.cha,x.chaN,x.chaI)+'</td><td class="num">'+fM(x.ven)+'</td><td class="num">'+fM(x.com)+'</td></tr>';});
  $('#cDays').innerHTML=h+'</tbody>';
  $('#cDaysNote').textContent='Gramos por día. Comprado nac. / ita. = todo lo que compraste ese día (productos, pasamanos recibidos, material y chatarra) según el oro elegido. Material y Chatarra muestran sus gramos totales y debajo cuántos fueron nacional e italiano; los gramos sin oro elegido suman ahí pero no en nacional ni italiano.';
}
function csvCell(v){const s=String(v==null?'':v);return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
async function csv(){
  if(!S.dl){msg('cMsg','Este navegador no permite descargar desde aquí.','err');return;}
  const rows=[['Fecha','Documento','Número','Estado','Tercero','Vendedor','Código','Producto','Clase','Oro','Cantidad','Gramos','Precio','Total línea','Pagos','Sentido']];
  inRange().sort((a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora)).forEach(d=>{(d.lineas||[]).forEach(l=>{
    rows.push([d.fecha,TIPOS[d.tipo].label,TIPOS[d.tipo].pref+'-'+pad(d.numero),d.anulada?'Anulada':'Vigente',(d.tercero&&d.tercero.nombre)||'',d.vendedor||'',l.codigo,l.detalle,d.tipo==='compra'?l.clase:'Producto',l.oro||'',l.cant,String(l.gramos).replace('.',','),l.precio,l.total,pagosDe(d).map(p=>pagoTxt(p)+(pagosDe(d).length>1?' '+p.valor:'')).join(' + '),d.tipo==='pasamano'?(d.sentido==='recibo'?'Recibido':'Entregado'):'']);});});
  {const rgC=rango();S.docs.forEach(d=>{if(d.tipo!=='pasamano'||d.sentido==='recibo')return;devsDe(d).forEach(x=>{if(x.fecha<rgC[0]||x.fecha>rgC[1])return;(x.lineas||[]).forEach(dl=>{const l=(d.lineas||[])[dl.i]||{};rows.push([x.fecha,'Pasamano',TIPOS.pasamano.pref+'-'+pad(d.numero),d.anulada?'Anulada':'Vigente',(d.tercero&&d.tercero.nombre)||'',d.vendedor||'',l.codigo||'',l.detalle||'','Producto',l.oro||'',dl.cant,String(dl.gramos).replace('.',','),'',x.valor||'','','Devolución']);});});});}
  const text='﻿'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');
  try{await S.dl.save({filename:'movimientos-'+nowP().fecha+'.csv',data:text});msg('cMsg','Archivo descargado. Ábrelo con Excel.','ok');}
  catch(e){msg('cMsg',e&&e.code==='declined'?'Descarga cancelada.':'No se pudo descargar el archivo.','err');}
}

async function csvPagos(){
  if(!S.dl){msg('cMsg','Este navegador no permite descargar desde aquí.','err');return;}
  const rows=[['Fecha','Documento','Número','Estado','Tercero','Vendedor','Forma de pago','Cuenta','Entra','Sale']],r=rango();
  pagoEntries().filter(e=>e.f>=r[0]&&e.f<=r[1]).sort((a,b)=>(a.f+(a.p.hora||a.d.hora||'')).localeCompare(b.f+(b.p.hora||b.d.hora||''))).forEach(e=>{
    const d=e.d,p=e.p;
    rows.push([e.f,TIPOS[d.tipo].label,TIPOS[d.tipo].pref+'-'+pad(d.numero),d.anulada?'Anulada':'Vigente',(d.tercero&&d.tercero.nombre)||'',d.vendedor||'',p.forma,isEfectivo(p.forma)?'':(p.cuenta||''),e.entra?p.valor:'',e.entra?'':p.valor]);});
  const text='\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');
  try{await S.dl.save({filename:'pagos-'+nowP().fecha+'.csv',data:text});msg('cMsg','Archivo descargado. Ábrelo con Excel.','ok');}
  catch(e){msg('cMsg',e&&e.code==='declined'?'Descarga cancelada.':'No se pudo descargar el archivo.','err');}
}

function invVisible(){
  const q=$('#iBuscar').value.trim().toLowerCase();
  let its=invItems();
  if(S.invF==='stock')its=its.filter(i=>i.ex>0);else if(S.invF==='neg')its=its.filter(i=>i.ex<0);
  if(q)its=its.filter(i=>(i.codigo+' '+i.detalle).toLowerCase().indexOf(q)>=0);
  return its.sort((a,b)=>String(a.codigo||a.detalle).localeCompare(String(b.codigo||b.detalle),'es'));
}
function renderInv(){
  const all=invItems(),en=all.filter(i=>i.ex>0),neg=all.filter(i=>i.ex<0);
  const pz=en.reduce((a,i)=>a+i.ex,0),g=r2(en.reduce((a,i)=>a+Math.max(0,i.gEx),0));
  const gN=r2(en.filter(i=>i.oro==='Nacional').reduce((a,i)=>a+Math.max(0,i.gEx),0)),gI=r2(en.filter(i=>i.oro==='Italiano').reduce((a,i)=>a+Math.max(0,i.gEx),0));
  $('#iKpis').innerHTML=
    '<div class="kpi"><small>Piezas en inventario</small><b>'+nf0.format(pz)+'</b><small>'+en.length+' referencia'+(en.length===1?'':'s')+'</small></div>'+
    '<div class="kpi"><small>Gramos en inventario</small><b>'+fG(g)+' g</b></div>'+
    '<div class="kpi"><small>Oro nacional</small><b>'+fG(gN)+' g</b></div>'+
    '<div class="kpi"><small>Oro italiano</small><b>'+fG(gI)+' g</b></div>';
  $$('#iFiltro button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.f===S.invF)));
  const its=invVisible();
  let h='<thead><tr><th>Código</th><th>Producto</th><th>Oro</th><th class="num">Entró</th><th class="num">Salió</th><th class="num">En inventario</th><th class="num">Gramos</th><th>Última entrada</th></tr></thead><tbody>';
  if(!its.length)h+='<tr><td colspan="8" class="empty">'+(S.docs.size?'No hay piezas con este filtro.':'Todavía no hay movimientos.')+'</td></tr>';
  its.forEach(i=>{
    h+='<tr class="click'+(S.invSel===i.key?' sel':'')+'" data-k="'+esc(i.key)+'"><td>'+esc(i.codigo||'—')+'</td><td>'+esc(i.detalle||'Sin detalle')+'</td><td>'+esc(i.oro||'—')+'</td><td class="num">'+nf0.format(i.in)+'</td><td class="num">'+nf0.format(i.out)+'</td><td class="num'+(i.ex<0?' late':'')+'"><b>'+nf0.format(i.ex)+'</b></td><td class="num'+(i.gEx<0?' late':'')+'">'+fG(i.gEx)+' g</td><td>'+(i.last?esc(showDate(i.last.f))+'<span class="sub">'+esc(i.last.src)+'</span>':'—')+'</td></tr>';
  });
  $('#iTabla').innerHTML=h+'</tbody>';
  $$('#iTabla tr[data-k]').forEach(tr=>tr.addEventListener('click',()=>{S.invSel=S.invSel===tr.dataset.k?null:tr.dataset.k;renderInv();}));
  $('#iNote').textContent='Entra: pasamanos recibidos, devoluciones de pasamanos entregados y compras de producto. Sale: ventas y pasamanos entregados. Material y chatarra no cuentan aquí. Las piezas se juntan por código; sin código, por producto y oro.'+(neg.length?' '+neg.length+' referencia'+(neg.length===1?'':'s')+' salió más de lo que entró (piezas que ya tenías antes de usar la app).':'');
  const sel=S.invSel&&all.find(i=>i.key===S.invSel);
  if(S.invSel&&!sel)S.invSel=null;
  let mv=invMovs().slice().reverse();
  if(sel)mv=mv.filter(e=>e.key===sel.key);
  $('#iMovTitle').textContent=sel?'Movimientos de '+(sel.codigo?sel.codigo+' · ':'')+(sel.detalle||'sin detalle'):'Movimientos';
  $('#iClear').hidden=!sel;
  let mh='<thead><tr><th>Fecha</th><th>Movimiento</th><th>Documento</th><th>Tercero</th><th>Código</th><th>Producto</th><th>Oro</th><th class="num">Cant.</th><th class="num">Gramos</th></tr></thead><tbody>';
  if(!mv.length)mh+='<tr><td colspan="9" class="empty">No hay movimientos.</td></tr>';
  mv.slice(0,300).forEach(e=>{
    mh+='<tr><td>'+esc(showDate(e.f||e.d.fecha))+'</td><td>'+(e.dir>0?'Entra':'Sale')+'<span class="sub">'+esc(e.src)+'</span></td><td>'+esc(TIPOS[e.d.tipo].pref+'-'+pad(e.d.numero))+'</td><td>'+esc((e.d.tercero&&e.d.tercero.nombre)||'—')+'</td><td>'+esc(e.l.codigo||'—')+'</td><td>'+esc(e.l.detalle||'')+'</td><td>'+esc(e.l.oro||'—')+'</td><td class="num">'+nf0.format(e.cant)+'</td><td class="num">'+fG(e.g)+' g</td></tr>';
  });
  $('#iMov').innerHTML=mh+'</tbody>';
}
async function csvInv(){
  if(!S.dl){msg('iMsg','Este navegador no permite descargar desde aquí.','err');return;}
  const rows=[['Código','Producto','Oro','Entró','Salió','En inventario','Gramos en inventario']];
  invVisible().forEach(i=>rows.push([i.codigo,i.detalle,i.oro,i.in,i.out,i.ex,String(i.gEx).replace('.',',')]));
  const text='\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');
  try{await S.dl.save({filename:'inventario-'+nowP().fecha+'.csv',data:text});msg('iMsg','Archivo descargado. Ábrelo con Excel.','ok');}
  catch(e){msg('iMsg',e&&e.code==='declined'?'Descarga cancelada.':'No se pudo descargar el archivo.','err');}
}

/* ---------- Configuración ---------- */
function fillConfig(){
  if(S.cfgDirty)return;
  const c=S.cfg||{},st=c.start||{};
  const set=(id,v)=>{const e=$('#'+id);if(document.activeElement!==e)e.value=v==null?'':v;};
  set('cfNombre',c.nombre);set('cfNit',c.nit);set('cfDir',c.dir);set('cfCiudad',c.ciudad);set('cfTel',c.tel);set('cfPie',c.pie);set('cfTop',c.top);set('cfFormas',(Array.isArray(c.formas)&&c.formas.length?c.formas:DEF_FORMAS).join('\n'));set('cfCuentas',(Array.isArray(c.cuentas)?c.cuentas:[]).join('\n'));{const g=c.gramos||{},gs=x=>Number(x)?String(x).replace('.',','):'';set('cfGNac',gs(g.nac));set('cfGIta',gs(g.ita));set('cfGMat',gs(g.mat));set('cfGCha',gs(g.cha));}set('cfVend',vendedoresList().join('\n'));set('cfServ',serviciosList().join('\n'));set('cfAncho',c.ancho);
  set('cfStartV',st.venta);set('cfStartC',st.compra);set('cfStartP',st.pasamano);
}
function vistaDoc(d){
  const T=TIPOS[d.tipo]||{label:String(d.tipo||''),pref:'?'},c=calc(d),t=d.tercero||{},pasa=d.tipo==='pasamano';
  const pagos=pagosDe(d).filter(p=>!p.pendiente),pagado=r2(pagos.reduce((a,p)=>a+p.valor,0)),entra=d.tipo==='venta'||(d.tipo==='pasamano'&&d.sentido!=='recibo');
  const total=pasa?valorPas(d):(Number(d.totalCOP)||c.total);
  const saldo=pasa?pendPas(d):Math.max(0,r2(total-pagado));
  const uniq=a=>Array.from(new Set(a.filter(Boolean)));
  const lineas=c.lineas.filter(l=>l.detalle||l.codigo||l.gramos).map(l=>({codigo:l.codigo,detalle:l.detalle,clase:l.clase,oro:l.oro,cant:l.cant,gramos:r2(l.gramos),precioUnidad:!pasa&&l.pm==='u'&&l.precio?l.precio:'',precioGramo:!pasa&&l.pm==='g'&&l.precio?l.precio:'',total:l.total}));
  const devs=[];
  devsDe(d).forEach(x=>{(x.lineas||[]).forEach((dl,k)=>{const l=(d.lineas||[])[dl.i]||{};devs.push({fecha:x.fecha||'',hora:x.hora||'',detalle:[l.codigo,l.detalle].filter(Boolean).join(' · '),piezas:Number(dl.cant)||0,gramos:Number(dl.gramos)||0,valor:k===0?(Number(x.valor)||0):''});});});
  return {id:d.id,etiqueta:T.pref+'-'+pad(d.numero),tipo:T.label,fecha:d.fecha||'',hora:d.hora||'',anulada:!!d.anulada,vendedor:d.vendedor||'',notas:d.notas||'',
    cliente:{nombre:t.nombre||'',doc:t.doc||'',tel:t.tel||'',ciudad:t.ciudad||''},
    gramos:{nac:r2(c.nac),ita:r2(c.ita),mat:r2(c.mat),cha:r2(c.cha),total:r2(c.gramos)},
    total:total,pagado:pagado,saldo:saldo,
    formas:uniq(pagos.map(p=>p.forma)).join(', '),cuentas:uniq(pagos.map(p=>isEfectivo(p.forma)?'':p.cuenta)).join(', '),
    pasamano:pasa?{sentido:d.sentido==='recibo'?'Recibido':'Entregado',valor:Number(d.valor)||0,devuelto:devValor(d),medio:d.medio||'',plazo:d.plazo||''}:null,
    lineas:lineas,
    pagos:pagos.map(p=>({fecha:p.fecha||d.fecha||'',hora:p.hora||d.hora||'',forma:p.forma,cuenta:p.cuenta,clave:cuentaKey(p),entra:entra,valor:p.valor})),
    devoluciones:devs};
}
function hh(iso){const t=new Date(iso);if(isNaN(t))return '';const z=n=>String(n).padStart(2,'0');return z(t.getDate())+'/'+z(t.getMonth()+1)+'/'+t.getFullYear()+' '+z(t.getHours())+':'+z(t.getMinutes());}
function vistaCierre(f,c){
  const e=c.esperado||{},v=c.contado||{},dd=c.dia||{},det=[];
  STK.forEach(s=>{const a=Number((e.gramos||{})[s[0]])||0,x=Number((v.gramos||{})[s[0]])||0;det.push({concepto:'Gramos · '+s[1],esperado:a,contado:x,diferencia:r2(x-a)});});
  const ec=new Map((e.cuentas||[]).map(x=>[x.k,Number(x.v)||0])),cc=new Map((v.cuentas||[]).map(x=>[x.k,Number(x.v)||0]));
  new Set([...ec.keys(),...cc.keys()]).forEach(k=>{const a=ec.get(k)||0,x=cc.get(k)||0;det.push({concepto:'Dinero · '+k,esperado:a,contado:x,diferencia:r2(x-a)});});
  return {id:f,fecha:c.fecha||f,cerradoEn:hh(c.cerradoEn),nota:c.nota||'',ventasN:(dd.ventas&&dd.ventas.n)||0,ventasCOP:(dd.ventas&&dd.ventas.cop)||0,comprasN:(dd.compras&&dd.compras.n)||0,comprasCOP:(dd.compras&&dd.compras.cop)||0,entro:dd.entra||0,salio:dd.sale||0,detalle:det};
}
/* Lo que la hoja de Google necesita para sus tablas legibles; lo pide el adaptador de la versión independiente al guardar. */
function vistaDe(path,data){
  if(path.indexOf('docs/')===0){const d=Object.assign({},data,{id:path.slice(5)});return d.tipo&&TIPOS[d.tipo]&&d.numero?vistaDoc(d):null;}
  if(path.indexOf('cierres/')===0)return vistaCierre(path.slice(8),data||{});
  if(path==='config/main'){const c=data||{};return {formas:c.formas||[],cuentas:c.cuentas||[],vendedores:c.vendedores||[],servicios:c.servicios||[]};}
  return null;
}
window.__facturero={vista:vistaDe};
function respaldoDatos(){
  return {app:'facturero-joyeria',version:1,exportadoEn:new Date().toISOString(),config:Object.assign({},S.cfg||{}),
    docs:Array.from(S.docs.values()).sort((x,y)=>String(x.id).localeCompare(String(y.id))),
    cierres:Array.from(S.cierres.values()).sort((x,y)=>String(x.fecha).localeCompare(String(y.fecha)))};
}
async function respaldoDescargar(){
  if(!S.dl){msg('rbMsg','Este navegador no permite descargar.','err');return;}
  if(!S.loaded){msg('rbMsg','Espera a que carguen los datos y vuelve a intentar.','err');return;}
  const r=respaldoDatos(),name='respaldo-facturero-'+nowP().fecha+'.json';
  try{await S.dl.save({filename:name,data:JSON.stringify(r,null,1)});msg('rbMsg','Respaldo descargado ('+name+'): '+r.docs.length+' facturas y '+r.cierres.length+' cierres.','ok');}
  catch(e){msg('rbMsg','No se pudo descargar el respaldo.','err');}
}
function leerRespaldo(text){
  text=String(text||'').replace(/^\ufeff/,'').trim();
  const out={docs:[],cierres:[],config:null};
  const okDoc=d=>d&&typeof d==='object'&&d.id&&TIPOS[d.tipo]&&Number(d.numero)>0;
  let obj=null;try{obj=JSON.parse(text);}catch(e){}
  if(obj&&typeof obj==='object'&&!Array.isArray(obj)&&(Array.isArray(obj.docs)||Array.isArray(obj.cierres)||obj.config)){
    (obj.docs||[]).forEach(d=>{if(okDoc(d))out.docs.push(d);});
    (obj.cierres||[]).forEach(c=>{if(c&&c.fecha)out.cierres.push(c);});
    if(obj.config&&typeof obj.config==='object')out.config=obj.config;
    return out;
  }
  text.split(/\r?\n/).forEach(line=>{
    line=line.trim();if(!line)return;let r;try{r=JSON.parse(line);}catch(e){return;}
    const p=String(r&&r.path||''),dt=r&&r.data;if(!dt||typeof dt!=='object')return;
    if(p.indexOf('docs/')===0){const d=Object.assign({},dt,{id:dt.id||p.slice(5)});if(okDoc(d))out.docs.push(d);}
    else if(p.indexOf('cierres/')===0){if(dt.fecha)out.cierres.push(dt);}
    else if(p==='config/main')out.config=dt;
  });
  return out;
}
function respaldoElegido(){
  const f=$('#rbFile').files&&$('#rbFile').files[0],ok=$('#btnRestOk');S.rest=null;ok.hidden=true;msg('rbMsg','');
  if(!f)return;
  const fr=new FileReader();
  fr.onerror=()=>msg('rbMsg','No se pudo leer el archivo.','err');
  fr.onload=()=>{
    const r=leerRespaldo(fr.result),usaCfg=$('#rbCfg').checked&&!!r.config;
    if(!r.docs.length&&!r.cierres.length&&!(r.config&&$('#rbCfg').checked)){msg('rbMsg',r.config?'Ese archivo solo trae configuración: marca "También restaurar la configuración".':'No encontré facturas, cierres ni configuración en ese archivo.','err');return;}
    r.usaCfg=usaCfg;S.rest=r;
    const ya=r.docs.filter(d=>S.docs.has(d.id)).length+r.cierres.filter(c=>S.cierres.has(c.fecha)).length;
    msg('rbMsg','Se restaurarán '+r.docs.length+' facturas y '+r.cierres.length+' cierres'+(usaCfg?' y la configuración':'')+'.'+(ya?' '+ya+' ya existen y se reemplazan por los del archivo.':'')+' Pulsa "Confirmar restauración" para seguir.','');
    ok.hidden=false;
  };
  fr.readAsText(f);
}
async function respaldoRestaurar(){
  const r=S.rest;if(!r||!S.db||S.restBusy)return;
  S.restBusy=true;$('#btnRestOk').disabled=true;
  try{
    let n=0;const tot=r.docs.length+r.cierres.length+(r.usaCfg?1:0);
    if(typeof S.db.setMany==='function'){
      const items=r.docs.map(d=>({path:'docs/'+d.id,data:d})).concat(r.cierres.map(c=>({path:'cierres/'+c.fecha,data:c})));
      if(r.usaCfg)items.push({path:'config/main',data:r.config});
      for(let i=0;i<items.length;i+=20){await S.db.setMany(items.slice(i,i+20));n=Math.min(items.length,i+20);msg('rbMsg','Restaurando… '+n+' de '+tot);}
      if(r.usaCfg)S.cfgDirty=false;
    }else{
    for(const d of r.docs){await S.db.doc('docs/'+d.id).set(d);n++;if(n%10===0)msg('rbMsg','Restaurando… '+n+' de '+tot);}
    for(const c of r.cierres){await S.db.doc('cierres/'+c.fecha).set(c);n++;}
    if(r.usaCfg){await S.db.doc('config/main').set(r.config);S.cfgDirty=false;n++;}
    }
    msg('rbMsg','Restauración lista: '+r.docs.length+' facturas, '+r.cierres.length+' cierres'+(r.usaCfg?' y la configuración':'')+'.','ok');
    S.rest=null;$('#btnRestOk').hidden=true;$('#rbFile').value='';
  }catch(e){msg('rbMsg','La restauración se interrumpió ('+n+' de '+(r.docs.length+r.cierres.length+(r.usaCfg?1:0))+'). Revisa la conexión y repite: volver a restaurar el mismo archivo es seguro.','err');}
  finally{S.restBusy=false;$('#btnRestOk').disabled=false;}
}
async function guardarCfg(){
  if(!S.db){msg('cfMsg','No hay conexión con el almacenamiento.','err');return;}
  const v=id=>$('#'+id).value.trim(),n=id=>{const x=parseInt(v(id),10);return x>0?x:0;};
  const gr={nac:r2(num(v('cfGNac'))),ita:r2(num(v('cfGIta'))),mat:r2(num(v('cfGMat'))),cha:r2(num(v('cfGCha')))};
  if(Object.keys(gr).some(k=>gr[k]<0)){msg('cfMsg','Los gramos iniciales no pueden ser negativos.','err');return;}
  const cfg={nombre:v('cfNombre'),nit:v('cfNit'),dir:v('cfDir'),ciudad:v('cfCiudad'),tel:v('cfTel'),pie:v('cfPie'),top:v('cfTop'),formas:lines($('#cfFormas').value),cuentas:lines($('#cfCuentas').value),vendedores:lines($('#cfVend').value),servicios:lines($('#cfServ').value),gramos:gr,ancho:n('cfAncho')||72,start:{venta:n('cfStartV')||1,compra:n('cfStartC')||1,pasamano:n('cfStartP')||1},saldos:Array.isArray(S.cfg&&S.cfg.saldos)?S.cfg.saldos:[]};
  try{await S.db.doc('config/main').set(cfg);S.cfg=cfg;S.cfgDirty=false;msg('cfMsg','Configuración guardada.','ok');fillVend();fillDatalists();renderNext();refreshPreview();banner('');checkBanner();}
  catch(e){msg('cfMsg','No se pudo guardar. Intenta de nuevo.','err');}
}
function checkBanner(){if(!S.db)return;banner(S.loaded&&!(S.cfg&&S.cfg.nombre)?'Falta el nombre de tu joyería para el ticket. Escríbelo en Configuración.':'');}
function tkStyle(){let s=document.getElementById('tkStyle');if(!s){s=document.createElement('style');s.id='tkStyle';document.head.append(s);}const w=S.cfg&&S.cfg.ancho;s.textContent=ticketCss(w);}

/* ---------- Vistas ---------- */
function lastVend(){let b=null;S.docs.forEach(d=>{if(d.vendedor&&(!b||String(d.createdAt)>String(b.createdAt)))b=d;});return b?b.vendedor:'';}
function renderAll(){tkStyle();S.pagoEd.refresh();S.hEd.refresh();fillVend();if(!S.vendTouched&&!$('#tVend').value){const v=lastVend();if(v)$('#tVend').value=v;}renderNext();fillDatalists();if(S.view==='hist')renderHist();if(S.view==='conta')renderConta();if(S.view==='inv')renderInv();if(S.view==='serv')renderServ();refreshPreview();checkBanner();lockUi();}
function setView(v){
  S.view=v;$$('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+v));
  $$('.tabs button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.view===v)));
  if(v==='hist')renderHist();if(v==='conta')renderConta();if(v==='inv')renderInv();if(v==='serv')renderServ();if(v==='conf')fillConfig();
}
function updateDt(){const p=nowP();$('#dtShow').textContent=showDate(p.fecha)+' '+p.hora;}

function bind(){
  $$('.tabs button').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  $$('#tipoSeg button').forEach(b=>b.addEventListener('click',()=>setTipo(b.dataset.tipo)));
  $$('#sentidoSeg button').forEach(b=>b.addEventListener('click',()=>{S.sentido=b.dataset.sentido;$$('#sentidoSeg button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));onChange();}));
  $$('#pagoSeg button').forEach(b=>b.addEventListener('click',()=>setPagado(b.dataset.pago)));
  ['pValor','pMedio','pPlazo'].forEach(id=>{$('#'+id).addEventListener('input',onChange);$('#'+id).addEventListener('change',onChange);});
  $('#btnAbono').addEventListener('click',addAbono);
  $('#btnDev').addEventListener('click',addDev);$('#btnDevTodo').addEventListener('click',devTodo);
  $('#btnAbSaldo').addEventListener('click',()=>{const d=S.sel&&S.docs.get(S.sel);if(d)$('#abValor').value=String(pendPas(d)||'');});
  $('#abForma').addEventListener('change',abCuentaVis);
  $$('#gmodoSeg button').forEach(b=>b.addEventListener('click',()=>{S.gmodo=b.dataset.g;$$('#gmodoSeg button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));msg('lnMsg','');buildLines();refreshPreview();}));
  $$('#modoSeg button').forEach(b=>b.addEventListener('click',()=>{S.modo=b.dataset.modo;S.lines.forEach(l=>{l.precio='';l.precioG='';l.total='';});$$('#modoSeg button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));buildLines();refreshPreview();}));
  $('#btnAdd').addEventListener('click',()=>{const k=primeraSinGramos();if(k>=0){msg('lnMsg','Línea '+(k+1)+': escribe los gramos antes de agregar otra línea. Son obligatorios.','err');marcar(k,'gramos');return;}msg('lnMsg','');S.lines.push(newLine(S.lines[S.lines.length-1]));buildLines();refreshPreview();const ins=$$('#lines .ln');const last=ins[ins.length-1];if(last)$('input',last).focus();});
  ['tNombre','tDoc','tTel','tDir','tCiudad','tVend','fNotas','fFecha','fHora'].forEach(id=>{$('#'+id).addEventListener('input',refreshPreview);$('#'+id).addEventListener('change',refreshPreview);});
  $('#tNombre').addEventListener('change',terceroAuto);
  $('#tVend').addEventListener('input',()=>{S.vendTouched=true;$('#tVend').classList.remove('bad');});
  $('#btnHEdit').addEventListener('click',guardarEdit);
  $('#btnCierre').addEventListener('click',cerrarDia);$('#btnReabrir').addEventListener('click',reabrirCierre);
  $('#clFecha').addEventListener('change',()=>{$('#clFecha').dataset.t='1';S.clSig='';renderCierre();});
  $('#clFecha').addEventListener('input',()=>{$('#clFecha').dataset.t='1';});
  $('#fFecha').addEventListener('change',lockUi);$('#fFecha').addEventListener('input',lockUi);
  $('#btnFecha').addEventListener('click',()=>{const p=nowP();$('#fFecha').value=p.fecha;$('#fHora').value=p.hora;S.fechaEdit=true;$('#dtAuto').style.display='none';$('#dtEdit').style.display='flex';refreshPreview();lockUi();});
  $('#btnFechaAuto').addEventListener('click',()=>{S.fechaEdit=false;$('#dtAuto').style.display='';$('#dtEdit').style.display='none';refreshPreview();lockUi();});
  $('#btnSavePrint').addEventListener('click',()=>guardar(true));
  $('#btnSave').addEventListener('click',()=>guardar(false));
  $('#btnClear').addEventListener('click',()=>limpiar(false));
  $('#hTipo').addEventListener('change',renderHist);$('#hVendF').addEventListener('change',renderHist);$('#hBuscar').addEventListener('input',renderHist);
  $('#btnRe').addEventListener('click',()=>{const d=S.sel&&S.docs.get(S.sel);if(d)descargar(d,'hMsg');});
  $('#btnAnular').addEventListener('click',anular);
  $$('#perSeg button').forEach(b=>b.addEventListener('click',()=>{S.per=b.dataset.per;$$('#perSeg button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderConta();}));
  $('#cDesde').addEventListener('change',renderConta);$('#cHasta').addEventListener('change',renderConta);
  $('#btnCsv').addEventListener('click',csv);$('#btnCsvP').addEventListener('click',csvPagos);
  $$('#iFiltro button').forEach(b=>b.addEventListener('click',()=>{S.invF=b.dataset.f;renderInv();}));
  $('#svPer').addEventListener('change',renderServ);$('#svServ').addEventListener('change',renderServ);$('#svVend').addEventListener('change',renderServ);$('#btnCsvS').addEventListener('click',csvServ);
  $('#iBuscar').addEventListener('input',renderInv);$('#btnCsvI').addEventListener('click',csvInv);$('#iClear').addEventListener('click',()=>{S.invSel=null;renderInv();});
  $$('#v-conf input,#v-conf textarea').forEach(i=>i.addEventListener('input',()=>{S.cfgDirty=true;}));
  $('#btnCfg').addEventListener('click',guardarCfg);
  $('#btnRespD').addEventListener('click',respaldoDescargar);
  $('#rbFile').addEventListener('change',respaldoElegido);$('#rbCfg').addEventListener('change',respaldoElegido);
  $('#btnRestOk').addEventListener('click',respaldoRestaurar);
  $('#cSaldos').addEventListener('change',e=>{if(e.target&&e.target.matches&&e.target.matches('input[data-k]'))guardarSaldos();});
}
async function cap(name){try{if(typeof claude==='undefined'||!claude.use)return null;return await claude.use(name);}catch(e){return null;}}
function conectar(db){
  S.db=db;
  if(!db){status('Sin conexión al almacenamiento','bad');banner('No se puede guardar desde esta vista. Abre la página con tu sesión de Claude.');return;}
  status('Cargando datos…');
  const tm=setTimeout(()=>{if(!S.loaded)status('Sin respuesta todavía. Revisa tu conexión.','bad');},10000);
  db.collection('docs').onSnapshot(snap=>{
    const m=new Map();snap.docs.forEach(d=>{const x=d.data();if(x&&x.tipo&&TIPOS[x.tipo]&&x.numero)m.set(d.id,Object.assign({},x,{id:d.id}));});S.docs=m;
    if(!snap.metadata.fromCache){S.loaded=true;clearTimeout(tm);status('Guardado en la nube','ok');}
    renderAll();
  },e=>{status('No se pudieron leer los datos','bad');});
  db.collection('cierres').onSnapshot(snap=>{const m=new Map();snap.docs.forEach(d=>{const x=d.data();if(x&&x.fecha)m.set(x.fecha,x);});S.cierres=m;S.clSig='';renderAll();},e=>{});
  db.doc('config/main').onSnapshot(s=>{S.cfg=s.exists?Object.assign({},s.data()):{};fillConfig();renderAll();},e=>{});
}
function init(){
  S.pagoEd=PagoEditor($('#pagoRows'),$('#pagoStat'),$('#btnAddPago'),()=>refreshPreview());
  S.hEd=PagoEditor($('#hPagoRows'),$('#hPagoStat'),$('#hAddPago'),()=>{});
  bind();S.lines=[newLine()];updateDt();setInterval(()=>{updateDt();if(!S.fechaEdit)refreshPreview();},20000);
  setTipo('venta');setView('nueva');
  cap('downloads').then(d=>{S.dl=d;});
  cap('db').then(conectar);
}
init();
})();
