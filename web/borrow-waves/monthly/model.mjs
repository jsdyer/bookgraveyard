import {media, index, key} from '../model.mjs';

export const monthsOf = data => [...new Set(data.books.flatMap(b=>Object.keys(b.months)))].sort();
export const previousYear = month => key(index(month)-12);
export function shelf(data,month,format,order) {
  if (data.schema!==1 || !Object.hasOwn(media,format) || data.formats.join()!==Object.keys(media).join()) {
    throw Error('Unknown checkout format');
  }
  const column=data.formats.indexOf(format), previous=previousYear(month);
  return data.books.map(({id,title,author,months})=>{
    const count=months[month]?.[column]??null, then=months[previous]?.[column]??null;
    return {id,title,author,count,then,change:count===null||then===null?null:count-then};
  }).filter(row=>row.count!==null).sort((a,b)=>
    (order==='rise' && (b.change??-Infinity)-(a.change??-Infinity)) ||
    b.count-a.count || a.title.localeCompare(b.title,'en-CA') || a.id.localeCompare(b.id));
}

export function chartLink(month,format,id) {
  const p=new URLSearchParams({chart:'borrowed',month,format});
  if(id) p.set('book',id);
  return '/chartwatch/?'+p;
}

export function csv(rows,month,format) {
  const fields=['Seattle Public Library · Shelf ID','Title','Author','Format',month,previousYear(month),'Change'];
  const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"';
  return [fields,...rows.map(r=>[r.id,r.title,r.author,format,r.count,r.then,r.change])]
    .map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
}
