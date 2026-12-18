'use strict';
/* How the reference was built and compared: five steps, each with an excerpt of the real source (data/refcode.js).
   Highlighting is done here, by a small scanner for C, C++ and Python; the text of the lines is unchanged. */
(() => {
  const D = window.REFCODE, el = document.getElementById('refcode');
  if (!D || !el) return;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), f = n => n.toLocaleString('en-US');
  const KW = {
    c: new Set('auto bool break case char const constexpr continue double else enum float for if int long return size_t sizeof static struct throw uint32_t uint64_t int32_t int16_t void while FILE afp'.split(' ')),
    py: new Set('and as assert def else elif for if import in is not None or raise return with while lambda True False print'.split(' '))
  };
  const paint = (line, lang) => {
    const re = lang === 'py' ? /(#.*$)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(\b0x[0-9a-fA-F]+\b|\b\d[\d.]*(?:e-?\d+)?\b)|([A-Za-z_]\w*)(\s*\()?/g
                             : /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b0x[0-9a-fA-F]+u?\b|\b\d[\d.]*(?:e-?\d+)?[uf]?\b)|([A-Za-z_]\w*)(\s*\()?/g;
    let out = '', at = 0, m;
    while ((m = re.exec(line))) {
      out += esc(line.slice(at, m.index)); at = m.index + m[0].length;
      if (m[1]) out += `<u>${esc(m[1])}</u>`;
      else if (m[2]) out += `<s>${esc(m[2])}</s>`;
      else if (m[3]) out += `<em>${esc(m[3])}</em>`;
      else if (KW[lang].has(m[4])) out += `<b>${m[4]}</b>${esc(m[5] || '')}`;
      else if (m[5]) out += `<strong>${m[4]}</strong>${esc(m[5])}`;
      else out += m[4];
    }
    return out + esc(line.slice(at));
  };
  const LANG = {c: 'C', py: 'Python'}, NAME = f => f.endsWith('.cpp') ? 'C++' : LANG[f.endsWith('.py') ? 'py' : 'c'];
  el.innerHTML = `<ol class="rcsteps" role="tablist" aria-label="Steps of the comparison">${D.steps.map((s, i) => `<li><button type="button" role="tab" data-i="${i}" aria-selected="${!i}"><small>${i + 1}</small><b>${s.t}</b></button></li>`).join('')}</ol>
    <div class="rcbody" role="tabpanel"><p class="rcsay" id="rcsay"></p><div class="srcgrid"><div class="rcwin"><div class="rcbar"><i></i><i></i><i></i><span id="rcfile"></span></div><pre tabindex="0" aria-label="Source excerpt" id="rcpre"></pre></div><ol id="rcnotes" class="rcnotes"></ol></div></div>
    <div class="rcout"><div><p class="no">What the run printed</p><pre>${D.out.map(esc).join('\n')}</pre></div><dl class="nums"><div><dt>tokens, all 40 layers each</dt><dd>17</dd></div><div><dt>words compared, raw 32 bits</dt><dd>5,570,560</dd></div><div><dt>different</dt><dd>0</dd></div><div><dt>of chip time. Simulating it took 29 hours</dt><dd>0.33 s</dd></div></dl></div>`;
  const tabs = [...el.querySelectorAll('[role=tab]')], pre = el.querySelector('#rcpre'), notes = el.querySelector('#rcnotes'), body = el.querySelector('.rcbody');
  const mark = k => body.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', k >= 0 && +x.dataset.k === k));
  const show = i => {
    const s = D.steps[i]; let prev = 0;
    tabs.forEach((t, j) => t.setAttribute('aria-selected', j === i));
    el.querySelector('#rcsay').textContent = s.s;
    el.querySelector('#rcfile').textContent = `${s.f} · ${NAME(s.f)} · ${f(s.of)} lines`;
    pre.innerHTML = s.lines.map(([n, l], j) => { const gap = prev && n !== prev + 1 ? '<span class="rcgap">⋯</span>' : ''; prev = n; const k = s.notes.findIndex(([a, m]) => j >= a && j < a + m); return `${gap}<span class="${k < 0 ? '' : 'has'}" data-k="${k}"><i>${n}</i>${paint(l, s.lang) || ' '}</span>`; }).join('');
    notes.innerHTML = s.notes.map(([a, n, t], k) => `<li data-k="${k}" tabindex="0"><b>${s.lines[a][0]}${n > 1 ? '–' + s.lines[a + n - 1][0] : ''}</b><span>${t}</span></li>`).join('');
    pre.scrollTop = 0; pre.scrollLeft = 0;
  };
  tabs.forEach((t, i) => t.onclick = () => show(i));
  el.querySelector('.rcsteps').addEventListener('keydown', e => { const i = tabs.indexOf(document.activeElement); if (i < 0) return; const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1; if (j >= 0 && j < tabs.length) { tabs[j].focus(); show(j); } });
  ['pointerover', 'focusin'].forEach(ev => body.addEventListener(ev, e => { const t = e.target.closest('[data-k]'); mark(t ? +t.dataset.k : -1); }));
  body.addEventListener('pointerleave', () => mark(-1));
  show(0);
})();
