// Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.
//
// Run before each release: node evals/film/fresh-download.mjs
// Downloads the small film parts (77 MB, no voice) into an empty folder, the way a new computer would, then deletes them.
// The unit tests cannot do this: they may not load files that use node modules.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const setup = fileURLToPath(new URL('../../skills/boss/film/setup.mjs', import.meta.url));
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'boss-film-'));
const {status} = spawnSync(process.execPath, [setup, 'get', '--silent'], {stdio: 'inherit', env: {...process.env, BOSS_FILM_HOME: home}});
fs.rmSync(home, {recursive: true, force: true});
console.log(status === 0 ? 'PASS: a new computer gets the film parts' : 'FAIL: a new computer does not get the film parts');
process.exit(status === 0 ? 0 : 1);
