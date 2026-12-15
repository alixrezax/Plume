const {webkit} = require('playwright');
const assert = require('node:assert/strict');
const source = name => require('node:fs').readFileSync(require('node:path').join(__dirname,'../Extension',name),'utf8');
const fixture = `<!doctype html><style>
body{margin:0} #react-root {display:flex} section {min-height:6000px}
${source('timeline.css')}</style>
<body><div id="react-root"><header role="banner"><a href="/home">Home</a></header>
<main role="main"><div data-testid="primaryColumn">
<div role="tablist"><button role="tab" aria-selected="true">Following</button><button role="tab" aria-selected="false">For you</button></div>
<section><article data-testid="tweet"><button>Show 55 posts</button></article></section>
</div></main></div><div id="layers"></div></body>`;
(async()=>{
 const browser=await webkit.launch();
 try {
  for(const [mode,width] of [['cold',692],['in-place',1280],['cold',460]]){
   const page=await browser.newPage({viewport:{width,height:780}});
   page.setDefaultTimeout(3000);
   const errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:fixture}));
   const inject=()=>page.addScriptTag({content:source('plume.js')});
   await page.goto('https://x.com/home');
   if(mode==='in-place') await page.evaluate(()=>{
     document.documentElement.setAttribute('data-plume','');
     document.documentElement.setAttribute('data-plume-home','');
     document.querySelector('[role="tablist"]').setAttribute('data-plume-tabs','');
     document.body.insertAdjacentHTML('beforeend','<div id="plume-shell" data-home-promos-ready><div class="plume-bar"></div></div>');
   });
   await inject();
   await page.waitForSelector('html[data-plume-home]');
   await inject();
   const bubble=page.locator('.plume-floating');
   const inline=page.locator('[data-plume-updates]');
   const scroll=y=>page.evaluate(y=>scrollTo(0,y),y);
   const load=()=>page.evaluate(()=>{
     const b=document.createElement('button');
     b.innerHTML='<span>Show 105 posts</span>';
     b.onclick=()=>{window.loads=(window.loads||0)+1;b.remove()};
     document.querySelector('section').prepend(b);
   });
   const hidden=()=>bubble.waitFor({state:'hidden'});
   const visible=()=>bubble.waitFor({state:'visible'});
   assert.equal(await bubble.count(),1);
   await scroll(1200);
   await hidden();
   await scroll(0);
   await load();
   await inline.waitFor();
   await hidden();
   const bar=await page.locator('.plume-bar').boundingBox();
   for(const y of [12,420,2540]){
     await scroll(y);
     await visible();
     const rect=await bubble.boundingBox();
     assert.equal(rect.height,30);
     assert.ok(Math.abs(rect.y-bar.height-9)<1);
     assert.ok(Math.abs(rect.x+rect.width/2-bar.x-bar.width/2)<1);
     assert.equal(await inline.isVisible(),false);
     assert.equal(await page.getByRole('button',{name:'Show 105 posts'}).count(),1);
   }
   await inline.locator('span').evaluate(n=>n.firstChild.data='Show 106 posts');
   await page.waitForFunction(()=>document.querySelector('.plume-floating').textContent==='Show 106 posts');
   await scroll(0);
   await inline.waitFor();
   await hidden();
   await scroll(1200);
   await visible();
   await bubble.click();
   await page.waitForFunction(()=>window.loads===1 && scrollY===0);
   await hidden();
   // X can mount the prompt while we're already scrolled, then recycle it.
   await scroll(1800);
   await load();
   await visible();
   await inline.evaluate(el=>el.remove());
   await scroll(2600);
   await visible();
   await bubble.press('Enter');
   await page.waitForFunction(()=>scrollY===0);
   await load();
   await page.waitForFunction(()=>window.loads===2);
   await hidden();
   // After changing feeds a cached label must never follow us.
   await load();
   await inline.waitFor();
   await scroll(2000);
   await visible();
   await inline.evaluate(el=>el.remove());
   await page.evaluate(()=>document.querySelectorAll('[role=tab]').forEach((el,i)=>el.setAttribute('aria-selected',String(i===1))));
   await hidden();
   await load();
   await visible();
   await inline.evaluate(b=>b.textContent='Show more');
   await hidden();
   await page.evaluate(()=>document.querySelector('section > button').textContent='Show 7 posts');
   await visible();
   await page.evaluate(()=>{
     history.pushState({},'','/notifications');
     window.dispatchEvent(new PopStateEvent('popstate'));
   });
   await hidden();
   assert.equal(await page.evaluate(()=>window.loads),2);
   assert.deepEqual(errors,[]);
   console.log('PASS floating updates',mode,width);
   await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
