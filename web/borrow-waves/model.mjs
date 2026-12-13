// Month arithmetic uses integer offsets so a visitor's time zone cannot shift a marker.
export const media = {BOOK: 'Print books', EBOOK: 'E-books', AUDIOBOOK: 'Digital audiobooks', SOUNDDISC: 'Audio discs'};
export const first = '2005-04';
export function index(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return NaN;
  return Number(month.slice(0,4))*12 + Number(month.slice(5)) - 1;
}
export function key(n) {
  return Math.floor(n/12) + '-' + String(n%12+1).padStart(2,'0');
}
export function label(month) {
  return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][index(month)%12]+' '+month.slice(0,4);
}
export function searchURL(title, surname, limit) {
  const clean = x => x.trim().replace(/[‘’]/g,"'");
  const words = clean(title), name = clean(surname);
  if (!words || words.length>110 || name.length>70 || /[%_"\\\x00-\x1f]/.test(words+name)) throw Error('Enter a title using ordinary words. Leave out quotation marks, %, _ and backslashes.');
  let where = "materialtype in('BOOK','EBOOK','AUDIOBOOK','SOUNDDISC')";
  for (const [field,value] of [['title',words],['creator',name]]) {
    if (value) where += ' AND upper('+field+") like '%"+value.toUpperCase().replaceAll("'","''")+"%'";
  }
  const args = new URLSearchParams({
    $q:'"'+words+'"', $select:'checkoutyear,checkoutmonth,title,creator,usageclass,materialtype,checkouts',
    $where:where, $limit:limit+1
  });
  return 'https://data.seattle.gov/resource/tmmm-ytt6.json?' + args;
}
export const total = group => Object.values(group.months).reduce((n,v)=>n+v,0);

export function catalogue(raw, limit, current) {
  if (!Array.isArray(raw)) throw Error('Seattle returned unexpected data.');
  if (raw.length>limit) throw Error('Too many rows to show a complete history. Use a longer title or add the author’s surname.');
  const titles = new Map();
  for (const row of raw) {
    const {title,creator:author='',materialtype:format,usageclass:channel} = row;
    const month = row.checkoutyear+'-'+String(row.checkoutmonth).padStart(2,'0');
    const n = Number(row.checkouts);
    if (!Number.isInteger(index(month)) || month<first || month>current ||
        !Number.isSafeInteger(n) || n<1 || !Object.hasOwn(media,format) || typeof title!=='string' ||
        !title.trim() || typeof author!=='string' || !['Physical','Digital'].includes(channel)) {
      throw Error('Unexpected checkout record. Try again later.');
    }
    const id = JSON.stringify([title,author,format,channel]);
    if (!titles.has(id)) titles.set(id,{title,author,format,channel,months:{}});
    const {months} = titles.get(id);
    months[month]=(months[month]||0)+n;
  }
  return [...titles.values()].sort((a,b)=>total(b)-total(a)||a.title.localeCompare(b.title));
}

// A selection can be restored after a fresh search, regardless of order, without
// adding long catalogue titles or monthly counts to the link.
export function tag(group) {
  let n=0x811c9dc5;
  for (const ch of JSON.stringify([group.title,group.author,group.format,group.channel])) {
    n=Math.imul(n^ch.codePointAt(0),16777619);
  }
  return (n>>>0).toString(36);
}

export function timeline(groups, marker, span, format, allYears, current) {
  if (!Number.isInteger(index(marker)) || marker<first || marker>current ||
      ![3,6,12,24].includes(span)) throw Error('Choose a valid comparison month and window.');
  const counts=new Map();
  for (const group of groups) {
    if (format && group.format!==format) continue;
    for (const [m,n] of Object.entries(group.months)) counts.set(m,(counts.get(m)||0)+n);
  }
  const observed=[...counts.keys()].sort();
  const centre=index(marker);
  let lo=centre-span, hi=centre+span;
  if (allYears && observed.length) {
    lo=Math.min(index(observed[0]),centre);
    hi=Math.max(index(observed.at(-1)),centre);
  }
  const rows=[];
  for(let m=Math.max(lo,index(first));m<=Math.min(hi,index(current));m++) {
    const month=key(m);
    rows.push({month,n:counts.get(month)??null,offset:m-centre});
  }
  function side(direction) {
    const points = rows.filter(r=>r.offset*direction>0 && r.offset*direction<=span && r.n!=null);
    return {sum:points.reduce((n,r)=>n+r.n,0),coverage:points.length};
  }
  const before=side(-1), after=side(1);
  const change = before.coverage===span && after.coverage===span && before.sum>0 ?
    100*(after.sum-before.sum)/before.sum : null;
  const peak = rows.reduce((best,row)=>row.n>(best?.n||0)?row:best,null);
  return {rows,before,after,change,peak,observed,at:counts.get(marker)??null};
}

export function asCSV(rows,marker,format,span) {
  // Only machine-generated dates, counts and known format codes go in the file.
  const lines=['month,checkouts,marker,months_from_marker,format,comparison'];
  for (const row of rows) {
    const relative = Math.abs(row.offset)>span?'outside':row.offset<0?'before':row.offset>0?'after':'marker';
    lines.push([row.month,row.n??'',marker,row.offset,format||'ALL',relative].join(','));
  }
  return lines.join('\r\n')+'\r\n';
}
