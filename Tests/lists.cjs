const {webkit}=require('playwright');
const assert=require('node:assert/strict');
const source=name=>require('node:fs').readFileSync(require('node:path').join(__dirname,'../Extension',name),'utf8');
const cell=(name,body)=>`<div data-testid="cellInnerDiv" id="${name}"><div>${body}</div></div>`;
const row=`<div role="link" tabindex="0" aria-label="Sample 51 members">
 <div><div dir="auto"><span>Sample</span></div><div dir="auto"><span>51 members</span></div></div>
 <button aria-label="Follow"><div dir="ltr"><span><svg></svg></span></div></button></div>`;
const fixture=`<!doctype html><style>
 *{box-sizing:border-box}body{margin:0}#react-root,[role="link"]{display:flex;justify-content:space-between}
 [data-testid="cellInnerDiv"]>div, [role="link"], .wrapper, .empty{background:black}
 .bar{height:53px;display:flex;align-items:center;gap:6px}
 .wrapper{flex:1;min-width:0;padding-top:8px}
 input{width:100%;min-width:0}#field{height:44px}
 .empty{text-align:left;padding:32px}section{padding-inline:16px}
 ${source('timeline.css')}</style>
 <body><div id="react-root"><header role="banner"><nav><a href="/home">Home</a><a href="/demo/lists">Lists</a></nav></header>
 <main role="main"><div data-testid="primaryColumn">
 <div style="position:sticky;top:0"><div class="bar">
 <button data-testid="app-bar-back">Back</button>
 <div class="wrapper"><form role="search"><div><div id="field"><input placeholder="Search Lists"></div></div></form></div>
 <a href="/i/lists/create">Create</a><button>More</button></div></div>
 <section>${cell('heading','<h2>Discover new Lists</h2>')}${cell('row',row)}
 ${cell('expand','<a href="/i/lists/suggested"><span>Show more</span></a>')}
 ${cell('mine','<h2>Your Lists</h2>')}${cell('message','<div class="empty"><span>No lists yet</span></div>')}</section>
 </div></main></div></body>`;
(async()=>{
 const browser=await webkit.launch();
 try{
  for(const [width,scheme] of [[692,'dark'],[460,'dark'],[1280,'light'],[560,'light']]){
   const p=await browser.newPage({viewport:{width,height:800},colorScheme:scheme});
   const errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   p.setDefaultTimeout(3000);
   await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:fixture}));
   await p.addInitScript({content:source('plume.js')});
   await p.goto('https://x.com/demo/lists');
   await p.waitForSelector('[data-plume-toolbar="lists"]');
   const style=(q,k,pseudo)=>p.locator(q).first().evaluate((n,[k,pseudo])=>getComputedStyle(n,pseudo)[k],[k,pseudo]);
   assert.equal(await p.locator('.rail [aria-current]').getAttribute('aria-label'),'Lists');
   assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
   assert.equal(await style('#field','height'),'34px');
   const search=p.getByPlaceholder('Search Lists');
   await search.fill('Sample');
   assert.equal(await style('#field','outlineStyle'),'solid');
   assert.equal(await search.inputValue(),'Sample');
   const paper=await style('[data-testid="primaryColumn"]','backgroundColor');
   assert.equal(paper,scheme==='dark'?'rgb(24, 29, 35)':'rgb(255, 255, 255)');
   assert.equal(await style('#row [role="link"]','backgroundColor'),paper);
   assert.equal(await style('.empty','backgroundColor'),'rgba(0, 0, 0, 0)');
   assert.equal(await style('.empty','textAlign'),'center');
   assert.equal(await style('#message > div','width','::before'),'32px');
   assert.notEqual(await style('#row [dir="auto"]:first-child span','color'),await style('#row [dir="auto"]:last-child span','color'));
   await p.evaluate(()=>{
     window.taps=[];
     document.addEventListener('click',e=>{
       e.preventDefault();
       window.taps.push(e.target.closest('button,a')?.getAttribute('aria-label')||e.target.closest('a')?.pathname);
     });
   });
   await p.getByLabel('Follow').click();
   await p.getByText('Create',{exact:true}).click();
   await p.getByText('Show more').click();
   assert.deepEqual(await p.evaluate(()=>window.taps),['Follow','/i/lists/create','/i/lists/suggested']);
   await p.locator('#message > div').evaluate((n,html)=>n.innerHTML=html,row);
   assert.equal(await style('#message > div','content','::before'),'none');
   assert.equal(await style('#message [role="link"]','backgroundColor'),paper);
   await p.getByRole('button',{name:'Reading settings'}).click();
   await p.getByText('Show original X layout').click();
   assert.equal(await style('#field','height'),'44px');
   assert.deepEqual(errors,[]);
   console.log('PASS lists',width,scheme);
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
