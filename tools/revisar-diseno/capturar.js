// Uso: node capturar.js <carpeta-salida>
const { chromium } = require('playwright');
const out = process.argv[2];
const css = process.argv[3] ? require('fs').readFileSync(process.argv[3],'utf8') : null;
const prep = async (page) => { if (!css) return; await page.addStyleTag({ content: css }); await page.evaluate(() => { const b = document.querySelector('#t-nueva'); const t = [...b.childNodes].find(n => n.nodeType === 3); if (t) t.textContent = 'Nueva'; }); };
const fs = require('fs');
const sizes = { escritorio: { width: 1440, height: 900 }, celu: { width: 390, height: 844, isMobile: true, hasTouch: true } };
const tabs = ['vitrina', 'estadisticas', 'recorrido', 'nueva'];
(async () => {
  const browser = await chromium.launch();
  const report = {};
  for (const [name, s] of Object.entries(sizes)) {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: !!s.isMobile, hasTouch: !!s.hasTouch, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push(String(e)));
    const shots = async (label) => {
      await page.waitForTimeout(1200);
      await page.evaluate(() => window.scrollTo(0, 3000)); await page.waitForTimeout(300);
      await page.screenshot({ path: `${out}/${name}-${label}-scrolleado.png` });
      await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
      await page.screenshot({ path: `${out}/${name}-${label}.png`, fullPage: true });
      await page.screenshot({ path: `${out}/${name}-${label}-pantalla.png` });
      const m = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const doc = { scrollW: document.documentElement.scrollWidth, vw, height: document.documentElement.scrollHeight };
        const over = [];
        document.querySelectorAll('body *').forEach(e => {
          const r = e.getBoundingClientRect();
          if (!r.width || getComputedStyle(e).visibility === 'hidden') return;
          // sale del ancho de la pantalla, sin ancestro que recorte
          let clipped = false, p = e.parentElement;
          while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') { clipped = true; break; } p = p.parentElement; }
          if (!clipped && (r.right > vw + 1 || r.left < -1)) over.push({ k: 'fuera', tag: e.tagName, cls: e.className && e.className.baseVal === undefined ? String(e.className) : '', right: Math.round(r.right), left: Math.round(r.left) });
          // texto cortado
          const cs = getComputedStyle(e);
          if ((cs.textOverflow === 'ellipsis' || cs.overflow === 'hidden') && e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1)
            over.push({ k: 'cortado', tag: e.tagName, cls: String(e.className), txt: e.textContent.trim().slice(0, 40), sw: e.scrollWidth, cw: e.clientWidth });
          // táctil chico
          if (/BUTTON|A|INPUT|SELECT/.test(e.tagName) && (r.height < 32 || r.width < 32) && r.height > 0)
            over.push({ k: 'chico', tag: e.tagName, cls: String(e.className), txt: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) });
        });
        const sel=document.querySelector('.tabs').getBoundingClientRect();const visible={top:Math.round(sel.top),bottom:Math.round(sel.bottom),vh:innerHeight};
        const tabs = [...document.querySelectorAll('.tab')].map(t => { const r = t.getBoundingClientRect(); return { txt: t.textContent.trim(), w: Math.round(r.width), sw: t.scrollWidth, cw: t.clientWidth, top: Math.round(r.top + scrollY) }; });
        const nav = document.querySelector('.tabs'); const nr = nav.getBoundingClientRect();
        return { doc, visible, tabs, navTop: Math.round(nr.top + scrollY), navPos: getComputedStyle(nav).position, problemas: over.slice(0, 60), nProblemas: over.length };
      });
      report[`${name}-${label}`] = m;
    };
    let bytes = 0, nimg = 0;
    page.on('response', async r => { try { if (r.request().resourceType() === 'image') { nimg++; const b = await r.body(); bytes += b.length; } } catch (e) {} });
    await page.goto('http://localhost:8791/#vitrina', { waitUntil: 'networkidle' });
    await prep(page);
    report[`${name}-carga`] = { imagenes: nimg, MB: +(bytes / 1e6).toFixed(1) };
    for (const t of tabs) {
      await page.click(`#t-${t}`);
      await shots(t);
    }
    // ficha (detalle de una camiseta)
    await page.click('#t-vitrina'); await page.waitForTimeout(800);
    const piece = await page.$('.piece');
    if (piece) { await piece.click(); await shots('ficha'); }
    report[`${name}-errores`] = errs;
    await ctx.close();
  }
  fs.writeFileSync(`${out}/reporte.json`, JSON.stringify(report, null, 1));
  await browser.close();
})();
