import {index, media, label} from '../model.mjs';
import {monthsOf, previousYear, shelf, chartLink, csv} from './model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text)=>{const node=document.createElement(tag); if(text!=null)node.textContent=text; return node;};
const number=n=>n==null?'—':n.toLocaleString('en-CA');
const names='January February March April May June July August September October November December'.split(' ');

function init(data) {
  const dates=monthsOf(data), latest=dates.at(-1), p=new URLSearchParams(location.search);
  let date=dates.includes(p.get('month'))?p.get('month'):latest;
  let format=Object.hasOwn(media,p.get('format'))?p.get('format'):'BOOK';
  let focus=p.get('book');
  $('order').value=p.get('order')==='count'?'count':'rise';
  $('latest').textContent='Latest · '+label(latest);
  $('receipt').textContent='Saved months from '+label(dates[0])+' to '+label(latest)+' · Checked '+data.checked.slice(0,10)+' UTC.';
  for(const year of [...new Set(dates.map(d=>d.slice(0,4)))].reverse()) $('year').add(new Option(year,year));
  function render() {
    const year=date.slice(0,4), earlier=previousYear(date);
    $('year').value=year;
    $('month').replaceChildren(...dates.filter(d=>d.startsWith(year)).map(d=>new Option(names[index(d)%12],d,false,d===date)));
    $('prev').disabled=date===dates[0];
    $('next').disabled=$('latest').disabled=date===latest;
    $('format').replaceChildren(...Object.entries(media).map(([id,name])=>{
      const count=shelf(data,date,id,'count').length;
      const option=new Option(name+' · '+(count||'Unavailable'),id,false,format===id);
      option.disabled=!count;
      return option;
    }));
    const order=$('order').value, rows=shelf(data,date,format,order);
    const ranks=new Map(shelf(data,date,format,'count').map((row,i)=>[row.id,i+1]));
    const pairs=rows.filter(r=>r.then!=null);
    const featured=rows.find(r=>r.id===focus);
    const rise=pairs.find(r=>r.change>0);
    const lead=featured || (order==='rise' && rise) || rows[0];
    const state=new URLSearchParams({month:date,format,order});
    if(featured)state.set('book',featured.id);
    history.replaceState(null,'','?'+state);
    $('period').textContent=label(date)+' · '+media[format];
    $('headline').textContent=lead?lead.title:'No matching checkouts';
    $('bars').replaceChildren();
    if(lead) {
      const n=number(lead.count), diff=lead.change;
      const note=diff==null?'No comparable record for '+label(earlier)+'.':
        diff===0?'The same count as '+label(earlier)+'.':
        number(Math.abs(diff))+(diff>0?' more':' fewer')+' than in '+label(earlier)+'.';
      const intro=featured?'Selected book':order==='rise' && rise?'Biggest rise':'Most checkouts';
      $('story').textContent=intro+' · '+n+(lead.count===1?' checkout. ':' checkouts. ')+note;
      for(const [month,value] of [[earlier,lead.then],[date,lead.count]]) {
        const bar=el('div',label(month)+' · '+(value==null?'No record':number(value)));
        if(value!=null) {
          const fill=el('span');
          fill.style.width=100*value/Math.max(lead.count,lead.then)+'%';
          bar.append(fill);
        }
        $('bars').append(bar);
      }
    } else $('story').textContent='Try a different format or month. Missing records don’t tell us how many copies were available.';
    $('coverage').textContent=rows.length+' of '+data.books.length+' titles have a record this month. '+
      pairs.length+' have records in both months.'+(order==='rise'&&!rise&&pairs.length?' None rose from last year.':'');
    $('watch').textContent=featured?'Open this book in Chart Watch →':'Rank this month in Chart Watch →';
    $('watch').href=chartLink(date,format,featured?.id);
    $('watch').hidden=$('download').hidden=!rows.length;
    $('shelf').replaceChildren(...rows.map(row=>{
      const card=el('article'), info=el('div'), title=el('a',row.title);
      card.setAttribute('role','listitem');
      if(row===featured) card.className='focused';
      title.href='../#'+new URLSearchParams({book:row.id,month:date,format,span:'12'});
      const rank=el('a','Chart Watch · #'+ranks.get(row.id)+' by checkouts ↗');
      rank.href=chartLink(date,format,row.id);
      rank.className='rank-link';
      info.append(title,el('small',row.author),rank);
      card.append(info);
      for(const [name,value] of [[label(earlier),row.then],[label(date),row.count],['Change',row.change]]) {
        const field=el('div'), change=name==='Change', num=el('b',(change&&value>0?'+':'')+number(value));
        if(change&&value) num.className=value>0?'rise':'fall';
        field.append(el('small',name),num);
        card.append(field);
      }
      return card;
    }));
    $('download').onclick=()=>{
      const a=el('a'), url=URL.createObjectURL(new Blob([csv(rows,date,format)],{type:'text/csv;charset=utf-8'}));
      a.download='seattle-'+date+'-'+format+'.csv';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
  }
  function move(next,kind=format) {
    date=next; format=kind; focus=null; render();
  }
  $('year').onchange=()=>{
    const options=dates.filter(d=>d.startsWith($('year').value));
    const wanted=$('year').value+date.slice(4);
    move(options.find(d=>d>=wanted)||options.at(-1));
  };
  $('prev').onclick=()=>move(dates[dates.indexOf(date)-1]);
  $('next').onclick=()=>move(dates[dates.indexOf(date)+1]);
  $('latest').onclick=()=>move(latest);
  $('vintage').onclick=()=>move('2006-11','BOOK');
  $('month').onchange=()=>move($('month').value);
  $('format').onchange=()=>move(date,$('format').value);
  $('order').onchange=()=>move(date);
  render();
  $('loading').hidden=true;
  $('content').hidden=false;
}
fetch('../../sources/borrowed-pages.json').then(r=>{if(!r.ok) throw Error(); return r.json();})
  .then(init).catch(()=>{$('loading').textContent='The archive is unavailable. Reload to try again or open Borrow Waves.';});
