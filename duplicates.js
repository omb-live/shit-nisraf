function duplicateText(value){return String(value||'').normalize('NFKC').toLowerCase().replace(/[\u0591-\u05c7]/g,'').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();}
function duplicateWords(value){return new Set(duplicateText(value).split(' ').filter(x=>x.length>1&&!/^\d+$/.test(x)));}
function duplicateOverlap(a,b){if(!a.size||!b.size)return 0;return [...a].filter(x=>b.has(x)).length/Math.max(a.size,b.size);}
function duplicateSource(value){try{const u=new URL(value);if(!['http:','https:'].includes(u.protocol))return '';u.hash='';for(const key of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$)/i.test(key))u.searchParams.delete(key);u.searchParams.sort();return u.hostname.toLowerCase().replace(/^www\./,'')+u.pathname.replace(/\/$/,'')+u.search;}catch{return '';}}
export function duplicateRecipes(recipe,original,rows){
 const title=duplicateText(recipe.title),source=duplicateSource(recipe.source);
 return rows.flatMap(row=>{
  let other;try{other=JSON.parse(row.payload);}catch{return [];}
  const otherTitle=duplicateText(other.title);let reason='';
  if(title&&title===otherTitle)reason='שם מתכון זהה';
  else if(source&&source===duplicateSource(other.source))reason='אותו קישור למתכון';
  else if(original&&(row.same_original===1||row.original_image===original))reason='אותו צילום מתכון';
  else{
   const a=duplicateWords((recipe.ingredients||[]).join(' ')),b=duplicateWords((other.ingredients||[]).join(' '));
   if(a.size>=5&&b.size>=5&&duplicateOverlap(a,b)>=.85&&duplicateOverlap(duplicateWords(title),duplicateWords(otherTitle))>=.5)reason='שם ומצרכים דומים מאוד';
  }
  return reason?[{id:row.id,title:other.title||row.title,author:other.author||'',reason}]:[];
 });
}
