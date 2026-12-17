import test from 'node:test';
import assert from 'node:assert/strict';
import {chartLink, csv, shelf, monthsOf} from '../web/borrow-waves/monthly/model.mjs';
const data={schema:1,formats:['BOOK','EBOOK','AUDIOBOOK','SOUNDDISC'],books:[
  {id:'one',title:'A, B',author:'Reader',months:{'2005-09':[4,null,null,null],'2006-09':[14,2,null,null]}},
  {id:'two',title:'D',author:'Writer',months:{'2006-09':[60,3,null,null]}},
  {id:'three',title:'E',author:'Writer',months:{'2005-09':[51,4,null,null],'2006-09':[45,2,null,null]}}
]};
test('same month last year, one format, preserving missing comparisons',()=>{
  assert.deepEqual(monthsOf(data),['2005-09','2006-09']);
  assert.deepEqual(shelf(data,'2006-09','BOOK','rise').map(r=>r.change),[10,-6,null]);
  assert.deepEqual(shelf(data,'2006-09','EBOOK','rise').map(r=>r.change),[-2,null,null]);
  assert.equal(shelf(data,'2006-09','BOOK','count')[0].id,'two');
  assert.equal(shelf(data,'2006-09','AUDIOBOOK','rise').length,0);
  assert.throws(()=>shelf(data,'2006-09','toString','rise'));
});
test('CSV leaves gaps empty, link keeps year, format and title identity',()=>{
  const text=csv(shelf(data,'2006-09','BOOK','rise'),'2006-09','BOOK');
  assert.match(text,/"A, B"/);
  assert.match(text,/"60","",""/);
  assert.equal(chartLink('2006-09','EBOOK','two'),'/chartwatch/?chart=borrowed&month=2006-09&format=EBOOK&book=two');
});
