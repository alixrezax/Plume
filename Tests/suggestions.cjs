const { webkit } = require('playwright');
const assert = require('node:assert/strict');
const source = name => require('node:fs').readFileSync(require('node:path').join(__dirname,'../Extension',name),'utf8');
const cell = (id,body) => `<div data-testid="cellInnerDiv" id="${id}"><div>${body}</div></div>`;
const heading = '<h2><span>Who to follow</span></h2>';
const user = '<button data-testid="UserCell">Sample account</button>';
const footer = '<a href="/i/connect_people?user_id=1">Show more</a>';
const post = '<article data-testid="tweet"><div data-testid="tweetText">Who to follow</div><button data-testid="1-follow">Follow</button></article>';
const separate = cell('title',heading) + cell('user1',user) + cell('user2',user) + cell('user3',user) + cell('foot',footer);
const fixture = `<!doctype html>
<style>body{margin:0} #react-root{display:flex} [data-testid="cellInnerDiv"] > div {border-bottom:1px solid gray} ${source('timeline.css')}</style>
<body><div id="react-root"><header role="banner"><nav><a href="/home">Home</a></nav></header>
<main role="main"><div data-testid="primaryColumn">
<div><div role="tablist"><button role="tab" aria-selected="true">Following</button></div></div>
<section>${cell('before',post)}${separate}${cell('divider','')}${cell('after',post)}${cell('other',user)}</section>
</div></main></div></body>`;
(async()=>{
 const browser=await webkit.launch();
 try {
  for(const mode of ['cold','in-place']){
   const p=await browser.newPage({viewport:{width:692,height:908}});
   p.setDefaultTimeout(3000);
   const errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:fixture}));
   if(mode==='cold') await p.addInitScript({content:source('plume.js')});
   await p.goto('https://x.com/home');
   if(mode==='in-place'){
    await p.evaluate(()=>{
     document.body.append(Object.assign(document.createElement('div'),{id:'plume-shell'}));
     document.documentElement.toggleAttribute('data-plume-home',true);
    });
    await p.addScriptTag({content:source('plume.js')});
   }
   const count=async n=>p.waitForFunction(v=>document.querySelectorAll('[data-plume-suggestion]').length===v,n);
   await count(5);
   assert.equal(await p.locator('#title h2').isVisible(),false);
   assert.equal(await p.locator('#user1 button').isVisible(),false);
   assert.equal(await p.locator('#foot a').isVisible(),false);
   assert.equal(await p.locator('#after button').isVisible(),true);
   assert.equal(await p.locator('#before button').isVisible(),true);
   assert.equal(await p.locator('#other button').isVisible(),true);
   const gap=await p.evaluate(()=>document.querySelector('#after').getBoundingClientRect().top-document.querySelector('#before').getBoundingClientRect().bottom);
   assert.ok(gap<=6);
   if(mode==='cold'){
    await p.getByRole('button',{name:'Reading settings'}).click();
    await p.getByRole('button',{name:'Show original X layout'}).click();
    assert.equal(await p.locator('#title h2').isVisible(),true);
    await p.getByRole('button',{name:'Restore Plume'}).click();
    assert.equal(await p.locator('#title h2').isVisible(),false);
   }
   await p.locator('#title').evaluate(el=>el.remove());
   await count(4);
   await p.locator('#user1').evaluate((el,body)=>el.innerHTML=body,post);
   await count(3);
   assert.equal(await p.locator('#user1 article').isVisible(),true);
   await p.locator('#after').evaluate((el,body)=>el.insertAdjacentHTML('beforebegin',body),cell('combined',heading+user+footer));
   await count(4);
   assert.equal(await p.locator('#combined button').isVisible(),false);
   const promo = '<a href="/bot">Grok Bot</a><span>Your personal AI assistant · Included with your membership</span><button>Example <span>Try in Grok Bot</span></button><button>Example 2 <span>Try in Grok Bot</span></button>';
   const mention = '<article data-testid="tweet"><div data-testid="tweetText"><a href="/bot">Grok Bot</a> Your personal AI assistant</div><button>Try in Grok Bot</button></article>';
   await p.locator('#after').evaluate((el,body)=>el.insertAdjacentHTML('beforebegin',body),
     cell('promo',promo)+cell('mention',mention)+cell('profile','<a href="/bot">Grok Bot</a>'));
   await p.waitForSelector('#promo[data-plume-grok-promo]',{state:'attached'});
   assert.equal(await p.locator('#promo button').first().isVisible(),false);
   assert.equal(await p.locator('#mention button').isVisible(),true);
   assert.equal(await p.locator('#profile a').isVisible(),true);
   assert.ok(await p.locator('#promo').evaluate(n=>n.offsetHeight<=1));
   await p.locator('#promo').evaluate((el,body)=>el.innerHTML=body,mention);
   await p.locator('#promo article').waitFor({state:'visible'});
   await p.waitForSelector('#promo:not([data-plume-grok-promo])',{state:'attached'});
   await p.locator('#promo').evaluate((el,body)=>el.innerHTML=body,promo);
   await p.waitForSelector('#promo[data-plume-grok-promo]',{state:'attached'});
   if(mode==='cold'){
    await p.evaluate(()=>{history.pushState({},'', '/explore');document.querySelector('main').append(document.createElement('div'))});
    await p.locator('#combined button').waitFor({state:'visible'});
    await p.locator('#promo button').first().waitFor({state:'visible'});
   }
   assert.deepEqual(errors,[]);
   console.log('PASS home suggestions',mode);
   await p.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
