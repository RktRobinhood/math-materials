import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('folder publishing discovers additions, encodes links, skips drafts, and preserves Function Lab', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'math-materials-test-'));
  const file = (...x) => path.join(root,...x);
  const put = async (name, data) => {
    const p = file(name);
    await mkdir(path.dirname(p),{recursive:true});
    await writeFile(p,data);
  };
  const build = () => spawnSync(process.execPath,[file('scripts','build-library.mjs')],{encoding:'utf8'});
  try {
    await cp(new URL('../site/',import.meta.url),file('site'),{recursive:true});
    await mkdir(file('art'),{recursive:true});
    await put('scripts/build-library.mjs',await readFile(new URL('./build-library.mjs',import.meta.url)));
    await put('index.html','<title>Original Function Lab</title>');
    await put('teacher.html','<title>Teacher scanner</title>');
    await put('LICENSES.md','Credits');
    await put('APACHE-2.0.txt','License');
    await put('materials/Extended Essay/section.json','{"title":"Extended Essay","order":10}');
    await put('materials/Activities/section.json','{"title":"Activities","order":20}');
    let run = build();
    assert.equal(run.status,0,run.stderr);
    assert.match(await readFile(file('dist/index.html'),'utf8'),/No Extended Essay resources/);
    await put('materials/Extended Essay/Plan & scope.pdf','mock PDF data');
    await put('materials/Extended Essay/Résearch lab/index.html','<title>Research Lab</title>');
    await put('materials/Extended Essay/Résearch lab/material.json','{"title":"Research <lab>","description":"Narrow a question","order":1}');
    await put('materials/Extended Essay/Résearch lab/support.css','a {color:red}');
    await put('materials/Extended Essay/Private/index.html','draft');
    await put('materials/Extended Essay/Private/material.json','{"draft":true}');
    await put('materials/Extended Essay/_draft/scratch.pdf','hidden');
    await put('materials/Activities/Calculator worksheet.html','<title>Worksheet</title>');
    await put('materials/Extra Resources/Algebra tips.docx','mock document');
    run = build();
    assert.equal(run.status,0,run.stderr);
    const index = await readFile(file('dist/index.html'),'utf8');
    assert.match(index,/Plan%20%26%20scope\.pdf/);
    assert.match(index,/R%C3%A9search%20lab\//);
    assert.match(index,/Research &lt;lab&gt;/);
    assert.match(index,/Calculator%20worksheet\.html/);
    assert.match(index,/Extra%20Resources\/Algebra%20tips\.docx/);
    assert.doesNotMatch(index,/Private|scratch|No Extended Essay resources/);
    assert.equal(await readFile(file('dist/materials/Extended Essay/Résearch lab/support.css'),'utf8'),'a {color:red}');
    await assert.rejects(readFile(file('dist/materials/Extended Essay/Private/index.html')));
    await assert.rejects(readFile(file('dist/materials/Extended Essay/_draft/scratch.pdf')));
    assert.equal(await readFile(file('dist/function-lab.html'),'utf8'),'<title>Original Function Lab</title>');
    assert.equal(await readFile(file('dist/teacher.html'),'utf8'),'<title>Teacher scanner</title>');
    await rm(file('materials/Extended Essay/Plan & scope.pdf'));
    run = build();
    assert.equal(run.status,0,run.stderr);
    await assert.rejects(readFile(file('dist/materials/Extended Essay/Plan & scope.pdf')));
    await mkdir(file('link-target'));
    await symlink(file('link-target'),file('materials/Activities/linked'),process.platform === 'win32' ? 'junction' : 'dir');
    run = build();
    assert.notEqual(run.status,0);
    assert.match(run.stderr,/Symbolic links are not published/);
  } finally {
    await rm(root,{recursive:true,force:true});
  }
});
