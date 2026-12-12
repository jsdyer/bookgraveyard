import {isbn13} from './isbn.mjs';
const el=id=>document.getElementById(id);
function link(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;return a;}
import {requestOpenLibrary,LibraryPaused} from '../open-library.mjs';
const config=fetch('../config.json').then(r=>r.json()).catch(()=>({}));
const submit=el('isbn-form').querySelector('button');
const cache=new Map();
let version=0;
async function look() {
  if(submit.disabled) return;
  const own=++version, isbn=isbn13(el('isbn-input').value);
  el('edition-links').replaceChildren();el('edition-title').textContent='';
  if(!isbn){el('isbn-state').textContent='Enter all 10 or 13 characters of a valid ISBN. Spaces and hyphens are fine.';return;}
  const u=new URL(location.href);u.searchParams.set('isbn',isbn);history.replaceState(null,'',u);
  el('isbn-input').value=isbn;
  el('edition-links').append(link('Look up ISBN '+isbn+' at Google Books','https://books.google.com/books?vid=ISBN'+isbn),' · ',link('Open the Open Library edition','https://openlibrary.org/isbn/'+isbn));
  el('isbn-state').textContent='Looking for this ISBN in Open Library…';
  submit.disabled=true;
  try {
    const options=await config;
    const hit=cache.get(isbn);
    let data=hit?.expiry>Date.now()?hit.data:null;
    if(!data) {
      const r=await requestOpenLibrary(options.requestGapMs,()=>fetch('https://openlibrary.org/isbn/'+isbn+'.json',{
        signal:AbortSignal.timeout(8500),credentials:'omit',referrerPolicy:'no-referrer'
      }));
      if(!r.ok) throw Error(String(r.status));
      data=await r.json();
    }
    if(own!==version)return;
    const ids=[...(data.isbn_13||[]),...(data.isbn_10||[])].map(isbn13);
    if(!ids.includes(isbn))throw Error('404');
    if(data!==hit?.data) {
      cache.set(isbn,{data,expiry:Date.now()+(options.cacheMinutes||15)*60000});
      if(cache.size>30)cache.delete(cache.keys().next().value);
    }
    el('edition-title').textContent=[data.title,...(data.publishers||[]),data.publish_date].filter(Boolean).join(' · ');
    el('isbn-state').textContent='Open Library lists this exact ISBN on the edition record. Open Google Books to check its listing and preview.';
  }catch(e){if(own===version)el('isbn-state').textContent=e instanceof LibraryPaused ? e.message : e.message==='404'?'Open Library did not return a matching edition. You can still check the ISBN at Google Books.':'Open Library could not be reached. Both direct catalogue links are available.';}finally{submit.disabled=false;}
}
el('isbn-form').addEventListener('submit',e=>{e.preventDefault();look();});
const initial=new URL(location.href).searchParams.get('isbn');
if(initial){
  el('isbn-input').value=initial;
  el('isbn-state').textContent='Select Check this edition to look up this ISBN.';
}
el('isbn-input').addEventListener('input',()=>{
  version++;
  el('edition-links').replaceChildren();
  el('edition-title').textContent=el('isbn-state').textContent='';
});
