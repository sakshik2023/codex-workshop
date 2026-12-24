var test = require('node:test');
var assert = require('node:assert');
var fs = require('node:fs');
var vm = require('node:vm');

test('Khata settlement notes are escaped before rendering', function () {
  var source = fs.readFileSync(require.resolve('../public/js/app.js'), 'utf8');
  var helper = source.match(/function escapeHtml\(value\) \{[\s\S]*?\n\}/)[0];
  var context = {};
  vm.runInNewContext(helper + '; this.escapeHtml = escapeHtml;', context);
  assert.strictEqual(
    context.escapeHtml('<img src=x onerror=alert(1)>'),
    '&lt;img src=x onerror=alert(1)&gt;'
  );
  assert.match(source, /escapeHtml\(s\.note \|\| ''\)/);
});
