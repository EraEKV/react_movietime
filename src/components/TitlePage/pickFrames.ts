import type { TitleImage } from '../../types/tmdb'

/** The pictures people like most, without the one that is on the cover already. */
export const pickFrames = (
  images: { backdrops: TitleImage[] } | undefined,
  cover: string | null,
): TitleImage[] =>
  (images?.backdrops ?? [])
    .filter((image) => image.file_path !== cover)
    .toSorted((a, b) => b.vote_count - a.vote_count)
