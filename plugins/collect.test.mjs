import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pictures, worthABuild } from './collect.mjs';

test('the picture is a file of the repository, and not a logo, a badge or a picture from elsewhere', () => {
  const readme = `<img src="assets/logo.png"> ![CI](https://img.shields.io/badge/ci.png) ![x](https://example.com/x.png)
    ![drawing](docs/flow.svg) ![up](../../secret.png) ![shot](./docs/screen%20shot.png?raw=true "The panel")
    <img width="600" src='https://github.com/me/app/blob/main/docs/two.webp'> ![3](https://raw.githubusercontent.com/me/app/refs/heads/main/three.jpg)
    ![other](https://raw.githubusercontent.com/you/app/main/four.jpg)`;
  assert.deepEqual(pictures(readme, 'me/app'), ['docs/screen%20shot.png', 'docs/two.webp', 'three.jpg']);
});

test('a README made to be slow is read fast', () => {
  const start = Date.now();
  for (const piece of ['<img ', '![', '![a](', '<img src="']) pictures(piece.repeat(200_000), 'me/app');
  assert.ok(Date.now() - start < 5000);
});

test('a plugin that comes or goes, and new code in one we checked, wait only after 400 builds in 30 days; stars and dates wait a day', () => {
  const a = { id: 1, repo: 'me/a', commit: 'c1', stars: 0 }, b = { id: 2, repo: 'me/b', commit: 'c1', stars: 0 };
  const newCode = { ...a, commit: 'c2' }, newerCode = { ...a, commit: 'c3' }, starred = { ...a, stars: 1 };
  const checked = { 'me/a': { commit: 'c1' } };
  assert.equal(worthABuild([a], [a], checked, 1000, 0), false);
  assert.equal(worthABuild([a], [a, b], checked, 1, 399), true);
  assert.equal(worthABuild([a, b], [a], checked, 1, 399), true);
  assert.equal(worthABuild([a], [newCode], checked, 1, 399), true);
  assert.equal(worthABuild([newCode], [newerCode], checked, 1, 0), false);
  assert.equal(worthABuild([a], [newCode], {}, 1, 0), false);
  assert.equal(worthABuild([a], [a, b], checked, 1, 400), false);
  assert.equal(worthABuild([a], [a, b], checked, 24, 400), true);
  assert.equal(worthABuild([a], [starred], checked, 23, 0), false);
  assert.equal(worthABuild([a], [starred], checked, 24, 0), true);
});
