// All routes in these tests are fixtures. No requests leave the test browser.
const { webkit } = require('playwright');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const source = name => readFileSync(join(__dirname,'../Extension',name),'utf8');
const css = source('timeline.css');
const script = source('plume.js');
const mount = '<div data-testid="xchatEmbedRoute"></div>';
const inbox = `
  <div><div data-testid="dm-container"><section data-testid="dm-inbox-panel">
  <div><button data-testid="dm-new-chat-button">New</button></div>
  <header data-testid="dm-inbox-header">
   <div data-testid="dm-inbox-header-main"><div data-testid="dm-inbox-title">Chat</div></div>
   <div data-testid="dm-search-bar"><div><div><input data-testid="dm-search-input" placeholder="Search"></div></div></div>
  </header>
  <div data-testid="dm-conversation-scroller"><ul><li style="position:absolute;height:72px;transform:translateY(19px)">
   <div role="option" aria-selected="true"><a href="/i/chat/test"><div>
    <div><span>Avatar</span></div>
    <div><div><div><span>Name</span></div><div><time>1m</time></div></div><div><span>Preview</span></div></div>
   </div></a></div>
  </li></ul></div></section>
  <section><div role="log"><p>Test</p></div><textarea aria-label="Message"></textarea></section></div></div>`;
function fixture(path){
 const search = path==='/explore';
 const title = search ? '<form role="search"><div><div><input placeholder="Search"></div></div></form>' : '<div style="display:flex"><div><h2>Notifications</h2></div><button>Settings</button></div>';
 const controls = ['All','Priority','Mentions'].map((name,i)=>`<div role="presentation"><a href="#${i}" role="tab" aria-selected="${i===0}"><div><div><span>${name}</span></div></div></a></div>`).join('');
 const bar = `<div style="position:sticky;top:0"><div>${title}<nav style="display:flex"><div role="tablist" style="display:flex;width:100%">${controls}</div></nav></div></div>`;
 return `<!doctype html><html><head><style>
 *{box-sizing:border-box} body{margin:0} #react-root{display:flex} nav a{display:flex} [data-testid="primaryColumn"]{min-height:700px}
 ${css}</style></head><body><div id="react-root"><header role="banner"><nav><a href="/home">Home</a>
 <a href="/i/chat">Chat</a><a href="/demo" data-testid="AppTabBar_Profile_Link">Profile</a></nav></header>
 <main role="main"><div data-testid="primaryColumn">${path==='/i/chat'?mount:bar+'<section><article data-testid="notification"><time>3m</time><div data-testid="tweetText"><span>Sample</span></div></article></section>'}</div></main></div></body></html>`;
}
(async()=>{
 const browser=await webkit.launch();
 try {
 for(const [width,dark] of [[692,true],[1280,false],[560,true]]){
  const page=await browser.newPage({viewport:{width,height:790},colorScheme:dark?'dark':'light'});
  const errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  page.setDefaultTimeout(5000);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:fixture(new URL(r.request().url()).pathname)}));
  await page.addInitScript({content:`
    window.browser={storage:{local:{async get(){return {}},async set(){}}}};
    ${script}
  `});
  const property=(sel,key)=>page.locator(sel).first().evaluate((el,key)=>getComputedStyle(el)[key],key);
  const route=async(path,section)=>{
   await page.goto('https://x.com'+path);
   await page.waitForSelector('html[data-plume-section="'+section+'"]');
   assert.equal(await page.evaluate(()=>document.body.scrollWidth),width);
  };
  const click=async name=>page.getByRole('button',{name,exact:true}).click();
  await route('/notifications','activity');
  assert.equal(await property('[role="tab"]','height'),'28px');
  assert.equal(await property('article time','fontSize'),'11.5px');
  assert.equal(await property('article [data-testid="tweetText"] span','fontSize'),'13px');
  await page.getByRole('tab',{name:'Priority'}).click();
  assert.match(page.url(),/#1$/);
  await route('/notifications/mentions','activity');
  assert.equal(await page.locator('.rail [aria-current]').getAttribute('aria-label'),'Mentions');
  await route('/i/history','saved');
  assert.equal(await page.locator('.rail [aria-current]').getAttribute('aria-label'),'Bookmarks');
  await route('/explore','search');
  await page.locator('input').fill('fixture');
  assert.equal(await property('form input','fontSize'),'13px');
  await page.keyboard.press('Alt+1');
  assert.match(page.url(),/explore$/);
  await click('Lists');
  await page.waitForURL('https://x.com/demo/lists');
  await route('/i/chat','chat');
  const embed=page.locator('[data-testid="xchatEmbedRoute"]');
  // Attach after boot to test delayed shadow creation.
  await embed.evaluate((el,markup)=>{el.attachShadow({mode:'open'}).innerHTML=markup},inbox);
  await page.waitForFunction(()=>document.querySelector('[data-testid="xchatEmbedRoute"]').shadowRoot.adoptedStyleSheets.length===1);
  assert.equal(await property('[data-testid="dm-search-input"]','height'),'32px');
  assert.equal(await property('[data-testid="dm-inbox-header-main"]','height'),'50px');
  assert.equal(await property('li','height'),'72px');
  assert.equal(await property('li','transform'),'matrix(1, 0, 0, 1, 0, 19)');
  const editor=page.locator('textarea');
  await editor.fill('Local draft');
  await page.keyboard.press('Alt+1');
  assert.match(page.url(),/i\/chat$/);
  await editor.fill('Local draft');
  await click('Reading settings');await click('A+');
  assert.equal(await property('textarea','fontSize'),'15px');
  await page.getByLabel('Rounded square avatars').uncheck();
  assert.equal(await embed.getAttribute('data-plume-square'),null);
  await click('Show original X layout');
  assert.equal(await embed.evaluate(el=>el.shadowRoot.adoptedStyleSheets.length),0);
  assert.equal(await editor.inputValue(),'Local draft');
  await click('Restore Plume');
  assert.equal(await embed.evaluate(el=>el.shadowRoot.adoptedStyleSheets.length),1);
  await page.evaluate(()=>{history.pushState({},'', '/notifications'); document.querySelector('main').append(document.createElement('div'))});
  await page.waitForSelector('html[data-plume-section="activity"]');
  assert.equal(await embed.evaluate(el=>el.shadowRoot.adoptedStyleSheets.length),0);
  assert.deepEqual(errors,[]);
  await page.close();console.log('PASS sections',width,dark?'dark':'light');
 }
 } finally {await browser.close()}
})().catch(e=>{console.error(e); process.exitCode=1});
