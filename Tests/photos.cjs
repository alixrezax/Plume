const { webkit } = require('playwright');
const assert = require('node:assert/strict');
const read = name => require('node:fs').readFileSync(require('node:path').join(__dirname,'../Extension',name),'utf8');

const sizes = {portrait:[600,1000], landscape:[960,540], square:[640,640]};
function fixture(grid) {
  function photo(shape, index=1) {
    const img = `<img src="https://pbs.twimg.com/media/${shape}">`;
    const content = grid
      ? (shape==='landscape' ? img : `<div class="x-image-shimmer">${img}</div>`)
      : `<div data-testid="tweetPhoto">${img}</div>`;
    const link = `<a href="/sample/status/123/photo/${index}">${content}</a>`;
    // X reserves the frame before the image loads. The link only fills that frame.
    return grid
      ? `<div class="frame" style="aspect-ratio:${shape==='landscape'?'16/9':'1/1'}"><div class="fill">${link}</div></div>`
      : `<div class="frame"><div style="padding-bottom:${shape==='landscape'?56.25:100}%"></div><div class="fill">${link}</div></div>`;
  }
  const row = (id,html)=>`<article id="${id}" ${grid?'role="none"':'data-testid="tweet"'}>
      <img src="https://pbs.twimg.com/profile_images/sample" width="36" height="36">
      ${html}<div class="actions">Reply</div></article>`;
  return `<!doctype html><style>
    body{margin:0}.frame{width:100%;position:relative;overflow:hidden}
    .fill{position:absolute;inset:0}.fill a,.fill div,.fill img{display:block;width:100%;height:100%}
    .fill img{object-fit:cover}.gallery{display:flex;gap:5px;overflow:auto}.gallery .frame{flex:none;width:60%}
    ${read('timeline.css')}</style><body><div>
    <${grid?'div':'header role="banner"'}><nav><a href="/home">Home</a></nav>
      <button aria-label="Account menu"></button></${grid?'div':'header'}>
    <main role="main"><div ${grid?'':'data-testid="primaryColumn"'}>
      <header><div role="tablist"><button role="tab" aria-selected="true">Following</button></div></header>
      <section>${Object.keys(sizes).map(shape=>row(shape,photo(shape))).join('')}
      ${row('pair','<div class="gallery">'+photo('portrait')+photo('landscape',2)+'</div>')}
      ${row('lazy','<div class="gallery" aria-roledescription="carousel">'+photo('portrait')+'</div>')}
      ${row('mixed',photo('landscape')+'<video></video>')}
      ${row('unknown','<div style="height:410px;position:relative">'+
          '<div class="fill"><a href="/sample/status/123/photo/1"><img src="https://pbs.twimg.com/media/portrait"></a></div></div>')}
      </section>
    </div></main></div></body>`;
}
(async()=>{
  const browser=await webkit.launch();
  try {
    for (const grid of [true,false]) {
      const page=await browser.newPage({viewport:{width:692,height:820}});
      page.setDefaultTimeout(3000);
      const errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      await page.route('**/*',route=>{
        if (route.request().resourceType()==='image') {
          const [w,h]=sizes[route.request().url().split('/').pop()]||[36,36];
          return route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
            <rect width="100%" height="100%" fill="#8ac"/><rect width="100%" y="90%" height="10%" fill="#e85"/></svg>`});
        }
        return route.fulfill({contentType:'text/html',body:fixture(grid)});
      });
      await page.addInitScript({content:read('plume.js')});
      await page.goto('https://x.com/home');
      await page.waitForSelector('html[data-plume-previews][data-plume-home]');
      const measure=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.fill'),fill=>{
        const rect=el=>el.getBoundingClientRect();
        const frame=rect(fill.parentElement);
        const link=rect(fill.querySelector('a'));
        const img=rect(fill.querySelector('img'));
        return {id:fill.closest('article').id,height:frame.height,width:frame.width,
          gap:frame.bottom-Math.min(img.bottom,link.bottom),overflow:Math.max(img.right,link.right)-frame.right};
      }));
      for (const item of await measure()) {
        assert.ok(Math.abs(item.gap)<1 && Math.abs(item.overflow)<1,JSON.stringify(item));
      }
      await page.waitForFunction(()=>['portrait','square','landscape'].every(id=>
        document.querySelector('#'+id+' .frame').offsetHeight===210));
      for (const {id,height,width} of await measure()) {
        if (Object.hasOwn(sizes,id)) {
          const [w,h]=sizes[id];
          assert.ok(height<=211 && Math.abs(width/height-w/h)<0.01,id);
        } else if (id==='unknown') assert.equal(height,410);
        else assert.ok(height>210,id);
      }
      const click = name=>page.getByRole('button',{name,exact:true}).click();
      await click('Reading settings');
      await page.getByLabel('Shorter media previews').uncheck();
      await page.waitForFunction(()=>document.querySelector('#portrait .frame').offsetHeight>400);
      await page.getByLabel('Shorter media previews').check();
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>document.querySelector('#portrait .frame').offsetHeight===210);
      await page.locator('#square .fill a').click();
      await page.waitForURL('https://x.com/sample/status/123/photo/1');
      await page.goBack();
      await page.waitForSelector('html[data-plume-home]');
      // Reuse a visible row for another shape, then add a second slide.
      await page.locator('#portrait .fill img').evaluate(img=>img.src='https://pbs.twimg.com/media/landscape');
      await page.waitForFunction(()=>document.querySelector('#portrait .frame').offsetWidth>350 &&
        document.querySelector('#portrait .frame').offsetHeight===210);
      await page.locator('#portrait .frame').evaluate(el=>el.after(el.cloneNode(true)));
      await page.waitForFunction(()=>[...document.querySelectorAll('#portrait .frame')].every(el=>el.offsetHeight>400));
      await page.setViewportSize({width:360,height:660});
      for (const item of await measure()) {
        assert.ok(Math.abs(item.gap)<1 && Math.abs(item.overflow)<1,JSON.stringify(item));
      }
      assert.deepEqual(errors,[]);
      console.log('PASS photo sizing',grid?'grid':'classic');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
