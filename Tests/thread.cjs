// Local regression test for the macOS post view. No X traffic or real drafts.
const { webkit } = require('playwright');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const source = file => readFileSync(require('node:path').join(__dirname,'../Extension',file),'utf8');
const style = source('timeline.css');
const script = source('plume.js');
const actions = ['reply','retweet','like','bookmark','share'].map(action=>
  `<div><button data-testid="${action}">${action}</button></div>`).join('');
const fixture = `<!doctype html>
<style>
 body{margin:0}#react-root{display:flex} *{box-sizing:border-box}
 #sticky{position:sticky;top:0;z-index:3}#bar{display:flex;height:53px;align-items:center}
 #bar>div{flex:1;display:flex;flex-direction:column}#bar h2{margin:0}
 [role=group]{display:flex} #editor,#tools{background:black}
 ${style}
</style>
<div id="react-root">
 <header role="banner"><nav><a href="/home">Home</a></nav></header>
 <main role="main"><div data-testid="primaryColumn">
  <div id="sticky"><div id="bar"><button data-testid="app-bar-back">Back</button><div id="title"></div></div></div>
  <section><div data-testid="cellInnerDiv">
   <article data-testid="tweet">
    <div id="who" style="height:46px">Name <button data-testid="42-follow">Follow</button></div>
    <div data-testid="tweetText">Post body</div>
    <div><a href="/example/status/2"><time>3 PM</time></a><a href="/example/status/2/analytics">Views</a></div>
    <div role="group">${actions}</div>
   </article>
   <div data-testid="inline_reply_offscreen"><div id="editor">
    <div><div id="placeholder-1">Post your reply</div><div data-testid="tweetTextarea_0" contenteditable="true"></div></div>
    <div id="tools" style="height:8px"></div><button data-testid="tweetButtonInline" disabled>Reply</button>
   </div></div>
  </div></section>
  <div style="height:2600px;transform:translateY(0);position:relative;z-index:1"></div>
 </div></main>
</div>`;
(async()=>{
  const browser=await webkit.launch();
  try {
    for (const width of [560,692,1280]) for (const dark of [false,true]) {
      const page=await browser.newPage({viewport:{width,height:800},colorScheme:dark?'dark':'light'});
      page.setDefaultTimeout(3500);
      const errors=[];
      page.on('pageerror',err=>errors.push(String(err)));
      await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:fixture}));
      await page.addInitScript({content:script});
      await page.goto('https://x.com/example/status/2');
      await page.waitForSelector('[data-plume-toolbar="thread"]');
      await page.evaluate(()=>{
        document.getElementById('title').innerHTML='<h2>Post</h2>';
        document.querySelector('[data-testid="app-bar-back"]').onclick=()=>window.backClicked=true;
      });
      await page.waitForSelector('[data-plume-heading] h2');
      // X applies its own scroll offset after the header has mounted.
      await page.evaluate(()=>scrollTo(0,65));
      await page.waitForFunction(()=>scrollY===0);
      assert.equal((await page.locator('#who').boundingBox()).y,53);
      const group=await page.locator('[role=group]').boundingBox();
      const content=await page.locator('[data-testid="tweetText"]').boundingBox();
      assert.ok(group.width>330 && Math.abs(group.width-content.width)<1);
      assert.equal(await page.locator('time').isVisible(),true);
      assert.equal(await page.locator('#placeholder-1').evaluate(n=>getComputedStyle(n).fontSize),'14px');
      for (const node of ['#editor','#tools']) assert.equal(await page.locator(node).evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)');
      const field=page.locator('[contenteditable]');
      await field.fill('Test draft');
      await page.evaluate(()=>document.getElementById('tools').innerHTML='<div data-testid="toolBar"></div>');
      const bar=await page.locator('#bar').boundingBox();
      const name=await page.locator('#who').boundingBox();
      assert.ok(bar.y===0 && bar.height===53 && bar.height<=name.y);
      const back=page.getByRole('button',{name:'Back',exact:true});
      const arrow=await back.boundingBox();
      await page.evaluate(()=>window.dispatchEvent(new WheelEvent('wheel',{deltaY:45})));
      for (const y of [45,120,1800,450]) {
        await page.evaluate(y=>{
          document.querySelector('#sticky').style.transform='translateY(-53px)';
          document.querySelector('#sticky').style.top='-53px';
          scrollTo(0,y);
        },y);
        await page.waitForFunction(y=>scrollY===y,y);
        assert.deepEqual(await page.locator('#bar').boundingBox(),bar);
        assert.deepEqual(await back.boundingBox(),arrow);
        assert.equal(await page.locator('.thread-back:visible').count(),0);
        assert.ok(await back.evaluate(b=>{
          const r=b.getBoundingClientRect();
          return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }));
      }
      await back.click();
      assert.ok(await page.evaluate(()=>window.backClicked));
      assert.equal(await page.evaluate(()=>scrollY),450);
      await page.evaluate(()=>scrollTo(0,0));
      assert.deepEqual(await page.locator('#who').boundingBox(),name);
      assert.equal(await field.innerText(),'Test draft');
      // A reply can have other posts above it. Align the selected article,
      // not the top of the document, and use the actual toolbar height.
      await page.evaluate(()=>{
        history.pushState({},'','/example/status/3');
        document.querySelector('#bar').style.height='61px';
        const above=document.createElement('article');
        above.dataset.testid='tweet';
        above.style.height='320px';
        above.innerHTML='<a href="/example/status/2"><time>Earlier</time></a>';
        document.querySelector('article a:has(time)').href='/example/status/3';
        document.querySelector('section').prepend(above);
        scrollTo(0,393);
      });
      await page.waitForFunction(()=>scrollY===320);
      assert.equal((await page.locator('#who').boundingBox()).y,61);
      await page.evaluate(()=>{
        window.dispatchEvent(new WheelEvent('wheel',{deltaY:35}));
        scrollTo(0,355);
      });
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.equal(await page.evaluate(()=>scrollY),355);
      assert.deepEqual(errors,[]);
      console.log('PASS thread',width,dark?'dark':'light');
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
