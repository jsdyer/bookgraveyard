// Anonymous requests only. Keep the service and output fields fixed.
export function endpoint(field, value, full=false) {
  const term=value.trim();
  if (!['author','title','lines'].includes(field) || !term || /^\.{1,2}$/.test(term) || /[\/\\\u0000-\u001f]/.test(term))
    throw new Error('Enter a search without slashes or control characters.');
  const tail=full?':abs':'/title,author,linecount';
  return 'https://poetrydb.org/'+field+'/'+encodeURIComponent(term)+tail;
}
const named = o => o && ['title','author'].every(k=>typeof o[k]==='string' && o[k].trim());
export function records(data) {
  if (Number(data?.status)===404) return [];
  if(!Array.isArray(data)||data.some(p=>!named(p))) throw new Error('PoetryDB returned an unfamiliar search page. Try a different phrase.');
  return data.map(p=>({title:p.title,author:p.author,size:Number(p.linecount)||null}));
}
export function identify(data, hit) {
  if (!Array.isArray(data)) throw new Error('No full text came back for this result.');
  const found=data.filter(p=>p?.title===hit.title && p.author===hit.author);
  const exact=found.length>1 && hit.size ? found.filter(p=>Number(p.linecount)===hit.size):found;
  if(exact.length!==1) throw new Error('Couldn’t identify a unique text for this title and poet. Try another result.');
  return exact[0];
}
const tokenize = line => line.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'\-][\p{L}\p{M}\p{N}]+)*/gu) || [];
export function profile(poem,date) {
  if(!named(poem)||!Array.isArray(poem.lines)||!poem.lines.every(line=>typeof line==='string'))
    throw new Error('This entry has no readable lines.');
  const entries=[];
  let block=0, gap=true, count=0;
  for (const line of poem.lines) {
    if (!line.trim()) { gap=true; continue; }
    if (gap) block++;
    const words=tokenize(line).length;
    count+=words;
    entries.push({line,words,block});
    gap=false;
  }
  if(!entries.length) throw new Error('This record has no lines to compare.');
  return {title:poem.title,author:poem.author,entries,date,lines:poem.lines,count,block,
    mean:count/entries.length};
}
export function matchedLines(poem,phrase) {
  const key=phrase.trim().toLowerCase();
  return key ? poem.entries.flatMap(({line},i)=>line.toLowerCase().includes(key)?[i+1]:[]) : [];
}
export function bookRows(books) {
  return books.map(([id,title,by,languages,subjects])=>({id,title,by,languages,subjects,
    haystack:fold([title,by,subjects].join(' '))}));
}
function fold(s) {
  return s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
export function matches(books,query,language) {
  const words=fold(query).split(' ');
  return books.filter(b=>(!language||b.languages.includes(language)) && words.every(w=>b.haystack.includes(w)));
}
export function pageItems(hits,page,n) {
  const end=Math.max(1,Math.ceil(hits.length/n));
  const current=Math.min(Math.max(1,page),end);
  return {current,end,items:hits.slice((current-1)*n,current*n)};
}
