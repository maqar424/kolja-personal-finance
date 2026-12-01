// Minimal hash router: #/path/segments?query

export interface Route {
  path: string[];
  query: URLSearchParams;
}

function parse(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [pathPart = '', queryPart = ''] = raw.split('?');
  return {
    path: pathPart.split('/').filter(Boolean).map(decodeURIComponent),
    query: new URLSearchParams(queryPart),
  };
}

export const route = $state<Route>(parse(typeof location === 'undefined' ? '' : location.hash));

let navigatedInApp = false;

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    navigatedInApp = true;
    const r = parse(location.hash);
    route.path = r.path;
    route.query = r.query;
    window.scrollTo(0, 0);
  });
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const hash = `#${to.startsWith('/') ? to : `/${to}`}`;
  if (opts.replace) {
    history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = hash;
  }
}

/** Goes back if there is history inside the app, otherwise to the fallback. */
export function goBack(fallback = '/') {
  if (navigatedInApp) {
    history.back();
  } else {
    navigate(fallback);
  }
}
