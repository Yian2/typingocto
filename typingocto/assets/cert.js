/* TypingOcto free typing certificate.
   Flow: test result (>= 1 min, >= 80% accuracy) -> Cert.start() -> certificate.html (name + PDF).
   On first download the record is saved once in Firestore (certs/{id}, create-only), so verify.html
   can show the original numbers and anyone can spot an edited PDF. */
(function () {
  'use strict';
  const KEY = 'to-cert';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const durTxt = d => d < 60 ? d + ' seconds' : (d / 60) + (d === 60 ? ' minute' : ' minutes');
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const store = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} };

  function newId() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = new Uint8Array(8); crypto.getRandomValues(b);
    return 'TO-' + [...b].map(x => A[x % A.length]).join('');
  }
  const DURS = [60, 120, 180, 300];
  const eligible = r => r.mode === 'test' && DURS.includes(+r.dur) && r.acc >= 80 && r.wpm >= 10 && r.wpm <= 220;
  const FS = 'https://firestore.googleapis.com/v1/projects/typingocto/databases/(default)/documents/certs';
  const FKEY = 'AIzaSyDRTuJ1D5qdyOQwxw-YYn7wNTnCoKOPhr0';

  function start(r) {
    const c = { id: newId(), wpm: +r.wpm, acc: +r.acc, dur: +r.dur, date: new Date().toISOString().slice(0, 10) };
    store(c);
    TO.track('certificate_start', { wpm: c.wpm, dur: c.dur });
    location.href = TO.link('certificate.html');
  }

  async function save(c) {
    if (c.saved) return true;
    const fields = { name: { stringValue: c.name }, wpm: { integerValue: String(c.wpm) }, acc: { integerValue: String(c.acc) }, dur: { integerValue: String(c.dur) }, date: { stringValue: c.date } };
    const doc = 'projects/typingocto/databases/(default)/documents/certs/' + c.id;
    const body = { writes: [{ update: { name: doc, fields }, currentDocument: { exists: false }, updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }] }] };
    try {
      const r = await fetch(`https://firestore.googleapis.com/v1/projects/typingocto/databases/(default)/documents:commit?key=${FKEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) return false;
      c.saved = true; store(c); return true;
    } catch (e) { return false; }
  }
  async function lookup(id) {
    try {
      const r = await fetch(`${FS}/${encodeURIComponent(id)}?key=${FKEY}`);
      if (!r.ok) return null;
      const f = (await r.json()).fields || {};
      return { name: f.name?.stringValue, wpm: +f.wpm?.integerValue, acc: +f.acc?.integerValue, dur: +f.dur?.integerValue, date: f.date?.stringValue };
    } catch (e) { return null; }
  }

  /* ---- drawing ---- */
  async function draw(c, name) {
    const W = 2000, H = 1414, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    x.fillStyle = '#fffaf3'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#2b2340'; x.lineWidth = 14; x.strokeRect(50, 50, W - 100, H - 100);
    x.strokeStyle = '#ffc17d'; x.lineWidth = 5; x.strokeRect(80, 80, W - 160, H - 160);
    try { await document.fonts.ready; } catch (e) {}
    const F = 'Inter, "Segoe UI", system-ui, sans-serif';
    x.textAlign = 'center'; x.fillStyle = '#2b2340';
    x.font = `800 46px ${F}`; x.fillText('TYPINGOCTO', W / 2, 210);
    x.font = `900 104px ${F}`; x.fillText('Certificate of Typing Speed', W / 2, 360);
    x.fillStyle = '#6b6277'; x.font = `500 44px ${F}`; x.fillText('This certifies that', W / 2, 470);
    x.fillStyle = '#2b2340'; x.font = `800 96px ${F}`; x.fillText(name.slice(0, 40), W / 2, 590);
    x.fillStyle = '#6b6277'; x.font = `500 44px ${F}`; x.fillText(`completed a ${durTxt(c.dur)} typing test on ${c.date} with a result of`, W / 2, 690);
    const box = (cx, big, small) => {
      x.fillStyle = '#2b2340'; x.beginPath(); if (x.roundRect) x.roundRect(cx - 260, 740, 520, 260, 30); else x.rect(cx - 260, 740, 520, 260); x.fill();
      x.fillStyle = '#ffc17d'; x.font = `900 150px ${F}`; x.fillText(big, cx, 905);
      x.fillStyle = '#fffaf3'; x.font = `700 40px ${F}`; x.fillText(small, cx, 965);
    };
    box(W / 2 - 320, String(c.wpm), 'WORDS PER MINUTE'); box(W / 2 + 320, c.acc + '%', 'ACCURACY');
    const svg = TO.octo({ mood: 'happy' }).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="273"');
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    try { await img.decode(); x.drawImage(img, 150, 1040, 260, 273); } catch (e) {}
    x.textAlign = 'left'; x.fillStyle = '#2b2340'; x.font = `700 38px ${F}`;
    x.fillText(`Certificate ID: ${c.id}`, 470, 1170);
    x.fillStyle = '#6b6277'; x.font = `500 34px ${F}`;
    x.fillText(`Verify at ${TO.BRAND.domain}/verify.html?id=${c.id}`, 470, 1225);
    x.textAlign = 'right'; x.fillStyle = '#2b2340'; x.font = `800 40px ${F}`; x.fillText('Inky 🐙', W - 160, 1170);
    x.fillStyle = '#6b6277'; x.font = `500 32px ${F}`; x.fillText('Chief Typing Officer', W - 160, 1220);
    return cv;
  }

  // Minimal one-page PDF (A4 landscape) that embeds the certificate as a JPEG.
  function pdf(cv) {
    const jpg = atob(cv.toDataURL('image/jpeg', 0.92).split(',')[1]);
    const pw = 842, ph = 595, objs = [];
    objs.push('<< /Type /Catalog /Pages 2 0 R >>');
    objs.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
    objs.push(`<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n${jpg}\nendstream`);
    const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    objs.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    let out = '%PDF-1.4\n', offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return new Blob([bytes], { type: 'application/pdf' });
  }
  const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); };

  /* ---- certificate.html ---- */
  function page() {
    const app = $('#certApp'), c = load();
    if (!c) { app.innerHTML = `<p>We couldn't find a certificate in this browser. Open this page on the same device and browser you used for the test.</p><p>Need help? Email <strong>hello@typingocto.com</strong> with your payment receipt.</p>`; return; }
    app.innerHTML = `<p>Congratulations! 🎉 Your result: <b>${c.wpm} WPM</b>, <b>${c.acc}%</b> accuracy (${esc(durTxt(c.dur))} test, ${esc(c.date)}).</p>
      <label>Name on the certificate<input id="cName" maxlength="40" value="${esc(c.name || '')}" placeholder="Your full name"></label>
      <div class="res-actions"><button class="btn primary" id="cPdf">⬇️ Download PDF</button><button class="btn" id="cPng">🖼️ Download image</button></div>
      <div id="cPrev" class="cert-prev"></div>
      <p class="muted small" id="cLock">Check the spelling: the name can't be changed after the first download.</p>
      <p class="muted small">Certificate ID <b>${esc(c.id)}</b> · anyone can verify it at <a href="verify.html?id=${esc(c.id)}">${esc(TO.BRAND.domain)}/verify.html</a>.</p>
      <p><b>Add it to LinkedIn:</b> Profile → Add section → Licenses &amp; certifications → Name «Typing Speed Certificate (${c.wpm} WPM)», Organization «TypingOcto», Credential ID <b>${esc(c.id)}</b>, URL <code>https://${esc(TO.BRAND.domain)}/verify.html?id=${esc(c.id)}</code>.</p>`;
    const render = async () => {
      const name = ($('#cName').value || '').trim() || 'TypingOcto Student';
      c.name = name; store(c);
      const cv = await draw(c, name); cv.style.width = '100%'; cv.style.height = 'auto';
      $('#cPrev').replaceChildren(cv); return cv;
    };
    let t; $('#cName').addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 300); });
    const lock = () => { if (c.saved) { $('#cName').disabled = true; $('#cLock').textContent = 'The name is locked so the certificate stays verifiable. Take a new test for a new certificate.'; } };
    const go = async fmt => {
      if (!($('#cName').value || '').trim()) { $('#cName').focus(); TO.toast('Write your name first ✍️'); return; }
      const cv = await render();
      if (!c.saved && !(await save(c))) TO.toast('Saved offline: verification will not work for this certificate.');
      lock();
      if (fmt === 'pdf') dl(pdf(cv), `typingocto-certificate-${c.id}.pdf`); else cv.toBlob(b => dl(b, `typingocto-certificate-${c.id}.png`), 'image/png');
      TO.track('certificate_download', { format: fmt, wpm: c.wpm });
    };
    $('#cPdf').onclick = () => go('pdf'); $('#cPng').onclick = () => go('png');
    lock();
    render();
  }

  /* ---- verify.html ---- */
  function verify() {
    const out = $('#vOut'), input = $('#vId');
    const check = async id => {
      id = id.trim().toUpperCase(); if (!id) return;
      out.innerHTML = '<p>Checking…</p>';
      const c = /^TO-[A-Z2-9]{8}$/.test(id) ? await lookup(id) : null;
      out.innerHTML = c
        ? `<div class="card"><h2>✅ Genuine certificate</h2><p><b>${esc(c.name)}</b> completed a ${esc(durTxt(c.dur))} typing test on ${esc(c.date)}: <b>${c.wpm} WPM</b> with <b>${c.acc}%</b> accuracy.</p><p class="muted small">ID ${esc(id)}</p></div>`
        : `<div class="card"><h2>❌ Not found</h2><p>No certificate with ID <b>${esc(id)}</b>. Check the ID on the certificate.</p></div>`;
    };
    $('#vForm').addEventListener('submit', e => { e.preventDefault(); history.replaceState(null, '', '?id=' + encodeURIComponent(input.value.trim())); check(input.value); });
    const q = new URLSearchParams(location.search).get('id'); if (q) { input.value = q; check(q); }
  }

  window.Cert = { eligible, start, page, verify };
})();
