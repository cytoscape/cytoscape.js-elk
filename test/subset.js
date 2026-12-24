const assert = require('node:assert/strict');
const { test } = require('node:test');
const cytoscape = require('cytoscape');
const elk = require('..');

cytoscape.use(elk);

function graph(t, elements) {
  const cy = cytoscape({
    headless: true,
    styleEnabled: true,
    layout: { name: 'preset' },
    elements,
  });
  t.after(() => cy.destroy());
  return cy;
}

async function run(eles, options = {}) {
  const layout = eles.layout({
    name: 'elk',
    fit: false,
    elk: { algorithm: 'layered' },
    ...options,
  });
  const stopped = layout.pon('layoutstop');
  layout.run();
  await stopped;
}

test('lays out the children of a compound node without the parent', { timeout: 5000 }, async t => {
  const cy = graph(t, [
    { data: { id: 'p' } },
    { data: { id: 'a', parent: 'p' } },
    { data: { id: 'b', parent: 'p' } },
    { data: { id: 'c' }, position: { x: 500, y: 500 } },
    { data: { id: 'ab', source: 'a', target: 'b' } },
    { data: { id: 'bc', source: 'b', target: 'c' } },
  ]);
  const a = cy.$id('a');
  const b = cy.$id('b');

  await run(a.union(b).union(cy.$id('ab')));

  assert.ok(Number.isFinite(a.position('x')));
  assert.ok(Number.isFinite(b.position('x')));
  assert.notDeepEqual(a.position(), b.position());
  assert.deepEqual(cy.$id('c').position(), { x: 500, y: 500 });
});

test('ignores edges to nodes outside the layout', { timeout: 5000 }, async t => {
  const cy = graph(t, [
    { data: { id: 'a' } },
    { data: { id: 'b' } },
    { data: { id: 'c' }, position: { x: 500, y: 500 } },
    { data: { id: 'ab', source: 'a', target: 'b' } },
    { data: { id: 'bc', source: 'b', target: 'c' } },
  ]);
  const curveStyle = cy.$id('bc').style('curve-style');

  await run(cy.$('#a, #b, #ab, #bc'), { useElkEdgeGeometry: true });

  assert.notDeepEqual(cy.$id('a').position(), cy.$id('b').position());
  assert.deepEqual(cy.$id('c').position(), { x: 500, y: 500 });
  assert.equal(cy.$id('bc').style('curve-style'), curveStyle);
});

test('ignores outside nodes whose ids are Object.prototype keys', { timeout: 5000 }, async t => {
  const cy = graph(t, [
    { data: { id: 'constructor' }, position: { x: 500, y: 500 } },
    { data: { id: 'a' } },
    { data: { id: 'b' } },
    { data: { id: 'ab', source: 'a', target: 'b' } },
    { data: { id: 'ca', source: 'constructor', target: 'a' } },
  ]);

  await run(cy.$('#a, #b, #ab, #ca'));

  assert.notDeepEqual(cy.$id('a').position(), cy.$id('b').position());
  assert.deepEqual(cy.$id('constructor').position(), { x: 500, y: 500 });
});
