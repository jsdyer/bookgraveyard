import {label} from './model.mjs';
const make=(name,attrs,text)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  if (text!=null) el.textContent=text;
  return el;
};
const format=n=>n.toLocaleString('en-CA');

export function chart(host,reader,out,rows,markerLabel) {
  const width=Math.max(180,host.clientWidth), height=width<480?208:240;
  const max=rows.reduce((v,r)=>Math.max(v,r.n||0),0);
  const base=10**Math.floor(Math.log10(Math.max(1,max/4)));
  const step=base*[1,2,2.5,5,10].find(v=>v*base>=max/4 && Number.isInteger(v*base));
  const upper=Math.max(1,Math.ceil(max/step))*step;
  const left=10+8*format(upper).length, right=width-3, top=26, bottom=height-27;
  const unit=(right-left)/rows.length;
  const x=i=>left+(i+.5)*unit;
  const y=v=>bottom-(bottom-top)*v/upper;
  const centre=rows.findIndex(r=>r.offset===0);
  const svg=make('svg',{viewBox:'0 0 '+width+' '+height, 'aria-hidden':'true'});
  const append=(...args)=>svg.append(make(...args));
  for(let n=0;n<=upper;n+=step) {
    append('line',{x1:left,x2:right,y1:y(n),y2:y(n),stroke:'#d4d5c8'});
    append('text',{x:left-6,y:y(n)+4,'text-anchor':'end'},format(n));
  }
  const orange='#ac4223';
  const align=(p)=>p<left+50?'start':p>right-50?'end':'middle';
  append('line',{x1:x(centre),x2:x(centre),y1:top-3,y2:bottom,stroke:orange,'stroke-dasharray':'4 3','stroke-width':1.75});
  append('text',{x:x(centre),y:14,'text-anchor':align(x(centre)),style:'fill:'+orange+';font-weight:bold'},markerLabel);
  const w=Math.max(.55,unit*.83);
  rows.forEach((r,i)=>{
    const value=r.n===null?'No row':format(r.n)+' checkouts';
    const h=r.n==null?2:Math.max(1,bottom-y(r.n));
    const bar=make('rect',{x:x(i)-w/2,y:bottom-h,width:w,height:h,
      fill:r.n==null?'#a8ab9d':r.offset===0?orange:'#326249'});
    bar.append(make('title',{},label(r.month)+' · '+value));
    svg.append(bar);
  });
  const count=Math.min(rows.length,Math.max(2,Math.min(7,Math.floor((right-left)/72))));
  for(let n=0;n<count;n++) {
    const i=Math.round(n*(rows.length-1)/(count-1));
    append('text',{x:n===0?left:n===count-1?right:x(i),y:height-7,
      'text-anchor':n===0?'start':n===count-1?'end':'middle'},label(rows[i].month));
  }
  const cursor=make('rect',{y:top-2,width:Math.max(3,w+2),height:bottom-top+4,
    fill:'none',stroke:'#28342e','stroke-width':'1.4'});
  svg.append(cursor);
  function read(i) {
    const r=rows[i];
    const text=label(r.month)+' · '+(r.n==null?'No matching row':format(r.n)+(r.n===1?' checkout':' checkouts'));
    cursor.setAttribute('x', x(i)-Math.max(3,w+2)/2);
    reader.value=i;
    reader.setAttribute('aria-valuetext',text);
    out.textContent=text;
  }
  function point(event) {
    const rect=svg.getBoundingClientRect();
    const v=(event.clientX-rect.left)*width/rect.width;
    read(Math.min(rows.length-1,Math.max(0,Math.floor((v-left)/unit))));
  }
  svg.onpointermove=point;
  svg.onpointerdown=point;
  reader.max=rows.length-1;
  reader.oninput=()=>read(Number(reader.value));
  host.replaceChildren(svg);
  host.setAttribute('aria-label','Monthly checkout counts from '+label(rows[0].month)+' to '+label(rows.at(-1).month)+
    '. '+markerLabel+' in '+label(rows[centre].month)+'. Inspect with the slider or use the monthly figures table.');
  read(centre);
}
