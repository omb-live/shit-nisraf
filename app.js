import {prepareDrive,authorize,upload,list,download} from './drive.js';
import {api} from './local.js';
import {categoryImageFor,illustrationFor} from "./recipe-images.js?v=guest-copy-37";
import {splitRecipe} from "./recipe-parser.js";
import {createRecipeTimers} from "./timers.js";
const appName = "שיט נשרף";
const $ = (selector, scope = document) => scope.querySelector(selector);
const main = $("#main");
const dialog = $("#dialog");
const params = new URL(location.href).searchParams;
const categories = ["מנות ראשונות","עיקריות","סלטים ותוספות","מרקים","מאפים","קינוחים","רטבים","אחר","מתנה מהמטבח של יונינה"];
const palettes = [["berry","עץ וזית"],["peach","אפרסק וקינמון"],["sage","מרווה ולימון"]];
const demoCategories = [...categories];
const defaultDedication = "לכל הטעמים שאספנו בדרך, ולכל הזיכרונות שעוד נבשל יחד.";
const iconPaths = {
  book:'<path d="M3 4.5h6a3 3 0 0 1 3 3v13a4 4 0 0 0-3-1.5H3zM21 4.5h-6a3 3 0 0 0-3 3v13a4 4 0 0 1 3-1.5h6z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  share:'<path d="M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M10 3h4l1 3 3 1 3 3v4l-3 1-1 3-3 3h-4l-1-3-3-1-3-3v-4l3-1 1-3z"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  pot:'<path d="M4 10h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 12h2m16 0h2M3 8h18M10 5h4"/>',
  leaf:'<path d="M20 4c-8 0-14 4-14 10 0 3 2 5 5 5 6 0 9-6 9-15ZM4 20l9-9"/>',
  cake:'<path d="M4 14h16v6H4zM6 14v-3c0-1 1-2 2-2h8c1 0 2 1 2 2v3M12 9V6m0-1V3"/>',
  pen:'<path d="m13 6 5 5M4 20l1-5L16 4a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L9 19z"/>',
  camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3"/>',
  link:'<path d="m10 13 4-4m4 2 2-2a4 4 0 0 0-6-6l-3 3m2 12-3 3a4 4 0 0 1-6-6l3-3"/>',
  text:'<path d="M4 5h16M4 10h16M4 15h12M4 20h8"/>',
  unlock:'<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0"/>'
};
const icon = name => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+iconPaths[name]+'</svg>';
const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
})[char]);
const button = (id,label,symbol,variant="secondary",nav=false) =>
  '<button type="button" class="btn '+variant+'" id="'+id+'" aria-label="'+escape(label)+'">'+
  (symbol ? icon(symbol) : "")+'<span'+(nav ? ' class="nav-text"' : "")+'>'+escape(label)+'</span></button>';
const field = (name,label,opts={}) => '<label class="field"><span>'+escape(label)+'</span>'+
  (opts.rows ? '<textarea dir="auto" name="'+name+'" rows="'+opts.rows+'" maxlength="'+(opts.max||10000)+'"'+(opts.required?' required':'')+
    ' placeholder="'+escape(opts.placeholder||"")+'">'+escape(opts.value)+'</textarea>'
  : '<input name="'+name+'" type="'+(opts.type||"text")+'" maxlength="'+(opts.max||128)+'"'+
    (opts.required?' required':'')+(opts.min?' minlength="'+opts.min+'"':'')+
    (opts.ltr?' dir="ltr"':' dir="auto"')+(opts.autocomplete?' autocomplete="'+opts.autocomplete+'"':'')+
    ' value="'+escape(opts.value)+'" placeholder="'+escape(opts.placeholder||"")+'">')+
  (opts.hint ? '<small>'+escape(opts.hint)+'</small>' : '')+'</label>';
const guestMode = false;
const guestToken = guestMode ? location.hash.slice(1) : "";
let bookId = /^[a-f0-9]{24}$/.test(params.get("book") || "") ? params.get("book") : "";
let book = null;
const setupKey = new URLSearchParams(location.hash.slice(1)).get("setup");
let filter = "הכול";
let query = "";
const wordmark = '<span class="hebrew-logo" dir="rtl" role="img" aria-label="'+appName+'">'+
  '<img src="./logo.png" alt=""><span>שיט <strong>נשרף</strong><i aria-hidden="true">!</i></span></span>';
const legacyNames = ["מהמטבח שלנו","shiT נשרף!!!!","shiT נשרף"];
const bookTitle = name => name && !legacyNames.includes(name) ? name : appName;
let toastTimer;
let installPrompt;
let recentBooks = [];
const demoRecipes = [];
const savedBook = () => { try { return localStorage.getItem("family-recipes.last-book"); } catch { return ""; } };
const rememberBook = id => { try { localStorage.setItem("family-recipes.last-book",id); } catch { /* optional */ } };

function urlFor(id) { return new URL("./",location.href).href; }
function updateInstallIcon() {}
function changeBook(id) {
  bookId = id;
  book = null;
  filter = "הכול";
  query = "";
  history.pushState({}, "",id ? "?book="+id : "./");
  refresh();
}
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("#toast").hidden = true; },3300);
}
function modal(title, content) {
  dialog.oncancel=null;
  dialog.classList.remove("original-viewer");
  dialog.innerHTML = '<div class="modal-head"><h2 id="modal-title" dir="auto">'+escape(title)+'</h2>'+
    '<button type="button" class="close" aria-label="סגירה">'+icon("close")+'</button></div>'+
    '<div class="modal-body">'+content+'</div>';
  dialog.setAttribute("aria-labelledby","modal-title");
  $(".close",dialog).onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function wireForm(form, handler) {
  const problem = $(".error",form);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = $('button[type="submit"]',form);
    if (submit.disabled) return;
    problem.hidden = true;
    submit.disabled = true;
    const previous = submit.textContent;
    submit.textContent = "רגע, בבקשה…";
    try {
      const data = Object.fromEntries(new FormData(form));
      await handler(data);
    }
    catch (err) { problem.textContent = err.message; problem.hidden = false; }
    finally { submit.textContent = previous; submit.disabled = false; }
  });
}
const submit = label => '<p class="error" role="alert" hidden></p><div class="actions"><button class="btn primary" type="submit">'+label+'</button></div>';
const welcomeGuide = '<p>לכבוד יום הולדתי ה־50, אני שמחה להעניק לכם ספר מתכונים משלכם, עם מתכון אחד אהוב במיוחד מהמטבח שלי. מכאן, הספר הוא שלכם – מלאו אותו בטעמים, במתכונים ובזיכרונות המשפחתיים שלכם.</p>';
const usageGuide = '<ol style="line-height:1.8;padding-inline-start:1.5em"><li><strong>פתחו ספר משפחתי:</strong> בחרו שם לספר, שם משתמש לניהול וסיסמה. אפשר להזין אותה סיסמה בשני שדות הסיסמה. שמרו אותה לעצמכם.</li><li><strong>גיבוי מומלץ:</strong> לאחר יצירת הספר היכנסו להגדרות ובחרו שמירת גיבוי ב-Google Drive. התחברו לחשבון Google שלכם. אין חובה להתחבר. הגיבוי ידני, לא סנכרון אוטומטי.</li><li><strong>התקנה בטלפון:</strong> באייפון פתחו ב-Safari, לחצו על שיתוף ואז הוספה למסך הבית. באנדרואיד פתחו ב-Chrome, לחצו על שלוש הנקודות ואז התקנת אפליקציה או הוספה למסך הבית.</li><li><strong>הוספת מתכונים:</strong> לחצו על הוספת מתכון ובחרו הקלדה או צילום. לזיהוי כתב יד או מתכון מאתר אפשר להיעזר בחשבון AI אישי ולהדביק את הטקסט; השירות החיצוני עשוי להיות בתשלום.</li><li><strong>מכשיר נוסף:</strong> פתחו ספר חדש במכשיר השני, היכנסו להגדרות וייבאו גיבוי מאותו חשבון Google, או מקובץ גיבוי שהמשפחה העבירה לכם. הקישור והסיסמה לבדם אינם מעבירים מתכונים בין מכשירים.</li></ol>';
function openUsageGuide(){modal("איך משתמשים?",usageGuide);}
function nav() {
  const header = $("#nav");
  if (book) {
    header.innerHTML = button("my-book","הספר שלי","book","secondary",true) + button("share","שיתוף הספר","share","secondary",true) +
      button("settings","הגדרות","gear","secondary",true) +
      button("add","הוספת מתכון","plus","primary");
    $("#my-book").onclick = openMyBooks;
    $("#share").onclick = openShare;
    $("#add").onclick = () => openEditor();
    if ($("#settings")) $("#settings").onclick = () => openBookForm(true);
  } else if (!bookId) {
    header.innerHTML = button("my-book","הספר שלי","book","secondary") +
      button("add-demo","הוספת מתכון","plus","primary");
    $("#my-book").onclick = openMyBooks;
    $("#add-demo").onclick = () => openBookForm();
  } else {
    header.innerHTML = button("home","לדוגמה","book","secondary",true);
    $("#home").onclick = () => changeBook("");
  }
  header.insertAdjacentHTML("beforeend",button("usage-help","איך משתמשים?","book","secondary"));
  $("#usage-help").onclick=openUsageGuide;
}
async function openMyBooks() {
  try { recentBooks = (await api("/recent")).books; } catch { /* Saved links remain usable. */ }
  const saved = savedBook();
  const choices = recentBooks.slice();
  if (/^[a-f0-9]{24}$/.test(saved || "") && !choices.some(item=>item.id===saved)) {
    choices.unshift({id:saved,name:"הספר האחרון שלי"});
  }
  if (!choices.length) { openLink(); return; }
  if (choices.length === 1) { dialog.close(); changeBook(choices[0].id); return; }
  modal("הספרים שלי",'<div class="form">'+choices.map(item=>
    '<button type="button" class="btn secondary" data-book="'+item.id+'">'+escape(bookTitle(item.name))+'</button>').join("")+
    button("other-book","פתיחת ספר מקישור","link")+'</div>');
  for (const item of dialog.querySelectorAll("[data-book]")) item.onclick=()=>{
    dialog.close(); changeBook(item.dataset.book);
  };
  $("#other-book",dialog).onclick=openLink;
}
function renderSetup() {
  document.body.dataset.palette = "berry";
  nav();
  main.innerHTML = '<section class="login-page setup-page"><h1>פתיחת הספר המשפחתי</h1><p>תמונת השער כבר בספר. בחרו שם משתמש וסיסמאות כדי לפתוח אותו.</p>'+
    '<form class="form">'+field("username","שם משתמש לניהול",{required:true,max:100,autocomplete:"username"})+
    field("adminPassword","סיסמה לניהול",{type:"password",required:true,max:128,autocomplete:"new-password"})+
    field("sharedPassword","סיסמה לשיתוף",{type:"password",required:true,max:128,autocomplete:"new-password"})+
    '<p class="hint">אפשר לבחור סיסמה קצרה או ארוכה, ולהזין אותה בשני השדות.</p>'+submit("שמירה ופתיחת הספר")+'</form></section>';
  wireForm($("form",main),async data => {
    await api("/"+bookId+"/activate",{method:"POST",data:{...data,setupKey}});
    history.replaceState({}, "", "?book="+bookId);
    await refresh();
  });
}
function renderLogin() {
  document.body.dataset.palette = "berry";
  document.title = appName;
  nav();
  main.innerHTML = '<section class="login-page"><h1>פתיחת הספר</h1><p>הזינו את הסיסמה שקיבלתם יחד עם הקישור.</p>'+
    '<form id="login-form" class="form">'+field("password","סיסמה",{type:"password",required:true,autocomplete:"current-password"})+
    '<label class="field"><span><input id="admin-login" type="checkbox" style="width:17px;min-height:0"> כניסה כמנהל הספר</span></label>'+
    '<div id="admin-user" hidden>'+field("username","שם משתמש",{autocomplete:"username"})+'</div>'+
    submit("כניסה לספר")+'</form></section>';
  const form = $("#login-form");
  $("#admin-login").onchange = event => {
    $("#admin-user").hidden = !event.target.checked;
    form.elements.username.disabled = !event.target.checked;
    form.elements.username.required = event.target.checked;
  };
  form.elements.username.disabled = true;
  wireForm(form,async data => {
    await api("/"+bookId+"/login",{method:"POST",data});
    await refresh();
  });
}
function renderShelf() {
  nav();
  const isDemo = !book;
  document.body.dataset.palette = book?.palette || "berry";
  const name = bookTitle(book?.name);
  const dedication = isDemo ? defaultDedication : book.dedication;
  document.title = name;
  const coverAvatar = book?.hasCover ? '<div class="family-avatar-wrap"><button type="button" class="family-avatar" id="open-family-photo" aria-label="פתיחת תמונת המשפחה בגודל מלא"><img src="'+coverUrl()+'" alt="תמונת המשפחה"></button><span class="hint">לחצו להגדלת התמונה</span><p id="cover-error" class="error" hidden>התמונה לא נטענה. לחצו כדי לנסות לפתוח אותה.</p></div>' : (book ? '<div class="family-avatar-wrap"><button type="button" class="family-avatar empty-family-avatar" id="add-family-photo">'+icon('camera')+'<span>הוספת תמונה משפחתית</span></button></div>' : '');
  main.innerHTML = (isDemo ? '<section class="dedication" style="margin:1rem 0;padding:1.5rem"><h1>🎁 מתנה מהמטבח של יונינה</h1>'+welcomeGuide+'<h2>איך מתחילים?</h2>'+usageGuide+'<div class="actions">'+button("welcome-create","בואו נפתח את ספר המתכונים שלנו","book","primary")+button("welcome-existing","כבר יש לי ספר משפחתי","book","secondary")+'</div></section>' : '')+'<section class="hero'+(book?' family-cover':'')+'">'+
    '<div class="hero-content"><h1 dir="auto">'+(name === appName ? wordmark : escape(name))+'</h1>'+
    '<div class="kicker">ספר מתכונים משפחתי</div>'+coverAvatar+'</div>'+
    (book ? '' : '<div class="hero-picture"><img src="./hero.webp" alt=""></div>')+
    '<div class="hero-details">'+(dedication ? '<p dir="auto">'+escape(dedication)+'</p>' : '')+
    '<div class="actions">'+button("hero-action","הוספת מתכון","plus","primary")+
    (isDemo ? button("create-book","פתיחת ספר למשפחה","book","secondary") : "")+
    (isDemo && savedBook() ? '<button class="simple" id="resume">חזרה לספר שלי</button>' : '')+'</div></div></section>'+
    '<section class="dedication"><h2>מתנה מהמטבח של יונינה</h2><p>הקאפקייקס של יונינה</p></section>'+
    '<section aria-labelledby="shelf-heading"><div class="section-head"><div><h2 id="shelf-heading">'+(isDemo?"ספר חדש":"המתכונים שלנו")+'</h2>'+
    '<p id="count"></p></div><label class="search">'+icon("search")+
    '<input type="search" id="query" placeholder="חיפוש לפי מתכון, מרכיב או שם" aria-label="חיפוש מתכונים"></label></div>'+
    '<div id="filters" class="filters" aria-label="סינון לפי סוג מתכון"></div><div id="results"></div></section>';
  if ($("#welcome-create")) $("#welcome-create").onclick=()=>openBookForm();
  if ($("#welcome-existing")) $("#welcome-existing").onclick=()=>openMyBooks();
  $("#hero-action").onclick = () => isDemo ? openBookForm() : openEditor();
  if (book?.hasCover) {
    const cover = $(".family-avatar img",main);
    const problem = $("#cover-error",main);
    cover.onload = () => { problem.hidden = true; };
    cover.onerror = () => { problem.hidden = false; };
    if (cover.complete && !cover.naturalWidth) problem.hidden = false;
    $("#open-family-photo",main).onclick = () => {
      modal("תמונת המשפחה", '<img class="family-photo-full" src="'+coverUrl()+'" alt="תמונת המשפחה המלאה">');
    };
  }
  if ($("#add-family-photo")) $("#add-family-photo").onclick = () => openBookForm(true);
  if ($("#create-book")) $("#create-book").onclick = () => openBookForm();
  if ($("#resume")) $("#resume").onclick = () => changeBook(savedBook());
  $("#query").value = query;
  $("#query").oninput = event => { query = event.target.value; renderCards(); };
  const filters = $("#filters");
  for (const name of ["הכול",...(book?.categories || demoCategories)]) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "pill";
    item.innerHTML = '<img src="'+categoryImageFor(name)+'" alt="" loading="lazy"><span>'+escape(name)+'</span>';
    item.dir = "auto";
    item.setAttribute("aria-pressed",String(name === filter));
    item.onclick = () => {
      filter = name;
      for (const sibling of filters.children) sibling.setAttribute("aria-pressed",String(item === sibling));
      renderCards();
    };
    filters.append(item);
  }
  renderCards();
}
const imageData = v => v ? "data:image/jpeg;base64,"+v : "";
const photoUrl = id => imageData(book?.recipes.find(r=>r.id===id)?.photo);
const originalUrl = recipe => recipe.demoOriginal || recipe.original || "";
const coverUrl = () => imageData(book?.cover);
const recipeImage = recipe => recipe.demoPhoto ? "data:image/jpeg;base64,"+recipe.demoPhoto : photoUrl(recipe.id);
function renderCards() {
  const recipes = book?.recipes || demoRecipes;
  const needle = query.trim().toLowerCase();
  const shown = recipes.filter(r => (filter === "הכול" || filter === r.category) &&
    (!needle || [r.title,r.author,...r.ingredients].join(" ").toLowerCase().includes(needle)));
  $("#count").textContent = shown.length === 1 ? "מתכון אחד" : shown.length+" מתכונים";
  const target = $("#results");
  if (!shown.length) {
    target.className = "empty";
    const emptyBook = !recipes.length;
    target.innerHTML = emptyBook
      ? '<h3>כאן יופיעו המתכונים שלכם</h3><p>אפשר להתחיל ממתכון אהוב ולצרף אליו כמה מילים אישיות.</p>'+button("first","הוספת מתכון ראשון","plus","primary")
      : '<h3>אין מתכונים בחיפוש הזה</h3><p>אפשר לשנות את מילת החיפוש או לבחור קטגוריה אחרת.</p>';
    if (emptyBook) $("#first").onclick = () => openEditor();
    return;
  }
  target.className = "cards";
  target.innerHTML = shown.map(r => {
    const categoryIndex = categories.indexOf(r.category);
    const tone = categoryIndex === 0 ? 1 : categoryIndex === 3 ? 2 : categoryIndex % 2;
    return '<button class="recipe-card" type="button" data-id="'+escape(r.id)+'"><div class="card-visual" data-style="'+tone+'">'+'<img loading="lazy" src="'+(r.hasPhoto?recipeImage(r):illustrationFor(r))+'" alt="">'+(!r.hasPhoto?'<span class="illustration-label">תמונת המחשה</span>':'')+'</div>'+
      '<div class="card-copy"><span class="card-tag" dir="auto">'+escape(r.category)+'</span><h3 dir="auto">'+escape(r.title)+'</h3>'+
      '<p dir="auto">'+escape([r.author,r.duration].filter(Boolean).join(" · "))+'</p></div></button>';
  }).join("");
  for (const card of target.children) card.onclick = () => showRecipe(shown.find(r => r.id === card.dataset.id));
}
async function refresh() {
  updateInstallIcon();
  if (!bookId) { book = null; recipeTimers.setBook("demo");renderShelf(); return; }
  const id = bookId;
  if (!book) {
    nav();
    main.innerHTML = '<p role="status">טוען את הספר…</p>';
  }
  try {
    const next = await api("/"+id);
    if (bookId !== id) return;
    book = next;
    rememberBook(id);
    recipeTimers.setBook(id);
    renderShelf();
  } catch (err) {
    if (bookId !== id) return;
    book = null;
    if (err.status === 401) renderLogin();
    else {
      nav();
      main.innerHTML = '<section class="login-page"><h1>פתיחת הספר</h1><p role="alert">'+escape(err.message)+'</p>'+
        button("retry","ניסיון חוזר","book","primary")+'</section>';
      $("#retry").onclick = refresh;
    }
  }
}
function openLink() {
  modal("פתיחת ספר קיים",'<form class="form">'+field("link","הקישור שקיבלתם",{required:true,ltr:true,max:1200})+submit("פתיחת הספר")+'</form>');
  wireForm($("form",dialog),data => {
    let id;
    try { id = new URL(data.link,location.origin).searchParams.get("book"); } catch { /* invalid */ }
    if (!/^[a-f0-9]{24}$/.test(id || "")) throw new Error("יש להדביק את הקישור המלא שקיבלתם.");
    dialog.close();
    changeBook(id);
  });
}
function openBookForm(edit = false) {
  const creating = !edit;
  modal(creating ? "פתיחת ספר משפחתי" : "הגדרות הספר",'<form class="form">'+
    field("name","שם הספר",{required:true,max:80,value:bookTitle(edit?book.name:"")})+
    '<fieldset class="palette-picker"><legend>צבעי הספר</legend><div class="palette-options">'+palettes.map(([value,label])=>
      '<label class="palette-choice"><input type="radio" name="palette" value="'+value+'"'+
      ((edit?book.palette:"berry")===value?' checked':'')+'><span class="swatch" data-color="'+value+'"></span><span>'+label+'</span></label>').join("")+'</div></fieldset>'+
    photoField("book-cover","תמונת שער",edit && book.hasCover ? coverUrl() : "", "בחרו תמונה משפחתית מהגלריה. התמונה זמינה למי שנכנס לספר עם סיסמה.")+
    field("dedication","ברכה קצרה או משפט אישי",{rows:2,max:240,value:edit?book.dedication:defaultDedication})+
    field("username","שם משתמש לניהול",{required:true,max:100,value:edit?book.username:"",autocomplete:creating?"off":"username"})+
    '<div class="columns">'+field("adminPassword",creating?"סיסמה לניהול":"סיסמה חדשה לניהול",{type:"password",required:creating,max:128,autocomplete:"new-password"})+
    field("sharedPassword",creating?"סיסמה לשיתוף":"סיסמה חדשה לשיתוף",{type:"password",required:creating,max:128,autocomplete:"new-password"})+'</div>'+
    '<p class="hint">'+(creating?"אפשר לבחור סיסמה קצרה או ארוכה, ולהזין אותה בשני השדות. הסיסמה לשיתוף ניתנת למי שתרצו להזמין.":"אפשר להשתמש באותה סיסמה לניהול ולמשפחה. כדי לשמור סיסמאות קיימות, השאירו את השדות ריקים.")+'</p>'+
    submit(creating?"יצירת הספר":"שמירת ההגדרות")+'</form>');
  const form = $("form",dialog);
  if(edit && book.role === "admin") {
    form.insertAdjacentHTML("afterend",'<hr><h3>גיבוי ושיתוף</h3>'+button("backup","הורדת גיבוי מלא","share")+'<label class="field"><span>ייבוא מתכונים מגיבוי (מוסיף לספר, אינו מוחק)</span><input id="restore" type="file" accept=".json,application/json"></label><p class="hint">הגיבוי מכיל מידע אישי ותמונות. שמרו אותו במקום בטוח. אין בו סיסמאות.</p><p id="backup-status" role="status"></p><hr><h3>יכולות חכמות</h3><p class="hint">הקלדה, צילום ושמירת תמונות אינם דורשים חשבון AI. לזיהוי כתב יד או ייבוא מקישור אפשר להשתמש בחשבון ChatGPT אישי, להעתיק את הטקסט ולבחור במסלול טקסט. אין חיוב דרך האפליקציה.</p>');
    const id=bookId;
    form.insertAdjacentHTML("afterend",'<section><h3>גיבוי בענן המשפחתי</h3><p>1. התחברו לחשבון Google שלכם. 2. שמרו גיבוי ב-Drive שלכם. 3. במכשיר נוסף פתחו ספר והתחברו לאותו חשבון Google, ובחרו גיבוי לייבוא. אפשר גם לשתף את קובץ הגיבוי דרך Drive ולהוריד אותו במכשיר אחר. זהו גיבוי ידני, לא סנכרון אוטומטי. אין צורך לפתוח חשבון Cloud חדש.</p>'+button("drive-save","שמירת גיבוי ב-Google Drive","share")+button("drive-load","ייבוא גיבוי מ-Google Drive","book")+'<p id="drive-status" role="status"></p><div id="drive-files"></div></section>');
    const ds=$("#drive-status");
    prepareDrive().catch(e=>ds.textContent=e.message);
    $("#drive-save").onclick=async()=>{try{const token=await authorize();await upload(token,await api("/"+id+"/backup"));ds.textContent="הגיבוי נשמר בחשבון Google שבחרתם."}catch(e){ds.textContent=e.message}};
    $("#drive-load").onclick=async()=>{try{const token=await authorize();const files=await list(token);const target=$("#drive-files");target.replaceChildren();ds.textContent=files.length?"בחרו גיבוי":"לא נמצאו גיבויים בחשבון זה";for(const file of files){const b=document.createElement("button");b.type="button";b.className="btn secondary";b.textContent=file.name;b.onclick=async()=>{try{const data=await download(token,file.id);if(data.format!=="shit-nisraf-backup-1"||!Array.isArray(data.recipes)||data.recipes.length>500)throw Error("גיבוי לא תקין");if(!confirm("להוסיף את המתכונים לספר הנוכחי?"))return;await api("/"+id+"/restore",{method:"POST",data});ds.textContent="המתכונים יובאו";await refresh()}catch(e){ds.textContent=e.message}};target.append(b)}}catch(e){ds.textContent=e.message}};
    $("#backup").onclick=async()=>{try{const data=await api("/"+id+"/backup");const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="recipe-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){$("#backup-status").textContent=e.message;}};
    $("#restore").onchange=async e=>{const status=$("#backup-status");try{const data=JSON.parse(await e.target.files[0].text());if(data.format!=="shit-nisraf-backup-1"||!Array.isArray(data.recipes)||data.recipes.length>500)throw Error("קובץ לא תקין");if(!confirm("להוסיף "+data.recipes.length+" מתכונים לספר? ייתכנו כפילויות."))return;let n=0;for(const recipe of data.recipes){await api("/"+id+"/restore",{method:"POST",data:{format:data.format,recipes:[recipe]}});status.textContent="יובאו "+(++n)+" מתכונים";}await refresh();}catch(err){status.textContent+=" · "+err.message;}};
  }
  if (edit && book.role !== "admin") {
    for (const key of ["username","adminPassword","sharedPassword"]) {
      const input=form.elements[key]; input.required=false;input.disabled=true;input.closest(".field").hidden=true;
    }
    const hint=form.querySelector(".hint");if(hint)hint.textContent="כל מי שנכנס עם קוד הספר יכול לערוך את השם, הברכה והתמונה.";
  }
  const coverValue = wirePhoto(form,"book-cover");
  const coverFraming = () => ({scale:100,x:0,y:0});
  const coverField = $("#book-cover-field",form);
  $(".cover-layout",coverField).hidden = true;
  coverField.addEventListener("photochange",()=>{
    $(".cover-preview",coverField).hidden = $("img",coverField).hidden;
  });
  wireForm(form,async data => {
    const cover = coverValue.value();
    if (cover !== undefined) data.cover = cover;
    data.coverLayout = coverFraming();
    if (creating) {
      const result = await api("",{method:"POST",data});
      dialog.close();
      changeBook(result.id);
      toast("הספר נוצר! לגיבוי Google Drive פתחו הגדרות. להוראות נוספות לחצו איך משתמשים.");
    } else {
      await api("/"+bookId+"/settings",{method:"PATCH",data});
      dialog.close();
      await refresh();
      toast("ההגדרות נשמרו");
    }
  });
}
function openShare() {
  const link = urlFor(bookId);
  modal("שיתוף הספר",'<div class="form"><p class="hint">הקישור פותח את האפליקציה בלבד. לשיתוף המתכונים, הורידו גיבוי בהגדרות והעבירו למשפחה. אין סנכרון בין מכשירים.</p>'+
    '<label class="field"><span>קישור לספר</span><input id="share-url" readonly dir="ltr" value="'+escape(link)+'"></label>'+
    '<div class="actions">'+button("copy-link","העתקת קישור","link","primary")+
    (navigator.share ? button("native-share","שיתוף","share") : "")+'</div>'+
    '<p class="hint">להוספה למסך הבית, פתחו את הקישור בדפדפן בטלפון ובחרו ״הוספה למסך הבית״ מתפריט השיתוף או מתפריט הדפדפן.</p>'+
    (installPrompt ? button("install","התקנה במסך הבית","plus") : "")+
    '<button class="plain" type="button" id="logout">יציאה מהספר</button><p class="error" id="share-error" role="alert" hidden></p></div>');
  $("#copy-link").onclick = async () => {
    try { await navigator.clipboard.writeText(link); $("#copy-link span").textContent = "הקישור הועתק"; }
    catch { $("#share-url").select(); }
  };
  if ($("#native-share")) $("#native-share").onclick = async () => {
    try { await navigator.share({title:bookTitle(book.name),url:link}); } catch { /* sharing cancelled */ }
  };
  if ($("#install")) $("#install").onclick = async () => {
    await installPrompt.prompt();
    installPrompt = null;
    $("#install")?.remove();
  };
  $("#logout").onclick = async () => {
    try { await api("/"+bookId+"/logout",{method:"POST"}); dialog.close(); book=null; renderLogin(); }
    catch (err) { $("#share-error").textContent=err.message; $("#share-error").hidden=false; }
  };
}
function safeLink(value) {
  try { const url = new URL(value); return ["https:","http:"].includes(url.protocol) ? url.href : ""; }
  catch { return ""; }
}
function showRecipe(recipe) {
  const link = safeLink(recipe.source);
  modal(recipe.title,'<article class="recipe-detail"><div class="recipe-tools"><button type="button" class="btn secondary" id="recipe-timers">⏰ טיימרים למתכון</button></div>'+'<figure class="dish-figure"><img class="detail-photo" src="'+(recipe.hasPhoto?recipeImage(recipe):illustrationFor(recipe))+'" alt="'+(recipe.hasPhoto?'תמונת המנה':'תמונת המחשה למתכון')+'">'+(!recipe.hasPhoto?'<figcaption>תמונת המחשה שנבחרה לפי שם המתכון והקטגוריה</figcaption>':'')+(recipe.editable?'<button type="button" class="plain" id="change-dish-photo">'+(recipe.hasPhoto?'החלפת תמונת המנה':'הוספת תמונה אישית במקום ההמחשה')+'</button>':'')+'</figure>'+'<p class="meta">'+escape([recipe.category,recipe.duration].filter(Boolean).join(" · "))+'</p>'+
    '<div class="dedication" dir="auto" style="margin-top:12px">'+(recipe.note?escape(recipe.note):"")+
    (recipe.author?'<cite>'+escape(recipe.author)+'</cite>':"")+'</div>'+
    (recipe.hasPhoto2 ? '<img class="detail-photo" src="'+imageData(recipe.photo2)+'" alt="תמונה נוספת מהשולח">' : '')+
    (recipe.hasOriginal ? '<details class="recipe-original"'+(!recipe.ingredients.length && !recipe.steps.length ? ' open' : '')+
      '><summary>תמונת המקור</summary><img src="'+escape(originalUrl(recipe))+'" alt="צילום המתכון המקורי">'+
      '<div class="actions">'+button("enlarge-original","הגדלה וסיבוב התמונה","camera")+(recipe.editable?button("reread-original","קריאה חוזרת מהתמונה","text"):"")+'</div></details>' : '')+
    (recipe.ingredients.length ? '<h3>מצרכים</h3><ul class="detail-list">'+recipe.ingredients.map(line =>
      '<li><label><input type="checkbox"><span dir="auto">'+escape(line)+'</span>'+'</label></li>').join("")+'</ul>' : '')+
    (recipe.steps.length ? '<h3>הוראות הכנה</h3><ol class="detail-list">'+recipe.steps.map(step=>'<li><span dir="auto">'+escape(step)+'</span>'+'</li>').join("")+'</ol>' : '')+
    (recipe.tip?'<section class="recipe-tip"><h3>הטיפ שלי להצלחת המנה</h3><p dir="auto">'+escape(recipe.tip)+'</p></section>':'')+
    (link?'<p><a href="'+escape(link)+'" target="_blank" rel="noopener noreferrer">למתכון המקורי</a></p>':"")+
    '<div class="actions">'+(recipe.editable?button("edit-recipe","עריכה","pen")+button("delete-recipe","מחיקה","","secondary"):"")+
    button("print","הדפסה","")+'</div>'+
    '<section class="serving-section"><h3>עם מה תרצו להגיש את המנה?</h3><p class="hint">הצעות לתוספות פרווה ממקור מתכונים כשר, לפי המנה שלכם.</p>'+button("find-serving","חיפוש הצעות כשרות באינטרנט","search","primary")+'<div id="serving-results" aria-live="polite"></div></section></article>');
  const servingButton=$("#find-serving",dialog),servingResults=$("#serving-results",dialog);
  const servingBook=bookId;
  servingButton.onclick=async()=>{
    if(!servingBook || !book) {servingResults.textContent="החיפוש זמין מתוך הספר האישי אחרי כניסה עם סיסמה.";return;}
    servingButton.disabled=true;servingResults.textContent="מחפש תוספות מתאימות ובודק את המקורות…";
    try{
      const result=await api("/"+servingBook+"/serving/"+recipe.id,{method:"POST"});
      if(!servingResults.isConnected)return;
      if(!result.items.length){servingResults.textContent="לא הצלחנו לאמת כרגע הצעות פרווה מהמקורות. אפשר לנסות שוב; זה לא אומר שאין תוספות מתאימות.";return;}
      servingResults.innerHTML='<div class="serving-cards">'+result.items.map(item=>'<article class="serving-card"><img src="'+illustrationFor({title:item.title,category:"אחר"})+'" alt="תמונת המחשה"><div><small>תמונת המחשה · '+escape(item.classification)+'</small><h4>'+escape(item.title)+'</h4><p>'+escape(item.reason)+'</p><a href="'+escape(safeLink(item.url))+'" target="_blank" rel="noopener noreferrer">למתכון באתר '+escape(item.source)+'</a></div></article>').join("")+'</div><p class="hint">ההצעות מוצגות בלבד ולא נוספות לספר. להכנה, השתמשו במוצרים עם הכשר מתאים.</p>';
    }catch(err){if(servingResults.isConnected)servingResults.textContent=err.message;}
    finally{servingButton.disabled=false;}
  };
  if (!recipe.note && !recipe.author) $(".dedication",dialog).remove();
  if(recipe.hasOriginal) {
    $("#enlarge-original",dialog).onclick=()=>showOriginal(recipe);
    if(recipe.editable)$("#reread-original",dialog).onclick=()=>openEditor(recipe,{savedPhoto:true});
  }
  if ($("#change-dish-photo",dialog)) $("#change-dish-photo",dialog).onclick=()=>{
    openEditor(recipe);
    const field=$("#dish-photo-field",dialog);field.scrollIntoView({block:"center",behavior:"smooth"});$("input",field).focus();
  };
  $("#recipe-timers",dialog).onclick = () => recipeTimers.open(recipe,()=>showRecipe(recipe));
  $("#print").onclick = () => print();
  if ($("#edit-recipe")) $("#edit-recipe").onclick = () => openEditor(recipe);
  if ($("#delete-recipe")) $("#delete-recipe").onclick = () => {
    modal("מחיקת מתכון",'<form class="form"><p>למחוק את ״'+escape(recipe.title)+'״ מהספר?</p>'+
      submit("כן, למחוק")+button("cancel-delete","חזרה למתכון","")+'</form>');
    $("#cancel-delete").onclick = () => showRecipe(recipe);
    wireForm($("form",dialog),async () => {
      await api("/"+bookId+"/recipes/"+recipe.id,{method:"DELETE"});
      dialog.close();
      await refresh();
      toast("המתכון נמחק");
    });
  };
}

async function loadOriginalFile(recipe) {
  const response=await fetch(originalUrl(recipe),{cache:"no-store"});
  if(!response.ok)throw new Error("לא הצלחנו לפתוח את תמונת המקור. נסו שוב.");
  const blob=await response.blob();
  return new File([blob],"recipe-original",{type:blob.type});
}
function showOriginal(recipe) {
  modal("תמונת המקור",'<div class="original-toolbar">'+button("back-original","חזרה למתכון","")+
    (recipe.editable?button("rotate-original","סיבוב 90°","")+button("save-original","שמירת הסיבוב","","primary"):"")+
    '</div><p class="error" role="alert" hidden></p><div class="original-viewport"><img class="full-original" src="'+escape(originalUrl(recipe))+'" alt="צילום המתכון המקורי"></div>');
  dialog.classList.add("original-viewer");
  const back=()=>showRecipe(recipe);
  $("#back-original",dialog).onclick=back;
  $(".close",dialog).onclick=back;
  dialog.oncancel=event=>{event.preventDefault();back();};
  if(!recipe.editable)return;
  const rotate=$("#rotate-original",dialog),save=$("#save-original",dialog),image=$(".full-original",dialog),problem=$(".error",dialog);
  let rotation=0,file,rotated;
  save.disabled=true;
  rotate.onclick=async()=>{
    rotate.disabled=save.disabled=true;problem.hidden=true;
    try {
      file ||= await loadOriginalFile(recipe);
      const next=(rotation+90)%360;
      const data=await preparePhoto(file,2600,1300000,next,.92);
      if(!image.isConnected)return;
      rotation=next;rotated=data;image.src=data;save.disabled=false;
    }catch(err){problem.textContent=err.message;problem.hidden=false;}
    finally{rotate.disabled=false;}
  };
  save.onclick=async()=>{
    if(!rotated)return;
    rotate.disabled=save.disabled=true;problem.hidden=true;
    try {
      // Fetch current fields so saving a rotation cannot overwrite a newer text edit.
      const latest=await api("/"+bookId);
      const current=latest.recipes.find(item=>item.id===recipe.id);
      if(!current)throw new Error("המתכון לא נמצא.");
      await api("/"+bookId+"/recipes/"+recipe.id,{method:"PATCH",data:{...current,original:rotated}});
      await refresh();
      showRecipe(book.recipes.find(item=>item.id===recipe.id));
      toast("התמונה נשמרה בכיוון החדש");
    }catch(err){if(problem.isConnected){problem.textContent=err.message;problem.hidden=false;}}
    finally{if(save.isConnected){rotate.disabled=save.disabled=false;}}
  };
}

let ocrLibrary;
function loadOcr() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!ocrLibrary) ocrLibrary = new Promise((resolve,reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";
    const timer=setTimeout(()=>script.onerror(),20000);
    script.onload = () => {clearTimeout(timer);resolve(window.Tesseract);};
    script.onerror = () => { clearTimeout(timer);ocrLibrary = null; script.remove(); reject(new Error("קורא התמונות לא נטען. אפשר להמשיך עם הצילום בלבד או לנסות שוב.")); };
    document.head.append(script);
  });
  return ocrLibrary;
}
function layoutStyle(layout = {}) {
  const scale = Number(layout.scale) || 100;
  const x = Number(layout.x) || 0;
  const y = Number(layout.y) || 0;
  return "--cover-scale:"+scale/100+";--cover-x:"+x+"%;--cover-y:"+y+"%";
}
function photoField(id,label,source,hint) {
  return '<div class="photo-field" id="'+id+'-field"><label class="field"><span>'+label+'</span><input type="file" accept="image/*"><small>'+hint+'</small></label>'+
    (id === "book-cover" ? '<div class="cover-preview"'+(source?"":" hidden")+'>' : '')+
    '<img class="detail-photo" alt="תצוגה מקדימה" '+(source?'src="'+escape(source)+'"':'hidden')+'>'+
    (id === "book-cover" ? '</div>' : '')+
    '<button type="button" class="plain remove-photo" '+(source?'':'hidden')+'>הסרת תמונה</button><p class="error" role="alert" hidden></p>'+
    (id === "book-cover" ? '<div class="cover-layout"'+(source?"":" hidden")+'><p class="hint">גררו את התמונה בתוך המסגרת או הזיזו אותה עם המחוונים.</p>'+
      '<label class="field">גודל התמונה<input type="range" name="cover-scale" min="50" max="160" value="100"></label>'+
      '<div class="columns"><label class="field">מיקום אופקי<input type="range" name="cover-x" min="-60" max="60" value="0" dir="ltr"></label>'+
      '<label class="field">מיקום אנכי<input type="range" name="cover-y" min="-60" max="60" value="0" dir="ltr"></label></div>'+
      '<button type="button" class="plain reset-cover">התאמה מלאה למסגרת</button></div>' : '')+'</div>';
}
function wirePhoto(form,id, original = false) {
  const field = $("#"+id+"-field",form);
  const fileInput = $("input",field);
  fileInput.required=false;
  const preview = $("img",field);
  const remove = $(".remove-photo",field);
  const problem = $(".error",field);
  let photo;
  const attach = async file => {
    if (!file || fileInput.disabled) return false;
    const save = $('button[type="submit"]',form);
    fileInput.disabled = true;
    form.pendingPhotos = (form.pendingPhotos || 0) + 1;
    save.disabled = true;
    remove.disabled = true;
    problem.hidden = true;
    try {
      const image = await (original ? prepareOriginal(file) : preparePhoto(file));
      photo = original ? image : image.split(",")[1];
      preview.src = image;
      preview.hidden = false;
      remove.hidden = false;
      field.dispatchEvent(new Event("photochange"));
      return true;
    } catch (err) {
      fileInput.value = "";
      problem.textContent = err.message;
      problem.hidden = false;
      return false;
    } finally {
      fileInput.disabled = false;
      form.pendingPhotos--;
      save.disabled = form.pendingPhotos > 0;
      remove.disabled = false;
    }
  };
  fileInput.onchange = () => attach(fileInput.files[0]);
  remove.onclick = () => {
    photo = null;
    fileInput.value = "";
    preview.removeAttribute("src");
    preview.hidden = true;
    remove.hidden = true;
    field.dispatchEvent(new Event("photochange"));
  };
  return {value:()=>photo,attach,field};
}
function wireFraming(form,current) {
  const field = $("#book-cover-field",form);
  const frame = $(".cover-preview",field);
  const image = $("img",frame);
  const controls = $(".cover-layout",field);
  const size = form.elements["cover-scale"];
  const x = form.elements["cover-x"];
  const y = form.elements["cover-y"];
  const layout = () => ({scale:Number(size.value),x:Number(x.value),y:Number(y.value)});
  const render = () => { image.style.cssText = layoutStyle(layout()); };
  const reset = () => { size.value=100; x.value=0; y.value=0; render(); };
  if (current) { size.value=current.scale; x.value=current.x; y.value=current.y; }
  render();
  for (const input of [size,x,y]) input.oninput=render;
  $(".reset-cover",field).onclick=reset;
  field.addEventListener("photochange",()=>{
    frame.hidden = controls.hidden = image.hidden;
    reset();
  });
  let gesture;
  frame.onpointerdown=event=>{
    if (event.button !== 0 || gesture) return;
    frame.setPointerCapture(event.pointerId);
    gesture={id:event.pointerId,startX:event.clientX,startY:event.clientY,...layout()};
  };
  frame.onpointermove=event=>{
    if (!gesture || gesture.id !== event.pointerId) return;
    x.value=Math.round(gesture.x+(event.clientX-gesture.startX)*100/frame.clientWidth);
    y.value=Math.round(gesture.y+(event.clientY-gesture.startY)*100/frame.clientHeight);
    render();
  };
  frame.onlostpointercapture=()=>{gesture=null;};
  return layout;
}
async function prepareOriginal(file) {
  if (/^image\/(?:jpeg|png|webp)$/.test(file.type) && file.size <= 970000) {
    const data = await new Promise((resolve,reject)=>{
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("לא הצלחנו לפתוח את התמונה."));
      reader.readAsDataURL(file);
    });
    const image = new Image();
    image.src = data;
    try { await image.decode(); } catch { throw new Error("התמונה אינה נפתחת. נסו JPG, PNG או WEBP."); }
    return data;
  }
  return preparePhoto(file,2600,1300000,0,.92);
}
async function preparePhoto(file, maxEdge = 1000, maxLength = 240000, rotation = 0, quality = .78) {
  if (!file.type.startsWith("image/") || file.size > 25 * 1024 * 1024) throw new Error("בחרו תמונה בגודל של עד 25 מגה־בייט.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch { throw new Error("התמונה אינה נפתחת בדפדפן. נסו קובץ JPG או PNG."); }
    const canvas = document.createElement("canvas");
    for (const edge of [maxEdge,Math.round(maxEdge*.76),Math.round(maxEdge*.56),Math.round(maxEdge*.4)]) {
      const ratio = Math.min(1,edge/Math.max(image.width,image.height));
      drawScanImage(canvas,image,ratio,rotation);
      const jpeg = canvas.toDataURL("image/jpeg",quality);
      if (jpeg.length < maxLength) return jpeg;
    }
    throw new Error("התמונה גדולה מדי. נסו צילום קטן יותר.");
  } finally { URL.revokeObjectURL(url); }
}
function drawScanImage(canvas,image,ratio,rotation) {
  const w=Math.max(1,Math.round(image.width*ratio));
  const h=Math.max(1,Math.round(image.height*ratio));
  const side = Math.abs(rotation % 180) === 90;
  canvas.width=side?h:w;
  canvas.height=side?w:h;
  const context=canvas.getContext("2d");
  context.fillStyle="white";
  context.fillRect(0,0,canvas.width,canvas.height);
  context.translate(canvas.width/2,canvas.height/2);
  context.rotate(rotation*Math.PI/180);
  context.drawImage(image,-w/2,-h/2,w,h);
}
async function scan(file,onProgress,language,selectedRotation = null) {
  if (!file || !file.type.startsWith("image/")) throw new Error("בחרו קובץ תמונה.");
  if (file.size > 25 * 1024 * 1024) throw new Error("אפשר לבחור תמונה בגודל של עד 25 מגה־בייט.");
  const url = URL.createObjectURL(file);
  let worker;
  try {
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch { throw new Error("הדפדפן לא הצליח לפתוח את התמונה. נסו צילום חדש או קובץ JPG או PNG."); }
    const proportion = Math.min(1,2400/Math.max(image.width,image.height));
    const canvas = document.createElement("canvas");
    const tesseract = await loadOcr();
    worker = await tesseract.createWorker(language ? [language] : ["heb","eng"],1);
    const rotations = selectedRotation === null ? [0,-90,90,180] : [selectedRotation];
    let best;
    for (const rotation of rotations) {
      onProgress(rotation ? "בודק את כיוון הדף…" : "קורא את התמונה…");
      drawScanImage(canvas,image,proportion,rotation);
      const {data} = await worker.recognize(canvas);
      const text = data.text;
      const sectionCount = Number(/(?:מצרכים|מרכיבים|ingredients)/i.test(text)) +
        Number(/(?:הוראות הכנה|אופן ההכנה|instructions)/i.test(text));
      const score = (data.confidence || 0)+sectionCount*11;
      if (!best || score > best.score) best={text,confidence:data.confidence,score,rotation};
      if (data.confidence >= 80 && sectionCount >= 1) break;
    }
    return best;
  } finally {
    if (worker) await worker.terminate();
    URL.revokeObjectURL(url);
  }
}
function openEditor(recipe,options={}) {
  if(!book){openBookForm();return;}
  const current = recipe || {};
  const demo = !book && !guestMode;
  modal(recipe ? "עריכת מתכון" : "הוספת מתכון",(demo ? '<p class="demo-note">אתם בספר לדוגמה. המתכון יופיע כאן עד לרענון הדף. כדי לשמור מתכונים, פתחו ספר משפחתי.</p>' : '')+'<div class="method-row" aria-label="דרך הוספת המתכון"></div>'+
    '<div id="import-panel" class="import-panel" hidden></div>'+
    '<form id="recipe-form" class="form">'+
    '<details class="editor-options"><summary>שפת כתיבה וכיוון טקסט</summary><div class="writing-direction" aria-label="כיוון כתיבה"><span>כיוון כתיבה</span>'+
    '<button type="button" class="pill" data-dir="auto" aria-pressed="true">אוטומטי</button>'+
    '<button type="button" class="pill" data-dir="rtl" aria-pressed="false">עברית</button>'+
    '<button type="button" class="pill" data-dir="ltr" aria-pressed="false">English</button></div></details>'+field("title","שם המתכון",{required:true,max:100,value:current.title})+
    '<div class="columns"><label class="field"><span>קטגוריה</span><select name="category">'+
    (book?.categories || demoCategories).map(c=>'<option value="'+escape(c)+'"'+((current.category||"אחר")===c?" selected":"")+'>'+escape(c)+'</option>').join("")+
    '</select><button type="button" class="plain add-category" id="category-toggle">+ קטגוריה חדשה</button></label>'+field("duration","זמן הכנה",{max:55,value:current.duration,placeholder:"לדוגמה, 45 דקות"})+'</div>'+
    '<div id="new-category" class="import-panel" hidden><label class="field"><span>שם הקטגוריה</span><input id="category-name" maxlength="32" dir="auto"></label>'+
    button("category-save","הוספת הקטגוריה","plus","primary")+'<p class="error" role="alert" hidden></p></div>'+
    field("author","ממי המתכון?",{max:85,value:current.author})+
    field("note","ברכה או כמה מילים אישיות (רשות)",{rows:6,max:10000,value:current.note,placeholder:"למשל: באהבה, מהמטבח שלי לשלך",hint:"אפשר לכתוב או להדביק ברכה ארוכה — עד 10,000 תווים."})+
    field("ingredients","מצרכים",{rows:5,max:12000,value:current.ingredients?.join("\n"),hint:"מצרך אחד בכל שורה."})+
    field("steps","הוראות הכנה",{rows:5,max:12000,value:current.steps?.join("\n"),hint:"שלב אחד בכל שורה."})+
    field("tip","הטיפ שלי להצלחת המנה (רשות)",{rows:2,max:1000,value:current.tip,placeholder:"למשל: לתת לבצק לנוח לפני האפייה",hint:"טריק קטן, תחליף מוצלח או משהו שכדאי לדעת לפני שמתחילים."})+
    '<details class="editor-options"'+(current.hasPhoto || current.hasPhoto2 ? ' open' : '')+'><summary>הוספת תמונות — רשות</summary><p class="hint">אפשר לשלוח גם בלי תמונות של המנה או תמונות אישיות.</p>'+
    photoField("dish-photo","תמונת המנה (רשות)",current.hasPhoto ? recipeImage(current) : "", "אפשר לבחור תמונה מהגלריה או לצלם מנה מוכנה. ללא תמונה אישית תוצג תמונת המחשה אוטומטית שאפשר להחליף.")+
    button("add-second-photo","הוספת תמונה נוספת (רשות)","plus")+
    photoField("second-photo","תמונה נוספת (רשות)",current.hasPhoto2 ? imageData(current.photo2) : "", "אפשר לצרף תמונה אישית, תמונה משותפת או צילום נוסף של המנה.")+
    '</details><details id="source-photo-details" class="editor-options"'+(current.hasOriginal ? ' open' : '')+'><summary>צילום המתכון המקורי</summary>'+
    photoField("recipe-original","צילום המתכון",current.hasOriginal ? originalUrl(current) : "", "במסלול צילום, המקור מצורף אוטומטית. אפשר להחליף או להסיר אותו כאן.")+
    '</details>'+field("source","קישור למקור (רשות)",{type:"url",ltr:true,max:1500,value:current.source})+submit("שמירת המתכון")+'</form>');
  const form = $("#recipe-form");
  const submissionId=crypto.randomUUID().replaceAll("-","");
  let duplicateConfirmation="";
  form.addEventListener("input",()=>{duplicateConfirmation="";$(".duplicate-warning",form)?.remove();});
  if(guestMode) {
    form.elements.category.closest("label").hidden=true;
    form.elements.author.required=true;
    form.elements.note.placeholder="כמה מילים";
    form.insertAdjacentHTML("afterbegin",'<p class="guest-reminder">רק מתכונים קלים להכנה — בבקשה · בדקו את הכמויות וההוראות לפני השליחה.</p>');
    form.querySelector('button[type="submit"]').textContent="שליחת המתכון והברכה";
  }
  const panel = $("#import-panel");
  for (const choice of form.querySelectorAll("[data-dir]")) {
    choice.onclick = () => {
      for (const other of form.querySelectorAll("[data-dir]")) other.setAttribute("aria-pressed",String(choice === other));
      for (const name of ["title","author","note","duration","ingredients","steps","tip"]) form.elements[name].dir = choice.dataset.dir;
    };
  }
  const categoryPanel = $("#new-category",form);
  $("#category-toggle",form).onclick = () => {
    categoryPanel.hidden = !categoryPanel.hidden;
    if (!categoryPanel.hidden) $("#category-name",form).focus();
  };
  const addCategory = async () => {
    const control = $("#category-save",form);
    if (control.disabled) return;
    const status = $(".error",categoryPanel);
    status.hidden = true;
    control.disabled = true;
    try {
      const proposed = $("#category-name",form).value.trim().replace(/\s+/g," ");
      if (!proposed || proposed === "הכול") throw new Error("בחרו שם אחר לקטגוריה.");
      const names = demo ? demoCategories : book.categories;
      const name = demo ? names.find(item=>item.toLowerCase() === proposed.toLowerCase()) || proposed
        : (await api("/"+bookId+"/categories",{method:"POST",data:{name:proposed}})).name;
      if (!names.includes(name)) names.push(name);
      const select = form.elements.category;
      if (![...select.options].some(option=>option.value===name)) select.add(new Option(name,name));
      select.value = name;
      $("#category-name",form).value = "";
      categoryPanel.hidden = true;
      select.focus();
    } catch (err) { status.hidden = false; status.textContent = err.message; }
    finally { control.disabled = false; }
  };
  $("#category-save",form).onclick = addCategory;
  $("#category-name",form).onkeydown = event => {
    if (event.key === "Enter") { event.preventDefault(); addCategory(); }
  };
  const secondPhoto = wirePhoto(form,"second-photo");
  const addSecondPhoto=$("#add-second-photo",form);
  secondPhoto.field.hidden=!current.hasPhoto2;
  addSecondPhoto.hidden=Boolean(current.hasPhoto2);
  addSecondPhoto.onclick=()=>{secondPhoto.field.hidden=false;addSecondPhoto.hidden=true;$("input",secondPhoto.field).focus();};
  const photoValue = wirePhoto(form,"dish-photo");
  const originalValue = wirePhoto(form,"recipe-original",true);
  const titleInput = form.elements.title;
  const updateRequired = () => {
    const value = originalValue.value();
    const needsText = !(value === undefined ? current.hasOriginal : value);
    $("#source-photo-details",form).hidden=needsText;
    form.elements.ingredients.required = needsText;
    form.elements.steps.required = needsText;
  };
  originalValue.field.addEventListener("photochange",updateRequired);
  updateRequired();
  const methods = [["manual","הקלדה","pen"],["photo","צילום / העלאת מתכון","camera"],...(demo ? [] : [["link","קישור","link"]]),["text","הדבקת טקסט","text"]];
  let previewUrl;
  const releasePreview = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = undefined; };
  dialog.addEventListener("close",releasePreview,{once:true});
  const select = method => {
    releasePreview();
    for (const item of $(".method-row",dialog).children) item.setAttribute("aria-pressed",String(item.dataset.method===method));
    panel.hidden = method === "manual";
    if (panel.hidden) {
      panel.replaceChildren();
      return;
    }
    const messages = '<p class="notice" role="status" hidden></p><p class="error" role="alert" hidden></p>';
    if (method === "photo") {
      panel.innerHTML = '<p class="hint">צלמו דף שלם, ישר ובאור טוב. אפשר לבדוק את התמלול מול התמונה לפני השמירה. אם המתכון נמצא באתר, אפשר לייבא מקישור.</p>'+
        '<div class="columns"'+(book?.vision ? ' hidden' : '')+'><label class="field"><span>שפת המתכון</span><select id="scan-language"><option value="">זיהוי אוטומטי</option><option value="heb">עברית</option><option value="eng">English</option></select></label>'+
        '<label class="field"><span>סוג הטקסט</span><select id="scan-kind"><option value="print">דפוס</option><option value="hand">כתב יד</option></select></label></div>'+
        '<p id="scan-hint" class="hint" hidden></p>'+
        '<div class="scan-source" hidden><img alt="צילום המתכון המקורי"><div class="actions">'+button("rotate-photo","סיבוב 90°","")+
        button("rescan-photo","קריאה מחדש","")+button("keep-original","המשך עם הצילום בלבד","camera")+'</div></div>'+
        '<label class="field"><span>צילום בטלפון</span><input type="file" id="take-photo" accept="image/*" capture="environment"></label>'+
        '<label class="field"><span>העלאת תמונה מהטלפון או מהמחשב</span><input type="file" id="pick-photo" accept="image/*"></label>'+messages;
      const kind = $("#scan-kind",panel);
      const scanHint = $("#scan-hint",panel);
      kind.onchange = () => {
        scanHint.hidden = false;
        scanHint.textContent = book?.vision ? "עברית, אנגלית, דפוס או כתב יד מזוהים אוטומטית. הצילום נשמר לצד המתכון; בדקו את השדות לפני השליחה."
          : kind.value === "hand" ? "אפשר להעלות את הצילום לחשבון ChatGPT אישי, לבקש תמלול ולהדביק במסלול טקסט. אפשר גם לשמור צילום בלבד."
          : "זיהוי דפוס בסיסי. צילום מסך ברור או קישור למתכון יעזרו לקבל תוצאה טובה יותר. בדקו את התמלול מול המקור.";
      };
      kind.onchange();
      let sourceFile;
      let rotation = null;
      const source = $(".scan-source",panel);
      const preview = $("img",source);
      const showRotation = () => {
        const angle = rotation || 0;
        preview.style.transform = "rotate("+angle+"deg)";
        preview.classList.toggle("sideways",Math.abs(angle % 180) === 90);
      };
      $("#rotate-photo",panel).onclick = ()=>runImport(panel,async()=>{
        sourceFile ||= current.hasOriginal ? await loadOriginalFile(current) : null;
        if(!sourceFile)throw new Error("בחרו תחילה תמונה.");
        const next=((rotation||0)+90)%360;
        const data=await preparePhoto(sourceFile,2600,1300000,next,.92);
        const blob=await (await fetch(data)).blob();
        if(!await originalValue.attach(new File([blob],"rotated.jpg",{type:"image/jpeg"})))throw new Error("לא הצלחנו להכין את הסיבוב לשמירה.");
        rotation=next;showRotation();
      },"הסיבוב מוכן. לחצו על שמירת המתכון כדי לשמור אותו.");
      const analyze = () => {
        if (!sourceFile) return;
        runImport(panel,async progress => {
          const language = $("#scan-language",panel).value;
          const handwriting = kind.value === "hand";
          let raw,confidence;
          if (handwriting && !book?.vision) {
            throw new Error("תמלול כתב יד מתקדם עדיין אינו מחובר. לחצו ״המשך עם הצילום בלבד״ כדי לצרף את הצילום למתכון.");
          }
          if (book?.vision) {
            const jpeg = await preparePhoto(sourceFile,1800,950000,rotation || 0);
            ({text:raw} = await api("/"+bookId+"/transcribe",{method:"POST",data:{image:jpeg.split(",")[1]}}));
          } else {
            const result = await scan(sourceFile,progress,language,rotation);
            ({text:raw,confidence} = result);
            rotation = result.rotation;
            showRotation();
          }
          if (!dialog.open || !form.isConnected || !panel.contains(source)) return;
          if (!$(".scan-review",panel)) {
            panel.insertAdjacentHTML("beforeend",'<details class="scan-review"><summary>בדיקה ותיקון של הטקסט שזוהה</summary><textarea rows="6" dir="auto" aria-label="טקסט שזוהה"></textarea>'+
              button("use-scan","מילוי הטופס מהטקסט","text")+'</details>');
            $("#use-scan",panel).onclick = () => runImport(panel,()=>applyImport(splitRecipe($("textarea",panel).value)),
              "הטופס מולא. בדקו את הכמויות מול התמונה לפני השמירה.");
          }
          const review = $(".scan-review",panel);
          $("textarea",panel).value = raw;
          review.open = false;
          const uncertain = (typeof confidence === "number" && (confidence < 70 || handwriting)) ||
            (language === "heb" && !/[א-ת]{3}/.test(raw)) || !raw.trim();
          if (uncertain) { review.open = true; throw new Error("הזיהוי היה חלש. בדקו את הטקסט מול התמונה או העלו צילום ברור יותר."); }
          const recipe = splitRecipe(raw);
          applyImport(recipe);
          const missing = [!recipe.title && "שם המתכון",!recipe.ingredients.length && "מצרכים",!recipe.steps.length && "הוראות הכנה"].filter(Boolean);
          $("#scan-hint",panel).hidden = false;
          $("#scan-hint",panel).textContent = missing.length ? "השדות שזוהו מולאו אוטומטית. חסרים: "+missing.join(" ו־")+". השלימו אותם לפני השמירה." : "שם המתכון, המצרכים ואופן ההכנה מולאו אוטומטית. בדקו מול התמונה לפני השמירה.";
          progress("השדות מולאו אוטומטית.");
        },"המתכון חולק אוטומטית לשדות. אפשר לבדוק ולערוך לפני השמירה.");
      };
      $("#rescan-photo",panel).onclick = analyze;
      if(current.hasOriginal) {
        source.hidden=false;
        preview.src=originalUrl(current);
        scanHint.hidden=false;
        scanHint.textContent="הצילום הקיים נטען לקריאה חוזרת. לחצו על קריאה מחדש ובדקו את הטקסט לפני שמירת המתכון."+(book?.vision?" קריאה חוזרת משתמשת בשירות הזיהוי המחובר וביתרת השימוש שלו.":"");
        $("#rescan-photo",panel).onclick=async()=>{
          if(!sourceFile) {
            try{sourceFile=await loadOriginalFile(current);}
            catch(err){const problem=$(".error",panel);problem.textContent=err.message;problem.hidden=false;return;}
          }
          analyze();
        };
      }
      $("#keep-original",panel).onclick = async () => {
        const file = sourceFile;
        if (!file) return;
        select("manual");
        $("#source-photo-details",form).open=true;
        titleInput.focus();
        toast("הצילום צורף. אפשר להוסיף שם, ממי המתכון וברכה ולשמור.");
      };
      for (const input of [$("#take-photo",panel),$("#pick-photo",panel)]) input.onchange = async () => {
        sourceFile = input.files[0];
        if (!sourceFile) return;
        releasePreview();
        previewUrl = URL.createObjectURL(sourceFile);
        preview.src = previewUrl;
        source.hidden = false;
        rotation = null;
        showRotation();
        const selectedFile=sourceFile;
        if (!await originalValue.attach(selectedFile)) return;
        if (form.isConnected && panel.contains(source) && sourceFile===selectedFile) analyze();
      };
    } else if (method === "link") {
      panel.innerHTML = '<p class="hint">פתחו את הקישור בחשבון ChatGPT אישי, בקשו לחלץ את המתכון והדביקו במסלול טקסט. <a href="https://chatgpt.com/" target="_blank" rel="noopener">פתיחת ChatGPT</a></p>'+field("url","כתובת דף המתכון",{type:"url",ltr:true,max:1500,placeholder:"https://…" })+
        button("import-link","ייבוא מהקישור","link","primary")+messages;
      $("#import-link",panel).onclick = () => {
        const input = $("input",panel);
        if (!input.value.trim() || !input.reportValidity()) { input.focus(); return; }
        runImport(panel,async () => {
          const result = await api("/"+bookId+"/import",{method:"POST",data:{url:input.value.trim()}});
          if (form.isConnected && panel.contains(input)) applyImport(result);
        },"הפרטים מולאו. אפשר לבדוק ולערוך אותם לפני השמירה.");
      };
    } else {
      panel.innerHTML = field("paste","טקסט המתכון",{rows:6,max:24000,placeholder:"שם המתכון, מצרכים והוראות הכנה"})+
        button("import-text","מילוי הטופס","text","primary")+messages;
      $("#import-text",panel).onclick = () => runImport(panel,() => {
        applyImport(splitRecipe($("textarea",panel).value));
      },"הטקסט חולק לשדות. בדקו שהמצרכים וההוראות נמצאים במקום הנכון.");
    }
  };
  function applyImport(values) {
    for (const key of ["title","duration","source","ingredients","steps"]) {
      const value = Array.isArray(values[key]) ? values[key].join("\n") : values[key];
      if (Object.hasOwn(values,key)) form.elements[key].value = value || "";
    }
  }
  for (const [method,label,symbol] of methods) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "method";
    item.dataset.method = method;
    item.innerHTML = icon(symbol)+escape(label);
    item.onclick = () => select(method);
    $(".method-row",dialog).append(item);
  }
  select(options.savedPhoto?"photo":"manual");
  wireForm(form,async data => {
    const photo = photoValue.value();
    const original = originalValue.value();
    if (demo) {
      const rows = value => value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
      if (!data.title.trim() || (!original && (!rows(data.ingredients).length || !rows(data.steps).length))) {
        throw new Error("יש למלא שם, מצרכים והוראות הכנה.");
      }
      const draft = {...data,id:"demo-"+crypto.randomUUID(),ingredients:rows(data.ingredients),steps:rows(data.steps),
        hasPhoto:Boolean(photo),demoPhoto:photo,hasOriginal:Boolean(original),demoOriginal:original};
      demoRecipes.unshift(draft);
      dialog.close();
      filter = "הכול";
      query = "";
      renderShelf();
      toast("המתכון נוסף לספר לדוגמה עד לרענון הדף");
      showRecipe(draft);
      return;
    }
    if (secondPhoto.value() !== undefined) data.photo2=secondPhoto.value();
    if (guestMode) data.submissionId=submissionId;
    if (photo !== undefined) data.photo = photo;
    if (original !== undefined) data.original = original;
    if(duplicateConfirmation)data.duplicateConfirmation=duplicateConfirmation;
    $(".duplicate-warning",form)?.remove();
    let result;
    try{result = await api("/"+bookId+"/recipes"+(recipe ? "/"+recipe.id : ""),{method:recipe ? "PATCH":"POST",data});}
    catch(err){
      if(!guestMode && err.code==="duplicate_recipe"){
        const warning=document.createElement("section");warning.className="duplicate-warning";warning.setAttribute("role","alert");
        warning.innerHTML='<h3>מישהו כבר העלה את המתכון הזה</h3><p>מצאנו מתכון זהה או דומה מאוד. האם אתם בטוחים שברצונכם להוסיף אותו?</p><ul>'+err.matches.map(item=>'<li><strong>'+escape(item.title)+'</strong>'+(item.author?' · '+escape(item.author):'')+'<small>'+escape(item.reason)+'</small></li>').join('')+'</ul><div class="actions">'+button("save-duplicate","שמור בכל זאת","","primary")+button("skip-duplicate","דלג","")+'</div>';
        $('button[type="submit"]',form).closest('.actions').before(warning);
        $("#save-duplicate",warning).onclick=()=>{duplicateConfirmation=err.confirmation;form.requestSubmit();};
        $("#skip-duplicate",warning).onclick=()=>{dialog.close();toast("דילגנו — לא נוסף מתכון כפול");};
        warning.scrollIntoView({block:"center",behavior:"smooth"});$("#save-duplicate",warning).focus();return;
      }
      throw err;
    }
    dialog.close();
    if(guestMode) { renderGuest(true); return; }
    filter = "הכול";
    query = "";
    await refresh();
    toast("המתכון נשמר");
    const saved = book?.recipes.find(r=>r.id===result.id || r.id===recipe?.id);
    if (saved) showRecipe(saved);
  });
}
async function runImport(panel, operation, done) {
  const status = $(".notice",panel);
  const problem = $(".error",panel);
  const inputs = panel.querySelectorAll("button:not(#keep-original),input,textarea,select");
  for (const input of inputs) input.disabled = true;
  problem.hidden = true;
  status.hidden = false;
  const progress = text => { status.textContent = text; };
  progress("מעבד את המתכון…");
  try { await operation(progress); progress(done); }
  catch (err) { status.hidden = true; problem.textContent=err.message; problem.hidden=false; }
  finally { for (const input of inputs) input.disabled = false; }
}

$("#brand").onclick = () => { if (book) main.scrollIntoView({behavior:"smooth"}); else openMyBooks(); };
$("#fresh").onclick = () => openBookForm();
window.addEventListener("popstate",() => {
  if(guestMode) return;
  bookId = new URL(location.href).searchParams.get("book") || "";
  book = null;
  filter = "הכול";
  query = "";
  refresh();
});
window.addEventListener("beforeinstallprompt",event => { event.preventDefault(); installPrompt=event; });
const appVersion="__APP_RELEASE__";
const updateCheckInterval=15*60*1000;
let lastUpdateCheck=0;
function offerUpdate(){
  if(document.querySelector("#app-update"))return;
  const button=document.createElement("button");button.id="app-update";button.type="button";button.className="btn primary app-update";
  button.textContent="גרסה חדשה מוכנה · לחצו לרענון";button.onclick=()=>location.reload();document.body.append(button);
}
async function checkAppVersion(){
  if(document.hidden || Date.now()-lastUpdateCheck<updateCheckInterval)return;
  lastUpdateCheck=Date.now();
  
}
if("serviceWorker" in navigator){
  navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(registration=>{
    const check=()=>registration.update().catch(()=>{});
    check();document.addEventListener("visibilitychange",()=>{if(!document.hidden)check();});
  }).catch(()=>{});
  navigator.serviceWorker.addEventListener("message",event=>{if(event.data?.type==="APP_UPDATE")checkAppVersion();});
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkAppVersion();});
setInterval(checkAppVersion,updateCheckInterval);

const recipeTimers=createRecipeTimers({modal,dialog,escape});
function renderGuest() {}
async function initialize() {

  if (bookId && /^[a-f0-9]{64}$/.test(setupKey || "")) {
    renderSetup();
    return;
  }
  if (!bookId && params.get("demo") !== "1") {
    const saved = savedBook();
    if (/^[a-f0-9]{24}$/.test(saved || "")) bookId=saved;
    else {
      try {
        recentBooks=(await api("/recent")).books;
        if (recentBooks.length === 1) bookId=recentBooks[0].id;
      } catch { /* Root remains available if discovery fails. */ }
    }
    if (bookId) history.replaceState({}, "", "?book="+bookId);
  }
  await refresh();
}
initialize();
