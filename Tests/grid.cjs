const { webkit } = require('playwright');
const assert = require('node:assert/strict');
const read = name => require('node:fs').readFileSync(require('node:path').join(__dirname, '../Extension', name), 'utf8');

// The grid rollout uses a sibling navigation column, a native form and
// virtualized list items. Its tabs also have a hidden copy for sizing.
const grid = `<div class="frame">
  <div class="left"><div><div>
    <nav aria-label="Primary"><a href="/home">Home</a><a aria-label="Profile" href="/second">Profile</a></nav>
    <a id="sidebar-compose-post" href="/compose/post">Post</a>
  </div><button aria-label="Account menu" type="button"></button></div></div>
  <div class="right"><main><div>
    <header><div><div role="tablist">
      <button role="tab" aria-selected="true"><span aria-hidden="true">Following</span><span>Following</span></button>
      <button role="tab" aria-selected="false"><span aria-hidden="true">For you</span><span>For you</span></button>
    </div></div></header>
    <div><form><textarea></textarea></form></div>
    <div><section><ul>
      <li><button>Show 3 posts</button></li>
      <li><h2>Who to follow</h2></li><li><button aria-label="Follow @demo">Follow</button></li>
      <li><div role="article"><article role="none">
        <div dir="auto">Sample post</div>
        <div role="group"><button class="x-engagement-button"><span><svg></svg><span>4</span></span></button></div>
      </article></div></li>
    </ul></section></div>
  </div></main><aside>Explore</aside></div>
</div>`;
const classic = `<header role="banner"><nav><a href="/home">Home</a>
  <a data-testid="AppTabBar_Profile_Link" href="/first">Profile</a></nav>
  <button data-testid="SideNav_AccountSwitcher_Button" aria-label="Account menu"></button></header>
  <main role="main"><div data-testid="primaryColumn">
    <div role="tablist"><button role="tab" aria-selected="true">For you</button></div>
    <section><article data-testid="tweet">Classic post</article></section>
  </div></main>`;

(async () => {
  const browser = await webkit.launch();
  try {
    for (const width of [560, 692, 1280]) {
      const page = await browser.newPage({viewport:{width, height:850}});
      page.setDefaultTimeout(3000);
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      await page.route('**/*', r => r.fulfill({contentType:'text/html',body:`<!doctype html>
        <style>body{margin:0;background:${width===560?'white':'black'}}.frame{display:grid;grid-template-columns:72px 600px}
        [role=menu]{position:fixed;top:74px;left:90px;z-index:10}.right{display:grid}main{max-width:600px}section{height:2000px}${read('timeline.css')}</style>
        <body><div id="root">${grid}</div></body>`}));
      await page.addInitScript({content:read('plume.js')});
      await page.goto('https://x.com/home');
      const button = name => page.getByRole('button',{name,exact:true});
      const top = page.locator('#plume-shell .plume-bar small');
      await top.waitFor();
      assert.equal(await top.textContent(),'Following');
      for (const selector of ['.left','aside','form','main header','main h2','[aria-label="Follow @demo"]','.x-engagement-button svg + span']) {
        assert.equal(await page.locator(selector).isVisible(),false,selector);
      }
      assert.equal((await page.locator('main').boundingBox()).width,Math.min(760,width)-(await page.locator('.rail').boundingBox()).width);
      assert.equal(await page.locator('article').isVisible(),true);
      assert.equal(await page.locator('[data-plume-updates]').count(),1);
      assert.equal(await page.locator('html[data-plume-dark]').count(),width===560?0:1);
      await button('Choose timeline').click();
      await button('For you').waitFor();
      await page.keyboard.press('Escape');
      await button('Reading settings').click();
      await button('Show original X layout').click();
      assert.equal(await page.locator('.left').isVisible(),true);
      await page.locator('textarea').fill('Keep my draft');
      await button('Restore Plume').click();
      assert.equal(await page.locator('textarea').isVisible(),true);
      assert.equal(await page.locator('textarea').inputValue(),'Keep my draft');

      // X can render the editor, sizing mirror and upload tools without a form.
      await page.locator('form').evaluate(form=>{
        form.parentElement.outerHTML=`<div role="search"><textarea id="search"></textarea></div>
          <div id="composer"><div><textarea placeholder="Share a post"></textarea>
          <span aria-hidden="true">Share a post</span></div>
          <input type="file"><button disabled>Post</button></div>`;
      });
      const composer=page.locator('#composer'), field=composer.locator('textarea');
      await composer.waitFor({state:'hidden'});
      assert.ok(await page.locator('#search').isVisible());
      assert.ok(await page.locator('article').isVisible());
      await button('Compose').click({trial:true});
      await field.evaluate(el=>{el.value='Restored draft';el.dispatchEvent(new Event('input',{bubbles:true}))});
      await composer.waitFor();
      assert.equal(await field.inputValue(),'Restored draft');
      await field.fill('');
      assert.ok(await composer.isVisible());
      await field.blur();
      await composer.waitFor({state:'hidden'});
      await composer.locator('input').setInputFiles({name:'sample.jpg',mimeType:'image/jpeg',buffer:Buffer.from('sample')});
      await composer.waitFor();
      await composer.locator('input').setInputFiles([]);
      await composer.waitFor({state:'hidden'});
      await composer.evaluate(el=>el.innerHTML='<button>Unrelated control</button>');
      await button('Unrelated control').waitFor();

      await page.evaluate(({grid,classic}) => {
        let second = true;
        document.addEventListener('click',e=>{
          if (!e.target.closest('[aria-label="Account menu"]')) return;
          const menu = document.createElement('div');
          menu.role='menu';
          menu.innerHTML='<button>Other account</button>';
          menu.onclick=()=>{
            document.querySelector('#root').innerHTML=second ? classic : grid;
            second=!second;
            menu.remove();
          };
          document.body.append(menu);
        });
      },{grid,classic});
      for (const label of ['For you','Following']) {
        await button('Switch accounts').click();
        await button('Other account').click();
        await page.waitForFunction(label=>document.querySelector('.plume-bar small').textContent===label,label);
        assert.equal(await page.locator('html[data-plume-home] #plume-shell:not([hidden])').count(),1);
        assert.equal(await page.locator('[data-plume-rail]').count(),1);
      }
      await page.locator('#root').evaluate(n=>n.innerHTML='<main><nav><a href="/home">Home</a></nav><article>Other page</article></main>');
      await page.locator('#plume-shell[hidden]').waitFor({state:'attached'});
      assert.equal(await page.locator('html[data-plume]').count(),0);
      assert.deepEqual(errors,[]);
      console.log('PASS grid account switch',width);
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
