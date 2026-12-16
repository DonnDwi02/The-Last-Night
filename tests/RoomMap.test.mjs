import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('key search areas are floor-specific, broad, and disappear after collection', async (t) => {
  const server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, configFile: false });
  t.after(() => server.close());
  const { KEY_SEARCH_AREAS, getVisibleKeySearchAreas, compassDirection } = await server.ssrLoadModule('/src/ui/RoomMap.ts');
  const remaining = new Set(KEY_SEARCH_AREAS.map(area => area.id));
  assert.deepEqual(getVisibleKeySearchAreas('B1', remaining).map(area => area.id), ['Basement Key']);
  assert.deepEqual(getVisibleKeySearchAreas('L1', remaining).map(area => area.id), ['Ivory Key', 'Copper Key', 'Cobalt Key']);
  assert.deepEqual(getVisibleKeySearchAreas('L2', remaining).map(area => area.id), ['Master Key']);
  remaining.delete('Basement Key');
  remaining.delete('Ivory Key');
  remaining.delete('Master Key');
  assert.deepEqual(getVisibleKeySearchAreas('B1', remaining), []);
  assert.deepEqual(getVisibleKeySearchAreas('L1', remaining).map(area => area.id), ['Copper Key', 'Cobalt Key']);
  assert.deepEqual(getVisibleKeySearchAreas('L2', remaining), []);
  remaining.add('Master Key');
  const droppedMasterKey = {level:'B1',x:-8,z:1};
  assert.deepEqual(getVisibleKeySearchAreas('B1',remaining,droppedMasterKey).map(area => [area.id,area.x,area.z]),[['Master Key',-8,1]]);
  assert.deepEqual(getVisibleKeySearchAreas('L2',remaining,droppedMasterKey),[]);
  assert.ok(KEY_SEARCH_AREAS.every(area => area.radiusX >= 2.7 && area.radiusZ >= 2.2), 'markers indicate search zones, not exact pickup locations');
  assert.deepEqual([0, Math.PI/2, Math.PI, -Math.PI/2].map(compassDirection), ['U','B','S','T']);
});

test('key and room identifiers get Indonesian player-facing names', async (t) => {
  const server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, configFile: false });
  t.after(() => server.close());
  const { itemName, keyName, roomName, checkpointName } = await server.ssrLoadModule('/src/ui/PlayerText.ts');
  assert.equal(keyName('Basement Key'), 'Kunci Basement');
  assert.equal(keyName('Ivory Key'), 'Kunci Gading');
  assert.equal(keyName('Master Key'), 'Kunci Utama');
  assert.equal(itemName('Stun Device'), 'Alat Kejut');
  assert.equal(roomName('L2 Primary bedroom'), 'Lantai 2 • Kamar Utama');
  assert.equal(checkpointName('Storage Room'), 'Ruang Penyimpanan');
});
