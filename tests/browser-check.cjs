// Real browser checks; use an installed Playwright and Chromium/Chrome.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const { ROUTES, EXPANSION_CANDIDATES } = require('../src/data/index.js');
const {navCity}=require('../src/shared/navigation.js');
const routeLookup = Object.fromEntries(ROUTES.map(r => [r.id, r]));
const testOrigin = process.env.RIDE_TEST_ORIGIN ? new URL(process.env.RIDE_TEST_ORIGIN) : null;
if (testOrigin && (!['http:', 'https:'].includes(testOrigin.protocol) || testOrigin.href !== testOrigin.origin + '/')) {
  throw new Error('RIDE_TEST_ORIGIN 须为 HTTP 或 HTTPS 站点源，子路径请用 RIDE_TEST_BASE_PATH 指定');
}
const basePath = (process.env.RIDE_TEST_BASE_PATH || '').replace(/\/+$/, '');
const screenshotDir = process.env.RIDE_TEST_SCREENSHOT_DIR || require('node:os').tmpdir();
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = testOrigin ? null : http.createServer((req, res) => {
  const requested = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (!requested.startsWith(basePath + '/')) { res.writeHead(404).end(); return; }
  const file = path.resolve(root, '.' + requested.slice(basePath.length).replace(/\/$/, '/index.html'));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => { if (err) { res.writeHead(404).end(); return; } res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' }); res.end(data); });
});
(async () => {
  if (server) await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    const chrome = process.env.CHROME_EXECUTABLE_PATH || (process.platform === 'darwin' && fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
    browser = await chromium.launch({ headless: true, ...(chrome ? { executablePath: chrome } : {}) });
    const origin = testOrigin?.origin ?? `http://127.0.0.1:${server.address().port}`;
    const url = `${origin}${basePath}/`, errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); }); };
    const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, reducedMotion: 'reduce', acceptDownloads: true });
    watch(page); await page.goto(url); await page.waitForSelector('.route-card');
    assert.equal(await page.evaluate(() => innerWidth), 1440);
    assert.equal(await page.locator('.route-card').count(), 54);
    assert.equal(await page.locator('#total-plans').innerText(), '78');
    assert.equal(await page.locator('#total-parking').innerText(), '59');
    const ids = ROUTES.map(r => r.id);
    const waitMap = (p, id) => p.waitForSelector(id ? `#map-container svg[data-route="${id}"]` : '#map-container svg');
    const select = async (p, id) => { await p.evaluate(id => { location.hash = 'route=' + id; }, id); await p.waitForFunction(title => document.querySelector('#selected-heading h2').textContent === title, routeLookup[id].title); await waitMap(p, id); };
    const readyImage = async (target, image, { scroll = false } = {}) => {
      if (scroll) await image.scrollIntoViewIfNeeded({ timeout: 15000 });
      else await image.evaluate(img => { img.loading = 'eager'; });
      const handle = await image.elementHandle({ timeout: 15000 });
      try {
        await target.waitForFunction(img => img.isConnected && img.complete && img.naturalWidth > 0, handle, { timeout: 15000 });
        return await image.evaluate(async img => {
          let timer;
          try {
            await Promise.race([
              img.decode(),
              new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Image decode timed out: ' + img.src)), 15000); }),
            ]);
            return [img.naturalWidth, img.naturalHeight];
          } finally { clearTimeout(timer); }
        });
      } finally { await handle.dispose(); }
    };
    const readyImages = async (target, images) => {
      await images.evaluateAll(items => { for (const img of items) img.loading = 'eager'; });
      const dimensions = [];
      for (let i = 0, count = await images.count(); i < count; i++) dimensions.push(await readyImage(target, images.nth(i)));
      return dimensions;
    };
    const checkResearchCities = async target => {
      const selected = await target.locator('#map-container svg').getAttribute('data-route');
      const previousUrl = target.url();
      const cards = target.locator('#expansion-cards .expansion-card');
      const suffix = target.viewportSize().width + '-' + (basePath ? 'subpath' : 'root') + '.png';
      assert.equal(await cards.count(), 13);
      for (const [city, scores, missing] of [
        ['wuhan', [75], 2], ['dali', [80, 60], 1], ['xiamen', [], 3],
        ['guilin', [70], 2], ['chengdu', [60], 3], ['suzhou', [80, 70], 1],
      ]) {
        const c = EXPANSION_CANDIDATES.find(row => row.researchCity === city);
        await target.selectOption('#research-region', city);
        assert.equal(await cards.count(), 1);
        assert.equal(await cards.getAttribute('data-research-id'), c.id);
        assert.equal(await cards.locator(':scope > h3').innerText(), c.title);
        assert.match(await target.locator('#research-summary').innerText(), /^1 个方向/);
        assert.ok((await cards.innerText()).includes(c.missing));
        await cards.locator('.research-evidence > summary').click();
        for (const note of [c.parkingNote,c.roadNote,c.foodNote]) assert.ok((await cards.innerText()).includes(note));
        assert.equal(await cards.locator('.research-evidence li a').count(), c.sources.length);
        assert.equal(await cards.locator('.parking-option, [data-poi], .full-route-open, a[href*="navigation?"], a[href*="direction?"], a[href*="marker?"]').count(),0);
        const links = await cards.locator('.expansion-links a').evaluateAll(nodes => nodes.map(n => n.href));
        assert.equal(links.length,2);
        for (const [i, href] of links.entries()) {
          const search = new URL(href);
          assert.equal(search.pathname, i ? '/place/search' : '/search');
          assert.equal(search.searchParams.get(i ? 'region' : 'city'),c.city);
          assert.equal(search.searchParams.get(i ? 'query' : 'keyword'),c.query);
        }
        const gallery = cards.locator('.route-photos');
        const figures = gallery.locator('figure');
        assert.equal(await figures.count(), scores.length);
        assert.equal(await cards.locator('.photo-open').count(), scores.length);
        assert.ok((await gallery.innerText()).includes('路段参考 ' + (3 - missing) + '/3 张，仍待补 ' + missing + ' 张'));
        assert.ok((await cards.locator('.research-evidence').innerText()).includes('道路实拍待补 ' + missing + ' 张'));
        assert.equal(await gallery.locator('.photo-heading h3').innerText(),
          city === 'chengdu' ? '整圈参考' : scores.length ? '道路参考' : '实拍待补');
        if (scores.length) assert.equal(await gallery.locator('.photo-heading span').innerText(), scores.length + ' 张 · 点击放大');
        for (const [index, score] of scores.entries()) {
          const photo = c.photos[index];
          const figure = figures.nth(index);
          const button = figure.locator('.photo-open');
          assert.equal(await button.getAttribute('data-photo-owner'), c.id);
          const prefix = path.join(screenshotDir, 'six-' + photo.id);
          const checkPhoto = async container => {
            const img = container.locator('img');
            assert.deepEqual(await readyImage(target, img, { scroll: true }), [photo.pixelWidth, photo.pixelHeight]);
            assert.ok(await img.isVisible());
            assert.equal(await img.evaluate(el => el.currentSrc), new URL(photo.src, url).href);
            assert.equal(await img.getAttribute('alt'), photo.caption);
            assert.equal(await container.locator('.photo-match').innerText(), score + '%');
            const text = await container.innerText();
            for (const value of [photo.caption, photo.relation, photo.author, photo.date, photo.license, photo.usageScope, photo.downloadDate]) {
              assert.ok(text.includes(value), photo.id + ' missing ' + value);
            }
            if (city === 'chengdu') assert.match(text, /整圈.*不计入.*西南样本/);
            const source = container.getByRole('link', { name: /来源文章/ });
            assert.ok(await source.isVisible());
            assert.equal(await source.getAttribute('href'), photo.source);
            assert.equal(await container.locator('a').count(), 1);
            assert.ok(await container.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
            assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          };
          await checkPhoto(figure);
          await figure.screenshot({path: prefix + '-thumbnail-' + suffix});
          await button.click();
          const dialog = target.locator('#photo-dialog[open]');
          await checkPhoto(dialog);
          assert.equal(await dialog.locator('h3').innerText(), photo.caption);
          await target.screenshot({path: prefix + '-dialog-' + suffix});
          await dialog.locator('.photo-assessment > summary').click();
          assert.ok((await dialog.innerText()).includes(photo.matchAssessment.reason));
          assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await dialog.locator('.photo-close').click();
          assert.equal(await dialog.count(), 0);
        }
        await cards.locator('.research-preview > summary').click();
        const preview = cards.locator('.research-preview img');
        await readyImage(target, preview, {scroll:true});
        assert.equal(await preview.evaluate(img => img.src), new URL(c.preview,url).href);
        const png = cards.locator('.research-preview a[download]');
        assert.equal(await png.evaluate(a => a.href), new URL(c.previewPng,url).href);
        const response = await target.request.get(new URL(c.previewPng,url).href);
        assert.equal(response.status(),200);
        assert.equal((await response.body()).toString('hex',0,8),'89504e470d0a1a0a');
        assert.ok(await cards.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.equal(await target.locator('#map-container svg').getAttribute('data-route'),selected);
        assert.equal(target.url(),previousUrl);
      }
      await target.locator('#research-library > summary').click();
      await target.locator('#research-library > summary').click();
      assert.equal(await target.locator('#research-region').inputValue(),'suzhou');
      await target.selectOption('#research-region','all');
      assert.equal(await cards.count(),13);
    };
    const checkEastlakePhotos = async (target, viewport) => {
      const gallery = target.locator('#route-detail > .route-photos');
      const buttons = gallery.locator('.photo-open[data-photo-owner="eastlake-outskirts"]');
      const frames = [
        { name: 'junction', caption: '路口信号灯与斑马线（约01:07）', score: '60%', limit: '具体路口待核' },
        { name: 'bridge', caption: '桥段机动车与自行车指示牌（约01:21）', score: '70%', limit: '桥名待核' },
        { name: 'north', caption: '临时隔栏导行（约02:06）', score: '65%', limit: '与方案折返点的关系待核' },
      ];
      assert.equal(await gallery.locator('figure').count(), 3);
      assert.equal(await buttons.count(), 3);
      assert.equal(await gallery.locator('.photo-heading span').innerText(), '3 张 · 点击放大');
      assert.equal(await target.locator('#route-detail .route-extension-research .photo-open').count(), 2);
      assert.doesNotMatch(await target.locator('#route-detail').innerText(), /四平台查图未取得|实拍待补/);
      for (const [index, frame] of frames.entries()) {
        const button = buttons.nth(index);
        const figure = button.locator('..');
        const checkFrame = async container => {
          const image = container.locator('img');
          assert.deepEqual(await readyImage(target, image, { scroll: true }), [414, 775]);
          assert.ok(await image.isVisible());
          assert.equal(await image.evaluate(element => element.currentSrc), new URL('assets/photos/eastlake-' + frame.name + '.jpg', url).href);
          assert.equal(await container.locator('.photo-match').innerText(), frame.score);
          const visible = await container.innerText();
          assert.ok(visible.includes('敬宾路参考 · ' + frame.caption));
          assert.ok(visible.includes(frame.limit));
          assert.match(visible, /同一视频.*水印非 GPS 定位.*当前路况/);
          assert.match(visible, /抖音发布于 2025-10-13 16:33.*红玫瑰/);
          assert.match(visible, /原作者版权，未声明开放许可/);
          assert.match(visible, /用户授权本站非商用公开展示，不代表已获原作者转载许可/);
          assert.ok(visible.includes('2026-12-12'));
          const original = container.getByRole('link', { name: /原始出处/ });
          assert.ok(await original.isVisible());
          assert.equal(await original.getAttribute('href'), 'https://www.douyin.com/video/7560621740272291130');
          assert.equal(await container.locator('a').count(), 1);
        };
        await checkFrame(figure);
        assert.equal(await figure.locator('.photo-kind').innerText(), '道路参考 · 精确路段待核');
        const prefix = path.join(screenshotDir, 'ride-eastlake-outskirts-' + frame.name);
        await figure.screenshot({ path: prefix + '-thumbnail-' + viewport + '.png' });
        await button.click();
        const dialog = target.locator('#photo-dialog[open]');
        await checkFrame(dialog);
        assert.ok(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth));
        await target.screenshot({ path: prefix + '-dialog-' + viewport + '.png' });
        if (await dialog.evaluate(element => element.scrollHeight > element.clientHeight)) {
          await dialog.getByRole('link', { name: /原始出处/ }).scrollIntoViewIfNeeded();
          await target.screenshot({ path: prefix + '-attribution-' + viewport + '.png' });
        }
        await dialog.locator('.photo-close').click();
        assert.equal(await dialog.count(), 0);
      }
      assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await gallery.screenshot({ path: path.join(screenshotDir, 'ride-eastlake-outskirts-photos-' + viewport + '.png') });
    };
    await page.selectOption('#region-filter','xianghu');
    assert.equal(await page.locator('.route-card').count(),1);
    assert.equal(await page.locator('.variant-picker button').count(),5);
    for (const id of ['xianghu-lakeside','xianghu-shanshan','xianghu-color','xianghu-hegong','xianghu-two-lakes']) {
      await page.locator(`[data-variant="${id}"]`).click();
      await waitMap(page, id);
      assert.equal(await page.locator('.route-card').count(),1);
      assert.equal(await page.locator('#map-container svg').count(),1);
      assert.equal(await page.locator('#route-detail .photo-open').count(),id==='xianghu-hegong'?3:['xianghu-color','xianghu-two-lakes'].includes(id)?5:0);
    }
    await page.locator('#selected-heading').scrollIntoViewIfNeeded();
    await page.screenshot({path:screenshotDir + '/ride-unified-xianghu-desktop.png'});
    await page.selectOption('#region-filter','all');
    await page.selectOption('#region-filter','wengjin');
    assert.equal(await page.locator('.route-card').count(),1);
    assert.equal(await page.locator('.variant-picker button').count(),3);
    for (const id of ['wengjin-short','wengjin-middle','wengjin-yanguan']) {
      await page.locator(`[data-variant="${id}"]`).click();
      assert.equal(await page.locator('#selected-heading h2').innerText(),routeLookup[id].title);
      assert.equal(await page.locator('.route-card').count(),1);
      assert.equal(await page.locator('#route-detail .photo-open').count(),3);
    }
    await page.locator('#route-detail .route-photos').scrollIntoViewIfNeeded();
    await readyImages(page, page.locator('#route-detail .photo-open img'));
    await page.screenshot({path:screenshotDir + '/ride-photo-wengjin-desktop.png'});
    await page.locator('#route-detail .photo-open').first().click();
    await readyImage(page, page.locator('#photo-dialog img'));
    assert.ok((await page.locator('#photo-dialog').innerText()).includes('具体拍摄段未标明'));
    await page.screenshot({path:screenshotDir + '/ride-photo-wengjin-modal.png'});
    await page.keyboard.press('Escape');
    await page.selectOption('#region-filter','all');
    await page.selectOption('#city-filter','hangzhou');
    await page.selectOption('#region-filter','westlake');
    assert.equal(await page.locator('.route-card').count(),1);
    assert.equal(await page.locator('.variant-picker button').count(),6);
    assert.equal(await page.locator('#selected-heading h2').innerText(),'西湖 × 梅灵南北路 · 茶山江景环线');
    assert.ok((await page.locator('.variant-picker').innerText()).includes('停车起点可能不同'));
    for(const id of ['westlake-road','westlake-tea-road','meiling-south-road','westlake-hills-loop']){
      await page.locator(`[data-variant="${id}"]`).click();
      await waitMap(page, id);
      assert.equal(await page.locator('.route-card').count(),1);
      assert.equal(await page.locator('#map-container svg').count(),1);
      assert.equal(await page.locator('#selected-heading h2').innerText(),routeLookup[id].title);
    }
    await page.locator('#selected-heading').scrollIntoViewIfNeeded();
    await page.screenshot({path:screenshotDir + '/ride-unified-westlake-desktop.png'});
    await page.locator('#map-container').scrollIntoViewIfNeeded();
    await page.screenshot({path:screenshotDir + '/ride-unified-westlake-map.png'});
    await page.selectOption('#region-filter','all');await page.selectOption('#city-filter','all');
    await page.evaluate(() => {location.hash='route=westlake-20261018';});
    await page.waitForFunction(()=>location.hash==='#route=westlake-hills-loop');
    await waitMap(page, 'westlake-hills-loop');
    assert.equal(await page.locator('#map-container svg').count(),1);
    assert.equal(await page.locator('img[src*="my-rides"]').count(),0);
    assert.equal(await page.locator('.parking-box .navigation-actions a').count(),4);
    for (const id of ids) {
      await select(page, id);
      assert.equal(await page.locator('#map-container svg').count(), 1);
      assert.ok(await page.locator('#map-container [data-poi] text').evaluateAll(ns=>ns.every(n=>/^(P|S|[FCRT]\d+|\d+)$/.test(n.textContent.trim()))),id);
      const firstSupply=page.locator('#map-container [data-poi="supply-0"]');
      await (await firstSupply.count()?firstSupply:page.locator('#map-container [data-poi="parking"]')).focus();
      await page.keyboard.press('Enter');
      assert.ok(await page.locator('#poi-popup').isVisible(),id);
      assert.ok(await page.evaluate(()=>document.querySelector('#poi-popup').getBoundingClientRect().top>=document.querySelector('#map-container').getBoundingClientRect().bottom),id+': details must sit below the map');
      assert.ok((await page.locator('#poi-popup b').innerText()).length>0);
      await page.locator('#close-poi').click();
      for(const badge of await page.locator('#route-detail .photo-match:not(.unscored)').allTextContents())assert.match(badge,/^\d+%$/);
      const locals=page.locator('#route-detail .photo-open img[src^="assets/photos/"]:visible');
      if(await locals.count()) await readyImages(page, locals);

      assert.equal(await page.locator('#map-container [data-poi="parking"]').count(), 1);
      const links = await page.locator('.navigation-actions a').evaluateAll(ns => ns.map(n => n.href));
      assert.ok(links.every(u => !/undefined|NaN/.test(u)), id);
      const a = new URL(links[2]), b = new URL(links[3]);
      assert.equal(a.searchParams.get('coordinate'), 'gaode'); assert.equal(a.searchParams.get('mode'), 'ride');
      assert.equal(b.pathname, '/marker'); assert.equal(b.searchParams.get('coord_type'), 'gcj02'); assert.equal(b.searchParams.get('title'),routeLookup[id].start.name); assert.equal(b.searchParams.get('location'),routeLookup[id].start.gcj[1]+','+routeLookup[id].start.gcj[0]); assert.ok(!b.searchParams.has('origin')); assert.ok(!b.searchParams.has('mode'));
      const parkingBaidu=new URL(links[1]);
      assert.equal(parkingBaidu.pathname,routeLookup[id].parking.namedNavigation?'/place/search':'/marker');
      assert.ok((await page.locator('.parking-box .nav-explainer').innerText()).includes('到这去'));
      assert.ok((await page.locator('.navigation-actions a').nth(3).innerText()).includes('查看骑行起点'));
      const complete=new URL(await page.locator('.full-route-open').getAttribute('href'));
      assert.equal(complete.protocol,'baidumap:',id);
      assert.equal(complete.searchParams.get('origin'),complete.searchParams.get('destination'),id);
      assert.equal(complete.searchParams.get('region'),navCity(routeLookup[id]),id);
      assert.ok(JSON.parse(complete.searchParams.get('viaPoints')).viaPoints.length>=3,id);
      assert.equal(await page.locator('.full-route-outbound').count(),/往返|折返/.test(routeLookup[id].shape)?1:0,id);
      assert.equal(await page.locator('.full-route-fallback').count(),1,id);
      const r = { ...routeLookup[id], point: routeLookup[id].start.gcj, fee: routeLookup[id].parking.feeType };
      assert.ok(a.searchParams.get('to').startsWith(r.point.join(',')));
      if (['nanhu', 'jinhua', 'canal'].includes(r.region)) { assert.equal(new URL(links[0]).searchParams.get('city'), r.city); assert.equal(new URL(links[1]).searchParams.get('region'), r.city); }
      if (r.fee !== 'free') assert.ok(!(await page.locator('.parking-box').innerText()).includes('¥0'));
    }

    await select(page,'jinhua-city');
    await page.locator('#map-container').scrollIntoViewIfNeeded();
    await page.screenshot({path:screenshotDir + '/ride-marker-jinhua-desktop.png'});
    await select(page,'qiandao-cafe');
    await page.locator('#route-detail .route-photos').scrollIntoViewIfNeeded();
    await page.screenshot({path:screenshotDir + '/ride-photo-qiandao-desktop.png'});
    await page.locator('#route-detail .photo-open').first().click();
    assert.ok((await page.locator('#photo-dialog').innerText()).includes('赛事期间'));
    await page.keyboard.press('Escape');
    await select(page,'xianghu-shanshan');
    assert.ok(await page.locator('#route-detail > .photo-empty').isVisible());

    // Switching from a lower detail section must reveal the new route heading.
    const assertRouteTop = async p => {
      await p.waitForFunction(() => {
        const heading = document.querySelector('#selected-heading').getBoundingClientRect();
        const header = document.querySelector('.site-header').getBoundingClientRect();
        return heading.top >= header.bottom && heading.top < header.bottom + 80;
      });
    };
    const switchFromSupply = async p => {
      await p.locator('[data-family="canal-streets"]').click();
      await assertRouteTop(p);
      await p.locator('.food-card').first().scrollIntoViewIfNeeded();
      assert.ok(await p.locator('#selected-heading').evaluate(e => e.getBoundingClientRect().top < 0));
      await p.locator('[data-family="wengjin-short"]').click();
      await assertRouteTop(p);
      await p.locator('[data-variant="wengjin-yanguan"]').click();
      await assertRouteTop(p);
      assert.equal(await p.locator('#selected-heading h2').innerText(), '翁金线 · 向盐官骑去');
    };
    await switchFromSupply(page);
    const beforeSave = await page.locator('#selected-heading').evaluate(e => e.getBoundingClientRect().top);
    await page.locator('[data-save="wengjin-yanguan"]').click();
    assert.ok(Math.abs(await page.locator('#selected-heading').evaluate(e => e.getBoundingClientRect().top) - beforeSave) < 16);
    await page.locator('[data-save="wengjin-yanguan"]').click();
    await page.selectOption('#city-filter', 'hangzhou');
    await page.selectOption('#parking-filter', 'night');
    assert.equal(await page.locator('#result-count').innerText(), '4 条主线 · 10 种里程方案');
    for (const id of ['westlake-nanshan-night','binjiang-wentao-night','binjiang-wentao-short-night','qianjiang-city-night']) {
      await select(page, id);
      assert.ok((await page.locator('.night-box').innerText()).includes('建议'));
      assert.equal(await page.locator('#map-container [data-poi="parking"]').count(), 1);
      assert.equal(await page.locator('#map-container [data-poi="start"]').count(), 1);
    }
    await page.selectOption('#city-filter', 'jiaxing');
    assert.deepEqual(await page.locator('#region-filter option').evaluateAll(ns => ns.map(n => n.value)), ['all', 'wengjin', 'nanhu', ...require('../research/jiaxing-expansion-20261027/manifest.json').map(r=>r.id)]);
    await page.selectOption('#region-filter', 'nanhu'); assert.equal(await page.locator('.route-card').count(), 1);
    assert.equal(await page.locator('.variant-picker button').count(), 2); await page.locator('[data-variant="nanhu-short"]').click();
    await page.selectOption('#city-filter', 'jinhua'); assert.equal(await page.locator('#region-filter').inputValue(), 'all');
    await page.selectOption('#city-filter', 'all'); await page.selectOption('#parking-filter', 'unknown'); assert.equal(await page.locator('.route-card').count(), 7);
    await page.selectOption('#lane-filter', 'dedicated'); assert.ok(await page.locator('#route-view').isHidden());
    await page.locator('#clear-filters').click(); assert.equal(await page.locator('.route-card').count(), 54);
    await page.locator('#route-library').scrollIntoViewIfNeeded();
    assert.ok(await page.locator('#route-list').evaluate(el => el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === 'auto'));
    await page.locator('.card-select').last().click();
    assert.ok(await page.locator('.route-card.selected').evaluate(el => { const c = el.getBoundingClientRect(), l = el.parentElement.getBoundingClientRect(); return c.top >= l.top - 2 && c.bottom <= l.bottom + 2; }));
    await page.locator('#route-list').focus(); await page.locator('#route-list').evaluate(el => { el.scrollTop = 0; });
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200); assert.ok(await page.locator('#route-list').evaluate(el => el.scrollTop > 0));
    await select(page, 'meiling-south-road');
    assert.equal(await page.locator('#route-detail .photo-open').count(), 2);
    await page.locator('#route-detail .photo-open').first().click();
    await readyImage(page, page.locator('#photo-dialog img'));
    assert.ok(await page.locator('#photo-dialog img').evaluate(i => i.complete && i.naturalWidth > 0));
    assert.ok((await page.locator('#photo-dialog').innerText()).includes('中午吃什么')); await page.keyboard.press('Escape');
    assert.ok(!await page.locator('#photo-dialog').evaluate(d => d.open));
    await page.locator('#route-detail .photo-open').nth(1).click(); await page.locator('.photo-close').click();
    await select(page, 'westlake-beishan-night'); assert.ok((await page.locator('.night-box').innerText()).includes('lit=yes'));
    await page.locator('#zoom-in').click(); assert.notEqual(await page.locator('#map-container svg').getAttribute('viewBox'), '0 0 1000 610');
    await page.locator('#reset-map').click(); assert.equal(await page.locator('#map-container svg').getAttribute('viewBox'), '0 0 1000 610');
    const downloading = page.waitForEvent('download'); await page.locator('#download-map').click(); const download = await downloading;
    assert.equal(await download.failure(), null); assert.ok(download.suggestedFilename().endsWith('.png'));
    assert.equal(await page.locator('#research-library').getAttribute('open'), null);
    assert.equal(await page.locator('#expansion-cards').isVisible(), false);
    assert.equal(await page.locator('#research-count').innerText(), '13');
    await page.locator('#research-library > summary').click();
    assert.equal(await page.locator('#expansion-cards').isVisible(), true);
    await checkResearchCities(page);
    await page.selectOption('#research-region', 'jiaxing');
    await page.locator('#research-library > summary').click();
    assert.equal(await page.locator('#expansion-cards').isVisible(), false);
    await page.locator('#research-library > summary').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#research-region').inputValue(), 'jiaxing');
    for (const [region, count] of [['jiaxing', 1], ['shaoxing', 2], ['hangzhou', 4]]) { await page.selectOption('#research-region', region); assert.equal(await page.locator('#expansion-cards .expansion-card').count(), count); }
    for(const id of ['badu-ginkgo-road','yigao-village-road']){
      await select(page,id);
      assert.ok((await page.locator('.parking-box').innerText()).includes(id.startsWith('badu')?'当前价格待入场确认':'默认免费'));
      assert.equal(await page.locator('.parking-box .navigation-actions a').count(),4);
      assert.equal(await page.locator('#map-container [data-poi="parking"]').count(),1);
      assert.equal(await page.locator('#map-container [data-poi="start"]').count(),1);
      if(id==='badu-ginkgo-road'){
        assert.equal(await page.locator('#route-detail .photo-open').count(),2);
        await page.locator('#route-detail .route-photos').scrollIntoViewIfNeeded();
        for (const [width] of await readyImages(page, page.locator('#route-detail .photo-open img'))) assert.equal(width, 1280);
        await page.screenshot({path:screenshotDir + '/ride-badu-photos-desktop.png'});
        await page.locator('#route-detail .photo-open').first().click();
        assert.ok((await page.locator('#photo-dialog').innerText()).includes('朱高祥'));
        await page.keyboard.press('Escape');
      }
      await page.locator('#map-container').scrollIntoViewIfNeeded();
      await page.screenshot({path:screenshotDir + '/ride-'+id+'-desktop.png'});
    }
    for (const id of ['lijiaxiang-guangfu','hefu-digang-road']) {
      await select(page,id);
      const expected=id==='lijiaxiang-guangfu'?3:1;
      assert.equal(await page.locator('#route-detail .photo-open').count(),expected);
      for(let photo=0;photo<expected;photo++){
        await page.locator('#route-detail .photo-open').nth(photo).click();
        assert.ok((await readyImage(page, page.locator('#photo-dialog img')))[0] >= 1512);
        assert.ok((await page.locator('#photo-dialog').innerText()).includes(id==='lijiaxiang-guangfu'?'源義信':'南湖田园鱼'));
        await page.keyboard.press('Escape');
      }
      await page.locator('#route-detail .route-photos').scrollIntoViewIfNeeded();
      await page.screenshot({path:screenshotDir + '/ride-'+id+'-photos-desktop.png'});
      const extension=page.locator('#route-detail .route-extension-research').first();
      await extension.locator('summary').first().click();
      const old=page.locator('[data-research-id="'+(id==='lijiaxiang-guangfu'?'huzhou-lijiaxiang-research':'huzhou-nanxun-research')+'"]');
      assert.equal(await old.locator('.parking-option').count(),id==='lijiaxiang-guangfu'?1:2);
      assert.ok(!(await old.innerText()).includes('上方2.4公里'));
      const links=await old.locator('.parking-option a').evaluateAll(ns=>ns.map(n=>n.href));
      assert.ok(links.every(u=>!u.includes('undefined')&&!u.includes('NaN')));
      await page.locator('#map-container').scrollIntoViewIfNeeded();
      await page.screenshot({path:screenshotDir + '/ride-'+id+'-desktop.png'});
    }
    await page.selectOption('#city-filter','shaoxing');
    await page.selectOption('#region-filter','eastlake');
    await waitMap(page, 'eastlake-outskirts');
    assert.equal(await page.locator('.route-card').count(),1);
    assert.equal(await page.locator('#selected-heading h2').innerText(),'东湖外围 · 湖山北路与敬宾路短线');
    assert.ok((await page.locator('#route-detail').innerText()).includes('不到东湖景区入口、不环湖'));
    assert.ok((await page.locator('.parking-box').innerText()).includes('路侧停车位默认免费'));
    assert.equal(await page.locator('#map-container [data-poi="start"]').count(),1);
    const eastNav=await page.locator('.navigation-actions a').evaluateAll(ns=>ns.map(n=>n.href));
    assert.ok(eastNav.some(u=>decodeURIComponent(u).includes('绍兴市')));
    assert.ok(eastNav.every(u=>!u.includes('undefined')&&!u.includes('NaN')));
    await page.locator('#map-container').scrollIntoViewIfNeeded();
    await page.screenshot({path:screenshotDir + '/ride-eastlake-map-desktop.png'});
    await checkEastlakePhotos(page, 'desktop');
    await page.selectOption('#region-filter','all');await page.selectOption('#city-filter','all');
    await select(page,'shuanglong-road');
    assert.ok((await page.locator('.parking-box').innerText()).includes('路侧停车位默认免费'));
    assert.ok((await page.locator('#route-detail').innerText()).includes('累计爬升未独立'));
    assert.equal(await page.locator('#map-container [data-poi="parking"]').count(),1);
    assert.equal(await page.locator('#map-container [data-poi="start"]').count(),1);
    await page.locator('#map-container').scrollIntoViewIfNeeded();
    await page.screenshot({path:screenshotDir + '/ride-shuanglong-map-desktop.png'});
    await select(page,'eastlake-outskirts');
    await page.locator('.route-extension-research>summary').click();
    assert.equal(await page.locator('#expansion-cards [data-research-id="shaoxing-eastlake-research"]').count(),0);
    const eastlake=page.locator('[data-research-id="shaoxing-eastlake-research"]');
    await readyImages(page, page.locator('.route-extension-research .photo-open img'));
    assert.ok((await eastlake.innerText()).includes('4小时内10元'));
    await eastlake.locator('.research-evidence summary').first().click();
    assert.ok((await eastlake.innerText()).includes('242米'));
    await eastlake.scrollIntoViewIfNeeded();
    await page.screenshot({path:screenshotDir + '/ride-eastlake-research-desktop.png'});
    await page.selectOption('#research-region', 'shaoxing'); await page.locator('[data-research-id="shaoxing-didang-research"] .research-preview summary').click(); assert.ok(await page.locator('[data-research-id="shaoxing-didang-research"] .research-preview img').isVisible());
    await page.locator('[data-research-id="shaoxing-eastlake-research"] .photo-open').first().click(); assert.ok((await page.locator('#photo-dialog').innerText()).includes('Logan Wenger')); await page.locator('.photo-close').click();
    await page.selectOption('#research-region', 'hangzhou');
    await select(page,'puyang-greenway');
    assert.ok((await page.locator('.parking-box').innerText()).includes('费用及取车时间须入场确认'));
    assert.equal(await page.locator('#map-container [data-poi="parking"]').count(),1);
    assert.equal(await page.locator('#route-detail .photo-open').count(),1);
    const puyangLinks=await page.locator('.navigation-actions a').evaluateAll(ns=>ns.map(n=>n.href));
    assert.equal(puyangLinks.length,8);
    for(const [index,count] of [[4,11],[5,5],[6,5],[7,5]]){
      const link=new URL(puyangLinks[index]);
      assert.equal(link.protocol,'baidumap:');assert.equal(link.searchParams.get('mode'),'riding');
      if(index===5||index===6) assert.notEqual(link.searchParams.get('origin'),link.searchParams.get('destination'));
      else assert.equal(link.searchParams.get('origin'),link.searchParams.get('destination'));
      assert.equal(JSON.parse(link.searchParams.get('viaPoints')).viaPoints.length,count);
    }
    assert.equal(await page.locator('.full-route-open').getAttribute('target'),null);
    assert.ok(puyangLinks.every(u=>!u.includes('undefined')&&!u.includes('NaN')));
    await page.locator('#selected-heading').scrollIntoViewIfNeeded();
    await page.screenshot({path:screenshotDir + '/ride-puyang-desktop.png'});
    assert.ok((await page.locator('.expansion-links a').evaluateAll(ns => ns.map(n => n.href))).every(u => !u.includes('/navigation?') && !u.includes('/direction?')));
    await select(page, 'nanhu-roads'); await page.locator('#selected-heading').scrollIntoViewIfNeeded(); await page.screenshot({ path: screenshotDir + '/ride-desktop.png' });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }), mobile = await context.newPage(); watch(mobile);
    await mobile.goto(url + '#route=nanhu-roads'); await mobile.waitForSelector('.route-card'); assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await mobile.locator('[data-save="nanhu-roads"]').click(); await mobile.reload(); assert.equal(await mobile.locator('#saved-count').innerText(), '1');
    await select(mobile,'meiling-south-road'); await mobile.locator('#route-detail .photo-open').first().click(); assert.ok(await mobile.locator('#photo-dialog').evaluate(d => d.open));
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await mobile.locator('.photo-close').click();
    await mobile.locator('#selected-heading').scrollIntoViewIfNeeded(); await mobile.screenshot({ path: screenshotDir + '/ride-mobile.png' });
    await select(mobile,'westlake-hills-loop');
    await mobile.locator('#selected-heading').scrollIntoViewIfNeeded();
    await mobile.screenshot({path:screenshotDir + '/ride-unified-westlake-mobile.png'});
    assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await select(mobile,'shuanglong-road');
    await mobile.locator('#map-container').scrollIntoViewIfNeeded();
    await mobile.screenshot({path:screenshotDir + '/ride-shuanglong-map-mobile.png'});
    assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await select(mobile,'eastlake-outskirts');
    await mobile.locator('#map-container').scrollIntoViewIfNeeded();
    await mobile.screenshot({path:screenshotDir + '/ride-eastlake-map-mobile.png'});
    await checkEastlakePhotos(mobile, 'mobile');
    assert.ok((await mobile.locator('#route-detail').innerText()).includes('不环湖'));
    assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await mobile.locator('.route-extension-research>summary').click();
    assert.equal(await mobile.locator('#route-detail .parking-option').count(),2);
    await mobile.locator('#route-detail .route-extension-research .photo-open').first().click();
    assert.ok((await mobile.locator('#photo-dialog').innerText()).includes('Logan Wenger'));
    await mobile.locator('.photo-close').click();
    await mobile.locator('.route-extension-research').scrollIntoViewIfNeeded();
    await mobile.screenshot({path:screenshotDir + '/ride-eastlake-merged-mobile.png'});
    await select(mobile,'jinhua-city');
    await mobile.locator('#map-container').scrollIntoViewIfNeeded();
    await mobile.screenshot({path:screenshotDir + '/ride-marker-jinhua-mobile.png'});
    await mobile.locator('#map-container [data-poi="supply-0"]').focus();
    await mobile.keyboard.press('Enter');
    assert.ok(await mobile.locator('#poi-popup').isVisible());
    assert.ok(await mobile.evaluate(()=>document.querySelector('#poi-popup').getBoundingClientRect().top>=document.querySelector('#map-container').getBoundingClientRect().bottom));
    await mobile.locator('#close-poi').click();
    await select(mobile,'binjiang-wentao-night');
    await mobile.locator('#route-detail .route-photos').scrollIntoViewIfNeeded();
    await mobile.screenshot({path:screenshotDir + '/ride-photo-binjiang-mobile.png'});
    await switchFromSupply(mobile);
    assert.equal(await mobile.locator('#expansion-cards').isVisible(), false);
    await mobile.locator('#research-library > summary').click();
    assert.equal(await mobile.locator('#expansion-cards').isVisible(), true);
    await checkResearchCities(mobile);
    await mobile.selectOption('#research-region', 'shaoxing'); assert.equal(await mobile.locator('#expansion-cards .expansion-card').count(), 2);
    await mobile.selectOption('#research-region', 'hangzhou'); assert.equal(await mobile.locator('#expansion-cards .expansion-card').count(), 4);
    await select(mobile,'puyang-greenway');
    const wholeRoute=mobile.locator('.full-route-open');
    await wholeRoute.scrollIntoViewIfNeeded();
    assert.equal(await wholeRoute.getAttribute('target'),null);
    await wholeRoute.evaluate(a=>a.addEventListener('click',event=>{event.preventDefault();a.dataset.requested=a.href;},{once:true}));
    await wholeRoute.click();
    const requested=new URL(await wholeRoute.getAttribute('data-requested'));
    assert.equal(requested.protocol,'baidumap:');
    assert.equal(JSON.parse(requested.searchParams.get('viaPoints')).viaPoints.length,11);
    await mobile.locator('.full-route-points > summary').click();
    assert.equal(await mobile.locator('.full-route-points li').count(),13);
    assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await mobile.locator('.full-route-points > summary').click();
    const fallback=new URL(await mobile.locator('.full-route-fallback').getAttribute('href'));
    assert.equal(JSON.parse(fallback.searchParams.get('viaPoints')).viaPoints.length,5);
    for(const selector of ['.full-route-outbound','.full-route-inbound']){
      const entry=mobile.locator(selector);
      assert.equal(await entry.getAttribute('target'),null);
      await entry.evaluate(a=>a.addEventListener('click',e=>{e.preventDefault();a.dataset.requested=a.href;},{once:true}));
      await entry.click();
      const leg=new URL(await entry.getAttribute('data-requested'));
      assert.notEqual(leg.searchParams.get('origin'),leg.searchParams.get('destination'));
      assert.equal(JSON.parse(leg.searchParams.get('viaPoints')).viaPoints.length,5);
    }
    await mobile.locator('.full-route-options > summary').click();
    assert.ok(await mobile.locator('.full-route-fallback').isVisible());
    await mobile.locator('.full-route-options > summary').click();
    await mobile.locator('.full-route-box').scrollIntoViewIfNeeded();
    await mobile.screenshot({path:screenshotDir + '/ride-puyang-full-route-mobile.png'});
    await mobile.locator('#selected-heading').scrollIntoViewIfNeeded();
    await mobile.screenshot({path:screenshotDir + '/ride-puyang-mobile.png'});
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for(const id of ['badu-ginkgo-road','yigao-village-road']){
      await select(mobile,id);
      await mobile.locator('#map-container').scrollIntoViewIfNeeded();
      await mobile.screenshot({path:screenshotDir + '/ride-'+id+'-mobile.png'});
      if(id==='badu-ginkgo-road'){
        await mobile.locator('#route-detail .route-photos').scrollIntoViewIfNeeded();
        for (const [width] of await readyImages(mobile, mobile.locator('#route-detail .photo-open img'))) assert.equal(width, 1280);
        await mobile.screenshot({path:screenshotDir + '/ride-badu-photos-mobile.png'});
      }

      assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    for (const id of ['lijiaxiang-guangfu','hefu-digang-road']) {
      await select(mobile,id);
      const expected=id==='lijiaxiang-guangfu'?3:1;
      assert.equal(await mobile.locator('#route-detail .photo-open').count(),expected);
      await mobile.locator('#route-detail .photo-open').first().click();
      assert.ok((await readyImage(mobile, mobile.locator('#photo-dialog img')))[0] >= 1512);
      await mobile.keyboard.press('Escape');
      await mobile.locator('#route-detail .route-photos').scrollIntoViewIfNeeded();
      await mobile.screenshot({path:screenshotDir + '/ride-'+id+'-photos-mobile.png'});
      await mobile.locator('#route-detail .route-extension-research').first().locator('summary').first().click();
      assert.equal(await mobile.locator('#route-detail .parking-option').count(),id==='lijiaxiang-guangfu'?1:2);
      await mobile.locator('#map-container').scrollIntoViewIfNeeded();
      await mobile.screenshot({path:screenshotDir + '/ride-'+id+'-mobile.png'});
      assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    for (const target of [page, mobile]) {
      for (const id of ['qiandao-shangjiang', 'qiandao-northeast', 'qiandao-center-short', 'qiandao-center-shangjiang', 'qiandao-lake-loop']) {
        await select(target, id);
        assert.match(await target.locator('#route-detail').innerText(), /实际收费及禁停/);
        if (id === 'qiandao-northeast') assert.match(await target.locator('#route-detail').innerText(), /1.43km.*推行/);
        await target.locator('#map-container').scrollIntoViewIfNeeded();
        await target.screenshot({path: screenshotDir + '/ride-' + id + '-' + (target === page ? 'desktop' : 'mobile') + '.png'});
        const downloading = target.waitForEvent('download');
        await target.locator('#download-map').click();
        const download = await downloading;
        assert.equal(await download.failure(), null);
        assert.ok(download.suggestedFilename().endsWith('.png'));
        assert.equal(await target.locator('#route-detail .photo-open').count(), routeLookup[id].photos.length);
        await readyImages(target, target.locator('#route-detail .photo-open img'));
        await target.locator('#route-detail .route-photos').scrollIntoViewIfNeeded();
        await target.screenshot({path: screenshotDir + '/ride-' + id + '-photos-' + (target === page ? 'desktop' : 'mobile') + '.png'});
        for (let i = 0; i < routeLookup[id].photos.length; i++) {
          await target.locator('#route-detail .photo-open').nth(i).click();
          await readyImage(target, target.locator('#photo-dialog img'));
          const p = routeLookup[id].photos[i];
          const dimensions = await target.locator('#photo-dialog img').evaluate(i => [i.naturalWidth, i.naturalHeight]);
          assert.deepEqual(dimensions, [p.pixelWidth, p.pixelHeight]);
          assert.ok((await target.locator('#photo-dialog').innerText()).includes(p.author));
          await target.keyboard.press('Escape');
        }
        await target.locator('.full-route-box').scrollIntoViewIfNeeded();
        await target.screenshot({path: screenshotDir + '/ride-' + id + '-navigation-' + (target === page ? 'desktop' : 'mobile') + '.png'});
        assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
    }
    for (const target of [page, mobile]) {
      await select(target, 'tongjianhu-south');
      await target.locator('#map-container').scrollIntoViewIfNeeded();
      assert.equal(await target.locator('#map-container [data-poi="parking"]').count(), 1);
      assert.equal(await target.locator('#map-container [data-poi="supply-0"]').count(), 1);
      assert.ok((await target.locator('#route-detail').innerText()).includes('封顶24元'));
      assert.ok((await target.locator('#route-detail').innerText()).includes('完整环线延伸'));
      assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await target.screenshot({path: screenshotDir + '/ride-tongjianhu-' + (target === page ? 'desktop' : 'mobile') + '.png'});
    }
    for (const target of [page, mobile]) {
      for (const id of ['jingshan-shuangxi-short','liangzhu-village-streets','chaoshan-roads','xiasha-greenway']) {
        await select(target, id);
        await target.locator('#map-container').scrollIntoViewIfNeeded();
        assert.equal(await target.locator('#map-container [data-poi="parking"]').count(), 1);
        assert.equal(await target.locator('#map-container [data-poi="start"]').count(), 1);
        assert.ok((await target.locator('#route-detail').innerText()).includes('原路书研究'));
        assert.ok((await target.locator('#route-detail').innerText()).includes('实际收费及禁停'));
        assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await target.screenshot({path:screenshotDir + '/ride-'+id+'-'+(target===page?'desktop':'mobile')+'.png'});
        await target.locator('#route-detail .route-photos').scrollIntoViewIfNeeded();
        assert.equal(await target.locator('#route-detail .photo-open').count(), routeLookup[id].photos.length);
        await readyImages(target, target.locator('#route-detail .photo-open img'));
        await target.screenshot({path:screenshotDir + '/ride-'+id+'-photos-'+(target===page?'desktop':'mobile')+'.png'});
        for(let i=0;i<routeLookup[id].photos.length;i++){
          await target.locator('#route-detail .photo-open').nth(i).click();
          await readyImage(target, target.locator('#photo-dialog img'));
          assert.ok((await target.locator('#photo-dialog').innerText()).includes(routeLookup[id].photos[i].author));
          await target.keyboard.press('Escape');
        }

      }
    }
    for (const target of [page, mobile]) {
      await select(target, 'qiandao-northeast');
      await target.selectOption('#region-filter', 'qiandao');
      assert.equal(await target.locator('.route-card').count(), 1);
      assert.equal(await target.locator('.route-card h3').innerText(), '千岛湖');
      assert.equal(await target.locator('#region-filter option[value^="qiandao"]').count(), 1);
      assert.equal(await target.locator('.variant-picker button').count(), 7);
      for (const id of ['qiandao-cafe','qiandao-peninsula','qiandao-shangjiang','qiandao-center-short','qiandao-center-shangjiang','qiandao-lake-loop','qiandao-northeast']) {
        const button = target.locator(`[data-variant="${id}"]`);
        assert.ok((await button.innerText()).includes(routeLookup[id].shortTitle));
        await button.focus();
        await target.keyboard.press('Enter');
        assert.equal(await target.locator('#selected-heading h2').innerText(), routeLookup[id].title);
        assert.equal(await target.locator('.route-card.selected').count(), 1);
        assert.equal(await target.locator('.route-card').count(), 1);
        assert.equal(await target.locator('#route-detail .photo-open').count(), routeLookup[id].photos.length);
      }
      await target.locator('.variant-picker').scrollIntoViewIfNeeded();
      await target.screenshot({path:screenshotDir + '/ride-qiandao-group-'+(target===page?'desktop':'mobile')+'.png'});
      assert.ok(await target.locator('.route-summary strong').evaluateAll(ns=>ns.every(n=>n.scrollWidth<=n.clientWidth+1)), 'long route summaries must wrap within their cells');
      assert.ok(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await target.selectOption('#distance-filter', 'easy');
      assert.equal(await target.locator('.variant-picker button').count(), 3);
      await target.selectOption('#distance-filter', 'long');
      assert.equal(await target.locator('.variant-picker button').count(), 4);
      await target.locator('#search').fill('东北湖区');
      assert.equal(await target.locator('.variant-picker button').count(), 1);
      assert.equal(await target.locator('#selected-heading h2').innerText(), routeLookup['qiandao-northeast'].title);
      await target.locator('#search').fill('没有这条千岛湖线路');
      assert.ok(await target.locator('#route-view').isHidden());
      await target.locator('#clear-filters').click();
      await select(target, 'qiandao-shangjiang');
      assert.equal(await target.locator('.variant-picker button').count(), 7);
    }
    for(const id of ids){
      await select(mobile,id);
      const full=mobile.locator('.full-route-open');
      await full.scrollIntoViewIfNeeded();
      assert.equal(await full.getAttribute('target'),null,id);
      assert.equal(await mobile.locator('.full-route-outbound').count(),/往返|折返/.test(routeLookup[id].shape)?1:0,id);
      assert.equal(await mobile.locator('.full-route-options').getAttribute('open'),null,id);
      await mobile.locator('.full-route-options > summary').click();
      assert.ok(await mobile.locator('.full-route-fallback').isVisible(),id);
      assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id);
      if(['xianghu-hegong','westlake-hills-loop','eastlake-outskirts','wengjin-yanguan'].includes(id)){
        await mobile.locator('.full-route-options > summary').click();
        await mobile.locator('.full-route-box').scrollIntoViewIfNeeded();
        await mobile.screenshot({path:screenshotDir + '/ride-navigation-'+id+'.png'});
      }
    }
    const huzhouIds = require('../research/huzhou-expansion-specs-20261027.json').map(s => s.id);
    const resetHuzhouFilters = async target => {
      await target.locator('#search').fill('');
      await target.selectOption('#city-filter', 'all');
      for (const name of ['region', 'distance', 'parking', 'lane']) await target.selectOption('#'+name+'-filter', 'all');
      if (await target.locator('#saved-filter').getAttribute('aria-pressed') === 'true') await target.locator('#saved-filter').click();
    };
    for (const target of [page, mobile]) {
      await resetHuzhouFilters(target);
      await select(target, 'taihu-nine-long');
      await target.selectOption('#region-filter', 'jiapu');
      assert.equal(await target.locator('.route-card').count(), 1);
      assert.equal(await target.locator('.variant-picker button').count(), 3);
      await resetHuzhouFilters(target);
      await select(target, 'yucun-north-road');
      await target.selectOption('#region-filter', 'yucun');
      assert.equal(await target.locator('.route-card').count(), 1);
      assert.equal(await target.locator('.variant-picker button').count(), 2);
      await resetHuzhouFilters(target);
      for (const id of huzhouIds) {
        await select(target, id);
        assert.equal(await target.locator('.full-route-open').count(), 1);
        assert.ok((await target.locator('.full-route-open').getAttribute('href')).startsWith('baidumap://'));
        assert.equal(await target.locator('#route-detail [data-research-id]').count(), 1);
        assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await target.locator('#map-container').scrollIntoViewIfNeeded();
        await target.screenshot({path:screenshotDir + '/ride-huzhou-'+id+'-'+(target===page?'desktop':'mobile')+'.png'});
      }
    }
    assert.deepEqual(errors, []);
    const jiaxingIds = require('../research/jiaxing-expansion-20261027/manifest.json').map(r=>r.id);
    for(const target of [page,mobile]){
      await target.selectOption('#city-filter','all');await target.selectOption('#region-filter','all');
      await target.selectOption('#parking-filter','all');await target.selectOption('#lane-filter','all');
      await target.selectOption('#distance-filter','all');await target.locator('#search').fill('');
      for(const id of jiaxingIds){
        await select(target,id);
        assert.equal(await target.locator('.full-route-open').count(),1,id);
        assert.equal(await target.locator('.full-route-outbound').count(),/往返/.test(routeLookup[id].shape)?1:0,id);
        assert.equal(await target.locator('#route-detail .photo-empty').count(),routeLookup[id].photos.length?0:1,id);
        assert.equal(await target.locator('#route-detail .photo-open').count(),routeLookup[id].photos.length,id);
        assert.ok(await target.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
      }
      await target.selectOption('#city-filter','jiaxing');
      assert.equal(await target.locator('.route-card').count(),15);
      for(const id of ['jiaxing-xiangjiadang','jiaxing-juanhu','jiaxing-nanbeihu']){
        await select(target,id);await target.locator('#map-container').scrollIntoViewIfNeeded();
        await target.screenshot({path:screenshotDir + '/ride-'+id+'-'+(target===mobile?'mobile':'desktop')+'.png'});
      }
    }
    const nanjingId = 'nanjing-wuxiangshan-road';
    for (const target of [page, mobile]) {
      await target.selectOption('#city-filter', { label: '南京' });
      assert.equal(await target.locator('.route-card').count(), 3);
      assert.equal(await target.locator('#region-filter option:checked').textContent(), '全部片区');
      await target.selectOption('#region-filter', 'nanjing-wuxiangshan');
      const card = target.locator(`[data-select="${nanjingId}"]`);
      await readyImage(target, card.locator('img'), { scroll: true });
      await card.click();
      await waitMap(target, nanjingId);
      assert.equal(await target.locator('#selected-heading h2').innerText(), routeLookup[nanjingId].title);
      assert.match(await target.locator('.parking-box').innerText(), /默认免费[\s\S]*40米/);
      const verifyRoadPhotos = async (id, count) => {
        const photos = routeLookup[id].photos;
        const buttons = target.locator(`#route-detail .photo-open[data-photo-owner="${id}"]`);
        assert.equal(photos.length, count);
        assert.equal(await buttons.count(), count);
        for (const [index, photo] of photos.entries()) {
          assert.deepEqual(await readyImage(target, buttons.nth(index).locator('img'), { scroll: true }), [photo.pixelWidth, photo.pixelHeight]);
        }
        await buttons.first().click();
        const dialog = target.locator('#photo-dialog');
        await readyImage(target, dialog.locator('img'));
        assert.equal(await dialog.locator('h3').innerText(), photos[0].caption);
        assert.ok((await dialog.innerText()).includes(photos[0].author));
        assert.equal(await dialog.getByRole('link', { name: /原始出处/ }).getAttribute('href'), photos[0].source);
        await dialog.locator('.photo-close').click();
      };
      await verifyRoadPhotos(nanjingId, 2);
      assert.equal(await target.locator('#map-container [data-poi="parking"]').count(), 1);
      assert.equal(await target.locator('#map-container [data-poi="start"]').count(), 1);
      const trip = async kind => new URL(await target.locator('.full-route-' + kind).getAttribute('href'));
      const outbound = await trip('outbound');
      const inbound = await trip('inbound');
      assert.equal(outbound.searchParams.get('destination'), inbound.searchParams.get('origin'));
      assert.equal(outbound.searchParams.get('region'), '南京市');
      const pendingDownload = target.waitForEvent('download');
      await target.locator('#download-map').click();
      const png = await pendingDownload;
      assert.equal(await png.failure(), null);
      assert.equal(fs.readFileSync(await png.path()).subarray(1, 4).toString(), 'PNG');
      assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await target.locator('#map-container').scrollIntoViewIfNeeded();
      await target.screenshot({ path: screenshotDir + '/ride-nanjing-wuxiangshan-' + (target === mobile ? 'mobile' : 'desktop') + '.png' });
      await target.selectOption('#region-filter', 'nanjing-laoshan');
      const laoshanCard = target.locator('[data-select="nanjing-laoshan-qizhen"]');
      await readyImage(target, laoshanCard.locator('img'), { scroll: true });
      await laoshanCard.click();
      assert.match(await target.locator('#selected-heading h2').innerText(), /老山七珍线/);
      assert.match(await target.locator('.parking-box').innerText(), /10.{0,3}元[\s\S]*99米/);
      await verifyRoadPhotos('nanjing-laoshan-qizhen', 3);
      const laoshanOutbound = await trip('outbound');
      const laoshanInbound = await trip('inbound');
      assert.equal(laoshanOutbound.searchParams.get('destination'), laoshanInbound.searchParams.get('origin'));
      await target.selectOption('#region-filter', 'nanjing-huanglongxian');
      const huanglongxianCard = target.locator('[data-select="nanjing-huanglongxian-road"]');
      await readyImage(target, huanglongxianCard.locator('img'), { scroll: true });
      await huanglongxianCard.click();
      assert.match(await target.locator('#selected-heading h2').innerText(), /黄龙岘茶谷路/);
      assert.match(await target.locator('.parking-box').innerText(), /免费[\s\S]*20米/);
      await verifyRoadPhotos('nanjing-huanglongxian-road', 3);
      assert.equal((await trip('open')).searchParams.get('region'), '南京市');
    }
    const guangzhouIds = ['guangzhou-bio-island-road', 'guangzhou-university-outer-road', 'guangzhou-haiou-road'];
    const guangzhouPhotoChecks = {
      'guangzhou-bio-zonda-day-road': { author: 'Zonda', dimensions: [1080, 1440], score: 60,
        source: 'https://www.xiaohongshu.com/explore/68fe157000000000070203ba',
        caption: /生物岛.*具体机位待核/, relation: /不能作为本方案全程现况或精确共线证明/ },
      'guangzhou-bio-zonda-night-sign': { author: 'Zonda', dimensions: [1080, 1440], score: 75,
        source: 'https://www.xiaohongshu.com/explore/68fe157000000000070203ba',
        caption: /星岛环南路指路牌路口参考.*机位待核/, relation: /不能证明全程照明/ },
      'guangzhou-bio-yaoyibai-xingdao-south-road': { author: '姚一白', dimensions: [1080, 1440], score: 75,
        source: 'https://www.xiaohongshu.com/explore/6afc2609000000002b033afb',
        caption: /星岛环南路.*过街.*机位待核/,
        relation: /具体路口及相机位置未独立核实.*照片不证明当前路况。用户授权本站非商用公开展示；原作者版权，未注明开放许可，未确认获得原作者授权/ },
      'guangzhou-university-science-center-20250623': { author: 'Jasonjiang.1998', dimensions: [4000, 3000], score: 80,
        source: 'https://commons.wikimedia.org/wiki/File:Aerial_View,_Guangdong_Science_Center_Section,_HEMC_Outer_Loop_West_Road_20250623.jpg',
        license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
        caption: /广东科学中心段/, relation: /机位没有独立GPS核验/ },
      'guangzhou-university-melo-outer-road': { author: 'melo', dimensions: [1080, 1440], score: 60,
        source: 'https://www.xiaohongshu.com/explore/6a366c3d000000001101ac5d',
        caption: /具体路段待核/, relation: /具体拍摄路段未核/ },
      'guangzhou-university-an-outer-road': { author: '安', dimensions: [1080, 1440], score: 60,
        source: 'https://www.xiaohongshu.com/explore/6a0d7447000000003601f8d4',
        caption: /大学城.*西南段对应位置待核/, relation: /不能确认照片位于本站西南段.*不能作为当前路况或全程通行证明/ },
      'guangzhou-haiou-island-road-reference': { author: '命运怎么就和我开玩笑', dimensions: [1080, 1440], score: 60,
        source: 'https://www.xiaohongshu.com/explore/6a51d677000000000803cf4f',
        caption: /整岛道路参考.*北段对应位置待核/, relation: /本站北段的对应位置待核/ },
      'guangzhou-haiou-tan90-riverside-road': { author: 'tan90', dimensions: [1080, 1440], score: 60,
        source: 'https://www.xiaohongshu.com/explore/6af9b7990000000016030b58',
        caption: /临江直道.*北段.*待核/,
        relation: /游客中心北段的对应位置待核.*照片不证明当前路况。用户授权本站非商用公开展示；原作者版权，未注明开放许可，未确认获得原作者授权/ },
      'guangzhou-haiou-zouzou-shaded-curve': { author: '爱自然的走走', dimensions: [1080, 1440], score: 60,
        source: 'https://www.xiaohongshu.com/explore/6a899292000000002603b65e',
        caption: /树荫弯道.*北段.*待核/,
        relation: /游客中心北段的对应位置待核.*照片不证明当前路况。用户授权本站非商用公开展示；原作者版权，未注明开放许可，未确认获得原作者授权/ },
    };
    const guangzhouGalleryIds = {
      'guangzhou-bio-island-road': ['guangzhou-bio-zonda-day-road', 'guangzhou-bio-zonda-night-sign', 'guangzhou-bio-yaoyibai-xingdao-south-road'],
      'guangzhou-university-outer-road': ['guangzhou-university-science-center-20250623', 'guangzhou-university-melo-outer-road', 'guangzhou-university-an-outer-road'],
      'guangzhou-haiou-road': ['guangzhou-haiou-island-road-reference', 'guangzhou-haiou-tan90-riverside-road', 'guangzhou-haiou-zouzou-shaded-curve'],
    };
    for (const target of [page, mobile]) {
      await target.selectOption('#city-filter', 'all');
      await target.selectOption('#region-filter', 'all');
      await target.selectOption('#parking-filter', 'all');
      await target.selectOption('#lane-filter', 'all');
      await target.selectOption('#distance-filter', 'all');
      await target.locator('#search').fill('');
      await target.selectOption('#city-filter', 'guangzhou');
      assert.equal(await target.locator('.route-card').count(), 3);
      await target.selectOption('#parking-filter', 'paid');
      assert.equal(await target.locator('.route-card').count(), 2);
      await target.selectOption('#parking-filter', 'unknown');
      assert.equal(await target.locator('.route-card').count(), 1);
      await target.selectOption('#parking-filter', 'all');
      for (const id of guangzhouIds) {
        const route = routeLookup[id];
        console.log('Checking Guangzhou', target === mobile ? '390' : '1440', id, basePath || '/');
        await target.selectOption('#region-filter', route.region);
        const card = target.locator(`[data-select="${id}"]`);
        // A lazy thumbnail may not start loading while the mobile page is still
        // scrolled to the previous route's photo dialog.
        await readyImage(target, card.locator('img'), { scroll: true });
        await card.click();
        await waitMap(target, id);
        assert.equal(await target.locator('#selected-heading h2').innerText(), route.title);
        assert.deepEqual(route.photos.map(photo => photo.id), guangzhouGalleryIds[id]);
        assert.equal(await target.locator('#route-detail .photo-empty').count(), route.photos.length ? 0 : 1);
        assert.equal(await target.locator('#route-detail .photo-open').count(), route.photos.length);
        assert.match(await target.locator('.parking-box').innerText(), /确认/);
        assert.equal(await target.locator('#map-container [data-poi="parking"]').count(), 1);
        assert.equal(await target.locator('#map-container [data-poi="start"]').count(), 1);
        for (const suffix of ['open', 'fallback', ...(/往返/.test(route.shape) ? ['outbound', 'inbound'] : [])]) {
          const link = new URL(await target.locator('.full-route-' + suffix).getAttribute('href'));
          assert.equal(link.searchParams.get('region'), '广州市');
          assert.equal(link.searchParams.get('coord_type'), 'gcj02');
          assert.equal(link.searchParams.get('mode'), 'riding');
          assert.ok(!/杭州|undefined|NaN/.test(decodeURIComponent(link.href)));
        }
        assert.equal(await target.locator('.full-route-outbound').count(), /往返/.test(route.shape) ? 1 : 0);
        const downloadEvent = target.waitForEvent('download', { timeout: 15000 });
        await target.locator('#download-map').click();
        const downloaded = await downloadEvent;
        assert.equal(await downloaded.failure(), null);
        assert.equal(fs.readFileSync(await downloaded.path()).subarray(1, 4).toString(), 'PNG');
        await target.waitForFunction(() => !document.querySelector('#toast').classList.contains('visible'));
        assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await target.locator('#map-container').scrollIntoViewIfNeeded();
        await target.screenshot({path: screenshotDir + '/ride-guangzhou-' + id + '-' + (target === mobile ? '390' : '1440') + '-' + (basePath ? 'subpath' : 'root') + '.png'});
        await target.locator('#map-container').screenshot({path: screenshotDir + '/ride-guangzhou-' + id + '-map-' + (target === mobile ? '390' : '1440') + '-' + (basePath ? 'subpath' : 'root') + '.png'});
        for (const [index, photo] of route.photos.entries()) {
          const expected = guangzhouPhotoChecks[photo.id];
          assert.ok(expected, `${photo.id}: gallery requires an independently reviewed expectation`);
          const suffix = (target === mobile ? '390' : '1440') + '-' + (basePath ? 'subpath' : 'root');
          const button = target.locator('#route-detail .photo-open').nth(index);
          const thumbnail = button.locator('img');
          const figure = button.locator('..');
          assert.deepEqual(await readyImage(target, thumbnail, { scroll: true }), expected.dimensions);
          assert.equal(new URL(await thumbnail.evaluate(img => img.currentSrc)).pathname, basePath + '/' + photo.src);
          const figureText = await figure.innerText();
          assert.ok(figureText.includes(expected.author));
          assert.match(figureText, expected.caption);
          assert.match(figureText, expected.relation);
          assert.ok(figureText.includes(expected.score + '%'));
          assert.ok(figureText.includes(expected.license || '原作者版权，未注明开放许可'));
          assert.equal(await figure.getByRole('link', { name: '原始出处 ↗' }).getAttribute('href'), expected.source);
          assert.equal(await figure.locator('a').count(), expected.licenseUrl ? 2 : 1);
          if (expected.licenseUrl) assert.equal(await figure.locator(`a[href="${expected.licenseUrl}"]`).count(), 1);
          await button.screenshot({path: screenshotDir + '/ride-guangzhou-' + photo.id + '-thumbnail-' + suffix + '.png'});
          if (photo.id === 'guangzhou-university-melo-outer-road') await button.screenshot({path: screenshotDir + '/ride-guangzhou-melo-thumbnail-' + suffix + '.png'});
          await button.click();
          const dialog = target.locator('#photo-dialog');
          assert.deepEqual(await readyImage(target, dialog.locator('img')), expected.dimensions);
          assert.equal(new URL(await dialog.locator('img').evaluate(img => img.currentSrc)).pathname, basePath + '/' + photo.src);
          const dialogText = await dialog.innerText();
          assert.ok(dialogText.includes(expected.author));
          assert.match(dialogText, expected.caption);
          assert.match(dialogText, expected.relation);
          assert.ok(dialogText.includes(expected.score + '%'));
          assert.ok(dialogText.includes(expected.license || '原作者版权，未注明开放许可'));
          assert.equal(await dialog.getByRole('link', { name: '查看原始出处 ↗' }).getAttribute('href'), expected.source);
          assert.equal(await dialog.getByRole('link', { name: '图片许可 ↗' }).count(), expected.licenseUrl ? 1 : 0);
          if (expected.licenseUrl) assert.equal(await dialog.getByRole('link', { name: '图片许可 ↗' }).getAttribute('href'), expected.licenseUrl);
          await target.screenshot({path: screenshotDir + '/ride-guangzhou-' + photo.id + '-photo-' + suffix + '.png'});
          if (photo.id === 'guangzhou-university-science-center-20250623') await target.screenshot({path: screenshotDir + '/ride-guangzhou-photo-' + suffix + '.png'});
          if (photo.id === 'guangzhou-university-melo-outer-road') await target.screenshot({path: screenshotDir + '/ride-guangzhou-melo-photo-' + suffix + '.png'});
          await dialog.locator('.photo-close').click({ timeout: 15000 });
        }
      }
    }
    const chaoshanChecks = [
      { id: 'shantou-nanbin-road', city: 'shantou', name: '汕头市', parking: 'free', distance: 9.1, returnRide: false, mainVia: 6, backupVia: 4 },
      { id: 'chaozhou-hanjiang-east-road', city: 'chaozhou', name: '潮州市', parking: 'paid', distance: 7.2, returnRide: true, mainVia: 8, backupVia: 7 },
      { id: 'jieyang-rongjiang-road', city: 'jieyang', name: '揭阳市', parking: 'paid', distance: 9.1, returnRide: false, mainVia: 6, backupVia: 4 },
    ];
    for (const target of [page, mobile]) {
      await target.selectOption('#region-filter', 'all');
      for (const expected of chaoshanChecks) {
        await target.selectOption('#city-filter', expected.city);
        await target.selectOption('#region-filter', expected.city);
        await target.selectOption('#parking-filter', expected.parking === 'free' ? 'paid' : 'free');
        assert.equal(await target.locator('.route-card').count(), 0);
        await target.selectOption('#parking-filter', expected.parking);
        assert.equal(await target.locator('.route-card').count(), 1);
        const card = target.locator(`[data-select="${expected.id}"]`);
        await readyImage(target, card.locator('img'), { scroll: true });
        assert.equal(new URL(await card.locator('img').evaluate(img => img.currentSrc)).pathname,
          basePath + '/assets/maps/' + expected.id + '.svg');
        await card.click();
        await waitMap(target, expected.id);
        assert.equal(await target.locator('#selected-heading h2').innerText(), routeLookup[expected.id].title);
        assert.equal(await target.locator('#selected-heading .km').innerText(), expected.distance.toFixed(1));
        assert.match(await target.locator('.parking-box .detail-label').innerText(),
          expected.parking === 'free' ? /免费停车/ : /收费停车/);
        for (const marker of ['parking', 'start']) {
          assert.equal(await target.locator(`#map-container [data-poi="${marker}"]`).count(), 1);
        }
        assert.equal(await target.locator('#route-detail .photo-open').count(), 0);
        assert.equal(await target.locator('#route-detail .photo-empty').count(), 1);
        await target.locator('.full-route-options summary').click();
        const linkFor = async kind => new URL(await target.locator('.full-route-' + kind).getAttribute('href'));
        const link = await linkFor('open'), backup = await linkFor('fallback');
        for (const uri of [link, backup]) {
          assert.equal(uri.searchParams.get('region'), expected.name);
          assert.equal(uri.searchParams.get('coord_type'), 'gcj02');
          assert.equal(uri.searchParams.get('mode'), 'riding');
          assert.equal(uri.searchParams.get('origin').split('|latlng:').at(-1),
            uri.searchParams.get('destination').split('|latlng:').at(-1));
        }
        const viaCount = uri => JSON.parse(uri.searchParams.get('viaPoints')).viaPoints.length;
        assert.equal(viaCount(link), expected.mainVia);
        assert.equal(viaCount(backup), expected.backupVia);
        assert.equal(await target.locator('.full-route-outbound').count(), Number(expected.returnRide));
        if (expected.returnRide) {
          const outbound = await linkFor('outbound'), inbound = await linkFor('inbound');
          assert.equal(outbound.searchParams.get('destination').split('|latlng:').at(-1),
            inbound.searchParams.get('origin').split('|latlng:').at(-1));
          assert.equal(outbound.searchParams.get('region'), expected.name);
        }
        const downloadEvent = target.waitForEvent('download', { timeout: 15000 });
        await target.locator('#download-map').click();
        const downloaded = await downloadEvent;
        assert.equal(await downloaded.failure(), null);
        assert.equal(fs.readFileSync(await downloaded.path()).subarray(1, 4).toString(), 'PNG');
        assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        const view = target === mobile ? '390' : '1440';
        const location = basePath ? 'subpath' : 'root';
        await target.locator('#map-container').screenshot({
          path: `${screenshotDir}/ride-${expected.id}-map-${view}-${location}.png`,
        });
        await target.selectOption('#parking-filter', 'all');
        await target.selectOption('#region-filter', 'all');
      }
    }
    const phoneSheet=await browser.newPage({viewport:{width:390,height:844}});
    watch(phoneSheet);
    await phoneSheet.goto(url+'experiments/jiaxing-baidu/');
    assert.equal(await phoneSheet.locator('section[data-route]').count(),13);
    assert.equal(await phoneSheet.locator('a[href^="baidumap:"]').count(),36);
    assert.ok(await phoneSheet.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await phoneSheet.locator('#jiaxing-juanhu summary').click();
    await readyImage(phoneSheet, phoneSheet.locator('#jiaxing-juanhu img'), { scroll: true });
    await phoneSheet.screenshot({path:screenshotDir + '/ride-jiaxing-phone-sheet-mobile.png'});
    await phoneSheet.close();
    assert.deepEqual(errors, []); console.log(JSON.stringify({ routes: ids.length, desktop: 1440, mobile: 390, errors }));
  } finally { if (browser) await browser.close(); server?.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
