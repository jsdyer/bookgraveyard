import {first,media,label,index,key,timeline,searchURL,catalogue,total,tag,asCSV} from './model.mjs';
import {chart} from './chart.mjs';

const $=id=>document.getElementById(id);
const make=(tag,text)=>{const el=document.createElement(tag); if(text!=null)el.textContent=text; return el;};
const link=(text,url)=>{const el=make('a',text);el.href=url;el.referrerPolicy='no-referrer';return el;};
const num=n=>n==null?'—':n.toLocaleString('en-CA');
const signed=n=>(n>0?'+':'')+num(n);
const today=new Date().toISOString().slice(0,7);
const valid=m=>Number.isInteger(index(m)) && m>=first && m<=today;
let buttons=new URLSearchParams();
let settings,saved,book,found,mode=false,data,busy=false;
const span=()=>Number($('span').value);
const month=()=>$('marker').value;
const format=()=>$('format').value;

function toggle(open) {
  $('finder').hidden=!open;
  $('toggle').setAttribute('aria-expanded',String(open));
  $('toggle').textContent=open?'Close title search':'Find another title';
  if(open) $('words').focus({preventScroll:true});
}

function selection(row) {
  const text=make('span',row.title);
  text.append(make('small',(row.author||'Creator not listed')+' · '+media[row.format]+' · '+row.channel+' · '+num(total(row))+' checkouts over all matching months'));
  return text;
}

function markerFor(b){
  return b.month||b.groups.flatMap(g=>Object.keys(g.months)).sort().at(-1);
}

function show(next,marker,kind='') {
  book=next;
  $('books').value=book.id;
  $('title').textContent=book.title;
  $('credit').textContent=book.author||'Your Seattle search';
  $('marker').value=marker;
  $('release').replaceChildren();
  if(book.month) $('release').append(link(book.release+' · U.S. '+label(book.month),book.source));
  else $('release').append(make('small','Your marker · no verified release date'));
  $('release').append(link('Find editions','../#'+new URLSearchParams({bookTitle:book.title})));
  $('query').href=book.query;
  $('format').replaceChildren(new Option('All formats',''));
  for(const [name,text] of Object.entries(media)){
    if(book.groups.some(r=>r.format===name)) $('format').add(new Option(text,name));
  }
  if(book.groups.some(g=>g.format===kind)) $('format').value=kind;
  $('records').open=$('table-view').open=false;
  update();
}

function chartLabel(){return month()===book.month?'Release':'Marker';}
function draw(){
  if(data && !$('display').hidden) chart($('chart'),$('scrub'),$('reading'),data.rows,chartLabel());
}

function summarize() {
  const period=span(), m=month();
  $('event-label').textContent=chartLabel()+' month';
  $('during').textContent=num(data.at);
  $('during-note').textContent=label(m);
  for(const k of ['before','after']){
    const part=data[k];
    $(k+'-label').textContent=period+' months '+k;
    $(k).textContent=part.coverage===period?num(part.sum):'—';
    const start=index(m)+(k==='before'?-period:1);
    $(k+'-note').textContent=part.coverage===period?label(key(start))+' – '+label(key(start+period-1)):part.coverage+' of '+period+' months found';
  }
  const diff=data.after.sum-data.before.sum;
  $('insight').textContent=data.change==null?
    'No comparison yet. Try a shorter window, a different month or all formats.':
    !diff?'The two periods had the same number of checkouts.':
      num(Math.abs(diff))+(diff>0?' more':' fewer')+' checkouts after '+label(m)+' ('+signed(Number(data.change.toFixed(1)))+'%).';
  const peak=data.peak;
  $('peak').textContent=(peak?'Highest visible count in '+label(peak.month)+' with '+num(peak.n)+' checkouts. ':'No matching months in this view. ')+
    'Move the slider to read a month. Grey ticks mark gaps.';
  $('coverage').textContent='Matching rows span '+label(data.observed[0])+' to '+label(data.observed.at(-1))+
    '. '+(book.id?'Saved series checked '+saved.checked_at.slice(0,10)+' UTC.':'Live search run '+book.checked+' UTC.');
}

function update() {
  $('copied').textContent='';
  $('fallback').hidden=true;
  $('invalid').textContent='';
  $('related-month')?.remove();
  $('display').hidden=!valid(month());
  if($('display').hidden) {
    $('invalid').textContent='Choose a month between '+label(first)+' and '+label(today)+'.';
    return;
  }
  if(book.id) {
    const match=Object.keys(media).find(kind=>(!format()||kind===format())&&book.groups.some(g=>g.format===kind&&g.months[month()]));
    if(match){
      const args=new URLSearchParams({book:book.id,month:month(),format:match});
      const monthly=link('Compare '+media[match].toLowerCase()+' in '+label(month()),'./monthly/?'+args);
      monthly.id='related-month';
      $('release').append(monthly);
    }
  }
  $('reset').hidden=!book.month||month()===book.month;
  data=timeline(book.groups,month(),span(),format(),mode,today);
  const groups=book.groups.filter(g=>!format()||g.format===format());
  $('record-label').textContent='Included catalogue labels ('+groups.length+')';
  $('included').replaceChildren(...groups.map(row=>{
    const item=make('div');
    item.append(selection(row));
    return item;
  }));
  $('extent').textContent=mode?'Zoom to marker':'Show all years';
  $('extent').setAttribute('aria-pressed',String(mode));
  summarize();
  draw();
  $('caption').textContent=book.title+' · '+(media[format()]||'All formats')+' · '+label(month());
  $('data').replaceChildren(...data.rows.map(row=>{
    const tr=make('tr');
    const h=make('th',label(row.month));h.scope='row';
    tr.append(h,make('td',row.n==null?'No row':num(row.n)),make('td',
      Math.abs(row.offset)>span()?'Outside':row.offset<0?'Before':row.offset>0?'After':chartLabel()));
    return tr;
  }));
}

function rank() {
  const field=$('sort').value;
  const items=saved.books.filter(b=>b.month).map(b=>{
    const d=timeline(b.groups,b.month,span(),'',false,today);
    const v=d.change==null?null:field==='change'?Number(d.change.toFixed(1)):field==='after'?d.after.sum:d.after.sum-d.before.sum;
    return {b,v,before:d.before.sum,after:d.after.sum};
  }).sort((a,b)=>(b.v??-Infinity)-(a.v??-Infinity));
  const max=Math.max(1,...items.map(x=>Math.abs(x.v||0)));
  $('ranks').replaceChildren(...items.map(({b,v,before,after})=>{
    const btn=make('button');
    const text=make('span',b.title), bar=make('i'), fill=make('span');
    const ratio=v==null?'Missing months':num(before)+' before · '+num(after)+' after';
    text.append(make('small',label(b.month)+' · '+ratio));
    if(v<0) btn.className='fall';
    bar.setAttribute('aria-hidden','true');
    fill.style.width=(100*Math.abs(v||0)/max)+'%';
    bar.append(fill);
    btn.append(text,bar,make('b',v==null?'—':field==='after'?num(v):signed(v)+(field==='change'?'%':'')));
    btn.onclick=()=>{
      mode=false; toggle(false); show(b,markerFor(b)); $('title').focus();
      $('comparison').scrollIntoView({block:'start'});
    };
    return btn;
  }));
  $('rank-period').textContent=span()+' months on each side';
}

function choose() {
  const checked=[...$('choices').querySelectorAll(':checked')].map(e=>found.groups[Number(e.value)]);
  $('apply').disabled=checked.length===0;
  $('picked').textContent=checked.length+' selected';
  return checked;
}

async function search(event) {
  event.preventDefault();
  if (busy) return;
  const title=$('words').value.trim(), surname=$('surname').value.trim();
  $('choose').hidden=true;
  $('result').textContent='Looking for monthly records…';
  busy=$('find').disabled=true;
  try {
    const query=searchURL(title,surname,settings.rowLimit);
    const result=await fetch(query,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(settings.timeoutSeconds*1000)});
    if(!result.ok) throw Error(result.status===429?'Seattle asks us to slow down. Try later.':'Seattle could not finish the search. Try a more specific title or surname.');
    const groups=catalogue(await result.json(),settings.rowLimit,today);
    if(!groups.length) throw Error('No matching records. Try fewer words from the title or remove the surname.');
    found={id:'',title,surname,query,groups,checked:new Date().toISOString().slice(0,10)};
    const shared=buttons.get('q')===title && (buttons.get('author')||'')===surname;
    const wanted=new Set(shared&&buttons.get('labels')?buttons.get('labels').split(','):[]);
    $('choices').replaceChildren(...groups.map((row,i)=>{
      const item=make('label'), check=make('input');
      check.type='checkbox';check.value=i;
      check.checked=wanted.size?wanted.has(tag(row)):groups.length===1;
      check.onchange=choose;
      item.append(check,selection(row));
      return item;
    }));
    $('choose').hidden=false;
    const checked=choose();
    $('result').textContent=groups.length+' catalogue labels for “'+title+'”.'+
      (wanted.size && checked.length!==wanted.size?' The shared selection has changed. Review the matches again.':'');
  } catch(e) {
    const report=e.name==='Error'?e.message:'Cannot reach the Seattle catalogue right now. Please try later.';
    $('result').textContent=report+' The previous chart is still here.';
  } finally {busy=$('find').disabled=false;}
}

function apply() {
  const groups=choose();
  if(!groups.length)return;
  const marker=$('custom').value;
  if(marker&&!valid(marker)){ $('custom').reportValidity();return; }
  const values=timeline(groups,today,12,'',true,today);
  const target=marker||values.peak.month;
  const same=buttons.get('q')===found.title && (buttons.get('author')||'')===found.surname;
  mode=same&&buttons.get('extent')==='all';
  const authors=new Set(groups.map(g=>g.author));
  const author=authors.size===1?[...authors][0]:authors.size+' creator labels';
  show({...found,groups,author},target,same?buttons.get('format'):'');
  $('credit').textContent+=(marker?' · Your marker':' · Started at the busiest month');
  toggle(false);
  $('title').focus();
  $('comparison').scrollIntoView({block:'start'});
}

async function share() {
  const p=new URLSearchParams({month:month(),span:span()});
  if(book.id)p.set('book',book.id);
  else {
    p.set('q',book.title);p.set('author',book.surname);
    p.set('labels',book.groups.map(tag).join(','));
  }
  if(mode)p.set('extent','all');
  if(format())p.set('format',format());
  const url=location.origin+location.pathname+'#'+p;
  try {
    await navigator.clipboard.writeText(url);
    $('copied').textContent=book.id?'Link copied.':'Search link copied. Run Search Seattle to reload the selection.';
  } catch {
    $('fallback').value=url;$('fallback').hidden=false;$('fallback').select();
    $('copied').textContent='Copy this link.';
  }
}

// Following a shared link while already on this page only changes the fragment.
function restore() {
  buttons=new URLSearchParams(location.hash.slice(1));
  $('choose').hidden=true;
  $('custom').value='';
  toggle(false);
  const chosen=saved.books.find(b=>b.id===buttons.get('book'))||saved.books[0];
  const m=buttons.get('month');
  $('span').value=['3','6','12','24'].includes(buttons.get('span'))?buttons.get('span'):'12';
  $('loading').hidden=true;$('explorer').hidden=false;
  mode=buttons.get('extent')==='all'&&!buttons.has('q');
  if(buttons.has('q')){
    $('words').value=buttons.get('q').slice(0,110);
    $('surname').value=(buttons.get('author')||'').slice(0,70);
    if(valid(m))$('custom').value=m;
    toggle(true);
    $('result').textContent='Press Search Seattle to check these words. The chart below still shows an example.';
  }
  show(chosen,valid(m)&&!buttons.has('q')?m:markerFor(chosen),buttons.has('q')?'':buttons.get('format'));
  rank();
}

async function start() {
  [settings,saved]=await Promise.all(['./settings.json','../sources/borrow-waves.json'].map(async path=>{
    const response=await fetch(path);
    if(!response.ok)throw Error('Missing capture');
    return response.json();
  }));
  const custom=new Option('Your Seattle search','');
  custom.disabled=true;
  $('books').add(custom);
  for(const b of saved.books) $('books').add(new Option(b.title+' · '+b.author,b.id));
  $('books').onchange=()=>{const b=saved.books.find(b=>b.id===$('books').value);mode=false;toggle(false);show(b,markerFor(b));};
  $('toggle').onclick=()=>toggle($('finder').hidden);
  $('search-form').onsubmit=search;
  $('marker').max=$('custom').max=today;
  $('apply').onclick=apply;
  for (const id of ['related','clear']) $(id).onclick=()=>{
    for(const input of $('choices').querySelectorAll('input')) input.checked=id==='related';
    choose();
  };
  $('marker').onchange=$('format').onchange=update;
  $('reset').onclick=()=>{$('marker').value=book.month;update();};
  $('span').onchange=()=>{update();rank();};
  $('sort').onchange=rank;
  $('extent').onclick=()=>{mode=!mode;update();};
  $('share').onclick=share;
  $('download').onclick=()=>{
    const url=URL.createObjectURL(new Blob([asCSV(data.rows,month(),format(),span())],{type:'text/csv'}));
    const a=link('Download',url);
    a.download='seattle-'+(book.id||'selection')+'-'+month()+'.csv';
    a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  restore();
  window.addEventListener('hashchange',()=>{
    if(/^#(?:q|book|month|span|format|extent|author)=/.test(location.hash)) restore();
  });
  let width=0;
  new ResizeObserver(([e])=>{if(e.contentRect.width!==width){width=e.contentRect.width;draw();}}).observe($('chart'));
}
start().catch(()=>{$('loading').hidden=false;$('loading').textContent='The checkout histories could not be opened. Reload the page to try again.';});
