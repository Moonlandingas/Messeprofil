/* Handlekurv og priser for messeprofil.no
   - Leser window.PRISER (priser.js, generert fra Christians prisliste).
   - Produktside: variantvalg, pris eks./inkl. mva og «Legg i handlekurv» for varer som kan kjøpes direkte.
   - Alle sider som laster fila: handlekurv-knapp i toppmenyen og «fra»-pris på produktkort.
   - /handlekurv/: handlekurv og bestilling mot faktura (ordren sendes til Messeprofil via Zapier).
   Kurven ligger i nettleseren (localStorage). Uten localStorage virker siden som før, uten kurv. */
(function () {
  'use strict';
  var PR = window.PRISER || { v: {}, mva: 0.25 };
  var MVA = typeof PR.mva === 'number' ? PR.mva : 0.25;
  var KEY = 'mp_kurv_v1';
  var ORDRE_URL = 'https://hooks.zapier.com/hooks/catch/12070733/h5fqTKBn3eCFeOk0/';
  var skript = document.currentScript || document.querySelector('script[src*="handlekurv.js"]');
  var ROT = skript ? skript.src.replace(/handlekurv\.js.*$/, '') : '/';

  /* ---------- hjelpere ---------- */
  function kr(n) { return 'kr ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function les() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function lagre(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { return false; } oppdaterTeller(); return true; }
  function antallIKurv() { return les().reduce(function (s, x) { return s + (parseInt(x.antall, 10) || 0); }, 0); }
  function spor(ev, data) { try { window.dataLayer = window.dataLayer || []; var o = { event: ev }; for (var k in data) o[k] = data[k]; window.dataLayer.push(o); } catch (e) { } }
  function finnVare(sku) {
    for (var wp in PR.v) { var l = PR.v[wp]; for (var i = 0; i < l.length; i++) if (l[i].s === sku) return { wp: wp, v: l[i] }; }
    return null;
  }

  /* ---------- stil (én gang) ---------- */
  var css = '' +
    '.mp-kurv{position:relative;display:inline-grid;place-items:center;width:46px;height:46px;border-radius:50%;border:1.5px solid var(--grey-200,#EBDCDF);background:#fff;color:var(--ink,#16161A);flex:none}' +
    '.mp-kurv:hover{border-color:var(--ink,#16161A)}.mp-kurv svg{width:20px;height:20px}' +
    '.mp-kurv b{position:absolute;top:-4px;right:-4px;min-width:19px;height:19px;border-radius:999px;background:var(--red,#D51D29);color:#fff;font:600 11px/19px var(--font-body,sans-serif);text-align:center;padding:0 5px}' +
    '.mp-kurv b[hidden]{display:none}' +
    '.mp-var{display:flex;flex-direction:column;gap:8px;margin-bottom:22px}' +
    '.mp-var h4{font:700 11.5px var(--font-head,sans-serif);letter-spacing:.08em;text-transform:uppercase;color:var(--grey-500,#75676B);margin:8px 0 0}' +
    '.mp-v{display:flex;justify-content:space-between;align-items:center;gap:14px;width:100%;text-align:left;background:#fff;border:1.5px solid var(--grey-200,#EBDCDF);border-radius:12px;padding:11px 14px;font:500 14.5px var(--font-body,sans-serif);color:var(--ink,#16161A);cursor:pointer}' +
    '.mp-v:hover{border-color:var(--ink,#16161A)}.mp-v[aria-checked="true"]{border-color:var(--red,#D51D29);background:var(--red-soft,#F9E2E4)}' +
    '.mp-v span:last-child{font-weight:700;white-space:nowrap}' +
    '.mp-note{font-size:13.5px;color:var(--grey-500,#75676B);margin:-10px 0 18px}.mp-note a{color:var(--red,#D51D29);font-weight:600;text-decoration:underline}' +
    '.mp-ok{margin:12px 0 0;padding:11px 14px;border-radius:12px;background:#EAF6EE;color:#14532D;font-size:14.5px}.mp-ok a{font-weight:700;text-decoration:underline}' +
    '#mpLeggI[hidden],.mp-ok[hidden],.mp-note[hidden]{display:none}' +
    '.mp-buy{flex-wrap:wrap}.mp-buy .btn{flex:1 1 190px}' +
    '.mp-fra{font:600 13.5px var(--font-body,sans-serif);color:var(--ink,#16161A)}.mp-fra small{font-weight:400;color:var(--grey-500,#75676B);font-size:12px}' +
    '.mp-side{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:40px;align-items:start}' +
    '@media(max-width:900px){.mp-side{grid-template-columns:1fr;gap:28px}}' +
    '.mp-boks{background:#fff;border:1px solid var(--grey-200,#EBDCDF);border-radius:18px;padding:24px}' +
    '.mp-linje{display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:14px;padding:16px 0;border-bottom:1px solid var(--grey-200,#EBDCDF);align-items:start}' +
    '.mp-linje:first-child{padding-top:0}.mp-linje img{width:72px;height:72px;object-fit:contain;border-radius:10px;border:1px solid var(--grey-200,#EBDCDF);background:#fff}' +
    '.mp-linje h3{font:700 15.5px var(--font-head,sans-serif);line-height:1.3;margin:0}.mp-linje p{font-size:13.5px;color:var(--grey-500,#75676B);margin:2px 0 8px}' +
    '.mp-linje .sum{font-weight:700;white-space:nowrap;text-align:right}.mp-linje .sum small{display:block;font-weight:400;font-size:12px;color:var(--grey-500,#75676B)}' +
    '.mp-ant{display:inline-flex;align-items:center;border:1.5px solid var(--grey-200,#EBDCDF);border-radius:999px;overflow:hidden}' +
    '.mp-ant button{width:34px;height:34px;border:none;background:#fff;font-size:17px;cursor:pointer}.mp-ant input{width:40px;height:34px;border:none;text-align:center;font:600 14px var(--font-body,sans-serif);background:#fff}' +
    '.mp-fjern{margin-left:12px;background:none;border:none;color:var(--grey-500,#75676B);font-size:13px;text-decoration:underline;cursor:pointer}' +
    '.mp-sum{margin-top:16px;display:grid;gap:6px;font-size:15px}.mp-sum div{display:flex;justify-content:space-between}.mp-sum .tot{font:800 19px var(--font-head,sans-serif);padding-top:10px;border-top:1px solid var(--grey-200,#EBDCDF);margin-top:4px}' +
    '.mp-liten{font-size:13px;color:var(--grey-500,#75676B);margin-top:12px}' +
    '.mp-skjema{display:grid;grid-template-columns:1fr 1fr;gap:14px}.mp-skjema .hel{grid-column:1/-1}@media(max-width:560px){.mp-skjema{grid-template-columns:1fr}}' +
    '.mp-skjema label{display:block;font:600 13px var(--font-body,sans-serif);margin-bottom:5px}' +
    '.mp-skjema input,.mp-skjema textarea{width:100%;border:1.5px solid var(--grey-200,#EBDCDF);border-radius:12px;padding:11px 13px;font:500 15px var(--font-body,sans-serif);background:#fff;color:var(--ink,#16161A)}' +
    '.mp-skjema input:focus,.mp-skjema textarea:focus{outline:none;border-color:var(--red,#D51D29)}' +
    '.mp-skjema .feil{border-color:var(--red,#D51D29);background:#FFF5F5}' +
    '.mp-skjema label.mp-vilkar{display:flex;font-weight:500;margin:0}.mp-vilkar{display:flex;gap:10px;align-items:flex-start;font-size:14px}.mp-vilkar input{width:18px;height:18px;margin-top:3px;flex:none}.mp-vilkar a{text-decoration:underline}' +
    '.mp-feilmelding{padding:12px 14px;border-radius:12px;background:#FFF1F1;color:#8A1620;font-size:14.5px}' +
    '.mp-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}' +
    '.mp-tom{text-align:center;padding:36px 12px}.mp-tom p{color:var(--grey-500,#75676B);margin:8px 0 20px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------- handlekurv-knapp i toppmenyen ---------- */
  function oppdaterTeller() {
    var n = antallIKurv();
    document.querySelectorAll('.mp-kurv b').forEach(function (b) { b.textContent = n; b.hidden = !n; });
    document.querySelectorAll('.mp-kurv').forEach(function (a) { a.setAttribute('aria-label', 'Handlekurv, ' + n + (n === 1 ? ' vare' : ' varer')); });
  }
  function settInnKnapp() {
    var ha = document.querySelector('.header-actions');
    if (!ha || ha.querySelector('.mp-kurv')) return;
    var a = document.createElement('a');
    a.className = 'mp-kurv'; a.href = ROT + 'handlekurv/';
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 4h2.2l2.3 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.4"/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg><b hidden>0</b>';
    ha.insertBefore(a, ha.firstChild);
    oppdaterTeller();
  }

  /* ---------- «fra»-pris på produktkort ---------- */
  function fraPris(wp) {
    var l = PR.v[wp]; if (!l) return null;
    var k = l.filter(function (x) { return x.k === 'komplett'; });
    if (!k.length) return null;
    return Math.min.apply(null, k.map(function (x) { return x.p; }));
  }
  function merkKort() {
    document.querySelectorAll('a[href*="produkt.html?id="]').forEach(function (a) {
      var kort = a.closest('.pcard, .product-card, article');
      if (!kort || kort.getAttribute('data-mp-pris')) return;
      var m = a.getAttribute('href').match(/[?&]id=(\d+)/); if (!m) return;
      kort.setAttribute('data-mp-pris', '1');
      var p = fraPris(m[1]); if (p == null) return;
      var el = document.createElement('span'); el.className = 'mp-fra';
      el.innerHTML = 'Fra ' + kr(p) + ' <small>eks. mva</small>';
      var gammel = kort.querySelector('.product-price');
      if (gammel) { gammel.innerHTML = ''; gammel.appendChild(el); return; }
      var foer = kort.querySelector('.go') || null;
      var bd = kort.querySelector('.bd') || kort;
      bd.insertBefore(el, foer && foer.parentNode === bd ? foer : null);
    });
  }

  /* ---------- produktside ---------- */
  function produktside() {
    var req = document.getElementById('sendReq');
    var id = new URLSearchParams(location.search).get('id');
    var liste = id && PR.v[id];
    if (!req || !liste || !liste.length) return;
    var navn = window.__prodName || (document.querySelector('h1') || {}).textContent || '';
    var bareTrykk = liste.every(function (x) { return x.k === 'trykk'; });
    var kjopsrad = req.closest('.buy-row');
    var prisEl = document.getElementById('price');
    var valgt = null;

    // de generelle størrelses- og trykkvalgene erstattes av variantlisten (varianten sier alt)
    if (!bareTrykk) ['Velg størrelse', 'Velg trykk'].forEach(function (l) {
      var g = document.querySelector('.options[aria-label="' + l + '"]'); if (!g) return;
      g.style.display = 'none'; var lbl = g.previousElementSibling;
      if (lbl && lbl.classList.contains('option-label')) lbl.style.display = 'none';
    });

    var titler = { komplett: 'Komplett – ramme og trykk', ramme: 'Kun ramme – uten trykk', trykk: 'Kun trykk – til ramme du har fra før' };
    var typer = []; liste.forEach(function (x) { if (typer.indexOf(x.k) < 0) typer.push(x.k); });
    var html = '<div class="option-label">' + (bareTrykk ? 'Har du produktet fra før? Bestill nytt trykk' : 'Velg variant') + '</div><div class="mp-var" role="radiogroup" aria-label="Variant">';
    typer.forEach(function (t) {
      if (typer.length > 1) html += '<h4>' + titler[t] + '</h4>';
      liste.forEach(function (x) {
        if (x.k !== t) return;
        html += '<button type="button" class="mp-v" role="radio" aria-checked="false" data-sku="' + esc(x.s) + '"><span>' + esc(x.n) + '</span><span>' + kr(x.p) + '</span></button>';
      });
    });
    html += '</div><p class="mp-note" id="mpNote" hidden></p>';
    var boks = document.createElement('div'); boks.innerHTML = html;

    var leggI = document.createElement('button');
    leggI.type = 'button'; leggI.id = 'mpLeggI'; leggI.className = 'btn btn-red';
    leggI.innerHTML = 'Legg i handlekurv <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" width="18" height="18"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    var ok = document.createElement('p'); ok.className = 'mp-ok'; ok.hidden = true; ok.setAttribute('role', 'status');

    if (bareTrykk) {
      // hovedproduktet selges fortsatt på forespørsel; nytt trykk kan bestilles direkte under
      var alt = document.querySelector('.buy-alt') || kjopsrad;
      var seksjon = document.createElement('div'); seksjon.style.marginTop = '26px';
      seksjon.appendChild(boks); leggI.className = 'btn btn-outline'; leggI.hidden = true; seksjon.appendChild(leggI); seksjon.appendChild(ok);
      alt.parentNode.insertBefore(seksjon, alt.nextSibling);
    } else {
      var designLbl = null;
      document.querySelectorAll('.option-label').forEach(function (l) { if (/^Design/.test(l.textContent.trim())) designLbl = l; });
      var anker = designLbl && designLbl.style.display !== 'none' ? designLbl : kjopsrad;
      anker.parentNode.insertBefore(boks, anker);
      kjopsrad.classList.add('mp-buy');
      kjopsrad.insertBefore(leggI, req);
      req.className = 'btn btn-outline';
      kjopsrad.parentNode.insertBefore(ok, kjopsrad.nextSibling);
      var lead = document.querySelector('.p-lead');
      if (lead) lead.textContent = 'Bestill direkte mot faktura, eller send forespørsel hvis du vil ha hjelp med valg og design. Vi sender korrektur før noe trykkes.';
      var alt2 = document.querySelector('.buy-alt');
      if (alt2) alt2.innerHTML = 'Frakt kommer i tillegg. Du får ordrebekreftelse fra oss før produksjon – eller ring <a href="tel:+4791168911">+47 911 68 911</a>.';
    }

    function velg(sku) {
      valgt = null;
      liste.forEach(function (x) { if (x.s === sku) valgt = x; });
      boks.querySelectorAll('.mp-v').forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute('data-sku') === sku ? 'true' : 'false'); });
      var note = document.getElementById('mpNote');
      if (valgt && !bareTrykk && prisEl) {
        prisEl.textContent = kr(valgt.p);
        var s = prisEl.parentNode.querySelector('span');
        if (s) s.textContent = 'eks. mva · ' + kr(valgt.p * (1 + MVA)) + ' inkl. mva';
      }
      if (note) {
        note.hidden = !(valgt && valgt.k !== 'komplett' && !bareTrykk);
        if (valgt && valgt.k === 'trykk') note.innerHTML = 'Dette er bare trykket, uten ramme. Trenger du hele produktet? Velg «Komplett» eller <a href="' + esc(req.href) + '">send forespørsel</a>.';
        if (valgt && valgt.k === 'ramme') note.textContent = 'Dette er bare rammen, uten trykk.';
      }
      if (bareTrykk) leggI.hidden = !valgt;
      ok.hidden = true;
    }
    boks.addEventListener('click', function (e) { var b = e.target.closest('.mp-v'); if (b) velg(b.getAttribute('data-sku')); });
    if (!bareTrykk) velg(liste[0].s);

    leggI.addEventListener('click', function () {
      if (!valgt) return;
      var q = parseInt((document.getElementById('qtyInput') || {}).value, 10); if (!(q > 0)) q = 1; if (q > 99) q = 99;
      var d = document.querySelector('.options[aria-label="Velg design"] .opt.active');
      var design = d && d.closest('.options').style.display !== 'none' && valgt.k !== 'ramme' ? d.textContent.trim() : '';
      var bilde = (document.querySelector('.gallery-main img, #mainImg') || {}).src || '';
      var kurv = les(), funnet = false;
      kurv.forEach(function (x) { if (x.sku === valgt.s && (x.design || '') === design) { x.antall = Math.min(99, (parseInt(x.antall, 10) || 0) + q); funnet = true; } });
      if (!funnet) kurv.push({ sku: valgt.s, id: id, navn: navn, variant: valgt.n, pris: valgt.p, antall: q, design: design, bilde: bilde });
      if (!lagre(kurv)) { ok.hidden = false; ok.textContent = 'Nettleseren din lagrer ikke handlekurven. Send forespørsel i stedet, så ordner vi bestillingen.'; return; }
      spor('add_to_cart', { currency: 'NOK', value: valgt.p * q, vare_sku: valgt.s, vare_navn: navn + ' – ' + valgt.n, antall: q });
      ok.hidden = false;
      ok.innerHTML = 'Lagt i handlekurven: ' + q + ' × ' + esc(navn) + ' (' + esc(valgt.n) + '). <a href="' + ROT + 'handlekurv/">Gå til handlekurven</a>';
    });
  }

  /* ---------- handlekurvside ---------- */
  function kurvside() {
    var rot = document.getElementById('mpKurvSide'); if (!rot) return;
    function gyldig(kurv) {
      // pris og navn hentes alltid fra prislisten, ikke fra det som ligger lagret i nettleseren
      return kurv.map(function (x) {
        var f = finnVare(x.sku); if (!f) return null;
        var q = Math.max(1, Math.min(99, parseInt(x.antall, 10) || 1));
        return { sku: x.sku, id: f.wp, navn: x.navn || '', variant: f.v.n, pris: f.v.p, antall: q, design: x.design || '', bilde: x.bilde || '' };
      }).filter(Boolean);
    }
    function tegn() {
      var kurv = gyldig(les());
      if (!kurv.length) {
        rot.innerHTML = '<div class="mp-boks mp-tom"><h2>Handlekurven er tom</h2><p>Finn produktet du trenger i nettbutikken. Varer med pris kan bestilles direkte mot faktura.</p><a class="btn btn-red" href="' + ROT + 'butikk.html">Til nettbutikken</a></div>';
        return;
      }
      var sum = 0, h = '';
      kurv.forEach(function (x, i) {
        var l = x.pris * x.antall; sum += l;
        h += '<div class="mp-linje">' + (x.bilde ? '<img src="' + esc(x.bilde) + '" alt="">' : '<span></span>') +
          '<div><h3><a href="' + ROT + 'produkt.html?id=' + esc(x.id) + '">' + esc(x.navn) + '</a></h3><p>' + esc(x.variant) + ' · ' + esc(x.sku) + (x.design ? ' · ' + esc(x.design) : '') + '</p>' +
          '<span class="mp-ant"><button type="button" data-i="' + i + '" data-d="-1" aria-label="Reduser antall">−</button><input type="text" inputmode="numeric" value="' + x.antall + '" data-i="' + i + '" aria-label="Antall"><button type="button" data-i="' + i + '" data-d="1" aria-label="Øk antall">+</button></span>' +
          '<button type="button" class="mp-fjern" data-fjern="' + i + '">Fjern</button></div>' +
          '<div class="sum">' + kr(l) + '<small>' + kr(x.pris) + ' per stk</small></div></div>';
      });
      var mva = sum * MVA;
      rot.innerHTML = '<div class="mp-side"><div class="mp-boks"><h2 style="margin-bottom:14px">Varer</h2>' + h +
        '<div class="mp-sum"><div><span>Sum eks. mva</span><span>' + kr(sum) + '</span></div><div><span>Mva (' + Math.round(MVA * 100) + ' %)</span><span>' + kr(mva) + '</span></div><div class="tot"><span>Totalt inkl. mva</span><span>' + kr(sum + mva) + '</span></div></div>' +
        '<p class="mp-liten">Frakt kommer i tillegg og står i ordrebekreftelsen du får fra oss. Varer med trykk produseres etter at du har godkjent korrektur.</p></div>' +
        '<form class="mp-boks" id="mpOrdre" novalidate><h2 style="margin-bottom:6px">Bestill mot faktura</h2><p class="mp-liten" style="margin:0 0 16px">For bedrifter og organisasjoner. Betalingsfrist 10 dager fra fakturadato.</p>' +
        '<div class="mp-skjema">' +
        felt('firma', 'Firma', 'organization', true, 'hel') + felt('orgnr', 'Organisasjonsnummer', 'off', true) + felt('kontakt', 'Kontaktperson', 'name', true) +
        felt('epost', 'E-post', 'email', true, '', 'email') + felt('telefon', 'Telefon', 'tel', true, '', 'tel') +
        felt('adresse', 'Leveringsadresse', 'street-address', true, 'hel') + felt('postnr', 'Postnummer', 'postal-code', true) + felt('sted', 'Poststed', 'address-level2', true) +
        felt('fakturaepost', 'E-post for faktura (hvis annen)', 'off', false, '', 'email') + felt('referanse', 'Deres referanse / bestillingsnr.', 'off', false) +
        '<div class="hel"><label for="mp_kommentar">Kommentar (valgfritt)</label><textarea id="mp_kommentar" name="kommentar" rows="3" placeholder="Ønsket leveringsdato, messe, annet vi bør vite"></textarea></div>' +
        '<div class="mp-hp" aria-hidden="true"><label for="mp_nettside">Nettside</label><input id="mp_nettside" name="nettside" tabindex="-1" autocomplete="off"></div>' +
        '<label class="mp-vilkar hel"><input type="checkbox" id="mp_vilkar"><span>Jeg godtar <a href="' + ROT + 'kjopsvilkar.html" target="_blank" rel="noopener">kjøpsvilkårene</a> og at Messeprofil behandler opplysningene for å levere bestillingen (<a href="https://tilbud.messeprofil.no/personvern" target="_blank" rel="noopener">personvern</a>).</span></label>' +
        '<div class="hel mp-feilmelding" id="mpFeil" hidden role="alert"></div>' +
        '<div class="hel"><button type="submit" class="btn btn-red" id="mpSend" style="width:100%">Send bestilling</button><p class="mp-liten">Bestillingen er bindende når vi har bekreftet den. Du får kopi på e-post.</p></div>' +
        '</div></form></div>';
      gjenopprett();
    }
    function felt(n, etikett, auto, krev, kl, type) {
      return '<div class="' + (kl || '') + '"><label for="mp_' + n + '">' + etikett + (krev ? ' *' : '') + '</label><input id="mp_' + n + '" name="' + n + '" type="' + (type || 'text') + '" autocomplete="' + auto + '"' + (krev ? ' required' : '') + '></div>';
    }
    // skjemaverdier overlever at kurven tegnes på nytt
    var verdier = {};
    function husk() { rot.querySelectorAll('#mpOrdre input, #mpOrdre textarea').forEach(function (e) { verdier[e.id] = e.type === 'checkbox' ? e.checked : e.value; }); }
    function gjenopprett() { for (var k in verdier) { var e = document.getElementById(k); if (e) { if (e.type === 'checkbox') e.checked = verdier[k]; else e.value = verdier[k]; } } }
    function endre(i, ny) { husk(); var kurv = gyldig(les()); if (!kurv[i]) return; if (ny <= 0) kurv.splice(i, 1); else kurv[i].antall = Math.min(99, ny); lagre(kurv); tegn(); }

    rot.addEventListener('click', function (e) {
      var b = e.target.closest('[data-d]'); if (b) { var k = gyldig(les()); var i = +b.getAttribute('data-i'); if (k[i]) endre(i, k[i].antall + (+b.getAttribute('data-d'))); return; }
      var f = e.target.closest('[data-fjern]'); if (f) endre(+f.getAttribute('data-fjern'), 0);
    });
    rot.addEventListener('change', function (e) { var inp = e.target.closest('.mp-ant input'); if (inp) endre(+inp.getAttribute('data-i'), parseInt(inp.value, 10) || 1); });

    rot.addEventListener('submit', function (e) {
      var skjema = e.target.closest('#mpOrdre'); if (!skjema) return; e.preventDefault();
      var feil = document.getElementById('mpFeil'), knapp = document.getElementById('mpSend');
      var kurv = gyldig(les()); if (!kurv.length) { tegn(); return; }
      var d = {}, mangler = [];
      skjema.querySelectorAll('input[name], textarea[name]').forEach(function (el) {
        d[el.name] = el.value.trim(); el.classList.remove('feil');
        if (el.required && !d[el.name]) { mangler.push(el); }
      });
      var ep = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
      ['epost', 'fakturaepost'].forEach(function (n) { var el = skjema.querySelector('[name=' + n + ']'); if (d[n] && !ep.test(d[n]) && mangler.indexOf(el) < 0) mangler.push(el); });
      var org = skjema.querySelector('[name=orgnr]'); if (d.orgnr && d.orgnr.replace(/\D/g, '').length !== 9 && mangler.indexOf(org) < 0) mangler.push(org);
      if (mangler.length) {
        mangler.forEach(function (el) { el.classList.add('feil'); }); mangler[0].focus();
        feil.hidden = false; feil.textContent = 'Fyll ut feltene som er markert. Organisasjonsnummer skal ha 9 siffer.'; return;
      }
      if (!document.getElementById('mp_vilkar').checked) { feil.hidden = false; feil.textContent = 'Du må godta kjøpsvilkårene for å bestille.'; return; }
      if (d.nettside) { return; } // skjult felt som bare roboter fyller ut
      delete d.nettside;
      var sum = kurv.reduce(function (s, x) { return s + x.pris * x.antall; }, 0);
      var dato = new Date(), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
      var ordrenr = 'MP-' + String(dato.getFullYear()).slice(2) + p2(dato.getMonth() + 1) + p2(dato.getDate()) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
      var ordre = {
        ordrenr: ordrenr, tidspunkt: dato.toISOString(), kunde: d,
        linjer: kurv.map(function (x) { return { sku: x.sku, navn: x.navn, variant: x.variant, antall: x.antall, pris_eks_mva: x.pris, sum_eks_mva: x.pris * x.antall, design: x.design, produktside: 'https://www.messeprofil.no/produkt.html?id=' + x.id }; }),
        sum_eks_mva: sum, mva: Math.round(sum * MVA), sum_inkl_mva: Math.round(sum * (1 + MVA)), kilde: location.href
      };
      feil.hidden = true; knapp.disabled = true; knapp.textContent = 'Sender bestillingen …';
      fetch(ORDRE_URL, { method: 'POST', body: JSON.stringify(ordre) })
        .then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r; })
        .then(function () {
          spor('purchase', { currency: 'NOK', value: sum, transaction_id: ordrenr, antall_linjer: kurv.length });
          try { sessionStorage.setItem('mp_siste_ordre', JSON.stringify({ ordrenr: ordrenr, epost: d.epost, sum: sum })); } catch (x) { }
          lagre([]);
          location.href = ROT + 'bestilling-mottatt/';
        })
        .catch(function () {
          knapp.disabled = false; knapp.textContent = 'Send bestilling';
          feil.hidden = false;
          feil.innerHTML = 'Bestillingen ble ikke sendt. Prøv igjen, eller send den til <a href="mailto:kundeservice@messeprofil.no">kundeservice@messeprofil.no</a> / ring +47 911 68 911. Handlekurven din er beholdt.';
        });
    });
    tegn();
  }

  /* ---------- takkeside ---------- */
  function takkeside() {
    var el = document.getElementById('mpOrdreNr'); if (!el) return;
    try {
      var o = JSON.parse(sessionStorage.getItem('mp_siste_ordre') || 'null');
      if (o && o.ordrenr) { el.textContent = o.ordrenr; var e2 = document.getElementById('mpOrdreEpost'); if (e2 && o.epost) e2.textContent = o.epost; el.closest('[hidden]') && (el.closest('[hidden]').hidden = false); }
    } catch (x) { }
  }

  function start() {
    settInnKnapp(); produktside(); kurvside(); takkeside(); merkKort();
    if (window.MutationObserver) {
      var t = null;
      new MutationObserver(function () { clearTimeout(t); t = setTimeout(merkKort, 120); }).observe(document.body, { childList: true, subtree: true });
    }
    window.addEventListener('storage', function (e) { if (e.key === KEY) oppdaterTeller(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
