export class TimerBook {
  constructor(entries=[],clock=()=>Date.now()){this.clock=clock;this.entries=Array.isArray(entries)?entries.filter(t=>typeof t.id==='string'&&typeof t.title==='string'&&['running','paused','done'].includes(t.state)&&Number.isFinite(t.end)&&Number.isFinite(t.left)).slice(0,30):[];}
  add(title,recipe,seconds){if(!Number.isFinite(seconds)||seconds<1||seconds>86400)throw Error('יש לבחור זמן בין שנייה ל־24 שעות.');if(this.entries.length>=30)throw Error('אפשר להפעיל עד 30 טיימרים.');const t={id:crypto.randomUUID(),title:String(title).slice(0,100),recipe:String(recipe).slice(0,100),state:'running',end:this.clock()+seconds*1000,left:seconds*1000};this.entries.push(t);return t;}
  remaining(t){return Math.max(0,t.state==='running'?t.end-this.clock():t.left);}
  pause(id){const t=this.entries.find(t=>t.id===id);if(t?.state==='running'){t.left=this.remaining(t);t.state='paused';}}
  resume(id){const t=this.entries.find(t=>t.id===id);if(t?.state==='paused'){t.end=this.clock()+t.left;t.state='running';}}
  tick(){const due=this.entries.filter(t=>t.state==='running'&&t.end<=this.clock());for(const t of due){t.state='done';t.left=0;}return due;}
  remove(id){this.entries=this.entries.filter(t=>t.id!==id);}
}
