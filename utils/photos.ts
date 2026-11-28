// Náhľad fotky (800 px, ~2,5× menší) pre malé obrázky — bublina na mape, komentáre.
// photo_thumbnails[i] je náhľad photos[i] (viď hribiky/web/docs/api/README.md). Staršie odpovede
// ho nemusia mať, vtedy vráti plnú fotku.
export type WithPhotos = { photos?: string[]; photo_thumbnails?: string[] }

export const thumbnailUrl = (item: WithPhotos, index = 0): string | undefined =>
    item.photo_thumbnails?.[index] ?? item.photos?.[index]
