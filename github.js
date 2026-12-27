// Read-only GitHub REST integration. Credentials stay in the calling form's memory.
globalThis.MeridianGitHub = {
  async load({ owner, repo, ref, token }) {
    if (!/^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(owner) ||
        !/^[a-z\d_.-]+$/i.test(repo) || repo === '.' || repo === '..' || !ref.trim())
      throw Error('Enter a valid GitHub owner, repository and branch.');
    const headers = { Accept: 'application/vnd.github.raw+json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const query = new URLSearchParams({ ref }).toString();
    const read = async name => {
      const url = 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' +
        encodeURIComponent(repo) + '/contents/docs/world/' + name + '.md?' + query;
      const response = await fetch(url, { method: 'GET', headers, redirect: 'error',
        credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
      if (name === 'people' && response.status === 404) return '';
      if (!response.ok) {
        if (response.status === 401 || response.status === 404) throw Error('Repository, branch or file unavailable. Check access and spelling.');
        if (response.status === 403 || response.status === 429) throw Error('GitHub denied the request or rate limit was reached.');
        throw Error('GitHub returned HTTP ' + response.status + '.');
      }
      return response.text();
    };
    const [events, places, factions, people] = await Promise.all(['events', 'places', 'factions', 'people'].map(read));
    return globalThis.MeridianParser.parseWorld({ events, places, factions, people });
  }
};
