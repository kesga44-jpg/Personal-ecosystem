import { describe, expect, it } from 'vitest';
import { appTiles } from './appTiles';

describe('appTiles', () => {
  it('geeft negen tegels, zonder het dashboard zelf', () => {
    const tiles = appTiles();
    expect(tiles).toHaveLength(9);
    expect(tiles.map((tile) => tile.id)).not.toContain('personal-ecosystem');
  });

  it('linkt naar de eigen scope van elke app, eindigend op /', () => {
    for (const tile of appTiles()) expect(tile.href).toMatch(/^\/[a-z]+\/$/);
  });

  it('heeft unieke paden en kleuren', () => {
    const tiles = appTiles();
    expect(new Set(tiles.map((tile) => tile.href)).size).toBe(tiles.length);
    expect(new Set(tiles.map((tile) => tile.color)).size).toBe(tiles.length);
  });
});
