import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {searchURL, catalogue, timeline, asCSV, tag, key, index, total} from '../web/borrow-waves/model.mjs';

const sample={title:'Novel',creator:'Unknown, Author',materialtype:'BOOK',usageclass:'Physical',checkoutyear:'2023',checkoutmonth:'2',checkouts:'8'};
test('queries stay on Seattle with escaped apostrophes and a sentinel row',()=>{
  const url=new URL(searchURL('The Handmaid’s Tale',"O'Hara",100));
  assert.equal(url.hostname,'data.seattle.gov');
  assert.match(url.searchParams.get('$where'),/O''HARA/);
  assert.equal(url.searchParams.get('$limit'),'101');
  assert.throws(()=>searchURL('%title','',50));
  const saved=JSON.parse(readFileSync(new URL('../web/sources/borrow-waves.json',import.meta.url)));
  const cfg=JSON.parse(readFileSync(new URL('../web/borrow-waves/settings.json',import.meta.url)));
  for(const b of saved.books)assert.equal(searchURL(b.title,b.surname,cfg.rowLimit),b.query);
});

test('metadata labels stay distinct and excessive or malformed responses never look complete',()=>{
  const groups=catalogue([sample,sample,{...sample,creator:'Someone Else'}],3,'2024-01');
  assert.equal(groups.length,2);
  assert.notEqual(tag(groups[0]),tag(groups[1]));
  assert.equal(total(groups[0]),16);
  assert.throws(()=>catalogue([sample,sample],1,'2024-01'));
  for(const bad of [{checkouts:'-1'},{checkoutmonth:'14'},{materialtype:'VIDEO'},{checkoutyear:'2048'}])
    assert.throws(()=>catalogue([{...sample,...bad}],4,'2024-01'));
});
test('marker stays out of both equal windows and gaps are never coded as zero',()=>{
  const groups=[{format:'BOOK',months:{'2021-08':8,'2022-10':1,'2022-11':1,'2022-12':1,'2023-01':99,'2023-02':2,'2023-03':2,'2023-04':2}},
    {format:'EBOOK',months:{'2023-04':4}}];
  let d=timeline(groups,'2023-01',3,'BOOK',true,'2024-12');
  assert.deepEqual([d.before.sum,d.at,d.after.sum,d.change],[3,99,6,100]);
  assert.equal(d.rows[0].month,'2021-08');
  assert.match(asCSV(d.rows,'2023-01','BOOK',3),/2021-09,,2023-01,-16,BOOK,outside/);
  d=timeline(groups,'2023-01',3,'',false,'2024-12');
  assert.equal(d.after.sum,10); assert.equal(d.rows.length,7);
  d=timeline(groups,'2023-01',3,'EBOOK',false,'2024-12');
  assert.equal(d.change,null);
  assert.equal(d.at,null);
  assert.equal(key(index('2023-01')-1),'2022-12');
});
