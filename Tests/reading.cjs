const { webkit } = require('playwright');
const assert = require('node:assert/strict');
const read = name => require('node:fs').readFileSync(require('node:path').join(__dirname, '../Extension', name), 'utf8');

function fixture(grid) {
  const cell = (id, content) => grid
    ? `<li id="${id}"><div role="article">${content}</div></li>`
    : `<div id="${id}" data-testid="cellInnerDiv"><div>${content}</div></div>`;
  const post = (badge='',body='Post') => `<article ${grid?'role="none"':'data-testid="tweet"'}>
    <div><div data-testid="User-Name"><a href="/example"><span>Ad</span></a></div>
      <div>${badge}<button ${grid?'aria-label="More"':'data-testid="caret"'}>More</button></div>
    </div><div ${grid?'dir="auto"':'data-testid="tweetText"'}>${body}</div>
  </article>`;
  const rows = [
    cell('normal', post('', '<span>Promoted</span>')),
    cell('video', post('', '<div data-testid="placementTracking"><video></video></div>')),
    cell('placement','<div data-testid="placementTracking">'+post()+'</div>'),
    cell('badge',post('<span>Ad</span>')),
    cell('adlink',post('<a class="x-link text-secondary" href="/example">Ad</a>')),
    cell('wrappedlink',post('<span><a class="x-link text-secondary" href="/example"><span>Ad</span></a></span>')),
    cell('bodylink',post('', '<a class="x-link text-secondary" href="/example">Ad</a>')),
    cell('username',post().replace('<a href="/example">','<a class="x-link text-secondary" href="/example">')),
    cell('quoteLink',post('', '<div data-slot="embedded-tweet-frame">'+post('<a class="x-link text-secondary" href="/example">Ad</a>')+'</div>')),
    cell('promoted',post('<div><span>Promoted</span></div>')),
    cell('indicator',post('<span data-testid="promotedIndicator"></span>')),
    cell('quote',post('', '<div data-slot="embedded-tweet-frame">'+post('<span data-testid="promotedIndicator">Ad</span>')+'</div>')),
    cell('draft',post('<span>Ad</span>', '<textarea>Unsent</textarea>')),
    cell('late',post('<span id="label">Other</span>')),
  ].join('');
  return `<!doctype html><style>body{margin:0}section{min-height:2500px} ${read('timeline.css')}</style>
    <body><div><${grid?'div':'header role="banner"'}><nav><a href="/home">Home</a></nav>
    <button aria-label="Account menu"></button></${grid?'div':'header'}>
    <main role="main"><div ${grid?'':'data-testid="primaryColumn"'}>
    <header><div role="tablist"><button role="tab" aria-selected="true">Following</button></div></header>
    <section>${grid?'<ul>'+rows+'</ul>':rows}</section></div></main></div></body>`;
}

(async()=>{
  const browser=await webkit.launch();
  try {
    for (const grid of [false,true]) {
      const page=await browser.newPage({viewport:{width:692,height:800}});
      page.setDefaultTimeout(3000);
      const errors=[];
      page.on('pageerror',err=>errors.push(String(err)));
      await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:fixture(grid)}));
      await page.addInitScript({content:`
        let failures=1;
        window.browser={storage:{onChanged:{addListener(cb){window.notify=cb}},local:{
          async get(){
            if (failures-- > 0) throw Error('Storage starting');
            return JSON.parse(localStorage.getItem('saved')||'{"reading":{"counts":true}}');
          },
          async set(data){
            if (window.blocked || !window.retry++) throw Error('Busy');
            if (window.retry===2) await new Promise(r=>setTimeout(r,120));
            localStorage.setItem('saved',JSON.stringify(data));
          }
        }}};
        window.retry=0;
        ${read('plume.js')}
      `});
      const click=name=>page.getByRole('button',{name,exact:true}).click();
      const ads=page.getByRole('checkbox',{name:'Hide ads'});
      const marked=page.locator('[data-plume-ad]');
      await page.goto('https://x.com/home');
      await click('Reading settings');
      assert.equal(await ads.isChecked(),false);
      assert.equal(await page.getByLabel('Show interaction counts').isChecked(),true);
      assert.equal(await marked.count(),0);
      await ads.check();
      await page.locator('#badge article').waitFor({state:'hidden'});
      for (const id of ['placement','badge','promoted','indicator','adlink','wrappedlink']) {
        assert.ok(await page.locator('#'+id).evaluate(el=>el.offsetHeight<=1),id);
      }
      for (const id of ['normal','video','quote','draft','late','bodylink','username','quoteLink']) {
        assert.equal(await page.locator('#'+id+' article').first().isVisible(),true,id);
      }
      await page.locator('#adlink a.text-secondary').evaluate(el=>el.firstChild.data='1m');
      await page.locator('#adlink article').waitFor({state:'visible'});
      await page.locator('#adlink a.text-secondary').evaluate(el=>el.firstChild.data='Ad');
      await page.locator('#adlink article').waitFor({state:'hidden'});
      await page.locator('#placement').evaluate(el=>{
        const incoming=el.cloneNode(true);
        incoming.id='incoming';
        incoming.removeAttribute('data-plume-ad');
        el.after(incoming);
      });
      await page.locator('#incoming[data-plume-ad]').waitFor({state:'attached'});
      await page.locator('#label').evaluate(el=>el.firstChild.data='Ad');
      await page.locator('#late article').waitFor({state:'hidden'});
      await page.locator('#late').evaluate(el=>el.innerHTML=document.querySelector('#normal').innerHTML);
      await page.locator('#late article').waitFor({state:'visible'});
      await click('A+');
      await page.getByLabel('Compact rows').uncheck();
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('saved')||'{}').reading?.compact===false);
      await page.reload();
      await click('Reading settings');
      assert.equal(await ads.isChecked(),true);
      assert.equal(await page.locator('output').textContent(),'15 px');
      assert.equal(await page.getByLabel('Compact rows').isChecked(),false);
      assert.equal(await page.locator('#placement article').isVisible(),false);
      await click('Show original X layout');
      assert.equal(await page.locator('#placement article').isVisible(),true);
      await click('Restore Plume');
      await click('Reading settings');
      await page.evaluate(()=>window.notify({reading:{newValue:{size:18,hideAds:false,counts:false}}},'local'));
      assert.equal(await ads.isChecked(),false);
      assert.equal(await page.locator('output').textContent(),'18 px');
      assert.equal(await page.locator('#placement article').isVisible(),true);
      await page.evaluate(()=>window.blocked=true);
      await ads.check();
      await page.getByText(/Couldn’t save settings/).waitFor();
      await page.evaluate(()=>window.blocked=false);
      await click('Reset reading settings');
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('saved')).reading?.size===14);
      await page.reload();
      await click('Reading settings');
      assert.equal(await ads.isChecked(),false);
      assert.equal(await page.locator('#badge article').isVisible(),true);
      assert.deepEqual(errors,[]);
      console.log('PASS ads and reading persistence',grid?'grid':'classic');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
