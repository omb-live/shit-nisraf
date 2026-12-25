const asset=name=>'./food-'+name+'.webp';
const groups=[
 [/בראונ|בראוניז|brownie|brawnie|עוגת שוקולד/i,'brownies'],
 [/עוגי[הת]|עוגיות|cookies?|biscuits?/i,'cookies'],
 [/עוגה|עוגת|עוגות|cake|muffin|קאפקייק/i,'cake'],
 [/מרק|soup|chowder/i,'soup'],
 [/סלט|salad/i,'salad'],
 [/פסטה|פנה|ספגטי|לזניה|pasta|penne|spaghetti|lasagna/i,'pasta'],
 [/עוף|פרגית|פרגיות|שניצל|chicken|poultry/i,'chicken'],
 [/סלמון|(?:^|[\s-])דג(?:ים)?(?:\s|$)|fish|salmon|tilapia/i,'fish'],
 [/חביתה|שקשוקה|omelet|omelette|breakfast|בוקר/i,'omelet'],
 [/לחם|חלה|לחמניות|מאפה|מאפים|bread|challah|buns?|pastry/i,'bread'],
 [/ירקות|תוספות|vegetables?|roasted veg/i,'vegetables'],
 [/חומוס|טחינה|hummus|tahini|מנות ראשונות|appetizer|starter/i,'starter']
];
const categories={'מתנה מהמטבח של יונינה':'yunina','מנות ראשונות':'starter','עיקריות':'chicken','סלטים ותוספות':'salad','מרקים':'soup','מאפים':'bread','קינוחים':'cake','רטבים':'starter','אחר':'kitchen','הכול':'kitchen'};
function match(text){return groups.find(([pattern])=>pattern.test(String(text||'')))?.[1];}
export function categoryImageFor(name){return asset(categories[name]||match(name)||'kitchen');}
export function illustrationFor(recipe){
 const title=String(recipe.title||'').normalize('NFKC');
 // Unknown dishes get a neutral kitchen illustration rather than an unrelated specific dish.
 const selected=match(title)||(['עיקריות','אחר'].includes(recipe.category)?'kitchen':categories[recipe.category])||match(recipe.category)||'kitchen';
 return asset(selected);
}
