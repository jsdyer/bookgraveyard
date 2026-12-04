import {readingMinutes,filterBooks,passageFor,readingList,validId} from './canadian-model.mjs';const $=id=>document.getElementById(id),KEY='coolcode:bookgraveyard:canadian-list';let data,saved=[];const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};const button=(text,fn)=>{const b=el('button',text);b.type='button';b.className='quiet';b.onclick=fn;return b;};const link=(text,url)=>{const a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener';return a;};let limit=6;
function readSample(){
  const params=new URLSearchParams(location.hash.slice(1));
  const b=data.books.find(b=>b.id===params.get('book'));
  const index=Number(params.get('sample'))-1;
  const passage=b?.passages[index];
  const box=$('canadian-passage');
  if(!passage){box.replaceChildren();return;}
  const prev=button('Previous passage',()=>openSample(b,index-1));
  const next=button('Next passage',()=>openSample(b,index+1));
  prev.disabled=index===0;next.disabled=index+1===b.passages.length;
  const controls=el('div');controls.className='card-actions';
  controls.append(prev,next,link('Link to this passage',location.href),link('Open the source text',b.textSource),
    button('Close passage',()=>{history.replaceState(null,'',location.pathname+location.search);box.replaceChildren();$('canadian-random').focus();}));
  box.replaceChildren(el('h3',b.title+' · '+String(b.author)),el('blockquote',passage.text),
    el('p','Sample '+(index+1)+' of '+b.passages.length+' · '+b.checkedAt.slice(0,10)+'. Samples skip intervening text. Historical language may reflect prejudices of its time.'),controls);
  box.focus({preventScroll:true});box.scrollIntoView({block:'nearest'});
}
function openSample(book,index){
  const hash='#'+new URLSearchParams({book:book.id,sample:index+1});
  if(location.hash===hash)readSample();else location.hash=hash;
}
function selected(){return filterBooks(data.books,$('canadian-group').value,$('canadian-query').value).filter(b=>!$('canadian-saved').checked||saved.includes(b.id)).sort((a,b)=>{
 const order=$('canadian-order').value;
 return order==='short'?a.wordCount-b.wordCount:order==='long'?b.wordCount-a.wordCount:order==='title'?a.title.localeCompare(b.title):0;
});}function render(){$('canadian-books').replaceChildren();const wpm=Number($('canadian-speed').value);if(!Number.isFinite(wpm)||wpm<100||wpm>600){$('canadian-count').textContent='Use 100–600 words per minute.';$('canadian-more').hidden=true;return;}const matches=selected();
$('canadian-more').hidden=matches.length<=limit;
$('canadian-count').textContent=matches.length+' matching books · '+matches.reduce((n,b)=>n+b.passages.length,0)+' sample passages';
for(const b of matches.slice(0,limit)){const a=el('article');a.className='book-card';const mins=readingMinutes(b.wordCount,wpm);a.append(el('h3',b.title),el('p',Array.isArray(b.author)?b.author.join(', '):b.author),el('p',b.region),el('p',b.wordCount.toLocaleString()+' approximate words · '+Math.floor(mins/60)+' h '+mins%60+' min at '+wpm+' words/minute'),el('p',b.epubListed?'EPUB listed by the Archive mirror':'EPUB not listed in this mirror; check the publisher’s formats page.'),link('Read / formats at Project Gutenberg',b.formatsSource),el('p',b.rights));if(b.epubOffered&&/^https:\/\/standardebooks\.org\/ebooks\/[a-z0-9-]+\/[a-z0-9-]+$/.test(b.epubCatalogue||''))a.append(link('EPUB offered by Standard Ebooks',b.epubCatalogue),el('p','Separate edition; EPUB is listed on its publisher page, not a verified download of this mirror.'));const actions=el('div');actions.className='card-actions';actions.append(button('Read a sample',()=>openSample(b,0)),link('Mirrored source and text',b.source),button(saved.includes(b.id)?'Remove from Canadian list':'Save to Canadian list',()=>{saved=saved.includes(b.id)?saved.filter(x=>x!==b.id):[...saved,b.id];try{localStorage.setItem(KEY,JSON.stringify({schema:'bookgraveyard.canadian-list.v1',ids:saved}));}catch{$('canadian-status').textContent='Device storage unavailable. Export the list to keep it.';}render();}));a.append(actions);$('canadian-books').append(a);}if(!selected().length)$('canadian-books').append(el('p','No books match this shelf. Try another shelf or search the wider catalogue below.'));$('canadian-random').disabled=!selected().length;}
try{data=await fetch('./data/canadian.json').then(r=>{if(!r.ok)throw Error('Collection unavailable');return r.json();});if(data.schema!=='bookgraveyard.canadian.v1'||!Array.isArray(data.books)||data.books.some(b=>!validId(b.id)||!Array.isArray(b.passages)))throw Error('Invalid collection');try{const raw=localStorage.getItem(KEY);if(raw)saved=readingList(raw);}catch{}for(const group of [...new Set(data.books.map(b=>b.shelf))]){const o=el('option',group);o.value=group;$('canadian-group').append(o);}$('canadian-status').textContent='Text and format metadata captured '+data.checkedAt.slice(0,10)+'. Reading times are estimates; front matter and OCR can affect counts.';for(const id of ['canadian-order','canadian-group','canadian-query','canadian-speed','canadian-saved'])$(id).addEventListener(id==='canadian-query'||id==='canadian-speed'?'input':'change',()=>{limit=6;render();});
$('canadian-more').onclick=()=>{limit+=6;render();};
window.addEventListener('hashchange',readSample);readSample();
$('canadian-random').onclick=()=>{const pick=passageFor(selected());if(!pick)return;openSample(pick.book,pick.passage.index-1);};$('canadian-export').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({schema:'bookgraveyard.canadian-list.v1',ids:saved},null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download='canadian-reading-list.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};$('canadian-import').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>100000)throw Error('File too large');saved=[...new Set([...saved,...readingList(await f.text())])].slice(0,200);localStorage.setItem(KEY,JSON.stringify({schema:'bookgraveyard.canadian-list.v1',ids:saved}));render();}catch(err){$('canadian-status').textContent='Import failed: '+err.message;}e.target.value='';};render();}catch(e){$('canadian-status').textContent='Canadian shelves could not load: '+e.message;}
