import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {endpoint,profile,matchedLines,identify,records,bookRows,matches,pageItems} from '../web/poetry/model.mjs';
const saved=JSON.parse(readFileSync('web/sources/poetry.json'));
const config=JSON.parse(readFileSync('web/poetry/settings.json'));

test('Search addresses stay on PoetryDB, including punctuation inside words',()=>{
  assert.equal(endpoint('lines','  Who? #1 '),'https://poetrydb.org/lines/Who%3F%20%231/title,author,linecount');
  assert.equal(endpoint('title','Snow: in town',true),'https://poetrydb.org/title/Snow%3A%20in%20town:abs');
  assert.throws(()=>endpoint('author','..'));
  assert.throws(()=>endpoint('title','a/b'));
  assert.throws(()=>endpoint('random','snow'));
  for (const pair of [...config.examples,['author','Rossetti']]) assert.equal(new URL(endpoint(...pair)).origin,'https://poetrydb.org');
});

test('Empty, ambiguous and invalid title records never substitute a different poet',()=>{
  assert.deepEqual(records({status:404}),[]);
  assert.throws(()=>records({status:500}));
  const hit={author:'Poet A',title:'Title',size:3};
  const other={author:'Poet B',title:'Title',linecount:3};
  assert.throws(()=>identify([other],hit));
  const actual={...hit,linecount:'3'};
  assert.throws(()=>identify([actual,actual],hit));
  assert.equal(identify([other,actual],hit),actual);
});

test('Blank lines separate groups, punctuation does not inflate word totals',()=>{
  const p=profile({title:'Test',author:'Poet',lines:['   ','L’été à Montréal','two-part word!','','','17','','—','']},'test');
  assert.deepEqual(p.entries.map(row=>row.words),[3,2,1,0]);
  assert.deepEqual(matchedLines(p,'montréal'),[1]);
  assert.equal(p.count,6);assert.equal(p.block,3);
  assert.throws(()=>profile({title:'Empty',author:'Poet',lines:['']}));
});

test('Saved examples work without a search and preserve source lines',()=>{
  assert.ok(saved.poems.length>=2);
  for (const p of saved.poems) {
    const sample=profile(p,saved.poemDate);
    assert.ok(sample.count>0);
    assert.equal(sample.entries.length,p.lines.filter(s=>s.trim()).length);
  }
});

test('Names can appear in catalogue order, with accents and multiple languages',()=>{
  const sample=bookRows([[456,'Title','Rivé, Ève',['en','fr'],'French poetry']]);
  assert.equal(matches(sample,'eve rive','fr').length,1);
  assert.equal(matches(sample,'poetry','it').length,0);
  assert.equal(matches(bookRows(saved.books),'Johnson Pauline','en').some(row=>row.title.includes('Flint and Feather')),true);
  assert.deepEqual(pageItems([1,2,3],9,2),{current:2,end:2,items:[3]});
});
