(() => {
  'use strict';
  if (window.top !== window || location.hostname !== 'x.com') return;
  let html;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const primary = '[data-testid="primaryColumn"]';
  const defaults = { size: 14, compact: true, previews: true, counts: false, square: true };
  let prefs = { ...defaults }, paused = false, pending = false, lastPath = '';
  let host, rail, title, sheet, owner, currentTabs, main, banner, header, bodyObserver;
  const paths = {
    home: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    mention: 'M16 8v6a3 3 0 0 0 6 0v-2a10 10 0 1 0-4 8M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    bell: 'M5 10a7 7 0 0 1 14 0c0 4 2 5 2 7H3c0-2 2-3 2-7ZM10 20a2.3 2.3 0 0 0 4 0',
    mail: 'M4 5h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 7l9 7 9-7',
    saved: 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
    list: 'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
    user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21c0-9 16-9 16 0Z',
    switch: 'M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4',
    compose: 'M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M9 12 19 2l3 3-10 10-4 1Z',
    up: 'M6 12l6-6 6 6M6 19l6-6 6 6',
    down: 'M6 9l6 6 6-6',
    settings: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4v4M17 10v4M7 16v4',
    more: 'M5 12h.1M12 12h.1M19 12h.1',
    check: 'M4 12l5 5L20 6'
  };
  function node(tag, props, ...children) {
    const el = document.createElement(tag);
    Object.assign(el, props);
    el.append(...children);
    return el;
  }
  function glyph(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const line = document.createElementNS(ns, 'path');
    line.setAttribute('d', paths[name]);
    if (name === 'more') line.setAttribute('stroke-width', '3.5');
    svg.append(line);
    return svg;
  }
  function button(label, icon, action, cls = '') {
    const el = node('button', {type:'button', title:label, className:cls, onclick:action},
      icon ? glyph(icon) : label);
    el.setAttribute('aria-label', label);
    return el;
  }
  const items = [
    ['home','Timeline','/home'], ['mention','Mentions','/notifications/mentions'],
    ['bell','Activity','/notifications'], ['mail','Messages','/i/chat'],
    ['saved','Bookmarks','/i/bookmarks'], ['search','Explore','/explore'],
    ['list','Lists','/i/lists']
  ];
  function original(path) {
    if (!banner) return null;
    if (path === '/i/lists') return $('nav a[href$="/lists"]:not([href="/i/lists"])',banner);
    if (path === '/i/chat') return $('a[href="/i/chat"],a[href="/messages"],[data-testid="AppTabBar_DirectMessage_Link"]', banner);
    return $('nav a[href="'+path+'"]', banner) || $('a[href="'+path+'"]', banner);
  }
  function go(path) {
    close();
    if (path === '/home' && location.pathname === path) return topOfFeed();
    if (sectionFor(location.pathname) === 'activity' && path.startsWith('/notifications')) {
      const tab = $$('[role="tab"]',main).find(t=>t.getAttribute('href') === path);
      if (tab) {tab.click();return}
    }
    const link = original(path);
    if (link) return link.click();
    if (path === '/i/lists') {
      const profile = $('[data-testid="AppTabBar_Profile_Link"]',banner)?.pathname;
      if (profile && /^\/[a-zA-Z0-9_]{1,15}$/.test(profile)) return location.assign(profile+'/lists');
      return toggle();
    }
    location.assign(path);
  }
  function topOfFeed() {
    window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  function compose() {
    const target = $('a[href="/compose/post"],a[href="/compose/tweet"],[data-testid="SideNav_NewTweet_Button"]',banner);
    if (target) target.click();
    else location.assign('/compose/post');
  }
  function close(restore = false) {
    sheet.hidden = true;
    sheet.replaceChildren();
    owner?.setAttribute('aria-expanded','false');
    if (restore) owner?.focus({preventScroll:true});
    owner = null;
  }
  function place() {
    if (!owner) return;
    const r = owner.getBoundingClientRect();
    const left = owner === title ? r.left + (r.width-sheet.offsetWidth)/2 : r.right+10;
    const top = owner === title ? r.bottom+4 : r.top;
    sheet.style.left = Math.max(7,Math.min(innerWidth-sheet.offsetWidth-7,left))+'px';
    sheet.style.top = Math.max(7,Math.min(innerHeight-sheet.offsetHeight-7,top))+'px';
  }
  function open(anchor, label, fill) {
    const same = anchor === owner;
    close();
    if (same) return;
    owner = anchor;
    owner.setAttribute('aria-expanded','true');
    sheet.setAttribute('aria-label',label);
    sheet.hidden = false;
    fill();
    place();
    $('button,input',sheet)?.focus({preventScroll:true});
  }
  function save(update) {
    Object.assign(prefs, update);
    apply();
    if (chatRoot) syncChat(true);
    browser.storage.local.set({reading:prefs}).catch(()=>{});
  }
  function apply() {
    html.style.setProperty('--plume-size',prefs.size+'px');
    for (const key of ['compact','previews','counts','square']) {
      html.toggleAttribute('data-plume-'+key, !!prefs[key]);
    }
  }
  function settings() {
    sheet.append(node('strong',{},'Reading'));
    const val = node('output',{},prefs.size+' px');
    function step(by) {
      save({size:Math.max(12,Math.min(21,prefs.size+by))});
      val.textContent = prefs.size+' px';
      smaller.disabled = prefs.size === 12;
      larger.disabled = prefs.size === 21;
    }
    const smaller = button('A−',null,()=>step(-1)), larger = button('A+',null,()=>step(1));
    smaller.disabled = prefs.size === 12;
    larger.disabled = prefs.size === 21;
    sheet.append(node('div',{className:'scale'}, smaller, val, larger));
    for (const [key,label] of [['compact','Compact rows'],['previews','Shorter media previews'],['square','Rounded square avatars'],['counts','Show interaction counts']]) {
      const check = node('input',{type:'checkbox',checked:prefs[key],onchange:()=>save({[key]:check.checked})});
      sheet.append(node('label',{},label,check));
    }
    sheet.append(node('hr'),button('Reset reading settings',null,()=>{save(defaults);close(true)}),
      button('Show original X layout',null,toggle));
  }
  function feeds() {
    for (const tab of currentTabs || []) {
      const entry = button(tab.textContent.trim() || tab.ariaLabel || 'Timeline',null,()=>{close(true);tab.click()});
      if (tab.getAttribute('aria-selected') === 'true') entry.append(glyph('check'));
      sheet.append(entry);
    }
    const manage = $('[aria-label="Manage timelines"]',header);
    if (manage) sheet.append(node('hr'),button('Manage timelines…',null,()=>{close();manage.click()}));
  }
  function extra() {
    const nav = $('nav',banner);
    const links = nav ? $$('a[href]',nav) : [];
    for (const link of links) {
      if (items.some(([,,path])=>original(path) === link)) continue;
      const name = link.getAttribute('aria-label') || link.textContent.trim();
      if (name) sheet.append(button(name,null,()=>{close();link.click()}));
    }
    sheet.append(node('hr'),button('X settings',null,()=>go('/settings')),
      button('Show original X layout',null,toggle));
  }
  function toggle() {
    paused = !paused;
    close();
    refresh();
  }
  // X anchors its popover to a wrapper in the hidden sidebar. Give it a
  // position beside the account button without moving any of X's controls.
  function installAccounts(shell) {
    const avatar = $('.rail .avatar',shell);
    if (!avatar) return;
    const previous = $('.rail .accounts',shell);
    const control = button('Switch accounts','switch',showAccounts,'accounts');
    control.setAttribute('aria-haspopup','true');
    control.setAttribute('aria-expanded','false');
    if (previous) previous.replaceWith(control);
    else avatar.after(control);
    function showAccounts() {
      if (shell.inert || shell.hidden || shell.classList.contains('paused')) return;
      const side = $('[data-plume-rail]');
      if (!side) return;
      const trigger = $('[data-testid="SideNav_AccountSwitcher_Button"]',side) ||
        $('button[aria-label="Account menu"],[role="button"][aria-label="Account menu"]',side);
      if (!trigger) {
        $('a[href="/account/switch"]',side)?.click();
        return;
      }
      if (trigger.hasAttribute('data-plume-account-anchor')) return;
      // X centers its 300px menu under the anchor with a small pointer.
      const rect = control.getBoundingClientRect();
      const left = control.parentElement.getBoundingClientRect().right + 9;
      side.style.setProperty('--plume-anchor-x',(left + (300 - rect.width)/2)+'px');
      side.style.setProperty('--plume-anchor-y',Math.max(0,rect.top-rect.height-6)+'px');
      trigger.toggleAttribute('data-plume-account-anchor',true);
      control.setAttribute('aria-expanded','true');
      const layers = $('#layers') || document.body;
      let opened = false;
      const watch = new MutationObserver(checkMenu);
      const timeout = setTimeout(finish,2500);
      function finish() {
        watch.disconnect();
        clearTimeout(timeout);
        trigger.removeAttribute('data-plume-account-anchor');
        side.style.removeProperty('--plume-anchor-x');
        side.style.removeProperty('--plume-anchor-y');
        control.setAttribute('aria-expanded','false');
        if (opened && (document.activeElement === document.body || document.activeElement === trigger))
          control.focus({preventScroll:true});
      }
      function checkMenu() {
        if (!trigger.isConnected) return finish();
        const menu = $('[aria-label^="Switch to @"],[data-testid="AccountSwitcher_Logout_Button"],a[href="/account/switch"],a[href="/logout"],[role="menu"],[data-testid="Dropdown"]',layers);
        if (menu) {
          opened = true;
          clearTimeout(timeout);
        } else if (opened) finish();
      }
      watch.observe(layers,{childList:true,subtree:true});
      trigger.click();
      checkMenu();
    }
  }
  function build() {
    host = node('plume-shell',{id:'plume-shell'});
    rail = node('nav',{className:'rail'});
    rail.setAttribute('aria-label','Plume navigation');
    const profile = button('Profile','user',()=>{
      const p = $('[data-testid="AppTabBar_Profile_Link"]',banner);
      if (p) p.click(); else toggle();
    },'avatar');
    rail.append(profile);
    for (const [icon,label,path] of items) {
      const el = button(label,icon,()=>go(path));
      el.dataset.route = path;
      const index = items.findIndex(item => item[2] === path)+1;
      el.title = label+'  ⌥'+index;
      el.setAttribute('aria-keyshortcuts','Alt+'+index);
      rail.append(el);
    }
    const more = button('More','more',()=>open(more,'More',extra));
    const customize = button('Reading settings','settings',()=>open(customize,'Reading settings',settings),'gear');
    rail.append(more,node('div',{className:'space'}),button('Compose','compose',compose,'write'),customize);
    title = button('Choose timeline','down',()=>open(title,'Timelines',feeds),'title');
    title.prepend(node('span',{},node('b',{},'Timeline'),node('small')));
    const bar = node('div',{className:'plume-bar'},button('Scroll to top','up',topOfFeed),title,button('Compose','compose',compose));
    sheet = node('div',{className:'sheet',hidden:true});
    sheet.setAttribute('role','dialog');
    host.append(rail,bar,sheet,button('Restore Plume',null,toggle,'restore'));
    installAccounts(host);
    document.body.append(host);
    document.addEventListener('pointerdown',e=>{
      if (owner && !sheet.contains(e.target) && !owner.contains(e.target)) close();
    },true);
    document.addEventListener('focusin',e=>{
      if (owner && !sheet.contains(e.target) && !owner.contains(e.target)) close();
      if (e.target.closest('[data-testid="tweetTextarea_0"]')) schedule();
    });
    document.addEventListener('keydown',e=>{
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.repeat &&
          !e.isComposing && !e.defaultPrevented && !host.hidden && !paused && !host.inert &&
          !e.composedPath().some(n => n.matches?.('input, textarea, select, [contenteditable], [role="textbox"], [role="dialog"]'))) {
        const item = items[Number(e.code.match(/^Digit([1-7])$/)?.[1])-1];
        if (item) { e.preventDefault(); e.stopPropagation(); go(item[2]); return }
      }
      if (owner && e.key === 'Escape') {
        e.preventDefault();e.stopPropagation();close(true);
      }
    },true);
    window.addEventListener('resize',()=>{place();schedule()});
    window.addEventListener('popstate',schedule);
    window.addEventListener('pageshow',schedule);
  }
  // Only collapse self-contained home controls. Never modify the virtualized list.
  function groupOf(start,stop) {
    let el = start;
    while (el?.parentElement && el.parentElement !== main && !el.parentElement.matches('section,[role="region"]')) {
      const p = el.parentElement;
      if (p.querySelector(stop)) break;
      el = p;
    }
    return el;
  }
  // Leave the original button in the virtual list. Only mark the feed's
  // update prompt, never a 'Show more' control inside a post or a reply.
  const prompt = /^show\s+(?:(?:[\d.,]+\+?\s+)?new|[\d.,]+\+?)\s+(?:posts?|tweets?)$/i;
  function updateLabel(el) {
    if (!el || el.closest('[role="status"],article,nav,[role="dialog"]')) return '';
    const label = el.textContent.trim();
    const aria = el.getAttribute('aria-label') || '';
    return prompt.test(label) ? label : prompt.test(aria) ? aria : '';
  }
  function markUpdates(column) {
    if (!column || location.pathname !== '/home') return;
    for (const el of $$('section :is(button,[role="button"]):not(article *,nav *,[role="dialog"] *)',column)) {
      el.toggleAttribute('data-plume-updates',!!updateLabel(el));
    }
  }
  // X recycles offscreen rows. Keep only the current feed's label while the
  // top row is unmounted, and always delegate loading to a live X button.
  let syncUpdates;
  function floatingUpdates(shell) {
    const bubble = node('button',{type:'button',className:'plume-floating',hidden:true});
    shell.append(bubble);
    let feed, source, label = '', waiting, consumed;
    function cancel() {
      clearTimeout(waiting);
      waiting = null;
    }
    function paint() {
      const away = window.scrollY > 1;
      if (away && waiting) cancel();
      if (!away && !source?.isConnected) label = '';
      const show = away && !!label && !shell.inert && !shell.hidden &&
        html.hasAttribute('data-plume-home') && location.pathname === '/home';
      if (show && bubble.textContent !== label) bubble.textContent = label;
      if (bubble.hidden === show) bubble.hidden = !show;
      html.toggleAttribute('data-plume-floating',show);
    }
    function sync() {
      const column = html.hasAttribute('data-plume-home') && location.pathname === '/home' && $(primary);
      const selected = column && $('[role="tablist"] [role="tab"][aria-selected="true"]',column);
      const profile = selected && $('[data-plume-rail] [data-testid="AppTabBar_Profile_Link"]');
      const nextFeed = selected && (profile?.pathname || '') + ':' + selected.textContent.trim();
      const next = nextFeed && $('section [data-plume-updates]',column);
      if (!nextFeed || feed !== nextFeed) {
        cancel();
        label = '';
        // A tab change can precede React replacing the previous feed's rows.
        consumed = next && source === next ? updateLabel(next) : null;
        feed = nextFeed;
      }
      if (shell.inert) cancel();
      if (next || source?.isConnected || !nextFeed) label = updateLabel(next);
      if (source !== next || consumed !== label) consumed = null;
      source = next;
      if (consumed) label = '';
      paint();
      if (waiting && source && label && !source.matches(':disabled,[aria-disabled="true"]')) {
        cancel();
        source.click();
      }
    }
    document.addEventListener('click',event=>{
      if (source && source.contains(event.target)) {
        consumed = updateLabel(source);
        label = '';
        cancel();
        paint();
      }
    },true);
    bubble.onclick = ()=>{
      sync();
      if (bubble.hidden) return;
      // Returning to the top can remount the prompt asynchronously.
      window.scrollTo({top:0,behavior:'instant'});
      waiting = setTimeout(cancel,2500);
      sync();
    };
    window.addEventListener('scroll',paint,{passive:true});
    return sync;
  }
  // X can mount the header, accounts and footer in separate virtual rows.
  // Match those rows by their controls, never by text in posts or profiles.
  function isGrokPromo(row) {
    const bot = row.querySelector('a[href="/bot" i],a[href^="/bot?" i],a[href="https://x.com/bot" i]');
    const actions = $$('button,[role="button"],a[role="link"]',row).filter(el =>
      /try in grok bot\s*$/i.test(el.textContent) || /try in grok bot\s*$/i.test(el.getAttribute('aria-label') || ''));
    return (bot && (actions.length > 0 || /your personal ai assistant/i.test(row.textContent))) ||
      actions.length >= 2;
  }
  function markSuggestions(column) {
    if (!column || location.pathname !== '/home') return;
    const cell = '[data-testid="cellInnerDiv"]';
    const more = 'a[href="/i/connect_people"],a[href^="/i/connect_people?"]';
    const account = '[data-testid="UserCell"],[data-testid="UserCellButton"],button[data-testid$="-follow"]';
    const protectedContent = 'article,[data-testid="tweet"],[data-testid="tweetText"],[contenteditable="true"],[data-testid="tweetTextarea_0"]';
    const rows = $$('section '+cell,column);
    const hidden = new Set();
    for (const row of rows) {
      const protectedRow = row.closest('article,[role="dialog"]') || $(protectedContent,row);
      // Use a distinct marker so an already-running build cannot unhide the
      // carousel when its own account-suggestion filter runs.
      const promo = !protectedRow && isGrokPromo(row);
      row.toggleAttribute('data-plume-grok-promo',!!promo);
      if (protectedRow || promo) continue;
      const heading = $('h2,[role="heading"]',row);
      const start = heading && /^who to follow$/i.test(heading.textContent.trim());
      const end = $(more,row);
      if (!start && !end) continue;
      hidden.add(row);
      // Scan from either end so the group still collapses when one edge
      // leaves the rendered window. Stop at the first unrelated row.
      const next = start ? 'nextElementSibling' : 'previousElementSibling';
      for (let n = row[next]; n?.matches(cell); n = n[next]) {
        if ($(protectedContent,n) || $('h2,[role="heading"]',n) || !$(account,n)) break;
        hidden.add(n);
      }
    }
    for (const row of rows) row.toggleAttribute('data-plume-suggestion',hidden.has(row));
  }
  function home() {
    const tabs = $$('[role="tablist"] [role="tab"]',main).filter(t=>!t.closest('article,section') && t.getAttribute('aria-selected') !== null);
    const selected = tabs.find(t=>t.getAttribute('aria-selected') === 'true');
    if (!selected) return false;
    markUpdates(main);
    markSuggestions(main);
    currentTabs = tabs;
    const subtitle = $('small',title);
    const label = selected.textContent.trim();
    if (subtitle.textContent !== label) subtitle.textContent = label;
    header = groupOf(selected.closest('[role="tablist"]'),'section,article,[data-testid="tweetTextarea_0"],[data-testid="cellInnerDiv"]');
    for (const old of $$('[data-plume-tabs]',main)) {
      if (old !== header) old.removeAttribute('data-plume-tabs');
    }
    header.toggleAttribute('data-plume-tabs',true);
    const field = $('[data-testid="tweetTextarea_0"]',main);
    if (field && !field.closest('article,section,[role="dialog"]')) {
      const box = groupOf(field,'section,article,[role="tab"][aria-selected],[data-testid="cellInnerDiv"]');
      for (const old of $$('[data-plume-composer]',main)) {
        if (old !== box) old.removeAttribute('data-plume-composer');
      }
      const empty = !field.textContent.trim() && !box.querySelector('[data-testid="attachments"],[data-testid="pollCreatorForm"]');
      box.toggleAttribute('data-plume-composer',empty && !box.contains(document.activeElement));
    }
    return true;
  }
  // X Chat owns an open shadow tree. Apply a sheet there without traversing
  // conversations or replacing any of X's elements, editors or event handlers.
  let chatSheet, chatRoot, chatTimer, chatRetries = 0;
  const chatCSS = `
    :host {
      --pc-search:color-mix(in srgb,var(--p-muted) 14%,transparent);
      --pc-select:color-mix(in srgb,var(--p-blue) 16%,var(--p-paper));
      --pc-hover:color-mix(in srgb,var(--p-muted) 9%,var(--p-paper));
      color:var(--p-text);
    }
    :host > div:has([data-testid="dm-container"]),
    [data-testid="dm-container"], [data-testid="dm-container"] > section,
    [data-testid="dm-inbox-panel"],[data-testid="dm-conversation-scroller"] {
      color:var(--p-text)!important; background-color:var(--p-paper)!important;
      border-color:var(--p-rule)!important;
    }
    [data-testid="dm-container"] :is(div,span,li,p,a,input,textarea,button,header,[contenteditable="true"]) {
      font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;
    }
    [data-testid="dm-container"] header, [data-testid="dm-inbox-header"],
    [data-testid="dm-conversation-header"],[data-testid="dm-chat-header"] {
      background:var(--p-chrome)!important; border-color:var(--p-rule)!important;
      box-shadow:inset 0 -1px var(--p-rule); -webkit-backdrop-filter:blur(22px) saturate(150%);
      backdrop-filter:blur(22px) saturate(150%);
    }
    [data-testid="dm-inbox-header"] {height:auto!important; min-height:0!important;flex-shrink:0!important}
    [data-testid="dm-inbox-header-main"],div:has(> [data-testid="dm-new-chat-button"]) {
      height:var(--p-bar)!important;min-height:var(--p-bar)!important;
      padding-block:0!important;align-items:center!important;
    }
    [data-testid="dm-inbox-title"], [data-testid="dm-container"] header :is(h1,h2,h3) {
      color:var(--p-text)!important;font-size:14px!important;line-height:20px!important;
      font-weight:650!important;letter-spacing:-.2px;
    }
    [data-testid="dm-inbox-dropdown-trigger"],[data-testid="dm-new-chat-button"] {
      color:var(--p-blue)!important;border-radius:8px!important;
      border:none!important;background:transparent!important;
    }
    [data-testid="dm-inbox-dropdown-trigger"] {padding:0 8px!important; height:32px!important}
    [data-testid="dm-inbox-dropdown-trigger"] span {font-size:13px!important;color:inherit!important}
    [data-testid="dm-new-chat-button"] > span {background:transparent!important}
    :is([data-testid="dm-inbox-dropdown-trigger"],[data-testid="dm-new-chat-button"]) svg {color:var(--p-blue)!important}
    :is([data-testid="dm-inbox-dropdown-trigger"],[data-testid="dm-new-chat-button"]):hover {background:var(--pc-search)!important}
    [data-testid="dm-search-bar"] {padding:0 14px 10px!important;height:42px!important;box-sizing:border-box!important}
    [data-testid="dm-search-bar"] > div, [data-testid="dm-search-bar"] > div > div {height:32px!important;min-height:0!important}
    [data-testid="dm-search-input"] {
      height:32px!important;min-height:0!important;background:var(--pc-search)!important;
      border-radius:9px!important;color:var(--p-text)!important;
      font-size:13px!important;line-height:18px!important;border:1px solid transparent!important;
      box-shadow:inset 0 1px 2px #00000009; padding-block:0!important;
    }
    [data-testid="dm-search-input"]:focus {outline:2px solid var(--p-blue)!important;outline-offset:0}
    [data-testid="dm-search-input"]::placeholder {color:var(--p-muted)!important;opacity:1}
    [data-testid="dm-search-bar"] svg {width:16px!important;height:16px!important;color:var(--p-muted)!important}
    [data-testid="dm-conversation-scroller"] {scrollbar-width:thin}
    /* Preserve the row height and transforms calculated by the virtual list. */
    [data-testid="dm-conversation-scroller"] [role="option"] > a {
      border-radius:0!important;background-color:transparent!important;
      box-shadow:inset 0 -1px var(--p-rule);color:var(--p-text)!important;
    }
    [data-testid="dm-conversation-scroller"] [role="option"] > a > div {
      border-radius:0!important;background-color:transparent!important;
    }
    [data-testid="dm-conversation-scroller"] [role="option"] > a:hover {background:var(--pc-hover)!important}
    [data-testid="dm-conversation-scroller"] [role="option"][aria-selected="true"] > a,
    [data-testid="dm-conversation-scroller"] [role="option"] > a[aria-current="page"] {
      background:var(--pc-select)!important;box-shadow:inset 3px 0 var(--p-blue),inset 0 -1px var(--p-rule);
    }
    [data-testid="dm-conversation-scroller"] [role="option"] > a > div > :nth-child(2) {
      gap:2px!important;justify-content:center!important;min-width:0!important;
    }
    [data-testid="dm-conversation-scroller"] [role="option"] > a > div > :nth-child(2) > :first-child > :first-child :is(span,div,p) {
      font-size:clamp(13px,var(--plume-size),17px)!important;line-height:20px!important;
      color:var(--p-text)!important;letter-spacing:-.1px;
    }
    [data-testid="dm-conversation-scroller"] [role="option"] > a > div > :nth-child(2) > :first-child > :last-child:not(:only-child),
    [data-testid="dm-conversation-scroller"] [role="option"] > a > div > :nth-child(2) > :first-child > :last-child:not(:only-child) :is(span,div,time) {
      color:var(--p-muted)!important;font-size:11.5px!important;font-variant-numeric:tabular-nums;
    }
    [data-testid="dm-conversation-scroller"] [role="option"] > a > div > :nth-child(2) > :nth-child(2),
    [data-testid="dm-conversation-scroller"] [role="option"] > a > div > :nth-child(2) > :nth-child(2) :is(span,p,div) {
      font-size:clamp(12px,calc(var(--plume-size) - 1px),16px)!important;line-height:19px!important;
    }
    :host([data-plume-square]) [data-testid="dm-conversation-scroller"] [role="option"] > a > div > :first-child :is(span,img) {border-radius:10px!important}
    :host([data-plume-compact]) [data-testid="dm-conversation-scroller"] [role="option"] > a > div {
      padding-inline:0!important;gap:10px!important;
    }
    :host([data-plume-compact]) [data-testid="dm-conversation-scroller"] [role="option"] > a > div > :first-child {scale:.86}
    [data-testid="dm-container"] :is([role="log"],[data-testid="dm-messages-scroller"],[data-testid="dm-message-list"]) {
      background:var(--p-paper)!important;color:var(--p-text)!important;
    }
    [data-testid="dm-container"] :is([data-testid="dm-message-text"],[data-testid="dm-message-body"],[role="log"] p, [role="textbox"],textarea,[contenteditable="true"]) {
      font-size:var(--plume-size)!important;line-height:1.4!important;caret-color:var(--p-blue);
    }
    [data-testid="dm-container"] :is([data-testid="dm-composer"],[data-testid="dm-message-composer"],footer:has([contenteditable="true"])) {
      background:var(--p-chrome)!important;border-color:var(--p-rule)!important;
    }
    [data-testid="dm-container"] :is([role="menu"],[role="listbox"]:not(:has([data-testid="dm-conversation-scroller"]))) {
      border-radius:12px!important;background:var(--p-paper)!important;color:var(--p-text)!important;
      box-shadow:0 0 0 1px var(--p-rule),0 8px 24px #0002;
    }
    @media (prefers-reduced-transparency:reduce) {
      [data-testid="dm-container"] header {background:var(--p-paper)!important}
    }
  `;
  function syncChat(active) {
    const mount = active && $('[data-testid="xchatEmbedRoute"]');
    const root = mount?.shadowRoot;
    if (chatRoot && root !== chatRoot) {
      chatRoot.adoptedStyleSheets = chatRoot.adoptedStyleSheets.filter(s=>s !== chatSheet);
      chatRoot.host.removeAttribute('data-plume-square');
      chatRoot.host.removeAttribute('data-plume-compact');
      chatRoot = null;
    }
    if (!mount) {
      clearTimeout(chatTimer); chatTimer = 0; chatRetries = 0;
      return;
    }
    if (!root) {
      // Chat may attach its shadow tree after the route itself has mounted.
      if (!chatTimer && chatRetries < 40) {
        chatRetries++;
        chatTimer = setTimeout(()=>{chatTimer = 0; schedule()},250);
      }
      return;
    }
    chatRoot = root;
    if (!chatSheet) {
      chatSheet = new CSSStyleSheet();
      chatSheet.replaceSync(chatCSS);
    }
    if (!root.adoptedStyleSheets.includes(chatSheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets,chatSheet];
    for (const key of ['square','compact']) mount.toggleAttribute('data-plume-'+key, !!prefs[key]);
  }
  function sectionFor(path) {
    if (/^\/(i\/chat|messages)(\/|$)/.test(path)) return 'chat';
    if (/^\/notifications(\/|$)/.test(path)) return 'activity';
    if (/^\/(?:i\/history|(?:i\/)?bookmarks)(\/|$)/.test(path)) return 'saved';
    if (/^\/(search|explore)(\/|$)/.test(path)) return 'search';
    if (/^\/(i|[^/]+)\/lists(\/|$)/.test(path)) return 'lists';
    if (/^\/[^/]+\/status\//.test(path)) return 'thread';
    if (path === '/home') return 'home';
    return 'detail';
  }
  // Locate the site's own sticky bar. Mark only UI elements above the list.
  // Do not clone the buttons or the search field, so focus and keyboard behavior stay native.
  function styleSection(section) {
    if (html.dataset.plumeSection !== section) html.dataset.plumeSection = section;
    if (section === 'home' || section === 'chat') return;
    const last = $('[data-plume-toolbar]',main);
    if (last?.isConnected && last.dataset.plumeToolbar === section &&
        last.querySelector('[data-plume-heading] h2,form[role="search"]') &&
        (!$('nav [role="tablist"]',main) || $('nav[data-plume-segments] [role="tablist"]',main))) return;
    const tabs = $$('[role="tablist"]',main).find(n=>!n.closest('article,section,[role="dialog"],[data-testid="cellInnerDiv"]') && n.querySelector('[role="tab"][aria-selected]'));
    const control = $$('h2,[data-testid="settingsAppBar"],form[role="search"],[data-testid="app-bar-back"]',main)
      .find(n=>!n.closest('article,section,[data-testid="cellInnerDiv"],[role="dialog"]')) || tabs;
    let sticky = null;
    for (let n = control; n && n !== main; n = n.parentElement) {
      if (getComputedStyle(n).position === 'sticky' || (n.parentElement && n === last)) {
        sticky = n === last ? n.parentElement : n;
        break;
      }
    }
    const toolbar = sticky?.firstElementChild;
    if (toolbar && !toolbar.querySelector('section,article,[data-testid="cellInnerDiv"]')) {
      if (toolbar.dataset.plumeToolbar !== section) toolbar.dataset.plumeToolbar = section;
      const h = $('h2',toolbar);
      if (h && !toolbar.querySelector('form[role="search"]')) {
        let slot = h.parentElement;
        while (slot && slot !== toolbar) {
          if (getComputedStyle(slot.parentElement).flexDirection === 'row' && slot.parentElement.children.length > 1) {
            slot.toggleAttribute('data-plume-heading',true);
            break;
          }
          slot = slot.parentElement;
        }
      }
    }
    if (tabs && tabs.closest('nav')) {
      tabs.closest('nav').toggleAttribute('data-plume-segments',true);
    }
  }
  // X can scroll the selected article to the viewport edge after rendering
  // the thread. Correct only that opening offset, never a reader's scroll.
  let openingId, opening;
  function syncPostOpening() {
    const path = location.pathname;
    const id = path.match(/^\/[^/]+\/status\/(\d+)\/?$/)?.[1];
    if (openingId !== id) {
      opening?.abort();
      openingId = id;
      opening = null;
    }
    if (!id || opening || html.dataset.plumeSection !== 'thread') return;
    const toolbar = primary+' [data-plume-toolbar="thread"]';
    const stamp = primary+' article[data-testid="tweet"] a[href$="/status/'+id+'"] time';
    if (!$(toolbar) || !$(stamp)) return;

    const controller = opening = new AbortController();
    const {signal} = controller;
    const stop = ()=>controller.abort();
    const timeout = setTimeout(stop,1500);
    signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true});
    for (const type of ['wheel','touchstart','pointerdown','keydown','popstate']) {
      window.addEventListener(type,stop,{capture:true,passive:true,signal});
    }
    function reveal() {
      if (signal.aborted || html.dataset.plumeSection !== 'thread' || location.pathname !== path ||
          $('#plume-shell[inert]')) return stop();
      const bar = $(toolbar);
      const post = $(stamp)?.closest('article');
      if (!post || !bar) return;
      const header = bar.getBoundingClientRect();
      const rect = post.getBoundingClientRect();
      if (!header.height || !rect.height || window.scrollY <= 0) return;
      // Leave deep restored positions alone. In a conversation the selected
      // reply may be many screens below the first post.
      if (rect.top < -header.height || rect.top >= header.bottom - 1) return;
      window.scrollBy({top:rect.top-header.bottom,behavior:'instant'});
    }
    window.addEventListener('scroll',reveal,{passive:true,signal});
    reveal();
    requestAnimationFrame(reveal);
  }
  function adaptRail() {
    const path = location.pathname;
    const profile = $('[data-testid="AppTabBar_Profile_Link"]',banner);
    const section = sectionFor(path);
    const avatarButton = $('.avatar',rail);
    if (profile?.pathname === path) avatarButton.setAttribute('aria-current','page');
    else avatarButton.removeAttribute('aria-current');
    for (const el of $$('[data-route]',rail)) {
      const p = el.dataset.route;
      const active = p === path ||
        (p === '/notifications' && section === 'activity' && !path.startsWith('/notifications/mentions')) ||
        (p === '/explore' && section === 'search') ||
        (p === '/i/bookmarks' && section === 'saved') ||
        (p === '/i/lists' && section === 'lists') ||
        (p === '/i/chat' && section === 'chat');
      if (active) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
      const link = original(p);
      const unread = link && /\d/.test(link.getAttribute('aria-label') || '');
      el.toggleAttribute('data-unread',!!unread);
    }
    const avatar = $('.avatar',rail);
    const pic = $('[data-testid="SideNav_AccountSwitcher_Button"] img',banner) || $('img[src*="profile_images"]',banner);
    const url = (pic?.getAttribute('src') || '').replace(/_mini(?=\.)/,'_normal');
    const existing = $('img',avatar);
    if (url.startsWith('https://pbs.twimg.com/') && existing?.src !== url) {
      existing?.remove();
      avatar.append(node('img',{src:url,alt:'',referrerPolicy:'no-referrer'}));
    } else if (!url && existing) existing.remove();
  }
  function refresh() {
    pending = false;
    if (!document.body || !host) return;
    if (!host.isConnected) document.body.append(host);
    const path = location.pathname;
    const modal = !!$('#layers [role="dialog"], #layers [aria-modal="true"], [role="dialog"][aria-modal="true"]:not(#plume-shell *)') ||
      /^\/(compose\/(tweet|post)|[^/]+\/status\/[^/]+\/(photo|video))/.test(path);
    host.inert = modal;
    if (modal && owner) close();
    if (lastPath !== path) {close();lastPath = path}
    main = $(primary);
    banner = $('header[role="banner"]') || $('header:has(a[href="/home"])');
    const supported = !!(main && banner && original('/home') && !/^\/(settings|i\/flow|login|signup)(\/|$)/.test(path));
    const active = supported && !paused;
    host.hidden = !supported;
    host.classList.toggle('paused',paused);
    html.toggleAttribute('data-plume',active);
    syncChat(active && sectionFor(path) === 'chat');
    if (!active) {html.removeAttribute('data-plume-section');if (owner) close();html.removeAttribute('data-plume-home');syncUpdates();return}
    banner.toggleAttribute('data-plume-rail',true);
    const bg = getComputedStyle(document.body).backgroundColor.match(/\d+/g);
    const dark = bg && (bg.length === 3 || +bg[3] !== 0) ? +bg[1]<128 : matchMedia('(prefers-color-scheme:dark)').matches;
    html.toggleAttribute('data-plume-dark',dark);
    adaptRail();
    const isHome = (path === '/home' || (modal && html.hasAttribute('data-plume-home'))) && home();
    html.toggleAttribute('data-plume-home',isHome);
    syncUpdates();
    if (owner === title && !isHome) close();
    if (!modal || !html.dataset.plumeSection) styleSection(isHome ? 'home' : sectionFor(path));
    if (!modal) syncPostOpening();
    if (isHome || html.dataset.plumeSection === 'saved' || html.dataset.plumeSection === 'activity') {
      for (const post of $$('article[data-testid="tweet"]', main)) {
        const photos = $$('[data-testid="tweetPhoto"]', post);
        post.toggleAttribute('data-plume-single', photos.length === 1 &&
          !post.querySelector('video, [data-testid="videoPlayer"], [aria-roledescription="carousel"], a[href*="/photo/2"]'));
      }
    }

  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(refresh);
  }
  async function boot() {
    html = document.documentElement;
    const running = $('#plume-shell');
    if (running) {
      // An in-place Safari update leaves the previous shell running until
      // reload. Support new rows without creating a second set of controls.
      installAccounts(running);
      if (!running.hasAttribute('data-plume-post-position')) {
        running.toggleAttribute('data-plume-post-position',true);
        const posts = new MutationObserver(()=>{if (!running.inert) syncPostOpening()});
        posts.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-plume-toolbar']});
        posts.observe(html,{attributes:true,attributeFilter:['data-plume-section']});
        syncPostOpening();
      }
      if ($('.plume-floating',running)) return;
      const needsPromos = !running.hasAttribute('data-home-promos-ready');
      running.toggleAttribute('data-home-promos-ready',true);
      syncUpdates = floatingUpdates(running);
      const update = ()=>{
        const column = $(primary);
        markUpdates(column);
        if (needsPromos) markSuggestions(column);
        syncUpdates();
      };
      const watch = new MutationObserver(records=>{
        if (!running.isConnected) return watch.disconnect();
        if (pending || !records.some(relevantChange)) return;
        pending = true;
        requestAnimationFrame(()=>{pending=false; update()});
      });
      watch.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-selected','aria-label','inert','disabled','aria-disabled']});
      watch.observe(html,{attributes:true,attributeFilter:['data-plume-home']});
      window.addEventListener('popstate',update);
      update();
      return;
    }
    try {
      const {reading} = await browser.storage.local.get('reading');
      if (reading) Object.assign(prefs,reading);
    } catch {}
    apply();
    build();
    host.toggleAttribute('data-plume-post-position',true);
    syncUpdates = floatingUpdates(host);
    host.toggleAttribute('data-home-promos-ready',true);
    bodyObserver = new MutationObserver(records=>{
      if (records.some(r=>!host.contains(r.target) && relevantChange(r))) schedule();
    });
    bodyObserver.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-selected','aria-current','aria-label','src','disabled','aria-disabled']});
    new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['style','class']});
    refresh();
  }
  function relevantChange(record) {
    return record.type !== 'characterData' || record.target.parentElement?.closest('section :is(button,[role="button"]):not(article *)');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
