const { webkit } = require('playwright');
const assert = require('node:assert/strict');
const read = name => require('node:fs').readFileSync(require('node:path').join(__dirname,'../Extension',name),'utf8');

function fixture(grid) {
  const nav = `<nav><a id="home" href="/home">Home</a><a href="/first" aria-label="Profile">Profile</a>
    <a href="/notifications" aria-label="2 notifications">Notifications</a>
    <a href="/first/communities">Communities</a><a href="/i/grok">Grok</a></nav>
    <button aria-label="Account menu"></button>`;
  const feed = `<header><div role="tablist"><button role="tab" aria-selected="true">Following</button></div></header>
    <div>${grid?'<textarea></textarea><input type="file"><button disabled>Post</button>'
      :'<form><textarea data-testid="tweetTextarea_0"></textarea></form>'}</div>
    <section><button id="updates">Show 3 posts</button>
      <article><button>Show 5 posts</button><div id="nested" style="height:20px;overflow:auto"><div style="height:400px"></div></div></article>
    </section>`;
  return `<!doctype html><style>body{margin:0;background:${grid?'black':'white'}} section{min-height:2000px}
    ${read('timeline.css')}</style><body><div>
    ${grid ? '<div>'+nav+'</div><main>'+feed+'</main>'
      : '<header role="banner">'+nav+'</header><main role="main"><div data-testid="primaryColumn">'+feed+'</div></main>'}
    </div><div id="layers"></div></body>`;
}

async function sidebar(page) {
  const click = name => page.getByRole('button',{name,exact:true}).click();
  const checkbox = name => page.getByRole('checkbox',{name,exact:true});
  const visible = () => page.locator('.shortcuts button:visible').evaluateAll(els=>els.map(el=>el.ariaLabel));
  const initial = ['Timeline','Mentions','Activity','Messages','Bookmarks','Explore','Lists'];
  assert.deepEqual(await visible(),initial);
  await click('Reading settings');
  assert.equal(await checkbox('Hide ads').isChecked(),true);
  assert.equal(await checkbox('Pull to refresh').isChecked(),true);
  await checkbox('Pull to refresh').uncheck();
  await click('Customize sidebar');
  await checkbox('Activity').uncheck();
  await checkbox('Likes').check();
  await checkbox('Communities').check();
  await checkbox('Grok').check();
  await checkbox('X settings').check();
  const chosen = [...initial.filter(name=>name!=='Activity'),'Likes','Communities','Grok','X settings'];
  assert.deepEqual(await visible(),chosen);
  await click('Done');
  await page.reload();
  await page.waitForSelector('html[data-plume-home]');
  assert.deepEqual(await visible(),chosen);
  await page.setViewportSize({width:390,height:365});
  const gear = page.locator('.gear');
  assert.ok((await gear.boundingBox()).y + (await gear.boundingBox()).height <= 365);
  await click('More');
  assert.equal(await page.locator('.sheet button[aria-label="Grok"]').count(),0);
  assert.equal(await page.locator('.sheet button[aria-label="Activity"]').isVisible(),true);
  await click('Customize sidebar');
  await checkbox('Timeline').uncheck();
  await click('Done');
  await page.locator('#updates').dispatchEvent('wheel',{deltaY:-200});
  assert.equal(await page.locator('.pull').isVisible(),false);
  await click('Reading settings');
  assert.equal(await checkbox('Pull to refresh').isChecked(),false);
  await click('Reset reading settings');
  assert.deepEqual(await visible(),chosen.slice(1));
  await page.evaluate(()=>document.querySelector('nav a[aria-label="Profile"]').href='/second');
  await click('Likes');
  await page.waitForURL('https://x.com/second/likes');
  await page.keyboard.press('Alt+3');
  await page.waitForURL('https://x.com/notifications');
  await click('More');
  await click('Customize sidebar');
  await click('Reset sidebar');
  await click('Done');
  assert.deepEqual(await visible(),initial);
  await click('Timeline');
  await page.waitForURL('https://x.com/home');
  await page.waitForSelector('html[data-plume-home]');
}

async function pull(page) {
  await page.setViewportSize({width:680,height:750});
  await page.evaluate(()=>{
    window.actions=[];
    document.addEventListener('click',e=>{
      e.preventDefault();
      actions.push(e.target.id);
      if (e.target.id==='updates') e.target.remove();
    });
  });
  const status = page.locator('.pull');
  const actions = ()=>page.evaluate(()=>window.actions);
  const wheel = (dy,opts={},target='section')=>page.locator(target).dispatchEvent('wheel',{bubbles:true,deltaY:dy,...opts});
  const rest = ()=>page.waitForTimeout(240);
  await wheel(-25);
  assert.equal(await status.innerText(),'Pull to refresh');
  await rest();
  assert.equal(await status.isVisible(),false);
  await page.evaluate(()=>scrollTo(0,450));
  await wheel(-60);
  await page.evaluate(()=>scrollTo(0,0));
  await wheel(-210);
  await rest();
  for (const opts of [{ctrlKey:true},{deltaX:240},{deltaMode:1}]) {
    await wheel(-200,opts);
    await rest();
  }
  await wheel(-160,{},'#nested');
  await rest();
  await wheel(-160);
  await wheel(8);
  await rest();
  await wheel(-160);
  await page.evaluate(()=>document.querySelector('[role=tab]').textContent='For you');
  await rest();
  await wheel(-160);
  await page.evaluate(()=>document.querySelector('nav a[aria-label="Profile"]').href='/other');
  await rest();
  await wheel(-160);
  await page.evaluate(()=>document.querySelector('textarea').value='Unsent draft');
  await rest();
  await wheel(-160);
  await rest();
  await page.evaluate(()=>document.querySelector('textarea').value='');
  await wheel(-160);
  await page.evaluate(()=>document.querySelector('#layers').innerHTML='<div role="dialog"></div>');
  await rest();
  await page.evaluate(()=>document.querySelector('#layers').replaceChildren());
  await page.locator('#plume-shell:not([inert])').waitFor({state:'attached'});
  assert.deepEqual(await actions(),[]);
  await page.mouse.move(310,250);
  await page.mouse.wheel(0,-60);
  await page.mouse.wheel(0,-85);
  await page.getByText('Release to refresh').waitFor();
  await page.waitForFunction(()=>actions.length===1);
  assert.deepEqual(await actions(),['updates']);
  await wheel(-180);
  await rest();
  assert.deepEqual(await actions(),['updates']);
  await page.waitForTimeout(1050);
  await wheel(-90);
  await wheel(-90);
  await wheel(0);
  await rest();
  assert.deepEqual(await actions(),['updates','home']);
  await page.evaluate(()=>{
    history.pushState({},'','/notifications');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await page.waitForTimeout(1250);
  await wheel(-180);
  await rest();
  assert.deepEqual(await actions(),['updates','home']);
}

(async()=>{
  const browser=await webkit.launch();
  try {
    for (const grid of [false,true]) {
      const page=await browser.newPage({viewport:{width:680,height:780},reducedMotion:grid?'reduce':'no-preference'});
      page.setDefaultTimeout(3500);
      const errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:fixture(grid)}));
      await page.addInitScript({content:`
        window.browser={storage:{local:{
          async get(){return JSON.parse(localStorage.getItem('prefs')||'{"reading":{"hideAds":true}}')},
          async set(data){localStorage.setItem('prefs',JSON.stringify(data))}
        }}};
        ${read('plume.js')}`});
      await page.goto('https://x.com/home');
      await page.waitForSelector('html[data-plume-home]');
      await sidebar(page);
      console.log('PASS sidebar personalization',grid?'grid':'classic');
      await pull(page);
      assert.deepEqual(errors,[]);
      console.log('PASS pull to refresh',grid?'grid':'classic');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
