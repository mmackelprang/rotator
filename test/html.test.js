// test/html.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'rotator.html'), 'utf8');

test('rotator.html wires the script and required controls', () => {
  assert.ok(html.includes('src="rotator.js"'));
  for (const id of ['angle', 'turns', 'growth', 'rainbow', 'hue', 'background', 'preview', 'download']) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
  assert.ok(html.includes('generateSvg('), 'should call generateSvg');
});
