export type FavoriteKind = 'book' | 'audio' | 'mantra' | 'doc' | 'img' | 'hist' | 'video';

export function favKey(kind: FavoriteKind, id: string): string {
  return `${kind}:${id}`;
}

export function isFavorited(bookmarks: string[], kind: FavoriteKind, id: string): boolean {
  if (bookmarks.includes(favKey(kind, id))) return true;
  // Backward compatibility for existing book bookmarks stored as raw IDs
  if (kind === 'book' && bookmarks.includes(id)) return true;
  return false;
}
