/* =========================================================================
   CIVIZO · Página de campaña (promo.html?c=liga&m=canal)
   Muestra la campaña publicada desde la plataforma y envía la solicitud con
   la campaña y el canal, para medir resultados en Plataforma → Campañas.
   ========================================================================= */
(function () {
  'use strict';
  const N = window.Nube, D = window.Datos;
  const NUBE = !!(N && N.HAY_NUBE);
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const params = new URLSearchParams(location.search);
  const slug = String(params.get('c') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
  const canal = String(params.get('m') || 'directo').toLowerCase().replace(/[^a-z]/g, '').slice(0, 20) || 'directo';
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fecha = iso => { if (!iso) return ''; const d = new Date(iso + 'T12:00:00'); return d.getDate() + ' de ' + MESES[d.getMonth()]; };
  const hoy = (() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); })();
  const dinero = n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(Number(n) || 0);
  const OBJ = { eventos: 'Eventos', servicio: 'Servicio', mobiliario: 'Renta de mobiliario', salon: 'Renta de salón' };
  $('anio').textContent = new Date().getFullYear();
  let campana = null;

  function sinCampana(msj) {
    $('pTitulo').textContent = msj || 'Esta promoción no está disponible';
    $('pDesc').innerHTML = 'Conoce todos nuestros servicios en <a href="index.html">nuestro sitio</a> o déjanos tus datos y te contactamos.';
  }
  function mostrar(c, sitio) {
    campana = c;
    document.title = c.titulo + ' · CIVIZO';
    $('pCeja').textContent = OBJ[c.objetivo] || 'Promoción';
    $('pTitulo').textContent = c.titulo;
    $('pDesc').textContent = c.descripcion || '';
    if (Number(c.precioDesde) > 0) { $('pPrecio').innerHTML = '<small>Desde</small><b>' + dinero(c.precioDesde) + '</b><small>' + esc(c.unidadPrecio || '') + '</small>'; $('pPrecio').hidden = false; }
    const terminada = c.hasta && c.hasta < hoy, futura = c.desde && c.desde > hoy;
    if (c.hasta || terminada || futura) { $('pVigencia').textContent = terminada ? 'Esta promoción terminó el ' + fecha(c.hasta) + '. Escríbenos y te ofrecemos lo vigente.' : futura ? 'Inicia el ' + fecha(c.desde) : 'Válido hasta el ' + fecha(c.hasta); $('pVigencia').hidden = false; $('pVigencia').classList.toggle('terminada', !!terminada); }
    if (c.imagen) $('pMedia').innerHTML = '<img src="' + c.imagen + '" alt="' + esc(c.titulo) + '">';
    if (Array.isArray(c.incluye) && c.incluye.length) { $('pIncluye').innerHTML = c.incluye.map(t => '<li><svg><use href="#i-check"/></svg>' + esc(t) + '</li>').join(''); $('pIncluyeSec').hidden = false; }
    const wa = String((sitio && sitio.whatsapp) || '').replace(/\D/g, '');
    if (wa) {
      const url = 'https://wa.me/' + (wa.length === 10 ? '52' + wa : wa) + '?text=' + encodeURIComponent('Hola CIVIZO, me interesa la promoción: ' + c.titulo);
      $('pWhats').href = url; $('pWhats').hidden = false; $('whatsFlotante').href = url; $('whatsFlotante').hidden = false;
    }
  }
  async function cargar() {
    if (!slug) return sinCampana();
    try {
      if (NUBE) {
        const [c, s] = await Promise.all([N.leerCampanaPublica(slug).catch(() => null), N.leerSitio().catch(() => ({}))]);
        if (c) mostrar(c, s.contenido); else sinCampana();
      } else {
        const l = JSON.parse(localStorage.getItem('civizo.campanas.v1') || '{}'), s = JSON.parse(localStorage.getItem('civizo.sitio.v1') || 'null');
        if (l[slug]) mostrar(l[slug], s && s.contenido); else sinCampana();
      }
    } catch (e) { sinCampana(); }
  }
  cargar();

  const form = $('formSolicitud');
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const v = n => String((form.elements[n] && form.elements[n].value) || '').trim();
    const error = t => { $('formError').textContent = t; };
    if (v('sitio_web')) { form.hidden = true; $('gracias').hidden = false; return; }
    if (v('nombre').length < 2) return error('Escribe tu nombre.'), form.elements.nombre.focus();
    if (v('telefono').replace(/\D/g, '').length < 8) return error('Escribe un teléfono de al menos 8 dígitos.'), form.elements.telefono.focus();
    if (v('correo') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('correo'))) return error('Revisa el correo.'), form.elements.correo.focus();
    error('');
    const ahora = new Date().toISOString();
    const sol = {
      nombre: v('nombre').slice(0, 120), empresa: '', telefono: v('telefono').slice(0, 40), correo: v('correo').slice(0, 160),
      servicio: (campana ? OBJ[campana.objetivo] || 'Promoción' : 'Promoción').slice(0, 60), fecha: v('fecha').slice(0, 10),
      personas: Math.max(0, Math.min(100000, parseInt(v('personas'), 10) || 0)), mensaje: v('mensaje').slice(0, 2000),
      estatus: 'nueva', creado: ahora, actualizado: ahora, origen: ('Campaña: ' + (campana ? campana.titulo : slug || 'sin campaña')).slice(0, 80),
      campana: slug.slice(0, 80), canal
    };
    const btn = $('btnEnviar'); btn.disabled = true; btn.firstChild.textContent = 'Enviando… ';
    try {
      if (NUBE) await N.enviarSolicitud(sol);
      else { const c = D.cargar(); c.datos.solicitudes.push(Object.assign({ id: 'sol-' + D.uid() }, sol)); if (!D.guardar(c.datos)) throw new Error('local'); }
      form.hidden = true; $('gracias').hidden = false; $('gracias').scrollIntoView({ block: 'center' });
    } catch (e) {
      error('No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.');
      btn.disabled = false; btn.firstChild.textContent = 'Enviar solicitud ';
    }
  });
})();
