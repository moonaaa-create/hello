const { chromium } = require('/Users/a111/Desktop/my-agent/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url()); });
  await page.goto('http://127.0.0.1:8766/html/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const box = (el) => el ? {
    x: Math.round(el.getBoundingClientRect().x),
    y: Math.round(el.getBoundingClientRect().y),
    w: Math.round(el.getBoundingClientRect().width),
    h: Math.round(el.getBoundingClientRect().height),
  } : null;

  const data = await page.evaluate((boxFn) => {
    const q = (s) => document.querySelector(s);
    const img = q('.usecase-svg');
    return {
      bodyClass: document.body.className,
      counter: q('#slide-counter')?.textContent,
      vw: innerWidth,
      vh: innerHeight,
      scrollHeight: document.documentElement.scrollHeight,
      slides: [...document.querySelectorAll('.slide')].map((s, i) => ({
        i,
        cls: s.className,
        active: s.classList.contains('active'),
        box: boxFn(s),
      })),
      slide1: boxFn(q('.slide-1')),
      slide2: boxFn(q('.slide-2')),
      today: boxFn(q('.slide-1 .today')),
      task: boxFn(q('.slide-1 .task')),
      flow: boxFn(q('.slide-2 .system-flow')),
      image: img ? {
        complete: img.complete,
        nw: img.naturalWidth,
        nh: img.naturalHeight,
        box: boxFn(img),
        src: img.src,
      } : null,
    };
  }, box);

  console.log('SLIDE1', JSON.stringify(data, null, 2));
  await page.screenshot({ path: '/Users/a111/Desktop/hello/tmp-images/status-1280x720.png', fullPage: false });

  await page.click('#next-slide');
  await page.waitForTimeout(900);
  const data2 = await page.evaluate((boxFn) => {
    const q = (s) => document.querySelector(s);
    const img = q('.usecase-svg');
    return {
      counter: q('#slide-counter')?.textContent,
      active: [...document.querySelectorAll('.slide')].findIndex((s) => s.classList.contains('active')),
      slide2: boxFn(q('.slide-2')),
      image: img ? {
        complete: img.complete,
        nw: img.naturalWidth,
        nh: img.naturalHeight,
        box: boxFn(img),
      } : null,
      flow: boxFn(q('.slide-2 .system-flow')),
      table: boxFn(q('.slide-2 .usecase-table')),
    };
  }, box);
  console.log('SLIDE2', JSON.stringify(data2, null, 2));
  await page.screenshot({ path: '/Users/a111/Desktop/hello/tmp-images/status-slide2-1280x720.png', fullPage: false });

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });