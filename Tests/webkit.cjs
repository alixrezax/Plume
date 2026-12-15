const {webkit} = require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=require('node:path').join(__dirname,'../Extension/');
const css=fs.readFileSync(src+'timeline.css','utf8');
const script=fs.readFileSync(src+'plume.js','utf8');
(async()=>{
 const b=await webkit.launch();
 try {
  for(const [width,dark] of [[692,true],[1280,false],[560,true]]) {
   const p=await b.newPage({viewport:{width,height:790}});
   const errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   p.setDefaultTimeout(2500);
   await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><html><head><style>
    body{background:${dark?'#000':'#fff'};margin:0} #react-root{display:flex} *{box-sizing:border-box}
    ${css}</style></head><body><div id="react-root"><header role="banner"><nav><a href="/home">Home</a><a href="/explore">Search</a></nav><a href="/compose/post">Post</a></header>
    <main role="main"><div data-testid="primaryColumn"><div><div role="tablist"><button role="tab" aria-selected="false">For you</button><button role="tab" aria-selected="true">Following</button></div></div>
    <div><div data-testid="tweetTextarea_0" contenteditable="true"></div></div>
    <section><article data-testid="tweet"><div data-testid="tweetText">Test post</div></article></section>
    </div></main></div><div id="layers"></div></body></html>`}));
   await p.addInitScript({content:`
    window.browser={storage:{local:{async get(){return JSON.parse(localStorage.getItem('test')||'{}')},async set(data){localStorage.setItem('test',JSON.stringify(data))}}}};
    ${script}`});
   await p.goto('https://x.com/home');
   const click=async name=>p.getByRole('button',{name,exact:true}).click();
   const field=p.locator('[data-testid="tweetTextarea_0"]'), text=p.locator('[data-testid="tweetText"]');
   await p.waitForSelector('html[data-plume-home]');
   assert.equal(await p.locator('html').evaluate(el=>el.hasAttribute('data-plume-dark')),dark);
   assert.equal(await field.isVisible(),false);
   assert.equal(await text.isVisible(),true);
   assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
   // The prompt appears after the timeline mounts. Keep the original button
   // and its action while the number changes and the list recycles rows.
   await p.evaluate(()=>{
     const cell=document.createElement('div');
     cell.dataset.testid='cellInnerDiv';
     cell.innerHTML='<div><button role="button"><span>Show 1 post</span></button></div>';
     cell.querySelector('button').onclick=()=>window.didLoad=true;
     document.querySelector('section').prepend(cell);
     document.querySelector('article').insertAdjacentHTML('beforeend','<button>Show more</button><button>Show 2 posts</button>');
   });
   const prompt=p.locator('[data-plume-updates]');
   await prompt.waitFor();
   assert.equal(await prompt.count(),1);
   const rect=await prompt.boundingBox();
   assert.ok(rect.width < 175 && rect.height===30);
   assert.equal(await prompt.evaluate(n=>getComputedStyle(n).borderRadius),'999px');
   await prompt.locator('span').evaluate(el=>el.textContent='Show 23 posts');
   await prompt.press('Enter');
   assert.ok(await p.evaluate(()=>window.didLoad));
   await prompt.evaluate(n=>n.replaceWith(n.cloneNode(true)));
   await p.locator('[data-testid="cellInnerDiv"]').evaluate(n=>{const b=n.querySelector('button');b.removeAttribute('data-plume-updates');b.textContent='Show 4 posts'});
   await prompt.waitFor();
   assert.equal(await prompt.innerText(),'Show 4 posts');
   await click('Choose timeline');assert.equal(await p.getByRole('button',{name:'For you'}).isVisible(),true);
   await p.keyboard.press('Escape');await click('Reading settings');await click('A+');
   assert.equal(await text.evaluate(el=>getComputedStyle(el).fontSize),'15px');
   await p.reload();await p.waitForSelector('html[data-plume-home]');
   assert.equal(await text.evaluate(el=>getComputedStyle(el).fontSize),'15px');
   await click('Reading settings');await click('Show original X layout');
   assert.equal(await field.isVisible(),true);
   await field.fill('Unsent draft');await click('Restore Plume');assert.equal(await field.isVisible(),true);
   await p.evaluate(()=>{const d=document.createElement('div');d.setAttribute('role','dialog');document.querySelector('#layers').append(d)});
   await p.waitForSelector('#plume-shell[inert]',{state:'attached'});
   await p.evaluate(()=>document.querySelector('#layers').replaceChildren());
   await p.waitForSelector('#plume-shell:not([inert])',{state:'attached'});
   await p.keyboard.press('Alt+6');await p.waitForURL('https://x.com/explore');
   assert.deepEqual(errors,[]);
   console.log('PASS',width, dark?'dark':'light');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
