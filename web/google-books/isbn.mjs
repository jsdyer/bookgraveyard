export function isbn13(input) {
  const s=String(input).replace(/[\s-]/g,'').toUpperCase();
  function digit(prefix){
    return (10-[...prefix].reduce((sum,c,i)=>sum+Number(c)*(i%2?3:1),0)%10)%10;
  }
  if (/^97[89]\d{10}$/.test(s) && digit(s.slice(0,12))===Number(s[12])) return s;
  if (/^\d{9}[\dX]$/.test(s) && [...s].reduce((n,c,i)=>n+(c==='X'?10:Number(c))*(10-i),0)%11===0) {
    const prefix='978'+s.slice(0,9);return prefix+digit(prefix);
  }
  return null;
}
