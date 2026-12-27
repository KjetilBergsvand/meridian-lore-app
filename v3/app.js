(() => {
  'use strict';
  let data = window.LORE_DATA;
  let sourceLabel = 'Bundled snapshot';
  let githubConfig = window.LORE_GITHUB_DEFAULTS || { owner: '', repo: 'new-meridian', ref: 'main' };
  try {
    const saved = JSON.parse(localStorage.getItem('meridian-lore-source') || 'null');
    if (saved && typeof saved.owner === 'string' && typeof saved.repo === 'string' && typeof saved.ref === 'string')
      githubConfig = { owner: saved.owner, repo: saved.repo, ref: saved.ref };
  } catch {}
  // A shared fragment can configure a private source without publishing its name
  // in the hosted shell. URL fragments are not sent to the web server.
  if (location.hash.startsWith('#connect=')) {
    const params = new URLSearchParams(location.hash.slice(1));
    const match = (params.get('connect') || '').match(/^([a-z\d][a-z\d-]*)\/([a-z\d_.-]+)$/i);
    if (match) {
      githubConfig = { owner: match[1], repo: match[2], ref: params.get('ref') || 'main' };
      history.replaceState(null, '', location.pathname + location.search + '#timeline');
    }
  }
  let githubMessage = '';
  let requestVersion = 0;
  const content = document.querySelector('#content');
  const search = document.querySelector('#search');
  const nav = document.querySelector('#nav');
  const views = ['Timeline', 'Events', 'People', 'Places', 'Settings'];
  const keys = views.map(v => v.toLowerCase());
  const defaults = { theme: 'dark', compact: false, reverse: false };
  let settings = { ...defaults };
  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem('meridian-lore-settings') || '{}') }; } catch {}
  let century = 'all';
  const save = () => {
    try { localStorage.setItem('meridian-lore-settings', JSON.stringify(settings)); } catch {}
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.compact = String(settings.compact);
  };
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function button(text, fn, cls = 'link') {
    const node = el('button', text, cls);
    node.type = 'button'; node.addEventListener('click', fn); return node;
  }
  function route(view, id) {
    const next = '#' + view + (id === undefined ? '' : '/' + encodeURIComponent(id));
    if (location.hash === next) render(); else location.hash = next;
  }
  function current() {
    const [view, raw] = location.hash.slice(1).split('/');
    let id;
    try { id = raw === undefined ? undefined : decodeURIComponent(raw); } catch { id = undefined; }
    return { view: keys.includes(view) ? view : 'timeline', id };
  }
  const matches = text => String(text).toLowerCase().includes(search.value.trim().toLowerCase());
  function heading(title, description) {
    content.append(el('h1', title), el('p', description, 'muted'));
  }
  function card() { const c = el('article', undefined, 'card'); content.append(c); return c; }
  function empty(text) { content.append(el('p', text, 'muted')); }
  function eventLink(id) {
    const event = data.events.find(e => e.id === Number(id));
    return button(event ? event.year + ' · Event ' + id : 'Event ' + id, () => route('events', id));
  }
  function eventCard(event) {
    const c = card();
    c.append(el('div', event.year + ' CE · #' + event.id, 'year'),
      button(event.title, () => route('events', event.id)));
    c.querySelector('button').classList.add('event-title');
  }
  function renderEvent(id) {
    const e = data.events.find(item => item.id === Number(id));
    content.append(button('← All events', () => route('events'), 'back'));
    if (!e) return empty('Event not found.');
    heading(e.year + ' CE · Event ' + e.id, e.era || 'World event');
    const c = card(); c.append(el('h2', e.title), el('p', 'Leads to · ' + e.consequence));
    if (e.follows.length) {
      c.append(el('strong', 'Follows from'));
      const links = el('div', undefined, 'links');
      for (const n of e.follows) {
        if (data.events.some(item => item.id === n)) links.append(eventLink(n));
        else links.append(el('span', data.context[n] || 'Unknown reference ' + n, 'tag'));
      }
      c.append(links);
    }
    const later = data.events.filter(item => item.follows.includes(e.id));
    if (later.length) {
      const box = card(); box.append(el('strong', 'Later events'));
      for (const item of later) box.append(eventLink(item.id));
    }
    const places = data.places.filter(p => p.events.includes(e.id));
    if (places.length) {
      const box = card(); box.append(el('strong', 'Linked places'));
      for (const p of places) box.append(button(p.name, () => route('places', p.name)));
    }
    const people = data.people.filter(p => p.events.includes(e.id));
    if (people.length) {
      const box = card(); box.append(el('strong', 'Linked people'));
      for (const p of people) box.append(button(p.name, () => route('people', p.id)));
    }
  }
  function timeline() {
    heading('Timeline', 'Explore the chronology from events.json · ' + (data.status || 'draft'));
    if (!data.events.length) {
      if (githubMessage) content.append(el('p', githubMessage, 'muted'));
      content.append(button('Connect to GitHub', () => route('settings')));
      return;
    }
    const select = el('select'); select.setAttribute('aria-label', 'Century');
    const centuries = [...new Set(data.events.map(e => Math.floor(e.year / 100) * 100))].sort();
    for (const value of ['all', ...centuries]) {
      const opt = el('option', value === 'all' ? 'All years' : value + '–' + (value + 99));
      opt.value = value; select.append(opt);
    }
    select.value = String(century);
    select.addEventListener('change', () => { century = select.value; render(); });
    content.append(select);
    const list = data.events.filter(e => (century === 'all' || Math.floor(e.year / 100) * 100 === Number(century)) &&
      matches(e.year + ' ' + e.title + ' ' + e.consequence)).sort((a, b) => settings.reverse ? b.year - a.year : a.year - b.year);
    if (!list.length) empty('No matching events.');
    for (const e of list) eventCard(e);
    for (const note of data.notes || []) content.append(el('p', note, 'muted'));
  }
  function events() {
    heading('Events', 'Numbered events and their consequences.');
    const list = data.events.filter(e => matches(e.id + ' ' + e.year + ' ' + e.title));
    if (!list.length) empty('No matching events.');
    for (const e of list) eventCard(e);
  }
  function places(id) {
    if (id !== undefined) {
      const p = data.places.find(item => item.name === id);
      content.append(button('← All places', () => route('places'), 'back'));
      if (!p) return empty('Place not found.');
      heading(p.name, p.system || 'Location');
      const c = card(); c.append(el('p', p.detail), el('p', p.dates, 'year'));
      if (p.land) c.append(el('p', 'Landscape · ' + p.land));
      if (p.stance) c.append(el('p', p.stance));
      if (p.events.length) {
        c.append(el('strong', 'Linked events'));
        for (const n of p.events) c.append(eventLink(n));
      }
      const residents = data.people.filter(person => person.place === p.name);
      if (residents.length) {
        const box = card(); box.append(el('strong', 'Linked people'));
        for (const person of residents) box.append(button(person.name, () => route('people', person.id)));
      }
      return;
    }
    heading('Places', 'Browse worlds, settlements and Solar System locations.');
    const list = data.places.filter(p => matches(p.name + ' ' + (p.system || '') + ' ' + p.detail));
    if (!list.length) empty('No matching places.');
    for (const p of list) {
      const c = card(); c.append(button(p.name, () => route('places', p.name)),
        el('p', [p.system, p.group].filter(Boolean).join(' · '), 'year'), el('p', p.detail, 'muted'));
    }
  }
  function people(id) {
    if (id !== undefined) {
      const p = data.people.find(item => item.id === id || item.name === id);
      content.append(button('← All people', () => route('people'), 'back'));
      if (!p) return empty('Person not found.');
      heading(p.name, p.detail);
      if (p.born !== undefined) content.append(el('p', 'Born · ' + p.born, 'year'));
      if (p.asleep) content.append(el('p', 'In stasis · ' + p.asleep.from + '–' + p.asleep.to, 'muted'));
      const home = data.places.find(place => place.name === p.place);
      if (home) content.append(button(p.place, () => route('places', home.name)));
      else if (p.place) content.append(el('p', p.place, 'muted'));
      if (p.timeline.length) {
        const history = card(); history.append(el('h2', 'Personal timeline'));
        for (const entry of [...p.timeline].sort((a, b) => a.year - b.year)) {
          history.append(el('div', entry.year, 'year'), el('p', entry.entry));
          if (entry.event !== undefined) history.append(eventLink(entry.event));
        }
      }
      if (p.relations.length) {
        const relations = card(); relations.append(el('strong', 'Relationships'));
        for (const relation of p.relations) {
          const other = data.people.find(person => person.id === relation.person);
          if (other) { relations.append(el('p', relation.is), button(other.name, () => route('people', other.id))); }
          else relations.append(el('p', relation.is + ' · ' + relation.person));
        }
      }
      const incoming = data.people.filter(person => person.relations.some(r => r.person === p.id));
      if (incoming.length) {
        const relations = card(); relations.append(el('strong', 'Referenced by'));
        for (const person of incoming) relations.append(button(person.name, () => route('people', person.id)));
      }
      const c = card(); c.append(el('strong', 'Linked events'));
      for (const n of p.events) c.append(eventLink(n));
      return;
    }
    heading('People', 'Character directory');
    const list = data.people.filter(p => matches(p.name + ' ' + p.detail + ' ' + p.place));
    if (!list.length) empty(data.people.length ? 'No matching people.' : 'No named-person records have been added to the world documents yet.');
    for (const p of list) {
      const c = card(); c.append(button(p.name, () => route('people', p.id)), el('p', p.detail, 'muted'));
    }
  }
  function setting(label, choices, value, change) {
    const wrap = el('div', undefined, 'setting');
    const caption = el('label', label), select = el('select');
    select.id = 'setting-' + label.toLowerCase().replace(/\W/g, '');
    caption.htmlFor = select.id;
    for (const [v, name] of choices) { const opt = el('option', name); opt.value = v; select.append(opt); }
    select.value = String(value);
    select.addEventListener('change', () => { change(select.value); save(); });
    wrap.append(caption, select); content.append(wrap);
  }
  function preferences() {
    heading('Settings', 'Preferences are stored on this device.');
    setting('Theme', [['dark', 'Dark'], ['light', 'Light']], settings.theme, v => settings.theme = v);
    setting('Density', [['false', 'Comfortable'], ['true', 'Compact']], settings.compact, v => settings.compact = v === 'true');
    setting('Timeline order', [['false', 'Oldest first'], ['true', 'Newest first']], settings.reverse, v => settings.reverse = v === 'true');
    content.append(el('p', 'For offline use, open the app once over HTTPS and wait for caching to finish.', 'muted'));
    const install = button('Install on this device', async () => {
      if (installPrompt) { await installPrompt.prompt(); installPrompt = null; install.hidden = true; }
    });
    install.hidden = !installPrompt; content.append(install);
    content.append(el('p', 'On iPhone, use Safari Share → Add to Home Screen. On Android, use the browser’s Install app menu if available.', 'muted'));
    githubSettings();
  }
  function githubSettings() {
    const box = el('div', undefined, 'card');
    box.append(el('h2', 'GitHub source'), el('p', 'Read-only sync · ' + sourceLabel, 'muted'));
    const form = el('form');
    function field(label, placeholder, type, value = '') {
      const wrap = el('div', undefined, 'setting');
      const caption = el('label', label), input = el('input');
      input.type = type; input.placeholder = placeholder; input.value = value;
      input.autocomplete = 'off'; input.spellcheck = false;
      caption.append(input); wrap.append(caption); form.append(wrap); return input;
    }
    const owner = field('GitHub owner', 'Owner', 'text', githubConfig.owner);
    const repo = field('Repository', 'new-meridian', 'text', githubConfig.repo);
    const ref = field('Branch or tag', 'main', 'text', githubConfig.ref);
    const token = field('Token (private repositories only)', 'Fine-grained read-only token', 'password');
    const result = el('p', '', 'muted'); result.setAttribute('role', 'status');
    const submit = el('button', 'Load from GitHub', 'link'); submit.type = 'submit'; form.append(submit);
    form.addEventListener('submit', async event => {
      event.preventDefault(); submit.disabled = true; result.textContent = 'Loading…';
      const config = { owner: owner.value.trim(), repo: repo.value.trim(), ref: ref.value.trim(), token: token.value.trim() };
      githubConfig = { owner: config.owner, repo: config.repo, ref: config.ref };
      const request = ++requestVersion;
      token.value = '';
      try {
        const loaded = await window.MeridianGitHub.load(config);
        if (request !== requestVersion) return;
        data = loaded; sourceLabel = config.owner + '/' + config.repo + ' @ ' + config.ref;
        try { localStorage.setItem('meridian-lore-source', JSON.stringify(githubConfig)); } catch {}
        result.textContent = 'Loaded ' + data.events.length + ' events. Browse the other tabs to explore.';
        box.querySelector('p').textContent = 'Read-only sync · ' + sourceLabel;
      } catch (error) {
        result.textContent = error.message || 'Could not load GitHub data.';
      } finally { submit.disabled = false; }
    });
    box.append(form, result, el('p', 'The token is sent only to api.github.com and is never saved by this app. Loaded lore stays in memory until reload.', 'muted'));
    content.append(box);
  }
  function render() {
    const { view, id } = current();
    content.replaceChildren(); nav.replaceChildren();
    document.querySelector('#searchbar').hidden = view === 'settings' || id !== undefined;
    for (let i = 0; i < views.length; i++) {
      const b = button(views[i], () => route(keys[i]), '');
      if (keys[i] === view) b.setAttribute('aria-current', 'page');
      nav.append(b);
    }
    if (view === 'timeline') timeline();
    else if (view === 'events') id === undefined ? events() : renderEvent(id);
    else if (view === 'places') places(id);
    else if (view === 'people') people(id);
    else preferences();
  }
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); installPrompt = event;
    if (current().view === 'settings') render();
  });
  let lastView = current().view;
  window.addEventListener('hashchange', () => {
    const view = current().view;
    if (view !== lastView) search.value = '';
    lastView = view; render(); window.scrollTo(0, 0);
  });
  search.addEventListener('input', render);
  const connection = document.querySelector('#connection');
  let offlineReady = false;
  const status = () => connection.textContent = navigator.onLine
    ? (offlineReady ? 'Offline ready' : 'Online') : 'Offline';
  window.addEventListener('online', status); window.addEventListener('offline', status);
  save(); status(); render();
  // The exported shell reads its configured public source directly on launch.
  // Private sources are loaded only after a token is entered.
  if (githubConfig.owner) {
    githubMessage = 'Loading the configured GitHub source…';
    const request = ++requestVersion;
    window.MeridianGitHub.load({ ...githubConfig, token: '' }).then(loaded => {
      if (request !== requestVersion) return;
      data = loaded; sourceLabel = githubConfig.owner + '/' + githubConfig.repo + ' @ ' + githubConfig.ref;
      githubMessage = '';
      if (current().view === 'timeline' && !search.value) render();
    }).catch(() => {
      if (request !== requestVersion) return;
      githubMessage = 'GitHub could not be reached. For a private repository, enter a read-only token in Settings.';
      if (current().view === 'timeline' && !search.value) render();
    });
  }
  if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then(() => { offlineReady = true; status(); })
      .catch(() => { connection.textContent = 'Cache unavailable'; });
  } else if (location.protocol !== 'file:') connection.textContent = 'Preview · HTTP';
})();
