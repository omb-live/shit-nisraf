export function splitRecipe(raw) {
  let text=String(raw||'').replace(/[\u200e\u200f\u202a-\u202e]/g,'').replace(/\r/g,'');
  text=text.replace(/([^\n])\s+(מצרכים|מרכיבים|אופן ההכנה|הוראות הכנה|Ingredients|Instructions|Directions|Method)\s*[:：]/gi,'$1\n$2:\n');
  const list=text.split('\n').map(v=>v.trim().replace(/^#{1,6}\s*/, '').replace(/^\*\*(.*?)\*\*[:：]?$/,'$1')).filter(Boolean);
  if(!list.length)throw Error('לא נמצא טקסט במתכון. נסו צילום ברור יותר או הזינו את המתכון ידנית.');
  const ingredientHeading=/^(?:ה?מצרכים|רשימת (?:ה?מצרכים|ה?מרכיבים)|ה?מרכיבים|חומרים|מה צריך|ingredients(?: list)?)\s*(?:[:：–-]\s*(.*))?$/i;
  const stepHeading=/^(?:אופן (?:ההכנה|הכנה)|הוראות(?: הכנה)?|דרך (?:ההכנה|הכנה)|שלבי (?:ההכנה|הכנה)|הכנה|instructions|method|directions|preparation)\s*(?:[:：–-]\s*(.*))?$/i;
  const strip=v=>v.replace(/^(?:[-•●*]|\d+[.)])\s+/,'').trim();
  const ingredient=v=>/^(?:\d+[.,\d/\s]*|[¼½¾⅓⅔⅛⅜⅝⅞])\s*(?:כוס|כף|כפות|כפית|כפיות|גרם|קילו|מ[״"']?ל|ביצ|בננ|תפוח|מלפפון|עגבני|cups?\b|tbsp\b|tsp\b|tablespoons?\b|teaspoons?\b|grams?\b|g\b|ml\b|eggs?\b|bananas?\b)/i.test(strip(v));
  const instruction=v=>/^(?:מחממים|לחמם|מערבבים|לערבב|מוסיפים|להוסיף|אופים|לאפות|מבשלים|לבשל|טורפים|מקציפים|מקפלים|ממיסים|מניחים|משמנים|חותכים|קוצצים|מגישים|מכניסים|מוציאים|מצננים|יוצקים|לשים|preheat\b|heat\b|mix\b|add\b|bake\b|cook\b|whisk\b|beat\b|fold\b|melt\b|place\b|grease\b|chop\b|serve\b|pour\b|stir\b|combine\b|set\b|let\b)/i.test(strip(v));
  const firstHeading=list.findIndex(v=>ingredientHeading.test(v)||stepHeading.test(v));
  let title='',start=0;
  if(firstHeading>0){title=list[0].replace(/^(?:שם המתכון|שם|recipe title|title)\s*[:：]\s*/i,'');start=firstHeading;}
  else if(firstHeading===-1&&!ingredient(list[0])&&!instruction(list[0])){title=list[0].replace(/^(?:שם המתכון|שם|recipe title|title)\s*[:：]\s*/i,'');start=1;}
  const ingredients=[],steps=[];let target=ingredients,explicitIngredients=false;
  for(const line of list.slice(start)){
    if(/^(?:המלצות נוספות|מתכונים נוספים|שאלות ותשובות|פרסומת|תגובות|related recipes|advertisement|comments)(?:\s|$)/i.test(line))break;
    const ih=line.match(ingredientHeading),sh=line.match(stepHeading);
    if(ih||sh){target=sh?steps:ingredients;explicitIngredients=!!ih;if((ih||sh)[1])target.push(strip((ih||sh)[1]));continue;}
    if(!explicitIngredients && instruction(line))target=steps;
    // Numbered ingredient lists remain ingredients. Explicit headings take precedence.
    if(!explicitIngredients&&/^\d+[.)]\s/.test(line)&&!ingredient(line)&&instruction(line))target=steps;
    const value=strip(line);if(value)target.push(value);
  }
  return {title,ingredients,steps};
}
