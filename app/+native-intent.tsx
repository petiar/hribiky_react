// Odkazy zvonku (Universal Links / App Links, Smart App Banner, hribiky://) → obrazovka appky.
// Web hribiky.sk / hribiky.cz má iné cesty ako appka:
//   /205, /?hribik=205  → detail hríbika /mushroom/205
//   /leaderboard        → leaderboard
//   / a čokoľvek iné    → úvod (mapa)
// Ktoré webové cesty vôbec otvárajú appku, určuje web (AppLinksController) a android.intentFilters.

const WEB_ORIGIN = /^https?:\/\/(?:www\.)?hribiky\.(?:sk|cz)(?::\d+)?(?=[/?#]|$)/i

export function webPathToAppPath(url: string): string | null {
    const web = url.match(WEB_ORIGIN)
    // Bez domény (hribiky://… alebo už len cesta) – prekladáme len webové tvary, inak nechávame.
    const rest = web ? url.slice(web[0].length) : url.replace(/^hribiky:\/\//i, '/')
    const [beforeHash] = rest.split('#')
    const [rawPath, query = ''] = beforeHash.split('?')
    const path = rawPath.replace(/\/+$/, '') || '/'

    const id = path.match(/^\/(\d+)$/)?.[1] ?? (path === '/' ? query.match(/(?:^|&)hribik=(\d+)/)?.[1] : undefined)
    if (id) return `/mushroom/${id}`
    if (!web) return null
    if (path === '/leaderboard') return '/leaderboard'
    return '/'
}

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
    try {
        return webPathToAppPath(path) ?? path
    } catch {
        return '/'
    }
}
