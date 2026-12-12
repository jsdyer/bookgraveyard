import {isbn13} from './isbn.mjs';
const el=id=>document.getElementById(id);
function link(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;return a;}
let version=0;
async function look() {
  const own=++version, isbn=isbn13(el('isbn-input').value);
  el('edition-links').replaceChildren();el('edition-title').textContent='';
  if(!isbn){el('isbn-state').textContent='Enter all 10 or 13 characters of a valid ISBN. Spaces and hyphens are fine.';return;}
  const u=new URL(location.href);u.searchParams.set('isbn',isbn);history.replaceState(null,'',u);
  el('isbn-input').value=isbn;
  el('edition-links').append(link('Look up ISBN '+isbn+' at Google Books','https://books.google.com/books?vid=ISBN'+isbn),' · ',link('Open the Open Library edition','https://openlibrary.org/isbn/'+isbn));
  el('isbn-state').textContent='Looking for this ISBN in Open Library…';
  try {
    const r=await fetch('https://openlibrary.org/isbn/'+isbn+'.json',{signal:AbortSignal.timeout(8500),credentials:'omit',referrerPolicy:'no-referrer'});
    if(!r.ok) throw Error(String(r.status));
    const data=await r.json();
    if(own!==version)return;
    const ids=[...(data.isbn_13||[]),...(data.isbn_10||[])].map(isbn13);
    if(!ids.includes(isbn))throw Error('404');
    el('edition-title').textContent=[data.title,...(data.publishers||[]),data.publish_date].filter(Boolean).join(' · ');
    el('isbn-state').textContent='Open Library lists this exact ISBN on the edition record. Open Google Books to check its listing and preview.';
  }catch(e){if(own===version)el('isbn-state').textContent=e.message==='404'?'Open Library did not return a matching edition. You can still check the ISBN at Google Books.':'Open Library could not be reached. Both direct catalogue links are available.';}
}
el('isbn-form').addEventListener('submit',e=>{e.preventDefault();look();});
const initial=new URL(location.href).searchParams.get('isbn');
if(initial){el('isbn-input').value=initial;look();}
