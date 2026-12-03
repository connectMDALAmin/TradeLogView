import { test } from 'node:test';
import assert from 'node:assert/strict';
import { change, dayRange, deviceKind, mapKey, pathKey, sourceOf, sumVisits } from '../lib/visits';

test('paths are grouped and cleaned', () => {
  assert.equal(pathKey('/'), '/');
  assert.equal(pathKey('/pricing?utm=x#top'), '/pricing');
  assert.equal(pathKey('/app/trades/123'), '/app');
  assert.equal(pathKey('/r/TLV-ABC12'), '/r (invite link)');
  assert.equal(pathKey('/Tools/Pip-Value-Calculator/'), '/tools/pip-value-calculator');
  assert.ok(pathKey('/' + 'a'.repeat(200)).length <= 60);
});

test('traffic sources', () => {
  assert.equal(sourceOf(''), 'Direct');
  assert.equal(sourceOf('https://tradelogview.com/guides'), 'Direct');
  assert.equal(sourceOf('https://www.google.com/'), 'Google');
  assert.equal(sourceOf('https://www.google.com.bd/'), 'Google');
  assert.equal(sourceOf('https://l.facebook.com/l.php?u=x'), 'Facebook');
  assert.equal(sourceOf('https://t.co/abc'), 'X / Twitter');
  assert.equal(sourceOf('https://www.someblog.net/post'), 'someblog.net');
});

test('devices from user agent', () => {
  assert.equal(deviceKind('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148'), 'Mobile');
  assert.equal(deviceKind('Mozilla/5.0 (Linux; Android 14; SM-S918B) Mobile Safari/537.36'), 'Mobile');
  assert.equal(deviceKind('Mozilla/5.0 (Linux; Android 13; SM-X700) Safari/537.36'), 'Tablet');
  assert.equal(deviceKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131'), 'Desktop');
});

test('map keys have no dots', () => assert.equal(mapKey('someblog.net'), 'someblog_net'));

test('summing days and change', () => {
  const s = sumVisits([
    { day: '20261202', views: 10, visitors: 4, newVisitors: 3, paths: { '/': 6, '/pricing': 4 }, sources: { Direct: 4 } },
    { day: '20261203', views: 5, visitors: 2, newVisitors: 1, paths: { '/': 5 }, countries: { BD: 2 } },
  ]);
  assert.equal(s.views, 15); assert.equal(s.visitors, 6); assert.equal(s.paths['/'], 11);
  assert.deepEqual(s.top(s.paths, 1), [['/', 11]]);
  assert.equal(change(15, 10), 0.5); assert.equal(change(5, 0), null); assert.equal(change(0, 0), 0);
  assert.deepEqual(dayRange(Date.UTC(2026, 11, 3), 3), ['20261201', '20261202', '20261203']);
});

test('visits: utm_source wins over referrer', () => {
  assert.equal(sourceOf('utm:Reddit'), 'utm: reddit');
  assert.equal(sourceOf('utm:<script>'), 'utm: script');
  assert.equal(sourceOf('utm:'), 'Direct');
  assert.ok(mapKey(sourceOf('utm:forexfactory')).length > 0);
});
