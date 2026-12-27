// Shared by the build and the browser. The repository JSON is the source of truth.
globalThis.MeridianParser = (() => {
  function document(input, name) {
    let value;
    try { value = typeof input === 'string' ? JSON.parse(input) : input; }
    catch { throw Error('Invalid JSON in ' + name + '.json'); }
    if (!value || typeof value !== 'object') throw Error('Missing ' + name + ' document');
    return value;
  }
  function parseWorld(input) {
    const eventDoc = document(input.events, 'events');
    const placeDoc = document(input.places, 'places');
    const peopleDoc = document(input.people, 'people');
    if (!Array.isArray(eventDoc.sections) || !Array.isArray(placeDoc.sections) || !Array.isArray(peopleDoc.people))
      throw Error('Unexpected world JSON structure.');
    const events = eventDoc.sections.flatMap(s => s.rows || []).map(e => ({
      id: e.id, year: e.year, title: e.event, follows: e.follows_from || [],
      consequence: e.leads_to || '', era: eventDoc.sections.find(s => s.rows?.includes(e))?.heading || ''
    }));
    if (!events.length || events.some(e => !Number.isInteger(e.id) || !Number.isFinite(e.year) || typeof e.title !== 'string') ||
        new Set(events.map(e => e.id)).size !== events.length) throw Error('Missing or duplicate event IDs.');
    const context = {};
    for (const section of eventDoc.sections) for (const note of section.notes || []) {
      const m = note.match(/^([A-Z])\.\s*(.*)$/);
      if (m) context[m[1]] = m[2];
    }
    const places = placeDoc.sections.flatMap(section => (section.rows || []).map(p => ({
      name: p.place || p.world, system: p.system || '', group: section.heading,
      detail: p.origin_story || '', dates: p.key_dates || (p.founded ? 'Founded ' + p.founded : ''),
      land: p.land || '', stance: p.in_the_split_of_2247 || '',
      events: p.events || [...(p.in_the_split_of_2247 || '').matchAll(/\((\d+)\)/g)].map(m => Number(m[1]))
    })));
    if (places.some(p => !p.name) || new Set(places.map(p => p.name)).size !== places.length)
      throw Error('Missing or duplicate place names.');
    const people = peopleDoc.people.map(p => ({
      id: p.id, name: p.name, born: p.born, detail: p.role || '', place: p.place || '',
      events: p.events || [], timeline: p.timeline || [], relations: p.relations || [], asleep: p.asleep || null
    }));
    if (people.some(p => !p.id || !p.name) || new Set(people.map(p => p.id)).size !== people.length)
      throw Error('Missing or duplicate person IDs.');
    return { events, places, people, factions: [], context, status: eventDoc.status || 'draft',
      source: 'docs/world/*.json', notes: eventDoc.notes || [], draft: eventDoc.status !== 'published' };
  }
  return { parseWorld };
})();
