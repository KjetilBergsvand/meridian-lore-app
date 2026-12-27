// Shared by the local build and the browser's read-only GitHub importer.
globalThis.MeridianParser = (() => {
  const rows = text => (text || '').split(/\r?\n/).filter(line => /^\s*\|/.test(line))
    .map(line => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim()))
    .filter(cells => !cells.every(cell => /^[-: ]+$/.test(cell)));
  const ids = text => {
    const result = new Set();
    for (const match of text.matchAll(/(\d+)(?:\s*[-–]\s*(\d+))?/g)) {
      const first = Number(match[1]), last = Number(match[2] || first);
      if (last >= first && last - first < 200) for (let n = first; n <= last; n++) result.add(n);
    }
    return [...result];
  };
  function parseWorld({ events: eventText, places: placeText, factions: factionText, people: personText = '' }) {
    const events = rows(eventText).filter(c => c.length === 5 && /^\d+$/.test(c[0]) && /^\d+$/.test(c[1]))
      .map(c => ({ id: Number(c[0]), year: Number(c[1]), title: c[2],
        follows: (c[3].match(/[A-C]|\d+/g) || []).map(x => /^\d+$/.test(x) ? Number(x) : x), consequence: c[4] }));
    if (!events.length || new Set(events.map(e => e.id)).size !== events.length) throw Error('Missing or duplicate event IDs');
    const context = Object.fromEntries([...eventText.matchAll(/^- \*\*([A-C])\. (.*?)\*\*\s*(.*)$/gm)]
      .map(m => [m[1], m[2] + ' ' + m[3]]));
    const places = [];
    for (const c of rows(placeText)) {
      if (c.length === 4 && c[0] !== 'Place') places.push({ name: c[0], detail: c[2], dates: c[1], events: ids(c[3]) });
      if (c.length === 6 && c[0] !== 'System') places.push({ name: c[1], detail: c[3], dates: c[4], system: c[0], stance: c[5], events: [] });
    }
    const factions = rows(factionText).filter(c => c.length === 6 && c[0] !== 'Faction')
      .map(c => ({ name: c[0], base: c[1], controls: c[2], rule: c[3], stance: c[4], wants: c[5] }));
    const people = rows(personText).filter(c => c.length === 4 && c[0] !== 'Name')
      .map(c => ({ name: c[0], detail: c[1], faction: c[2], events: ids(c[3]) }));
    return { events, places, factions, people, context, source: 'docs/world/events.md', draft: true };
  }
  return { parseWorld };
})();
