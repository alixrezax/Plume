(() => {
  'use strict';
  if (window.top !== window || location.hostname !== 'x.com') return;
  let html;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const primary = ':is([data-testid="primaryColumn"],main[data-plume-column])';
  const profileLink = ':is([data-testid="AppTabBar_Profile_Link"],nav a[aria-label="Profile"])';
  const defaults = { size: 14, compact: true, previews: true, counts: false, square: true, hideAds: false, pull: true };
  let paused = false, pending = false, lastPath = '';
  let host, rail, title, sheet, owner, currentTabs, main, banner, header, bodyObserver;
  const paths = {
    home: 'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    mention: 'M16 8v6a3 3 0 0 0 6 0v-2a10 10 0 1 0-4 8M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    bell: 'M5 10a7 7 0 0 1 14 0c0 4 2 5 2 7H3c0-2 2-3 2-7ZM10 20a2.3 2.3 0 0 0 4 0',
    mail: 'M4 5h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 7l9 7 9-7',
    saved: 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
    list: 'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
    likes: 'M12 21 4 13C-2 6 7 0 12 6c5-6 14 0 8 7Z',
    communities: 'M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 20a7 6 0 0 1 14 0M16 4a4 4 0 0 1 0 8m2 3q4 1 4 5',
    grok: 'M4 20 20 4M8 13l12-9-9 12M5 16A8 8 0 0 1 16 5M19 8A8 8 0 0 1 8 19',
    preferences: 'M10 2h4l.7 2.6 2 .9 2.4-1.2 2.1 3.6-2 2v4.2l2 2-2.1 3.6-2.4-1.2-2 .9L14 22h-4l-.7-2.6-2-.9-2.4 1.2-2.1-3.6 2-2V9.9l-2-2 2.1-3.6 2.4 1.2 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
    refresh: 'M20 10a8 8 0 1 0-1 6M20 4v6h-6',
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
  const destinations = [...items, ['likes','Likes','/i/likes'], ['communities','Communities','/i/communities'],
    ['grok','Grok','/i/grok'], ['preferences','X settings','/settings']];
  // Store stable shortcut IDs only. Resolve account-specific links at click time.
  const defaultSidebar = items.map(([id])=>id);
  const prefs = { ...defaults, sidebar:defaultSidebar };
  function original(path) {
    if (!banner) return null;
    if (path === '/i/lists') return $('nav a[href$="/lists"]:not([href="/i/lists"])',banner);
    if (path === '/i/bookmarks') return $('nav a[href="/i/bookmarks"],nav a[href="/i/history"]',banner);
    if (path === '/i/chat') return $('a[href="/i/chat"],a[href="/messages"],[data-testid="AppTabBar_DirectMessage_Link"]', banner);
    if (path === '/i/likes') return $('nav a[href$="/likes"]',banner);
    if (path === '/i/communities') return $('nav a[href$="/communities"]',banner);
    if (path === '/i/grok') return $('nav a[href="/i/grok"],nav a[href="/i/grok/"]',banner);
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
    if (path === '/i/lists' || path === '/i/likes') {
      const profile = $(profileLink,banner)?.pathname;
      if (profile && /^\/[a-zA-Z0-9_]{1,15}$/.test(profile)) return location.assign(profile+path.slice(2));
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
  // Serialize writes so a slow save cannot replace the last checkbox change.
  let saving = false, pendingSave, storageWarning = '', revision = 0;
  const storage = globalThis.browser?.storage;
  async function withRetry(operation) {
    for (const delay of [100,400]) {
      try { return await operation() }
      catch { await new Promise(resolve=>setTimeout(resolve,delay)) }
    }
    return operation();
  }
  function warnStorage(message) {
    storageWarning = message;
    const warning = sheet && $('.storage-warning',sheet);
    if (warning) {
      warning.textContent = message;
      warning.hidden = !message;
      place();
    }
  }
  function restoreReading(reading) {
    if (!reading || saving) return;
    for (const key of Object.keys(defaults)) {
      const value = reading[key];
      if (key === 'size' ? Number.isInteger(value) && value>=12 && value<=21 : typeof value==='boolean') {
        prefs[key] = value;
      }
    }
    prefs.sidebar = Array.isArray(reading.sidebar)
      ? destinations.map(([id])=>id).filter(id=>reading.sidebar.includes(id))
      : defaultSidebar;
    apply();
  }
  async function loadReading() {
    if (saving) return;
    if (!storage?.local) return warnStorage('Extension storage is unavailable. Changes will only last in this window.');
    const start = revision;
    try {
      const {reading} = await withRetry(()=>storage.local.get('reading'));
      if (start === revision) {
        restoreReading(reading);
        warnStorage('');
      }
    } catch {
      if (start === revision) warnStorage('Couldn’t load saved settings. Reopen X to retry.');
    }
  }
  async function save(update) {
    Object.assign(prefs, update);
    revision++;
    apply();
    if (chatRoot) syncChat(true);
    if (!storage?.local) return;
    pendingSave = {...prefs};
    if (saving) return;
    saving = true;
    try {
      while (pendingSave) {
        const reading = pendingSave;
        pendingSave = null;
        await withRetry(()=>storage.local.set({reading}));
        warnStorage('');
      }
    } catch {
      warnStorage('Couldn’t save settings. Changes may be lost when you close X.');
    } finally {
      saving = false;
    }
  }
  function apply() {
    html.style.setProperty('--plume-size',prefs.size+'px');
    for (const key of ['compact','previews','counts','square']) {
      html.toggleAttribute('data-plume-'+key, !!prefs[key]);
    }
    html.toggleAttribute('data-plume-hide-ads',prefs.hideAds);
    if (rail) updateSidebar();
    if (sheet && !sheet.hidden && $('.scale',sheet)) updateSettings();
    if (host) schedule();
  }
  function updateSettings() {
    for (const input of $$('input[type="checkbox"]',sheet)) input.checked = prefs[input.name];
    $('output',sheet).textContent = prefs.size+' px';
    $('[aria-label="A−"]',sheet).disabled = prefs.size === 12;
    $('[aria-label="A+"]',sheet).disabled = prefs.size === 21;
  }
  function settings() {
    sheet.append(node('strong',{},'Reading'));
    const step = by=>save({size:Math.max(12,Math.min(21,prefs.size+by))});
    const smaller = button('A−',null,()=>step(-1)), larger = button('A+',null,()=>step(1));
    sheet.append(node('div',{className:'scale'}, smaller, node('output',{}), larger));
    for (const [key,label] of [['compact','Compact rows'],['previews','Shorter media previews'],['square','Rounded square avatars'],['counts','Show interaction counts'],['hideAds','Hide ads'],['pull','Pull to refresh']]) {
      const check = node('input',{type:'checkbox',name:key,onchange:()=>save({[key]:check.checked})});
      sheet.append(node('label',{},label,check));
    }
    sheet.append(node('div',{className:'storage-warning',role:'status',hidden:!storageWarning},storageWarning),
      node('hr'),sidebarButton(),button('Reset reading settings',null,()=>{save(defaults);close(true)}),
      button('Show original X layout',null,toggle));
    updateSettings();
  }
  function updateSidebar() {
    for (const el of $$('[data-shortcut]',rail)) el.hidden = !prefs.sidebar.includes(el.dataset.shortcut);
    for (const input of $$('input[data-shortcut]',sheet)) input.checked = prefs.sidebar.includes(input.dataset.shortcut);
  }
  function sidebarButton() {
    const edit = button('Customize sidebar',null,()=>{
      sheet.replaceChildren(node('strong',{},'Sidebar'),node('small',{},'Unchecked shortcuts move to More.'));
      sheet.setAttribute('aria-label','Customize sidebar');
      for (const [id,label] of destinations) {
        const input = node('input',{type:'checkbox',onchange:()=>{
          const sidebar = $$('input:checked',sheet).map(el=>el.dataset.shortcut);
          save({sidebar});
        }});
        input.dataset.shortcut = id;
        sheet.append(node('label',{className:'shortcut'},glyph(id),label,input));
      }
      sheet.append(node('div',{className:'storage-warning',role:'status',hidden:!storageWarning},storageWarning),
        node('hr'),node('div',{className:'sidebar-actions'},
          button('Reset sidebar',null,()=>save({sidebar:defaultSidebar})),
          button('Done',null,()=>close(true))));
      updateSidebar();
      sheet.scrollTop = 0;
      place();
      $('input',sheet).focus({preventScroll:true});
    });
    edit.append(glyph('down'));
    edit.lastChild.style.rotate = '-90deg';
    return edit;
  }
  // The newer tab has an invisible sizing label as well as its visible text.
  function tabLabel(tab) {
    const text = document.createTreeWalker(tab,NodeFilter.SHOW_TEXT);
    let label = '';
    while (text.nextNode()) {
      if (!text.currentNode.parentElement.closest('[aria-hidden="true"]')) label += text.currentNode.data;
    }
    return label.trim() || tab.ariaLabel || 'Timeline';
  }
  function feeds() {
    for (const tab of currentTabs || []) {
      const entry = button(tabLabel(tab),null,()=>{close(true);tab.click()});
      if (tab.getAttribute('aria-selected') === 'true') entry.append(glyph('check'));
      sheet.append(entry);
    }
    const manage = $('[aria-label="Manage timelines"]',header);
    if (manage) sheet.append(node('hr'),button('Manage timelines…',null,()=>{close();manage.click()}));
  }
  function extra() {
    for (const [id,label,path] of destinations) {
      if (!prefs.sidebar.includes(id)) sheet.append(button(label,null,()=>go(path)));
    }
    const nav = $('nav',banner);
    const links = nav ? $$('a[href]',nav) : [];
    for (const link of links) {
      if (destinations.some(([,,path])=>original(path) === link)) continue;
      const name = link.getAttribute('aria-label') || link.textContent.trim();
      if (name) sheet.append(button(name,null,()=>{close();link.click()}));
    }
    sheet.append(node('hr'),sidebarButton(),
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
      // The grid menu aligns to the leading edge. Classic X centers its
      // 300px popover under the anchor.
      const grid = !!side.closest('[data-plume-grid]');
      const rect = control.getBoundingClientRect();
      const left = control.parentElement.getBoundingClientRect().right + 9;
      side.style.setProperty('--plume-anchor-x',(grid ? left : left + (300 - rect.width)/2)+'px');
      side.style.setProperty('--plume-anchor-y',Math.max(0,rect.top-rect.height-6)+'px');
      trigger.toggleAttribute('data-plume-account-anchor',true);
      control.setAttribute('aria-expanded','true');
      const layers = grid ? document.body : ($('#layers') || document.body);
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
      const p = $(profileLink,banner);
      if (p) p.click(); else toggle();
    },'avatar');
    rail.append(profile);
    const shortcuts = node('div',{className:'shortcuts'});
    for (const [icon,label,path] of destinations) {
      const el = button(label,icon,()=>go(path));
      el.dataset.route = path;
      el.dataset.shortcut = icon;
      const index = items.findIndex(item => item[2] === path)+1;
      if (index) {
        el.title = label+'  ⌥'+index;
        el.setAttribute('aria-keyshortcuts','Alt+'+index);
      }
      shortcuts.append(el);
    }
    const more = button('More','more',()=>open(more,'More',extra));
    const customize = button('Reading settings','settings',()=>open(customize,'Reading settings',settings),'gear');
    rail.append(shortcuts,more,node('div',{className:'space'}),button('Compose','compose',compose,'write'),customize);
    title = button('Choose timeline','down',()=>open(title,'Timelines',feeds),'title');
    title.prepend(node('span',{},node('b',{},'Timeline'),node('small')));
    const bar = node('div',{className:'plume-bar'},button('Scroll to top','up',topOfFeed),title,button('Compose','compose',compose));
    sheet = node('div',{className:'sheet',hidden:true});
    sheet.setAttribute('role','dialog');
    host.append(rail,bar,sheet,button('Restore Plume',null,toggle,'restore'));
    updateSidebar();
    installPull(bar);
    installAccounts(host);
    document.body.append(host);
    document.addEventListener('pointerdown',e=>{
      if (owner && !sheet.contains(e.target) && !owner.contains(e.target)) close();
    },true);
    document.addEventListener('focusin',e=>{
      if (owner && !sheet.contains(e.target) && !owner.contains(e.target)) close();
    });
    // Textarea value changes don't always produce a DOM mutation.
    for (const type of ['focusin','focusout','input','change']) {
      document.addEventListener(type,event=>{
        if (location.pathname === '/home' && main?.contains(event.target) &&
            event.target.closest('textarea,form,[data-testid="tweetTextarea_0"],input[type="file"]')) schedule();
      });
    }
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
  function hasDraft(field,box) {
    return !!(field.value ?? field.textContent).trim() ||
      !!box.querySelector('[data-testid="attachments"],[data-testid="pollCreatorForm"],img[src^="blob:"],video') ||
      $$('input[type="file"]',box).some(input=>input.files?.length);
  }
  function homeComposer() {
    const grid = main.hasAttribute('data-plume-column');
    const fields = grid ? 'textarea,form [contenteditable="true"],form [role="textbox"]' : '[data-testid="tweetTextarea_0"]';
    for (const field of $$(fields,main)) {
      if (field.closest('article,section,header,nav,[role="search"],[role="dialog"],[role="article"],[data-testid="cellInnerDiv"]')) continue;
      const box = groupOf(field,'header,section,article,[role="tab"][aria-selected],[data-testid="cellInnerDiv"],[role="dialog"],[role="search"]');
      // Grid X also uses a standalone textarea alongside the upload and Post controls.
      if (grid && !field.closest('form') && !($('input[type="file"]',box) && $('button,[role="button"]',box))) continue;
      return {field,box};
    }
  }
  function composerBusy({field,box}) {
    return box.contains(document.activeElement) || hasDraft(field,box);
  }
  function canRefresh() {
    if (!prefs.pull || location.pathname !== '/home' || !html.hasAttribute('data-plume-home') ||
        !main?.isConnected || window.scrollY > 1 || host.inert || paused || owner || document.hidden ||
        $('[role="menu"],[aria-modal="true"],#layers [role="dialog"]')) return false;
    const composer = homeComposer();
    return !composer || !composerBusy(composer);
  }
  function installPull(bar) {
    const label = node('span');
    const status = node('div',{className:'pull',role:'status',hidden:true},glyph('refresh'),label);
    bar.append(status);
    // Safari sends pixel deltas through the momentum phase, with no wheel-end
    // event. Only a new burst starting at the top can arm a refresh.
    const threshold = 120;
    let distance = 0, release, hide, feed, blocked = false, cooldown = 0;
    function show(text) {
      if (label.textContent !== text) label.textContent = text;
      status.hidden = false;
    }
    function cancel() {
      blocked = true;
      distance = 0;
      feed = null;
      if (!hide) status.hidden = true;
    }
    function finish() {
      const ready = distance >= threshold && feed?.tab.isConnected && canRefresh() &&
        feed.tab.getAttribute('aria-selected') === 'true' && tabLabel(feed.tab) === feed.label &&
        $(profileLink,banner)?.pathname === feed.profile;
      cancel();
      blocked = false;
      if (!ready) return;
      const source = $('section [data-plume-updates]',main);
      const action = updateLabel(source) ? source : original('/home');
      if (!action || action.matches(':disabled,[aria-disabled="true"]')) return;
      cooldown = performance.now()+1200;
      status.className = 'pull loading';
      show('Refreshing…');
      hide = setTimeout(()=>{status.hidden = true;hide = null},800);
      // The Home link bypasses Plume's own scroll-to-top shortcut and
      // lets X refresh the selected timeline without replacing the page.
      action.click();
    }
    function nested(target) {
      for (let el=target;el && el!==main && el!==bar;el=el.parentElement) {
        if (el.matches('input,textarea,select,[contenteditable="true"],[role="dialog"],[role="textbox"]') ||
            (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY))) return true;
      }
      return false;
    }
    window.addEventListener('wheel',event=>{
      if (!event.deltaX && !event.deltaY) return;
      clearTimeout(release);
      release = setTimeout(finish,180);
      if (blocked) return;
      if (event.defaultPrevented || event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL ||
          event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
          event.deltaY >= 0 || Math.abs(event.deltaX) >= -event.deltaY ||
          window.scrollY > 1 || performance.now() < cooldown) return cancel();
      if (!feed) {
        if (!(event.target instanceof Element) || !canRefresh() ||
            !(main.contains(event.target) || bar.contains(event.target)) ||
            nested(event.target)) return cancel();
        const tab = currentTabs?.find(tab=>tab.getAttribute('aria-selected') === 'true');
        if (!tab) return cancel();
        feed = {tab,label:tabLabel(tab),profile:$(profileLink,banner)?.pathname};
      }
      if (distance === threshold) return;
      distance = Math.min(distance-event.deltaY,threshold);
      if (distance < 12) return;
      const ready = distance >= threshold;
      status.className = ready ? 'pull ready' : 'pull';
      status.style.setProperty('--turn',Math.round(distance/threshold*360)+'deg');
      show(ready ? 'Release to refresh' : 'Pull to refresh');
    },{passive:true});
    for (const type of ['pointerdown','keydown','blur','pagehide']) {
      window.addEventListener(type,()=>{if (feed) cancel()},true);
    }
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
      const profile = selected && $('[data-plume-rail] '+profileLink);
      const nextFeed = selected && (profile?.pathname || '') + ':' + tabLabel(selected);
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
  function timelineCell(column) {
    return column.hasAttribute('data-plume-column') ? 'ul > li:not(article *,[role="dialog"] *)' : '[data-testid="cellInnerDiv"]';
  }
  // A placement around a post denotes a promotion. A placement *inside*
  // one can just be a video player. Never use post text as an ad signal.
  function isPromoted(row) {
    const post = $('article',row);
    if (!post || row.closest('article,[role="dialog"]') ||
        $('form,textarea,[contenteditable="true"],[data-testid="tweetTextarea_0"]',row)) return false;
    const placement = post.closest('[data-testid="placementTracking"],[data-testid="promotedTweet"],[data-slot="promoted-post"]');
    if (placement && row.contains(placement)) return true;
    const authored = '[data-testid="User-Name"],[data-testid="tweetText"],[data-testid="card.wrapper"],[data-slot="embedded-tweet-frame"],[role="group"],.letterforms-chirp';
    const skip = authored+',a,[role="link"]';
    const indicator = $('[data-testid="promotedIndicator"],[data-slot="promoted-indicator"]',post);
    if (indicator && indicator.closest('article') === post && !indicator.closest(skip)) return true;

    // Some feeds render just a small label next to the post's More button.
    const menu = $('[data-testid="caret"],button[aria-label="More"]',post);
    if (!menu || menu.closest('article') !== post) return false;
    const adLabel = /^(Ad|Promoted|Sponsored)$/i;
    // Grid X replaces the timestamp with an Ad link to the advertiser.
    // Require a metadata link before More and a separate author link.
    for (const badge of $$('a.text-secondary[href]',post)) {
      if (!adLabel.test(badge.textContent.trim()) || badge.closest('article') !== post ||
          badge.closest(authored+',div[dir="auto"],[role="link"] *') || $('div[dir="auto"]',badge) ||
          !(badge.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      if (badge.origin === location.origin && /^\/[a-z0-9_]{1,15}$/i.test(badge.pathname) &&
          $$('a[href]',post).some(a=>a !== badge && a.pathname === badge.pathname &&
            a.closest('article') === post && (a.compareDocumentPosition(badge) & Node.DOCUMENT_POSITION_FOLLOWING))) return true;
    }
    for (let n = menu.parentElement; n && n !== post; n = n.parentElement) {
      if ($('[data-testid="tweetText"],[role="group"],[data-slot="embedded-tweet-frame"],div[dir="auto"]:not(a *,[data-testid="User-Name"] *)',n)) break;
      for (const el of $$('span,div',n)) {
        if (el.childElementCount || !adLabel.test((el.ariaLabel || el.textContent).trim())) continue;
        if (!el.closest(skip) && !el.closest('button,[role="button"]')) return true;
      }
      if ($('[data-testid="User-Name"],a[href*="/status/"]',n)) break;
    }
    return false;
  }
  // Only inspect new and recycled cells. Avoid rescanning a whole feed every
  // time the clock, a video or an engagement count changes.
  let adColumn, adObserver;
  function watchAds(column) {
    if (column === adColumn) return;
    adObserver?.disconnect();
    if (adColumn) {
      for (const row of $$('[data-plume-ad]',adColumn)) row.removeAttribute('data-plume-ad');
    }
    adColumn = column;
    if (!column) return;
    const selector = 'section '+timelineCell(column);
    const mark = row=>row.toggleAttribute('data-plume-ad',isPromoted(row));
    for (const row of $$(selector,column)) mark(row);
    adObserver = new MutationObserver(records=>{
      const rows = new Set();
      for (const record of records) {
        const el = record.target.nodeType === Node.TEXT_NODE ? record.target.parentElement : record.target;
        if (!el || el.closest('article [role="group"],[data-testid="videoPlayer"]')) continue;
        const row = el.closest(selector);
        if (row) rows.add(row);
        else for (const child of record.addedNodes) {
          if (child.nodeType !== Node.ELEMENT_NODE) continue;
          if (child.matches(selector)) rows.add(child);
          for (const cell of $$(selector,child)) rows.add(cell);
        }
      }
      for (const row of rows) if (column.contains(row)) mark(row);
    });
    adObserver.observe(column,{subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['data-testid','data-slot','aria-label']});
  }
  function markSuggestions(column) {
    if (!column || location.pathname !== '/home') return;
    const cell = timelineCell(column);
    const more = 'a[href="/i/connect_people"],a[href^="/i/connect_people?"]';
    const account = 'button[aria-label^="Follow @"],[data-testid="UserCell"],[data-testid="UserCellButton"],button[data-testid$="-follow"]';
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
    const label = tabLabel(selected);
    if (subtitle.textContent !== label) subtitle.textContent = label;
    const grid = main.hasAttribute('data-plume-column');
    header = (grid && selected.closest('header')) ||
      groupOf(selected.closest('[role="tablist"]'),'section,article,form,textarea,[data-testid="tweetTextarea_0"],[data-testid="cellInnerDiv"]');
    for (const old of $$('[data-plume-tabs]',main)) {
      if (old !== header) old.removeAttribute('data-plume-tabs');
    }
    header.toggleAttribute('data-plume-tabs',true);
    const composer = homeComposer();
    for (const old of $$('[data-plume-composer]',main)) {
      if (old !== composer?.box) old.removeAttribute('data-plume-composer');
    }
    if (composer) composer.box.toggleAttribute('data-plume-composer',!composerBusy(composer));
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
    if (main.hasAttribute('data-plume-column')) {
      const bar = $(':scope > header, :scope > div > header',main);
      if (bar && bar.dataset.plumeToolbar !== section) bar.dataset.plumeToolbar = section;
      return;
    }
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
    const link = 'a[href$="/status/'+id+'"]';
    const stamp = primary+' article[data-testid="tweet"] '+link+' time, main[data-plume-column] article[role="none"] '+link+'[id$="-time"]';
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
    const profile = $(profileLink,banner);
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
        (p === '/i/likes' && profile && path === profile.pathname+'/likes') ||
        (p === '/i/communities' && path === original(p)?.pathname) ||
        (p === '/i/grok' && path.startsWith('/i/grok/')) ||
        (p === '/i/chat' && section === 'chat');
      if (active) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
      const link = original(p);
      const unread = link && /\d/.test(link.getAttribute('aria-label') || '');
      el.toggleAttribute('data-unread',!!unread);
    }
    const avatar = $('.avatar',rail);
    const pic = $(':is([data-testid="SideNav_AccountSwitcher_Button"],[aria-label="Account menu"]) img',banner) || $('img[src*="profile_images"]',banner);
    const url = (pic?.getAttribute('src') || '').replace(/_mini(?=\.)/,'_normal');
    const existing = $('img',avatar);
    if (url.startsWith('https://pbs.twimg.com/') && existing?.src !== url) {
      existing?.remove();
      avatar.append(node('img',{src:url,alt:'',referrerPolicy:'no-referrer'}));
    } else if (!url && existing) existing.remove();
  }
  // X rolls out its grid and classic desktop layouts per account. Find the
  // two branches of the grid without hiding any ancestor of the timeline.
  function desktopLayout() {
    const column = $('[data-testid="primaryColumn"]');
    if (column) {
      const classic = $('header[role="banner"]') || $('header:has(a[href="/home"])');
      if (classic) return {column, side:classic};
    }
    const content = $('main:not([role="dialog"] *)');
    const nav = $('nav a[href="/home"]')?.closest('nav');
    if (!content || !nav || content.contains(nav)) return {};
    let side = nav;
    while (side.parentElement && !side.parentElement.contains(content)) side = side.parentElement;
    const frame = side.parentElement;
    if (!frame || frame === document.body || !side.querySelector('#sidebar-compose-post,button[aria-label="Account menu"]')) return {};
    const pane = [...frame.children].find(n=>n.contains(content));
    if (!pane || pane === side) return {};
    return {column:content, side, frame, pane};
  }
  let layout = {};
  function selectLayout(next) {
    for (const [key,attr] of [['side','rail'],['column','column'],['frame','grid'],['pane','pane']]) {
      const marker = 'data-plume-'+attr;
      if (layout[key] !== next[key]) layout[key]?.removeAttribute(marker);
      if (key !== 'column' || next.frame) next[key]?.toggleAttribute(marker,true);
      else next[key]?.removeAttribute(marker);
    }
    layout = next;
    main = next.column;
    banner = next.side;
  }
  // X reserves space outside the photo link, using either an aspect ratio
  // or a percentage spacer. Leave unfamiliar layouts at their native size.
  function photoFrame(link, post) {
    for (let box = link.parentElement; box && box !== post; box = box.parentElement) {
      const spacer = box.firstElementChild;
      if (box.style.aspectRatio || box.matches('[class~="aspect-square"],[class~="aspect-video"]') ||
          (spacer !== link && spacer?.matches('div:empty') && spacer.style.paddingBottom.endsWith('%'))) {
        return box;
      }
    }
  }
  const photoSelector = '[data-testid="tweetPhoto"] img, img[src*="/media/"]';
  const galleryOrVideo = 'video,[data-testid="videoPlayer"],[aria-roledescription="carousel" i],[role="tablist"],a[href*="/photo/2"]';
  function syncPhotoPreviews(column) {
    const stale = new Set($$('[data-plume-preview]',column));
    for (const post of $$('article',column)) {
      const photos = $$(photoSelector,post);
      if (photos.length !== 1 || $(galleryOrVideo,post)) continue;
      const img = photos[0];
      const link = img.closest('a[href*="/photo/"]');
      if (!link || !post.contains(link) || !img.complete || !img.naturalWidth || !img.naturalHeight) continue;
      const frame = photoFrame(link,post);
      if (!frame) continue;
      stale.delete(frame);
      const ratio = String(img.naturalWidth/img.naturalHeight);
      if (frame.style.getPropertyValue('--plume-photo-ratio') !== ratio)
        frame.style.setProperty('--plume-photo-ratio',ratio);
      frame.toggleAttribute('data-plume-preview',true);
    }
    // X reuses the same nodes when a row turns into a gallery or a video.
    for (const frame of stale) {
      frame.removeAttribute('data-plume-preview');
      frame.style.removeProperty('--plume-photo-ratio');
    }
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
    selectLayout(desktopLayout());
    const supported = !!(main && banner && original('/home') && !/^\/(settings|i\/flow|login|signup)(\/|$)/.test(path));
    const active = supported && !paused;
    host.hidden = !supported;
    host.classList.toggle('paused',paused);
    html.toggleAttribute('data-plume',active);
    syncChat(active && sectionFor(path) === 'chat');
    watchAds(active && prefs.hideAds && sectionFor(path) !== 'chat' ? main : null);
    if (!active) {html.removeAttribute('data-plume-section');if (owner) close();html.removeAttribute('data-plume-home');syncUpdates();return}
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
    if (prefs.previews && (isHome || html.dataset.plumeSection === 'saved' || html.dataset.plumeSection === 'activity'))
      syncPhotoPreviews(main);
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
    await loadReading();
    storage?.onChanged?.addListener((changes,area)=>{
      if (area !== 'local' || !changes.reading || saving) return;
      revision++;
      restoreReading(changes.reading.newValue || defaults);
    });
    window.addEventListener('pageshow',event=>{if (event.persisted) loadReading()});
    apply();
    build();
    host.toggleAttribute('data-plume-post-position',true);
    syncUpdates = floatingUpdates(host);
    host.toggleAttribute('data-home-promos-ready',true);
    bodyObserver = new MutationObserver(records=>{
      if (records.some(r=>!host.contains(r.target) && relevantChange(r))) schedule();
    });
    bodyObserver.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-selected','aria-current','aria-label','src','srcset','href','disabled','aria-disabled']});
    // Lazy images get their intrinsic dimensions after the row first renders.
    document.addEventListener('load',event=>{
      if (prefs.previews && event.target.matches?.(photoSelector) && main?.contains(event.target)) schedule();
    },true);
    new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['style','class']});
    refresh();
  }
  function relevantChange(record) {
    return record.type !== 'characterData' || record.target.parentElement?.closest('section :is(button,[role="button"]):not(article *)');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
