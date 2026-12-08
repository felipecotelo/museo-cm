const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto('http://localhost:8791/', { waitUntil: 'networkidle' });
const st = () => p.evaluate(() => { const ims = [...document.querySelectorAll('.hero-frame>img')]; return { on: ims.findIndex(i => i.classList.contains('on')), conSrc: ims.filter(i => i.getAttribute('src')).length, onCargada: (ims.find(i => i.classList.contains('on')) || {}).naturalWidth > 0, dot: [...document.querySelectorAll('.hero-dots i')].findIndex(i => i.classList.contains('on')), cap: document.querySelector('.hero-cap b').textContent }; });
console.log(await st()); await p.waitForTimeout(9500); console.log(await st());
await p.click('.hero-show'); await p.waitForTimeout(500); console.log('ficha abierta:', await p.evaluate(() => !document.querySelector('.ov').hidden && document.querySelector('.sheet').getAttribute('aria-label')));
await b.close(); })();
