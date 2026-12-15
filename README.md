# Facturero de joyería (con Google Sheets)

Aplicación para hacer facturas de **venta, compra y pasamano** (ticket de 80 mm), llevar los gramos nacional/italiano,
el dinero por efectivo y cuenta, el inventario y el cierre del día.
**Todo se guarda en tu hoja de Google**: tú ves las facturas y la contabilidad directamente en Sheets.

```
 tu navegador (GitHub Pages)  ⇄  script de Google (Apps Script)  ⇄  tu hoja de Google Sheets
```

No hay servidor ni mensualidad: la hoja es la base de datos y el script de Google es el puente.

---

## Instalación (una sola vez, ~15 minutos)

### 1. Crea la hoja
Entra a <https://sheets.google.com> → **En blanco** → ponle de nombre, por ejemplo, `Facturero ALFA`.

### 2. Pega el script
1. En la hoja: **Extensiones → Apps Script**.
2. Borra lo que aparezca, abre el archivo `google-apps-script/Code.gs` de esta carpeta, copia **todo** y pégalo.
3. En la línea `const CLAVE = 'CAMBIA-ESTA-CLAVE';` escribe una clave larga que inventes (por ejemplo 4 palabras sin relación). Guárdala: la vas a necesitar en cada equipo.
4. Pulsa el disquete (**Guardar**).

### 3. Publícalo como aplicación web
1. Arriba a la derecha: **Implementar → Nueva implementación**.
2. En el engranaje elige **Aplicación web**.
3. **Ejecutar como: Yo** · **Quién tiene acceso: Cualquier persona**.
4. **Implementar**. Google pedirá permisos: **Autorizar acceso** → elige tu cuenta → *Configuración avanzada* → *Ir a … (no seguro)* → **Permitir**.
   (Sale esa advertencia porque el script es tuyo y Google no lo ha revisado; es normal.)
5. Copia la **URL de la aplicación web** (termina en `/exec`).

> Cuando algún día cambies el código del script: **Implementar → Administrar implementaciones → ✏️ → Versión: Nueva versión → Implementar**. La URL no cambia.

### 4. Sube la app a GitHub y actívala
1. Crea un repositorio en GitHub (puede llamarse `facturero`) y sube **estos archivos**: `index.html`, `app.js`, `boot.js`, `.nojekyll`, `.gitignore`, `README.md` y la carpeta `google-apps-script`.
2. En el repositorio: **Settings → Pages → Branch: main / (root) → Save**.
3. En un minuto GitHub te da la dirección de tu app: `https://TU-USUARIO.github.io/facturero/`.

> ⚠️ **Nunca subas a GitHub** la URL del script, la clave ni copias de seguridad. No hace falta: la app te las pide al abrirla y las guarda solo en ese navegador. (El `.gitignore` ya bloquea los respaldos.)

### 5. Conecta la app
Abre la dirección de tu app, pega la **URL `/exec`** y la **clave** → **Conectar**.
La primera vez el script crea las hojas (tarda unos 10 segundos). Después entra directo.

### 6. Configura y empieza
En la pestaña **Configuración** escribe el nombre de la joyería, formas de pago, cuentas, vendedores, gramos iniciales, etc.
Si tenías datos en la versión anterior (la de Claude), mira la sección *Pasar datos* abajo.

---

## Qué verás en tu hoja de Google

| Hoja | Para qué sirve |
|---|---|
| **Contabilidad** | Resumen con fórmulas: dinero que entró/salió (efectivo y cuentas), gramos vendidos/comprados, material, chatarra, pasamanos pendientes, por vendedor y por día. Cambia las fechas **Desde/Hasta** (celdas B3 y B4) para ver otro período. |
| **Facturas** | Una fila por factura (cliente, vendedor, gramos, total, pagado, saldo, estado). |
| **Lineas** | Cada producto de cada factura. |
| **Pagos** | Cada pago o abono, con su forma de pago y si **entra** o **sale** dinero. |
| **Devoluciones** | Devoluciones de pasamanos. |
| **Cierres** y **CierresDetalle** | Cierres de día: lo esperado, lo contado y la diferencia. |
| **Listas** | Formas de pago, cuentas y vendedores (las usa Contabilidad). |
| **_Datos** (oculta) | La base de datos real. No la toques. |

⚠️ **No escribas ni borres filas en Facturas, Lineas, Pagos, Devoluciones, Cierres ni Listas**: la app las reescribe sola. Para ver otras cosas, crea una hoja nueva tuya y usa fórmulas que lean de ellas.
Si algo se ve raro: en la hoja, menú **Facturero → Reconstruir todas las hojas** (no pierde nada: las vuelve a armar desde `_Datos`) o, desde la app, **Configuración → Reconstruir hojas**.

---

## Uso diario y varios equipos
- Guardar una factura tarda 1–3 segundos (se escribe en Google). **Necesita internet para guardar.** Sin internet puedes consultar lo que ya cargó, pero no crear ni cambiar facturas.
- La app revisa cada 20 segundos si otro equipo guardó algo (solo mientras la ventana está abierta y visible).
- Dos equipos pueden facturar a la vez: el número consecutivo nunca se repite.
- Si sale el aviso *«No se pudo confirmar que la factura se guardó»*, revisa el **Historial** antes de repetirla: puede que sí se haya guardado.
- **Otro equipo (celular, otro computador):** en **Configuración → Copiar enlace de conexión**, envíaselo a ese equipo y ábrelo. Ese enlace da acceso total a tus datos: envíalo solo a tus propios equipos.
- **Desconectar este equipo** (Configuración) borra la clave y la copia local de ese navegador; tus datos siguen en la hoja.

## Pasar datos de la versión de Claude
1. En la versión de Claude: **Configuración → Respaldo → Descargar respaldo**.
2. En esta versión: **Configuración → Restaurar desde un respaldo** → elige el archivo → marca la casilla de la configuración si quieres traer también tus ajustes → **Confirmar restauración**.
Acepta los respaldos `.json` y los `.jsonl` antiguos. Volver a restaurar el mismo archivo es seguro.

## Copias de seguridad
Tu hoja ya es una copia en la nube de Google (con historial: **Archivo → Historial de versiones**). Aun así, descarga un respaldo desde **Configuración** cada semana y guárdalo fuera de GitHub.

## Límites que conviene saber
- El ticket **no es una factura electrónica válida ante la DIAN**.
- Una celda de Google Sheets admite 50.000 caracteres; una factura normal usa menos de 5.000.
- Si Google llegara a limitar las consultas de tu cuenta, en `boot.js` puedes subir `POLL_MS` (20000 = 20 s) a 60000.
- La primera impresión: revisa el tamaño de página (80 mm, márgenes en ninguno, escala 100 %).

## Cambiar la clave
Edita `CLAVE` en el script, guarda, publica una **nueva versión** de la implementación y vuelve a conectar cada equipo con la clave nueva.
