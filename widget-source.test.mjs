import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sourceFor, sources} from './web-src/weather-data.mjs';

test('widget and home choose the same model for automatic, CMA and ECMWF settings', t => {
  const dir = mkdtempSync(join(tmpdir(), 'knowweather-model-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const source = fileURLToPath(new URL('./src/cn/weatherly/app/ForecastModel.java', import.meta.url));
  const probe = join(dir, 'Probe.java');
  writeFileSync(probe, `package cn.weatherly.app;
    class Probe {
      public static void main(String[] args) {
        for (String arg : args) {
          String[] p = arg.split(",");
          System.out.println(ForecastModel.select(p[0], Double.parseDouble(p[1]), Double.parseDouble(p[2]), p[3]));
        }
      }
    }`);
  execFileSync('javac', ['--release', '8', '-Xlint:-options', '-encoding', 'UTF-8', '-d', dir, source, probe]);
  const regions = ['CN', 'HK', 'MO', 'TW', 'GB', 'SG', ...Object.keys(sources).filter(k => /^[A-Z]{2}$/.test(k))];
  const places = [...regions.map(code => [code, 30, 120]), ['', 18, 73], ['', 54, 135], ['', 55, 120], ['', 30, 72]];
  const cases = places.flatMap(place => ['auto', 'cma', 'ecmwf'].map(choice => [...place, choice]));
  const results = execFileSync('java', ['-cp', dir, 'cn.weatherly.app.Probe', ...cases.map(row => row.join(','))],
    {encoding: 'utf8'}).trim().split(/\r?\n/);
  assert.equal(results.length, cases.length);
  cases.forEach(([country_code, latitude, longitude, choice], i) => {
    assert.equal(results[i], sourceFor({country_code, latitude, longitude}, choice).model, cases[i].join(','));
  });
});
