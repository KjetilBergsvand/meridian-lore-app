// Read-only GitHub REST integration. Tokens are held only in memory.
globalThis.MeridianGitHub = {
  async load({ owner, repo, ref, token }) {
    if (!/^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(owner) ||
        !/^[a-z\d_.-]+$/i.test(repo) || repo === '.' || repo === '..' || !ref.trim())
      throw Error('Enter a valid GitHub owner, repository and branch.');
    const headers = { Accept: 'application/vnd.github.raw+json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const base = 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo);
    const query = new URLSearchParams({ ref }).toString();
    const options = { method: 'GET', headers, redirect: 'error', credentials: 'omit',
      cache: 'no-store', referrerPolicy: 'no-referrer' };
    async function diagnose(status, name) {
      if (!token) return 'Enter a Contents: Read token for this private repository.';
      if (status === 401) return 'GitHub rejected the token (HTTP 401). Check that it is current and was copied completely.';
      if (status === 403 || status === 429) return 'GitHub denied or rate-limited the request (HTTP ' + status + '). Check token approval and expiry.';
      if (status === 404) {
        const check = await fetch(base, { ...options, headers: { ...headers, Accept: 'application/vnd.github+json' } });
        if (check.status === 401) return 'GitHub rejected the token (HTTP 401). Check that it is current and was copied completely.';
        if (check.status === 404) return 'The token cannot see ' + owner + '/' + repo + ' (HTTP 404). Check its selected repositories.';
        if (check.status === 200) return 'Repository is visible, but ' + name + '.json on ' + ref + ' is unavailable (HTTP 404). Check Contents: Read and the branch.';
        return 'GitHub repository check returned HTTP ' + check.status + '. Check token access.';
      }
      return 'GitHub returned HTTP ' + status + ' for ' + name + '.json.';
    }
    const read = async name => {
      const response = await fetch(base + '/contents/docs/world/' + name + '.json?' + query, options);
      if (!response.ok) throw Error(await diagnose(response.status, name));
      return response.text();
    };
    const [events, places, people] = await Promise.all(['events', 'places', 'people'].map(read));
    return globalThis.MeridianParser.parseWorld({ events, places, people });
  }
};
