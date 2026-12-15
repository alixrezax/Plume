const {webkit} = require('playwright');
const assert = require('node:assert/strict');
const source = name => require('node:fs').readFileSync(require('node:path').join(__dirname,'../Extension',name),'utf8');
const fixture = `<!doctype html><style>
body{margin:0} #react-root{display:flex} section{min-height:3000px}
#layers{position:fixed;top:60px;left:90px}
${source('timeline.css')}</style>
<body><div id="react-root"><header role="banner"><div><nav>
<a href="/home">Home</a><a href="/first" data-testid="AppTabBar_Profile_Link">Profile</a>
</nav><div id="wrapper"><button aria-label="Account menu" data-testid="SideNav_AccountSwitcher_Button">
<img src="https://pbs.twimg.com/profile_images/first_mini.jpg"></button></div></div></header>
<main role="main"><div data-testid="primaryColumn">
<div role="tablist"><button role="tab" aria-selected="true">Following</button></div>
<section><button>Show 12 posts</button></section>
</div></main></div><div id="layers"></div></body>`;
(async()=>{
 const browser=await webkit.launch();
 try {
  for(const [width,height,mode] of [[692,908,'desktop'],[480,570,'label'],[1280,800,'in-place']]){
   const page=await browser.newPage({viewport:{width,height}});
   page.setDefaultTimeout(3000);
   const errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.route('**/*',r=>r.request().resourceType()==='image'?r.abort():r.fulfill({contentType:'text/html',body:fixture}));
   await page.goto('https://x.com/home');
   await page.evaluate(mode=>{
     const profile=document.querySelector('a[href="/first"]');
     const trigger=document.querySelector('[aria-label="Account menu"]');
     if(mode==='label') trigger.removeAttribute('data-testid');
     const layers=document.querySelector('#layers');
     window.opens=0;
     profile.onclick=e=>{e.preventDefault();window.visited=profile.pathname};
     trigger.onclick=()=>{
       window.opens++;
       const choice=document.createElement('button');
       const other=profile.pathname==='/first'?'second':'first';
       choice.setAttribute('aria-label','Switch to @'+other);
       choice.textContent=other;
       choice.onclick=()=>{
         profile.href='/'+other;
         trigger.querySelector('img').src='https://pbs.twimg.com/profile_images/'+other+'_mini.jpg';
         layers.replaceChildren();
       };
       layers.append(choice);
       choice.focus();
     };
     document.addEventListener('keydown',e=>{if(e.key==='Escape')layers.replaceChildren()});
     if(mode==='in-place'){
       document.documentElement.setAttribute('data-plume','');
       document.querySelector('header').setAttribute('data-plume-rail','');
       document.body.insertAdjacentHTML('beforeend','<div id="plume-shell"><nav class="rail"><button class="avatar">Profile</button></nav><button class="plume-floating" hidden></button></div>');
     }
   },mode);
   const inject=()=>page.addScriptTag({content:source('plume.js')});
   await inject();
   const accounts=page.getByRole('button',{name:'Switch accounts'});
   await accounts.waitFor();
   await inject();
   assert.equal(await accounts.count(),1);
   if(mode!=='in-place'){
     await page.evaluate(()=>scrollTo(0,900));
     await page.locator('.plume-floating').waitFor();
     await page.evaluate(()=>document.querySelector('section button').remove());
   }
   await accounts.press('Enter');
   const second=page.getByRole('button',{name:'Switch to @second'});
   await second.waitFor();
   assert.equal(await accounts.getAttribute('aria-expanded'),'true');
   assert.equal(await page.evaluate(()=>window.opens),1);
   const anchor=await page.locator('#wrapper').boundingBox();
   assert.ok(anchor.x>=150 && anchor.y>=0 && anchor.y<70);
   assert.equal(await page.getByRole('button',{name:'Account menu'}).count(),0);
   await page.keyboard.press('Escape');
   await second.waitFor({state:'hidden'});
   assert.equal(await accounts.getAttribute('aria-expanded'),'false');
   assert.equal(await page.locator('header').isVisible(),false);
   await accounts.click();
   await second.click();
   if(mode!=='in-place'){
     await page.locator('.rail .avatar img[src$="second_normal.jpg"]').waitFor();
     await page.locator('.plume-floating').waitFor({state:'hidden'});
     await page.locator('.rail .avatar').click();
     assert.equal(await page.evaluate(()=>window.visited),'/second');
   }
   await accounts.click();
   await page.getByRole('button',{name:'Switch to @first'}).click();
   assert.equal(await page.locator('[data-testid="AppTabBar_Profile_Link"]').getAttribute('href'),'/first');
   assert.equal(await page.evaluate(()=>window.opens),3);
   if(mode!=='in-place'){
     await page.getByRole('button',{name:'Reading settings'}).click();
     await page.getByRole('button',{name:'Show original X layout'}).click();
     assert.ok(await page.getByRole('button',{name:'Account menu'}).isVisible());
     assert.equal(await accounts.isVisible(),false);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS accounts',mode,width);
   await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
