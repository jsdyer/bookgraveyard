import {endpoint, records, identify, profile, matchedLines, bookRows, matches, pageItems} from './model.mjs';

const $=id=>document.getElementById(id);
const text=(tag,value,cls='')=>{
  const element=document.createElement(tag);
  element.textContent=value;
  element.className=cls;
  return element;
};
function action(label,run,cls=''){
  const button=text('button',label,cls);
  button.type='button';
  button.onclick=run;
  return button;
}
function link(label,href){
  const anchor=text('a',label);
  anchor.href=href;
  anchor.referrerPolicy='no-referrer';
  return anchor;
}
const int=n=>n.toLocaleString('en-CA');
const locale=new Intl.DisplayNames(['en-CA'],{type:'language'});
const name=code=>locale.of(code);
const put=(id,value)=>{$(id).textContent=value;};
const focus=element=>{element.focus({preventScroll:true});element.scrollIntoView({block:'start'});};
let settings,saved,pair,books,found=[],batchLabel='',pending=false;

function showBooks(active){
  $('books').hidden=!active;
  $('poems').hidden=active;
  $('books-tab').setAttribute('aria-pressed',String(active));
  $('poems-tab').setAttribute('aria-pressed',String(!active));
}
function openBooks(query,giveFocus=true){
  if (typeof query==='string') {
    $('query').value=query;
    $('language').value='';
  }
  showBooks(true);
  drawBooks();
  if(giveFocus)$('query').focus();
}
function displayPoem(poem){
  put('poem-title',poem.title);
  put('byline',poem.author);
  put('verse',poem.lines.join('\n'));
  $('source').href=endpoint('title',poem.title,true);
  $('reader').showModal();
  $('reader').scrollTop=0;
}
function poemCard(poem,slot,scale){
  const {entries,title,author,block,count,mean}=poem;
  const card=text('article','','poem');
  card.tabIndex=-1;
  const tag=slot===0?'A':'B';
  const top=text('div','','intro-card');
  top.append(text('span',tag,'badge'),text('h2',title),text('p',author));
  const summary=text('p',int(entries.length)+' lines · '+int(count)+' words · '+mean.toFixed(1)+' per line','numbers');
  const bars=text('div','','bars');
  bars.setAttribute('aria-hidden','true');
  const label=text('label','');
  const slider=document.createElement('input');
  slider.type='range';
  const hits=matchedLines(poem,poem.phrase||'');
  slider.min=1;slider.max=entries.length;slider.value=hits[0]||1;
  slider.setAttribute('aria-label','Line in '+title);
  slider.disabled=entries.length===1;
  const note=text('span','');
  label.append(note,slider);
  const line=text('blockquote','');
  const inspect=()=>{
    const index=Number(slider.value)-1;
    const row=entries[index];
    note.textContent='Line '+(index+1)+' of '+int(entries.length)+' · Group '+row.block+' of '+block+' · '+row.words+(row.words===1?' word':' words');
    line.textContent=row.line;
    slider.setAttribute('aria-valuetext',note.textContent+'. '+row.line);
    // Keep the chosen line in a window of 16 visible bars, including for long epics.
    const start=Math.floor(index/16)*16;
    bars.replaceChildren();
    entries.slice(start,start+16).forEach((entry,i)=>{
      const bar=text('span','','bar'+(i+start===index?' active':''));
      bar.style.height=Math.max(2,entry.words/scale*100)+'%';
      bar.title='Line '+(start+i+1)+' · '+entry.words+' words';
      bar.onclick=()=>{slider.value=start+i+1;inspect();};
      bars.append(bar);
    });
  };
  slider.oninput=inspect;inspect();
  const buttons=text('div','','jump');
  buttons.append(action('Read poem',()=>displayPoem(poem)),
    action('Find books',()=>openBooks(author),'plain'),
    link('Poet in Open Library','../#poet='+encodeURIComponent(author)));
  card.append(top,summary,bars,label,line);
  if(hits.length){
    const marker=text('div','','jump');
    marker.append(text('span',hits.length+' '+(hits.length===1?'line contains':'lines contain')+' “'+poem.phrase+'”'));
    marker.append(action(hits.length===1?'Matching line':'Next match',()=>{
      slider.value=hits.find(v=>v>Number(slider.value))||hits[0];
      inspect();
      slider.focus();
    },'plain'));
    card.append(marker);
  }
  card.append(buttons,text('p','PoetryDB · '+poem.date,'note'));
  return card;
}
function drawPair(){
  const max=Math.max(1,...pair.map(p=>p.entries.reduce((n,r)=>Math.max(n,r.words),0)));
  $('pair').replaceChildren(...pair.map((poem,i)=>poemCard(poem,i,max)));
  const [a,b]=pair;
  const bigger=a.mean>b.mean?'A':'B';
  const gap=Math.abs(a.mean-b.mean);
  put('comparison-note',(gap<0.05?'Both average about '+a.mean.toFixed(1)+' words per line.':
    bigger+' averages '+gap.toFixed(1)+' more words per line than '+(bigger==='A'?'B':'A')+'.')+
    ' Each bar shows one line, up to 16 at once. The tallest represents '+max+' words.');
}
async function load(url){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),settings.timeoutMs);
  try {
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if (response.status===429) throw new Error('Please wait a minute before trying PoetryDB again.');
    if (response.status===404) return [];
    if (!response.ok) throw new Error('PoetryDB is unavailable right now. Try again later.');
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}
async function request(operation){
  if (pending) return;
  pending=true;
  $('reset').disabled=$('shuffle').disabled=true;
  $('find').setAttribute('aria-busy','true');
  for(const element of $('find').querySelectorAll('input,select,button')) element.disabled=true;
  put('message','Checking PoetryDB…');
  try {
    await operation();
  } catch(e) {
    const detail=e.name==='AbortError'?'PoetryDB took too long to reply.':e instanceof TypeError||e instanceof SyntaxError?'The PoetryDB response couldn’t be read.':e.message;
    put('message',detail+' Your last results are still here.');
  } finally {
    for(const element of $('find').querySelectorAll('input,select,button')) element.disabled=false;
    $('find').setAttribute('aria-busy','false');
    $('reset').disabled=$('shuffle').disabled=false;
    pending=false;
  }
}
function choose(hit,index){
  const other=pair[1-index];
  if (other.title===hit.title && other.author===hit.author) {
    put('message','This poem is already in '+(index===1?'A':'B')+'. Choose a different result or replace that slot.');
    return;
  }
  request(async()=>{
    const selected=hit.saved || profile(identify(await load(endpoint('title',hit.title,true)),hit),new Date().toISOString().slice(0,10));
    pair[index]={...selected,phrase:hit.phrase||''};
    drawPair();
    put('message','Placed '+hit.title+' in '+(index===0?'A':'B')+'. Search again or pick another poem below.');
    if(!$('poems').hidden)focus($('pair').children[index]);
  });
}
function paginate(id,current,end,fn){
  const box=$(id);
  box.replaceChildren();
  if(end<=1)return;
  function move(page){
    fn(page);
    focus($(id==='pages'?'message':'book-status'));
  }
  if(current>1)box.append(action('Previous',()=>move(current-1)));
  box.append(text('span',current+' / '+end));
  if(current<end)box.append(action('Next',()=>move(current+1)));
}
function drawResults(p=1){
  const sort=$('order').value, list=[...found];
  if(sort!=='search') list.sort((a,b)=>(a.size??0)-(b.size??0));
  if(sort==='long')list.reverse();
  const {items,current,end}=pageItems(list,p,settings.pageSize);
  $('results').replaceChildren();
  put('message',batchLabel+' · '+int(list.length)+' results. '+(list.length?'Choose a poem for A or B.':'Try a surname or fewer words.'));
  items.forEach(hit=>{
    const row=text('article','','row');
    const info=text('div','');
    info.append(text('h3',hit.title),text('span',hit.author+(hit.size?' · '+int(hit.size)+' lines':'')));
    const buttons=text('div','','jump');
    for(const [i,slot] of ['A','B'].entries()){
      const pick=action('Use '+slot,()=>choose(hit,i));
      pick.setAttribute('aria-label','Use '+slot+' · '+hit.title+' by '+hit.author);
      buttons.append(pick);
    }
    row.append(info,buttons);
    $('results').append(row);
  });
  paginate('pages',current,end,drawResults);
}
function search(){
  const mode=$('field').value,q=$('words').value.trim();
  request(async()=>{
    const hits=records(await load(endpoint(mode,q)));
    found=hits.map(hit=>({...hit,phrase:mode==='lines'?q:''}));
    batchLabel='PoetryDB · “'+q+'”';
    drawResults();
    if(!$('poems').hidden)focus($('message'));
  });
}
function drawBooks(p=1){
  const list=matches(books,$('query').value,$('language').value);
  const {items,current,end}=pageItems(list,p,settings.pageSize);
  $('titles').replaceChildren();
  put('book-status',int(list.length)+' results'+(!list.length?'. Try a surname or clear the language filter.':''));
  items.forEach(book=>{
    const row=text('article','','row');
    const info=text('div','');
    const heading=text('h3','');
    heading.append(link(book.title,'https://www.gutenberg.org/ebooks/'+book.id));
    info.append(heading,text('span',book.by||'Contributor unknown'),text('p',book.languages.map(name).join(', ')+' · Gutenberg #'+book.id,'note'));
    if(book.subjects){
      const d=text('details','');
      d.append(text('summary','Subjects'),text('p',book.subjects));
      info.append(d);
    }
    row.append(info,link('Find editions','../#bookTitle='+encodeURIComponent(book.title.slice(0,250))));
    $('titles').append(row);
  });
  paginate('book-pages',current,end,drawBooks);
}
async function start(){
  const [options,data]=await Promise.all(['./settings.json','../sources/poetry.json'].map(async path=>(await fetch(path)).json()));
  settings=options;
  saved=data.poems.map(poem=>profile(poem,data.poemDate));
  books=bookRows(data.books);
  $('reset').onclick=()=>{
    pair=saved.slice(0,2);
    drawPair();
    found=saved.map(p=>({title:p.title,author:p.author,size:p.entries.length,saved:p}));
    batchLabel='Saved poems · '+data.poemDate;
    drawResults();
  };
  $('shuffle').onclick=()=>{
    const a=Math.floor(Math.random()*saved.length);
    const b=(a+1+Math.floor(Math.random()*(saved.length-1)))%saved.length;
    if(pair[0]===saved[a]&&pair[1]===saved[b]){pair=[saved[b],saved[a]];drawPair();return;}
    pair=[saved[a],saved[b]];
    drawPair();
  };
  $('poems-tab').onclick=()=>showBooks(false);
  $('books-tab').onclick=()=>openBooks();
  $('search').onsubmit=e=>{e.preventDefault();search();};
  $('order').onchange=()=>drawResults();
  for(const [field,q] of options.examples){
    $('examples').append(action(q,()=>{$('field').value=field;$('words').value=q;search();},'plain'));
  }
  for(const q of options.books){
    $('examples-books').append(action(q,()=>openBooks(q),'plain'));
  }
  const languages=[...new Set(books.flatMap(b=>b.languages))].sort((a,b)=>name(a).localeCompare(name(b)));
  for(const code of languages)$('language').add(new Option(name(code),code));
  $('language').onchange=()=>drawBooks();
  $('query').oninput=()=>drawBooks();
  $('clear').onclick=()=>openBooks('');
  put('book-note',int(books.length)+' Project Gutenberg records in '+languages.length+' languages · Checked '+data.checked.slice(0,10)+'. Open a title for the original book record.');
  for (const id of ['book-status','message']) $(id).tabIndex=-1;
  $('reset').click();
  const query=new URLSearchParams(location.search).get('books');
  $('shelves').hidden=false;
  $('loading').hidden=true;
  if(query!==null)openBooks(query.slice(0,250),false);
  else showBooks(false);
}
start().catch(()=>put('loading','The saved poetry records could not be read. Reload to try again or return to the reading desk.'));
