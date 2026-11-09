// mdpdf renderer (mock). OPT: {md,out,locator,series,label,ids,breaks?,variants:[{cueSide,accent,paper,font,size,numbers,maxPages}]}
const O=OPT;
const md=await readFile(O.md);
const wrap=await readFile(O.wrap||'03 Lesson tmux-101.dc.html');
const ACCS={prussian:['#255485','#1C4D7D','#D7E6FF','#002748'],vermilion:['#DB3C2F','#B72119','#FFDED9','#540001'],graphite:['#4A4D57','#4A4D57','#DCDCDC','#11131A']};
const PAIR={parchment:'vermilion',glacier:'prussian',platinum:'graphite'};
const K0='#11131A',K1='#2A2D36',K2='#4A4D57',K3='#686C76',K4='#8B8E97',P7='#E3E3E3',P11='#D9D9D9',P21='#C1C1C1',PAPER='#F4F4F4';
const SANS="'Google Sans Flex','Noto Sans Devanagari','Noto Sans Kannada',sans-serif",MONO="'Google Sans Code',monospace",SERIF="'Instrument Serif',serif";
const f1=n=>(+n).toFixed(1);
let ACC,ACT,CONT,ONC,ACCN,LEFT,BW,G,FONT,PAP,A5,NUM,TW;
const PAPERS={platinum:['#F4F4F4','#E3E3E3','#D9D9D9','#C1C1C1'],glacier:['#FAFBFC','#E9E9EA','#DFDFE0','#C6C6C7'],parchment:['#F5EEDD','#E4DDCE','#DAD4C5','#C2BCAF']},P10={platinum:'#DCDCDC',glacier:'#E1E2E3',parchment:'#DCD6C7'};
function post(h,scale){
 if(PAP!=='platinum'){if(ACCN==='graphite')h=h.split('#DCDCDC').join(P10[PAP]);PAPERS.platinum.forEach((c,i)=>{h=h.split(c).join(PAPERS[PAP][i])})}
 if(FONT==='atkinson'){h=h.split("'Google Sans Flex'").join("'Atkinson Hyperlegible Next'").split("'Google Sans Code'").join("'Atkinson Hyperlegible Mono'").replace(/font-family:'Instrument Serif',serif;font-style:italic;font-size:([\d.]+)pt/g,(m,x)=>`font-family:'Spectral',serif;font-style:italic;font-weight:300;font-size:${Math.round(x*0.86*2)/2}pt`)}
 if(A5&&scale){h=h.replace(/(font-size|line-height):([\d.]+)pt/g,(m,p,x)=>`${p}:${Math.round(x*0.9*4)/4}pt`).replace(/margin-top:([\d.]+)mm/g,(m,x)=>`margin-top:${Math.round(x*0.8*10)/10}mm`).replace(/margin:([\d.]+)mm 0 0/g,(m,x)=>`margin:${Math.round(x*0.8*10)/10}mm 0 0`)}
 return h}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\{/g,'&#123;').replace(/\}/g,'&#125;');
if(!window.katex){await new Promise(r=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js';sc.onload=r;sc.onerror=r;document.head.appendChild(sc);setTimeout(r,8000)})}
const tex=(t,disp)=>{try{const h=window.katex.renderToString(t,{output:'mathml',displayMode:!!disp,throwOnError:false});const m=h.match(/<math[\s\S]*<\/math>/);return (m?m[0]:esc(t)).replace(/<annotation[\s\S]*?<\/annotation>/g,'').replace(/<\/?semantics>/g,'').replace(/\{/g,'&#123;').replace(/\}/g,'&#125;')}catch(e){return esc(t)}};
function inl(s,bg=P7){const codes=[],maths=[];s=String(s).replace(/`([^`]+)`/g,(m,c)=>{codes.push(c);return '\u0000'+(codes.length-1)+'\u0000'}).replace(/\$([^$\s][^$]*?)\$/g,(m,t)=>{maths.push(t);return '\u0001'+(maths.length-1)+'\u0001'});
 s=esc(s).replace(/'/g,'’').replace(/"([^"]*)"/g,'“$1”');
 s=s.replace(/[\u0900-\u097F\u200C\u200D]+(?:[\s,.;:।?!()’“”\/-]+[\u0900-\u097F\u200C\u200D]+)*/g,m=>`<span style="font-size:1.1em">${m}</span>`);
 s=s.replace(/\*\*([^*]+)\*\*/g,'<strong style="font-weight:600">$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>')
  .replace(/==([^=]+)==/g,`<span style="background:${P11};padding:0 0.6mm">$1</span>`)
  .replace(/\[\^(\d+)\]/g,'<sup style="font-size:6.5pt;line-height:0;vertical-align:3pt">$1</sup>')
  .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(m,a,b)=>b||a);
 return s.replace(/\u0000(\d+)\u0000/g,(m,i)=>`<span style="font-family:${MONO};font-size:0.86em;${bg?'background:'+bg+';padding:0 0.7mm':''}">${esc(codes[i])}</span>`).replace(/\u0001(\d+)\u0001/g,(m,i)=>`<span style="font-size:1.05em">${tex(maths[i],false)}</span>`)}
// ---------- parse
const L=md.split('\n');let i=0;const fm={};
if(L[0]==='---'){i=1;while(L[i]!=='---'){const m=L[i].match(/^(\w+):\s*(.*)$/);if(m)fm[m[1]]=m[2];i++}i++}
const TYPE=fm.type||O.type||'lesson';
const B=[],fn={},cues={};let sec=-1;
const blockStart=l=>/^(#|- |> |\||\d+\. |```|:::|!\[|\[\^\d+\]:|\$\$)/.test(l);
const readQuote=()=>{const h=L[i].match(/^> \[!(\w+)\](-?)\s*(.*)/);i++;const body=[];while(i<L.length&&L[i].startsWith('>')){body.push(L[i].replace(/^>\s?/,''));i++}return {k:h[1].toLowerCase(),fold:h[2]==='-',title:h[3],x:body.join(' ')}};
while(i<L.length){const l=L[i];let m;
 if(!l.trim()){i++;continue}
 if(l.startsWith('# ')){B.push({t:'title',x:l.slice(2),s:sec});i++;continue}
 if(l.startsWith('## ')){sec++;B.push({t:'h2',x:l.slice(3),s:sec});i++;continue}
 if(l.startsWith('### ')){B.push({t:'h3',x:l.slice(4),s:sec});i++;continue}
 if(l.startsWith(':::margin')){i++;const c=[];while(i<L.length&&!L[i].startsWith(':::')){c.push(L[i]);i++}i++;(cues[sec]=cues[sec]||[]).push(c.join(' '));continue}
 if(l.startsWith('$$')){let t=l.trim().slice(2);if(t.endsWith('$$')){t=t.slice(0,-2);i++}else{i++;const c=[t];while(i<L.length&&!L[i].includes('$$')){c.push(L[i]);i++}c.push((L[i]||'').replace('$$',''));i++;t=c.join(' ')}B.push({t:'math',tex:t,s:sec});continue}
 if(l.startsWith('```')){const info=l.slice(3).trim();const lang=info.split(/\s/)[0]||'';const tm=info.match(/title="([^"]+)"/);i++;const c=[];while(i<L.length&&!L[i].startsWith('```')){c.push(L[i]);i++}i++;
  if(lang==='mermaid'){let title='',src=c;if(c[0]==='---'){let k=1;while(c[k]!=='---'){const mm=c[k].match(/^title:\s*(.*)$/);if(mm)title=mm[1];k++}src=c.slice(k+1)}B.push({t:'mermaid',src,title,s:sec})}
  else B.push({t:'code',lang,title:tm?tm[1]:'',lines:c,s:sec});continue}
 if((m=l.match(/^!\[((?:[^\]|`]|`[^`]*`)*)(?:\|(\d+))?\]\(([^)\s]+)\)/))){B.push({t:'img',alt:m[1],w:m[2]?+m[2]:0,src:m[3],s:sec});i++;continue}
 if((m=l.match(/^\[\^(\d+)\]:\s*(.*)$/))){fn[m[1]]=m[2];i++;continue}
 if(/^- \[[ x]\] /.test(l)){const it=[];while(i<L.length&&/^- \[[ x]\] /.test(L[i])){it.push({done:L[i][3]==='x',x:L[i].slice(6)});i++}B.push({t:'tasks',it,s:sec});continue}
 if(l.startsWith('- ')){const it=[];while(i<L.length&&L[i].startsWith('- ')){it.push(L[i].slice(2));i++}B.push({t:'ul',it,s:sec});continue}
 if(/^\d+\. /.test(l)){const m1=l.match(/^(\d+)\. (.*)/);let j=i+1;while(j<L.length&&!L[j].trim())j++;
  if(L[j]&&/^> \[!\w+\]-/.test(L[j])){i=j;const q=readQuote();B.push({t:'qa',n:m1[1],q:m1[2],title:q.title||'Answer',a:q.x,s:sec});continue}
  const it=[];while(i<L.length&&/^\d+\. /.test(L[i])){const mm=L[i].match(/^(\d+)\. (.*)/);it.push({n:mm[1],x:mm[2]});i++}B.push({t:'ol',it,s:sec});continue}
 if(l.startsWith('> [!')){const q=readQuote();B.push(q.k==='summary'?{t:'summary',x:q.x,s:sec}:{t:'callout',...q,s:sec});continue}
 if(l.startsWith('|')){const rows=[];while(i<L.length&&L[i].startsWith('|')){rows.push(L[i]);i++}const cells=r=>r.trim().slice(1,-1).split(' | ').map(c=>c.trim());B.push({t:'table',head:cells(rows[0]),rows:rows.slice(2).map(cells),s:sec});continue}
 const para=[];while(i<L.length&&L[i].trim()&&!blockStart(L[i])){para.push(L[i]);i++}B.push({t:'p',x:para.join(' '),s:sec})}
const LANG=fm.lang||'en',INDIC=LANG==='hi'||LANG==='kn';
const LBL={hi:{warning:'चेतावनी',note:'नोट',tip:'सुझाव',summary:'सारांश',answer:'उत्तर',question:'प्रश्न'},kn:{warning:'ಎಚ್ಚರಿಕೆ',note:'ಸೂಚನೆ',tip:'ಸಲಹೆ',summary:'ಸಾರಾಂಶ',answer:'ಉತ್ತರ',question:'ಪ್ರಶ್ನೆ'}};
const lbl=k=>INDIC&&LBL[LANG][k.toLowerCase()]?LBL[LANG][k.toLowerCase()]:k.toUpperCase();
const LX=[['line-height:15pt','line-height:18pt'],['line-height:14pt','line-height:17pt'],['line-height:14.5pt','line-height:17.5pt'],['line-height:17pt','line-height:21pt'],['line-height:21pt','line-height:25pt'],['line-height:30pt','line-height:36pt'],['line-height:13pt','line-height:16pt'],['font-size:8.5pt;line-height:12pt','font-size:8.5pt;line-height:14.5pt'],['font-size:7pt;line-height:9pt;font-weight:500;letter-spacing:0.08em','font-size:8pt;line-height:11pt;font-weight:500;letter-spacing:0'],['<em>','<em style="font-style:normal;font-weight:500">']];
const lx=h=>INDIC?LX.reduce((a,[x,y])=>a.split(x).join(y),h):h;
const secs=B.filter(b=>b.t==='h2');let fig=0,eqn=0;B.forEach((b,j)=>{if(j)b.after=B[j-1].t;if(b.t==='img'||b.t==='mermaid')b.fig=++fig;if(b.t==='math')b.eq=++eqn});
function setV(v){PAP=v.paper||'parchment';ACCN=v.accent||PAIR[PAP];[ACC,ACT,CONT,ONC]=ACCS[ACCN];LEFT=(v.cueSide||'left')==='left';FONT=v.font||'google';A5=v.size==='A5';NUM=!!v.numbers;
 TW=A5?117:166;const gut=A5?4.5:6,cw=A5?28.2:40;BW=TYPE==='default'?TW:TW-gut-cw;
 G=LEFT?`display:grid;grid-template-columns:${cw}mm minmax(0,1fr);column-gap:${gut}mm`:`display:grid;grid-template-columns:minmax(0,1fr) ${cw}mm;column-gap:${gut}mm`}
// ---------- figures
const LOOK=k=>['tip','hint','important','success','check','done','question','help','faq'].includes(k)?'acc':['warning','caution','attention','failure','fail','missing','bug'].includes(k)?'warn':['danger','error'].includes(k)?'inv':'neu';
const cap=(n,t)=>`<figcaption style="margin-top:2.5mm;display:flex;align-items:baseline"><span style="flex:none;width:12mm;font-family:${SERIF};font-style:italic;font-size:11pt;line-height:12pt;color:${ACT}">Fig. ${n}</span><span style="font-size:8.5pt;line-height:12pt;color:${K3};text-wrap:pretty">${inl(t,null)}</span></figcaption>`;
const arrow=(x,y,dir)=>`<div style="position:absolute;left:${f1(dir>0?x-1.8:x)}mm;top:${f1(y-0.8)}mm;width:0;height:0;border-${dir>0?'left':'right'}:1.8mm solid ${K3};border-top:0.9mm solid transparent;border-bottom:0.9mm solid transparent"></div>`;
const hl=(x,y,w,c=K3,st='solid')=>`<div style="position:absolute;left:${f1(x)}mm;top:${f1(y)}mm;width:${f1(w)}mm;border-top:0.75pt ${st} ${c}"></div>`;
const vl=(x,y,h,c=K3)=>`<div style="position:absolute;left:${f1(x)}mm;top:${f1(y)}mm;height:${f1(h)}mm;border-left:0.75pt solid ${c}"></div>`;
function seq(b){const P=[],lab={},ev=[];
 b.src.forEach(l=>{l=l.trim();let m;
  if((m=l.match(/^participant (\w+)(?: as (.+))?$/))){P.push(m[1]);lab[m[1]]=m[2]||m[1]}
  else if((m=l.match(/^(\w+)(-->>|->>)(\w+):\s*(.*)$/))){[m[1],m[3]].forEach(p=>{if(!P.includes(p)){P.push(p);lab[p]=p}});ev.push({t:'m',a:m[1],z:m[3],d:m[2]==='-->>',x:m[4]})}
  else if((m=l.match(/^Note over (\w+):\s*(.*)$/)))ev.push({t:'n',a:m[1],x:m[2]})});
 const n=P.length,cw=BW/n,cx=k=>cw*(k+0.5),bw=Math.min(32,cw-4),H=8+4+ev.length*9;
 let h=P.map((p,k)=>`<div style="position:absolute;left:${f1(cx(k)-bw/2)}mm;top:0;width:${f1(bw)}mm;height:8mm;box-sizing:border-box;background:${P7};border:0.75pt solid ${K4};display:flex;align-items:center;justify-content:center;font-size:8.5pt">${inl(lab[p])}</div><div style="position:absolute;left:${f1(cx(k))}mm;top:8mm;height:${H-8}mm;border-left:0.5pt dashed ${K4}"></div>`).join('');
 ev.forEach((e,j)=>{const y=8+4+j*9+4.5;
  if(e.t==='n'){const w=Math.min(cw-4,36),x=cx(P.indexOf(e.a));h+=`<div style="position:absolute;left:${f1(x-w/2)}mm;top:${f1(y-3.8)}mm;width:${f1(w)}mm;height:6.5mm;background:${CONT};color:${ONC};display:flex;align-items:center;justify-content:center">${inl(e.x,null)}</div>`;return}
  const x1=cx(P.indexOf(e.a)),x2=cx(P.indexOf(e.z)),lo=Math.min(x1,x2),w=Math.abs(x2-x1),dir=x2>x1?1:-1;
  h+=`<div style="position:absolute;left:${f1(lo)}mm;top:${f1(y-4)}mm;width:${f1(w)}mm;text-align:center;color:${K1}">${inl(e.x,null)}</div>`+hl(dir>0?lo:lo+1.8,y,w-1.8,K3,e.d?'dashed':'solid')+arrow(x2,y,dir)});
 return `<div style="position:relative;height:${H}mm;font-size:7.5pt;line-height:9pt">${h}</div>`}
function flow(b){const N={},E=[],order=[];const nodeRe=/^(\w+)(?:\[([^\]]*)\]|\(([^)]*)\)|\{([^}]*)\})?(?::::(\w+))?/;
 b.src.forEach(l=>{l=l.trim();if(!l||/^(flowchart|graph)\b/.test(l))return;let rest=l,prev=null,lab=null;
  while(rest){const m=rest.match(nodeRe);if(!m)break;const id=m[1],nl=m[2]??m[3]??m[4];if(!N[id]){N[id]={label:nl??id,acc:false};order.push(id)}else if(nl!=null)N[id].label=nl;if(m[5]==='accent')N[id].acc=true;
   if(prev)E.push({a:prev,z:id,x:lab});rest=rest.slice(m[0].length);const em=rest.match(/^\s*(-->|-\.->|==>)(?:\|([^|]*)\|)?\s*/);if(!em)break;prev=id;lab=em[2]||null;rest=rest.slice(em[0].length)}});
 const rank={};order.forEach(id=>rank[id]=0);order.forEach(()=>E.forEach(e=>{if(rank[e.z]<rank[e.a]+1)rank[e.z]=rank[e.a]+1}));
 const R=Math.max(...order.map(id=>rank[id]))+1,cols=[...Array(R)].map(()=>[]);order.forEach(id=>cols[rank[id]].push(id));
 const rows=Math.max(...cols.map(c=>c.length)),gap=R>4?5.5:9,nw=Math.min(30,(BW-(R-1)*gap)/R),lines=Math.max(...order.map(id=>N[id].label.split(/<br\s*\/?>/).length)),nh=Math.max(9.5,lines*3.6+3),rh=nh+3.5,H=rows*rh,x0=(BW-(R*nw+(R-1)*gap))/2,pos={};
 cols.forEach((c,ci)=>{const off=(rows-c.length)*rh/2;c.forEach((id,ri)=>{pos[id]={x:x0+ci*(nw+gap),y:off+ri*rh+(rh-nh)/2}})});
 let h='';E.forEach(e=>{const A=pos[e.a],Z=pos[e.z],y1=A.y+nh/2,y2=Z.y+nh/2,xs=A.x+nw,xe=Z.x;
  if(Math.abs(y1-y2)<0.1)h+=hl(xs,y1,xe-xs-1.8);else{const xm=xs+(xe-xs)/2;h+=hl(xs,y1,xm-xs)+vl(xm,Math.min(y1,y2),Math.abs(y2-y1))+hl(xm,y2,xe-xm-1.8)}
  h+=arrow(xe,y2,1);if(e.x)h+=`<div style="position:absolute;left:${f1(xs)}mm;width:${f1(xe-xs)}mm;top:${f1(y2-3.6)}mm;text-align:center;font-family:${MONO};font-size:6.5pt;line-height:8pt;color:${K3}">${inl(e.x,null)}</div>`});
 order.forEach(id=>{const p=pos[id],n=N[id];h+=`<div style="position:absolute;left:${f1(p.x)}mm;top:${f1(p.y)}mm;width:${f1(nw)}mm;height:${nh}mm;box-sizing:border-box;background:${P7};border:0.75pt solid ${n.acc?ACC:K4};display:flex;align-items:center;justify-content:center;text-align:center;font-size:7.5pt;line-height:9.5pt;padding:0 0.8mm">${n.label.split(/<br\s*\/?>/).map(t=>inl(t,null)).join('<br>')}</div>`});
 return `<div style="position:relative;height:${f1(H)}mm">${h}</div>`}
const chord=(name,fr,fg,bar)=>{const sx=3.6,fy=5,top=6;let h=`<div style="position:relative;width:${f1(sx*5+6)}mm;height:${top+3+fy*4+1}mm">`;
 h+=`<div style="position:absolute;left:0;right:0;top:0;text-align:center;font-size:9pt;line-height:4mm;font-weight:500">${name}</div>`;
 for(let k=0;k<6;k++)h+=`<div style="position:absolute;left:${f1(3+k*sx)}mm;top:${top+3}mm;height:${fy*4}mm;border-left:0.5pt solid ${K3}"></div>`;
 for(let f=0;f<=4;f++)h+=`<div style="position:absolute;left:3mm;width:${f1(sx*5)}mm;top:${top+3+f*fy}mm;border-top:${f?'0.5pt':'2pt'} solid ${f?K3:K0}"></div>`;
 fr.forEach((v,k)=>{const x=3+k*sx;if(v<0)h+=`<div style="position:absolute;left:${f1(x-1.5)}mm;top:${top-0.8}mm;width:3mm;text-align:center;font-size:7pt;line-height:3mm;color:${K3}">×</div>`;else if(v===0)h+=`<div style="position:absolute;left:${f1(x-1)}mm;top:${top}mm;width:2mm;height:2mm;box-sizing:border-box;border-radius:50%;border:0.6pt solid ${K3}"></div>`;else if(!(bar&&v===bar.f&&k>=bar.a&&fg[k]===1))h+=`<div style="position:absolute;left:${f1(x-1.6)}mm;top:${f1(top+3+(v-0.5)*fy-1.6)}mm;width:3.2mm;height:3.2mm;border-radius:50%;background:${K0};color:${PAPER};font-size:5.5pt;line-height:3.2mm;text-align:center;font-weight:500">${fg[k]}</div>`});
 if(bar)h+=`<div style="position:absolute;left:${f1(3+bar.a*sx-1.6)}mm;width:${f1((5-bar.a)*sx+3.2)}mm;top:${f1(top+3+(bar.f-0.5)*fy-1.4)}mm;height:2.8mm;border-radius:2pt;background:${K0};color:${PAPER};font-size:5.5pt;line-height:2.8mm;padding-left:0.9mm;box-sizing:border-box;font-weight:500">1</div>`;
 return h+'</div>'};
const IMG={
 'partition-skew.png':()=>{const H=[3,4,2.5,3.5,5,3,2.5,4.5,3,2,4,5.5,3,3.5,3,4.5,2.5,4,3.5,3,5,3,100,4,3,3.5,4.5,2.5,3,4,3,5.5,3.5,3,2.5,4.5,4,3,3.5,3,5,3,4,2.5,3.5,4.5,3,2.5,4,3];const M7=`font-family:${MONO};font-size:6.5pt;line-height:8pt;color:${K3}`;return `<div style="width:${BW}mm"><div style="position:relative;height:44mm;padding:5mm 0 0 10mm;box-sizing:border-box;display:flex;align-items:flex-end;gap:0.75mm;border-bottom:0.5pt solid ${K3}"><div style="position:absolute;left:0;top:4mm;${M7}">9.1 M</div><div style="position:absolute;left:0;bottom:0.5mm;${M7}">0</div><div style="position:absolute;left:${f1(10+(BW-10)*22.5/50+3)}mm;top:0;${M7};color:${ACT}">partition 117 · 38% of rows</div>${H.map(h=>`<div style="flex:1;height:${h}%;background:${h>50?ACC:K4}"></div>`).join('')}</div><div style="display:flex;justify-content:space-between;padding-left:10mm;margin-top:1mm;${M7}"><span>0</span><span>shuffle partition</span><span>199</span></div></div>`},
 'chords-em-am-bm.png':()=>`<div style="display:flex;gap:10mm">${chord('Em',[0,2,2,0,0,0],[0,2,3,0,0,0])}${chord('Am',[-1,0,2,2,1,0],[0,0,2,3,1,0])}${chord('Bm',[-1,2,4,4,3,2],[0,1,3,4,2,1],{f:2,a:1})}</div>`,
 'circle-of-fifths.png':()=>{const R=33,maj=['C','G','D','A','E','B','F♯','D♭','A♭','E♭','B♭','F'],mi=['Am','Em','Bm','F♯m','C♯m','G♯m','E♭m','B♭m','Fm','Cm','Gm','Dm'];const acc_=t=>t.replace(/([♯♭])/g,'<span style="margin-left:-0.12em;margin-right:-0.06em">$1</span>');
  let h=`<div style="position:relative;width:${2*R}mm;height:${2*R}mm"><div style="position:absolute;inset:0;border-radius:50%;border:0.75pt solid ${K4};background:conic-gradient(from -15deg,${CONT} 0 90deg,transparent 0)"></div><div style="position:absolute;inset:${R-23}mm;border-radius:50%;border:0.5pt solid ${P21}"></div><div style="position:absolute;inset:${R-12}mm;border-radius:50%;border:0.5pt solid ${P21};background:${PAPER}"></div>`;
  maj.forEach((k,j)=>{const a=j*Math.PI/6,on=j<3;h+=`<div style="position:absolute;left:${f1(R+28*Math.sin(a)-5)}mm;top:${f1(R-28*Math.cos(a)-2.5)}mm;width:10mm;text-align:center;font-size:9.5pt;line-height:5mm;font-weight:${on?600:500};color:${on?ONC:K0}">${acc_(k)}</div>`});
  mi.forEach((k,j)=>{const a=j*Math.PI/6,on=j<3;h+=`<div style="position:absolute;left:${f1(R+17.5*Math.sin(a)-5)}mm;top:${f1(R-17.5*Math.cos(a)-2)}mm;width:10mm;text-align:center;font-size:7pt;line-height:4mm;font-weight:${on?600:400};color:${on?ONC:K2}">${acc_(k)}</div>`});
  return h+'</div>'},
 'zipf.png':()=>{const W=82,H=44;let h=`<div style="display:flex;gap:2mm;font-family:${MONO};font-size:6pt;line-height:8pt;color:${K3}"><div style="display:flex;flex-direction:column;justify-content:space-between;height:${H}mm;text-align:right"><span>10⁷</span><span>10⁰</span></div><div><div style="position:relative;width:${W}mm;height:${H}mm;border-left:0.75pt solid ${K3};border-bottom:0.75pt solid ${K3}">`;
  const L=Math.hypot(W,H*6/7),ang=Math.atan2(H*6/7,W)*180/Math.PI;h+=`<div style="position:absolute;left:0;top:0;width:${f1(L)}mm;border-top:0.75pt dashed ${K4};transform-origin:0 0;transform:rotate(${f1(ang)}deg)"></div>`;
  for(let q=0;q<=24;q++){const lr=q*0.25,v=7-lr+0.12*Math.sin(q*1.7)-(lr>4?0.05*(lr-4)**2:0);h+=`<div style="position:absolute;left:${f1(lr/6*W-0.6)}mm;top:${f1((7-v)/7*H-0.6)}mm;width:1.2mm;height:1.2mm;border-radius:50%;background:${lr<=1?ACC:K2}"></div>`}
  return h+`</div><div style="display:flex;justify-content:space-between;width:${W}mm;margin-top:0.8mm"><span>rank 1</span><span>10⁶</span></div></div></div>`}
};
// ---------- blocks
const sp=t=>esc(t).replace(/ {2,}/g,m=>'&#160;'.repeat(m.length));
function codeLines(lines){const MAXC=Math.floor((BW-9-(step?6:0))/(A5?1.62:1.85));return lines.map(l=>{if(!l.trim())return '<div style="height:12.5pt"></div>';const ind=l.length-l.trimStart().length;let t=l.trimStart(),out='';let first=true;while(t.length){const room=MAXC-ind-(first?0:2);let cut=t.length;if(t.length>room){cut=Math.max(t.lastIndexOf(' ',room),t.lastIndexOf(',',room-1)+1);if(cut<=0)cut=room}const part=t.slice(0,cut);t=t.slice(cut).trimStart();out+=first?`<div style="padding-left:${ind}ch">${sp(part)}</div>`:`<div style="display:flex;padding-left:${ind}ch"><span style="flex:none;width:2ch;color:${K4}">↪</span><span>${sp(part)}</span></div>`;first=false}return out}).join('')}
let step=false;
function blk(b,first){const mt=v=>first?'0':v;const ind=step&&b.t!=='h3'?'margin-left:6mm;':'';
 switch(b.t){
 case 'h3':{const m=b.x.match(/^(\d+)\. (.*)/);step=!!m;return `<h3 style="margin:${mt('6mm')} 0 0;font-size:11pt;line-height:15pt;font-weight:500;display:flex;align-items:baseline">${m?`<span style="flex:none;width:6mm;font-family:${SERIF};font-style:italic;font-size:13pt;font-weight:400;color:${ACT}">${m[1]}</span><span>${inl(m[2])}</span>`:inl(b.x)}</h3>`}
 case 'p':return `<p style="margin:${mt(b.after==='h3'?'1.5mm':'3mm')} 0 0;${ind}text-wrap:pretty">${inl(b.x)}</p>`;
 case 'ul':return `<div style="margin-top:${mt(b.after==='h3'?'1.5mm':'2mm')};${ind}display:flex;flex-direction:column;gap:1.2mm">`+b.it.map(x=>`<div style="display:flex"><span style="flex:none;width:5mm;color:${K3}">–</span><span style="text-wrap:pretty">${inl(x)}</span></div>`).join('')+'</div>';
 case 'ol':return `<div style="margin-top:${mt(b.after==='h3'?'1.5mm':'2mm')};display:flex;flex-direction:column;gap:1.2mm">`+b.it.map(x=>`<div style="display:flex;align-items:baseline"><span style="flex:none;width:6mm;font-family:${SERIF};font-style:italic;font-size:12pt;color:${ACT}">${x.n}</span><span style="text-wrap:pretty">${inl(x.x)}</span></div>`).join('')+'</div>';
 case 'tasks':return `<div style="margin-top:${mt(b.after==='h3'?'1.5mm':'2mm')};display:flex;flex-direction:column;gap:1.4mm">`+b.it.map(x=>x.done?`<div style="display:flex;align-items:flex-start"><span style="flex:none;position:relative;width:2.9mm;height:2.9mm;margin:1.3mm 2.6mm 0 0;background:${K0}"><span style="position:absolute;left:0.95mm;top:0.35mm;width:0.75mm;height:1.5mm;border-right:1pt solid ${PAPER};border-bottom:1pt solid ${PAPER};transform:rotate(45deg)"></span></span><span style="color:${K3}">${inl(x.x)}</span></div>`:`<div style="display:flex;align-items:flex-start"><span style="flex:none;box-sizing:border-box;width:2.9mm;height:2.9mm;margin:1.3mm 2.6mm 0 0;border:0.75pt solid ${K0}"></span><span>${inl(x.x)}</span></div>`).join('')+'</div>';
 case 'callout':{const lk=LOOK(b.k);const bg=lk==='warn'?P11:lk==='inv'?K0:P7,rule=lk==='acc'?ACC:lk==='warn'||lk==='inv'?K0:K3,lab=lk==='acc'?ACT:lk==='warn'?K1:lk==='inv'?P21:K2,ib=lk==='neu'||lk==='acc'?P11:lk==='inv'?K1:null;
  const box=`margin-top:${mt('4.5mm')};${ind}background:${bg};${lk==='inv'?`color:${PAPER};`:''}border-left:1.5pt solid ${rule};`;const L7=`font-size:7pt;line-height:9pt;font-weight:500;letter-spacing:0.08em;color:${lab}`;
  if(b.fold)return `<div style="${box}padding:3mm 4.5mm 3mm 4.2mm;display:flex;align-items:baseline;gap:3mm"><div style="${L7}">${lbl(b.k)}</div><div style="font-size:10pt;line-height:14pt;font-weight:500">${inl(b.title||b.k,ib)}</div></div>`;
  return `<div style="${box}padding:3.2mm 4.5mm 3.5mm 4.2mm"><div style="${L7}">${lbl(b.k)}</div>${b.title?`<div style="margin-top:1.5mm;font-size:10pt;line-height:14pt;font-weight:500">${inl(b.title,ib)}</div>`:''}<div style="margin-top:${b.title?'0.5mm':'1.5mm'};font-size:10pt;line-height:14pt;text-wrap:pretty">${inl(b.x,ib)}</div></div>`}
 case 'code':{const strip=(b.title||b.lang)?`<div style="display:flex;justify-content:space-between;align-items:baseline;background:${P11};padding:1.5mm 4.5mm"><span style="font-family:${MONO};font-size:7.5pt;line-height:10pt;color:${K1}">${esc(b.title)}</span><span style="font-size:6.5pt;line-height:10pt;font-weight:500;letter-spacing:0.08em;color:${K3}">${esc(b.lang.toUpperCase())}</span></div>`:'';
  return `<div style="margin-top:${mt(b.after==='h3'?'2mm':'4.5mm')};${ind}">${strip}<div style="background:${P7};padding:3.2mm 4.5mm;font-family:${MONO};font-size:8.5pt;line-height:12.5pt">${codeLines(b.lines)}</div></div>`}
 case 'table':{const prose=b.rows.some(r=>r.some(c=>c.length>40));const data=c=>/^[\d\s:·.,%×x+-]+$/.test(c.replace(/`/g,''));
  const th=(x,j,a)=>`<th style="text-align:left;padding:0 ${j<a.length-1?'3.5mm':'0'} 1.6mm 0;border-bottom:0.75pt solid ${K0};font-size:7pt;line-height:9pt;font-weight:500;letter-spacing:0.08em;color:${K2};white-space:nowrap">${inl(x.toUpperCase(),null)}</th>`;
  const td=(x,j,a)=>`<td style="padding:1.6mm ${j<a.length-1?'3.5mm':'0'} 1.6mm 0;border-bottom:0.5pt solid ${P21};vertical-align:top;${j>0&&data(x)?`font-family:${MONO};font-size:8.5pt`:'font-size:9.5pt'};line-height:13pt;text-wrap:pretty">${inl(x)}</td>`;
  return `<table style="margin-top:${mt('4.5mm')};${ind}width:100%;border-collapse:collapse">${prose?'<colgroup><col style="width:27mm"><col><col style="width:37mm"></colgroup>':''}<thead><tr>${b.head.map(th).join('')}</tr></thead><tbody>${b.rows.map(r=>'<tr>'+r.map(td).join('')+'</tr>').join('')}</tbody></table>`}
 case 'math':return `<div style="margin-top:${mt('4.5mm')};${ind}display:grid;grid-template-columns:1fr auto 1fr;align-items:center"><div></div><div style="font-size:12pt;line-height:normal">${tex(b.tex,true)}</div><div style="justify-self:end;font-family:${SERIF};font-style:italic;font-size:11pt;color:${ACT}">(${b.eq})</div></div>`;
 case 'img':{const fn_=IMG[b.src],w=Math.min(b.w?b.w*25.4/96:BW,BW-(step?6:0));return `<figure style="margin:${mt('5mm')} 0 0;${ind}">${fn_?fn_():`<div style="width:${f1(w)}mm;height:${f1(w*0.42)}mm;background:${P11};display:flex;align-items:center;justify-content:center;font-family:${MONO};font-size:7pt;color:${K3}">${esc(b.src)} · ${b.w?b.w+' px → ':''}${Math.round(w)} mm</div>`}${cap(b.fig,b.alt)}</figure>`}
 case 'mermaid':{const src=b.src.join('\n');return `<figure style="margin:${mt('5mm')} 0 0;${ind}">${/^\s*sequenceDiagram/.test(src)?seq(b):/^\s*(flowchart|graph)/.test(src)?flow(b):`<div style="height:30mm;background:${P11}"></div>`}${cap(b.fig,b.title)}</figure>`}
 }return ''}
const cueCol=(s,top)=>{const cs=cues[s]||[];return `<div style="display:flex;flex-direction:column;${LEFT?'text-align:right;align-items:flex-end;':''}">${NUM?`<div style="font-family:${SERIF};font-style:italic;font-size:32pt;line-height:26pt;color:${ACC};margin-bottom:2.5mm">${s+1}</div>`:''}<h2 style="margin:0;font-size:13pt;line-height:17pt;font-weight:500;text-wrap:balance">${inl(secs[s].x)}</h2>${cs.length?`<div style="margin-top:3mm;display:flex;flex-direction:column;gap:2.5mm;font-size:8.5pt;line-height:12pt;color:${K3};text-wrap:pretty">${cs.map(c=>{const m=c.match(/^\*\*([^*]+)\*\*\s*(.*)$/);return m?`<div><div style="font-weight:500;color:${K1}">${inl(m[1],null)}</div>${inl(m[2],null)}</div>`:`<div>${inl(c,null)}</div>`}).join('')}</div>`:''}</div>`};
const h3Cue=(b,st)=>{const m=b.x.match(/^(\d+)\. (.*)/);return `<div style="${st?'margin-top:6mm;':''}display:flex;${LEFT?'justify-content:flex-end;text-align:right;':''}align-items:baseline;gap:2mm;font-size:11pt;line-height:15pt;font-weight:500">${(()=>{const n=m?`<span style="flex:none;font-family:${SERIF};font-style:italic;font-size:13pt;font-weight:400;color:${ACT}">${m[1]}</span>`:'',t=`<span style="text-wrap:balance">${inl(m?m[2]:b.x)}</span>`;return m?`<span style="text-wrap:balance"><span style="font-family:${SERIF};font-style:italic;font-size:13pt;font-weight:400;color:${ACT};margin-right:1.6mm">${m[1]}</span>${inl(m[2])}</span>`:t})()}</div>`};
const runHead=s=>`<div style="font-size:8.5pt;line-height:15pt;color:${K3};${LEFT?'text-align:right':''}">${inl(secs[s].x,null)}</div>`;
const row=(bH,cH,mt,al='start')=>`<div style="margin-top:${mt};${G};align-items:${al}">${LEFT?cH+bH:bH+cH}</div>`;
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const dateTxt=fm.date?(d=>`${+d[2]} ${MON[d[1]-1]} ${d[0]}`)(fm.date.split('-')):'';
const titleFull=t=>`<h1 style="margin:0;font-size:24pt;line-height:30pt;font-weight:400;letter-spacing:-0.01em;text-wrap:balance">${inl(t)}</h1>${fm.subtitle?`<div style="margin-top:1mm;font-family:${SERIF};font-style:italic;font-size:15pt;line-height:19pt;color:${K2}">${inl(fm.subtitle)}</div>`:''}${dateTxt?`<div style="margin-top:2mm;font-size:8.5pt;line-height:12pt;color:${K3}">${dateTxt}</div>`:''}`;
const titleSide=t=>`<div style="margin-bottom:10mm"><h1 style="margin:0;font-size:20pt;line-height:25pt;font-weight:400;letter-spacing:-0.01em;text-wrap:balance">${inl(t)}</h1>${fm.subtitle?`<div style="margin-top:2mm;font-family:${SERIF};font-style:italic;font-size:13pt;line-height:16pt;color:${K2};text-wrap:balance">${inl(fm.subtitle)}</div>`:''}${dateTxt?`<div style="margin-top:2mm;font-size:8.5pt;line-height:12pt;color:${K3}">${dateTxt}</div>`:''}</div>`;
function notes(pb,extra,ml){const raw=JSON.stringify(pb)+extra;const ids=[...new Set([...raw.matchAll(/\[\^(\d+)\]/g)].map(m=>m[1]))].filter(id=>fn[id]);
 return ids.length?`<div style="margin-top:auto;padding-top:5mm;${ml?`margin-left:${f1(TW-BW)}mm;`:''}max-width:${BW}mm"><div style="width:30mm;border-top:0.5pt solid ${P21}"></div>${ids.map((id,j)=>`<div style="margin-top:${j?'0.8mm':'2mm'};display:flex;font-size:8pt;line-height:11.5pt;color:${K2}"><span style="flex:none;width:3.5mm">${id}</span><span style="text-wrap:pretty">${inl(fn[id],null)}</span></div>`).join('')}</div>`:''}
function pageBody(pb){let out='';
 if(TYPE==='default'){step=false;pb.forEach(b=>{const first=out==='';
  if(b.t==='title')out+=titleFull(b.x);
  else if(b.t==='h2'){step=false;out+=`<h2 style="margin:${first?'0':'9mm'} 0 0;font-size:16pt;line-height:21pt;font-weight:400;display:flex;align-items:baseline;gap:3mm">${NUM?`<span style="font-family:${SERIF};font-style:italic;font-size:18pt;color:${ACC}">${b.s+1}</span>`:''}<span>${inl(b.x)}</span></h2>`}
  else if(b.t==='summary')out+=blk({t:'callout',k:'summary',x:b.x,title:''},first);
  else if(b.t==='qa')out+=blk({t:'ol',it:[{n:b.n,x:b.q}]},first)+blk({t:'callout',k:'check',fold:true,title:b.title},false);
  else out+=blk(b,first||b.after==='h2'&&false)});
  return post(lx(out+notes(pb,'',false)),true)}
 let k=0,pend='';
 if(pb[0].t==='title'){k=1;out+=titleFull(pb[0].x)}
 const startsHere=[];
 while(k<pb.length){const s=pb[k].s,run=[];while(k<pb.length&&pb[k].s===s){run.push(pb[k]);k++}
  const isStart=run[0].t==='h2',fresh=out==='';if(isStart)startsHere.push(s);
  if(isStart)out+=`<div style="margin-top:${fresh?'0':'9mm'};border-top:0.5pt solid ${P21}"></div>`;
  let buf=[],done=!isStart,rows=0,h3=null;const cont=!isStart;step=false;
  const mt0=()=>rows>0?(h3?'6mm':'4.5mm'):isStart?'3.5mm':(fresh?'0':'3mm');
  const flush=()=>{if(!buf.length&&done&&!h3)return;let c='<div></div>';if(!done)c=h3?`<div style="display:flex;flex-direction:column">${cueCol(s)}${h3Cue(h3,true)}</div>`:cueCol(s);else if(h3)c=h3Cue(h3);else if(cont&&rows===0)c=runHead(s);out+=row(`<div style="display:flex;flex-direction:column">${buf.map((b,j)=>blk(b,j===0)).join('')}</div>`,c,mt0());done=true;buf=[];h3=null;rows++};
  for(const b of run){if(b.t==='h2')continue;
   if(b.t==='h3'){if(buf.length||done)flush();h3=b;continue}
   if(b.t==='qa'){flush();out+=row(`<div style="display:flex;align-items:baseline"><span style="flex:none;width:6mm;font-family:${SERIF};font-style:italic;font-size:12pt;color:${ACT}">${b.n}</span><span style="text-wrap:pretty">${inl(b.q)}</span></div>`,`<div style="font-size:8.5pt;line-height:12pt;color:${K2};text-wrap:pretty;${LEFT?'text-align:right':''}"><div style="font-size:7pt;line-height:9pt;font-weight:500;letter-spacing:0.08em;color:${ACT}">${esc(lbl(b.title))}</div><div style="margin-top:1mm">${inl(b.a,null)}</div></div>`,mt0(),'baseline');rows++}
   else if(b.t==='summary'){flush();const lab=`<div style="font-size:7pt;line-height:9pt;font-weight:500;letter-spacing:0.08em;color:${ACT};${LEFT?'text-align:right':''}">${lbl('summary')}</div>`,tx=`<div style="font-size:10pt;line-height:14.5pt;text-wrap:pretty">${inl(b.x,null)}</div>`;out+=`<div style="margin:9mm -4.5mm 0;border-top:0.75pt solid ${ACC};background:${CONT};color:${ONC};padding:4mm 4.5mm 4.5mm;${G};align-items:baseline">${LEFT?lab+tx:tx+lab}</div>`;rows++}
   else buf.push(b)}
  flush()}
 return post(lx(out+notes(pb,startsHere.map(s=>(cues[s]||[]).join(' ')).join(' '),LEFT)),true)}
// ---------- measure + paginate
const FONTS='family=Google+Sans+Flex:opsz,slnt,wght@6..144,-10..0,300..700&family=Google+Sans+Code:ital,wght@0,400;0,500;1,400&family=Instrument+Serif:ital@1&family=Noto+Sans+Devanagari:wght@400;500;600&family=Noto+Sans+Kannada:wght@400;500;600&family=Atkinson+Hyperlegible+Next:ital,wght@0,400..600;1,400&family=Atkinson+Hyperlegible+Mono:wght@400;500&family=Spectral:ital,wght@1,300&display=swap';
if(!document.getElementById('gf')){const l=document.createElement('link');l.id='gf';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?'+FONTS;document.head.appendChild(l);await new Promise(r=>{l.onload=r;l.onerror=r;setTimeout(r,5000)})}
await Promise.all(['400 10pt "Google Sans Flex"','500 10pt "Google Sans Flex"','600 10pt "Google Sans Flex"','italic 400 10pt "Google Sans Flex"','400 10pt "Google Sans Code"','italic 10pt "Instrument Serif"','400 10pt "Noto Sans Devanagari"','400 10pt "Noto Sans Kannada"','400 10pt "Atkinson Hyperlegible Next"','400 10pt "Atkinson Hyperlegible Mono"','italic 300 10pt "Spectral"'].map(f=>document.fonts.load(f).catch(()=>0)));
const box=document.createElement('div');box.style.cssText=`position:absolute;left:-9999px;top:0;display:flex;flex-direction:column;font-weight:400`;document.body.appendChild(box);
const LIM=()=>(A5?177.5:251)*96/25.4;const hOf=pb=>{box.style.width=TW+'mm';box.style.fontSize=(A5?9.5:10.5)+'pt';box.style.lineHeight=(INDIC?(A5?16:18):(A5?13.5:15))+'pt';box.style.fontFamily=FONT==='atkinson'?"'Atkinson Hyperlegible Next','Noto Sans Devanagari','Noto Sans Kannada',sans-serif":SANS;box.innerHTML=pageBody(pb);return box.scrollHeight};
function paginate(){const pages=[];let s=0;while(s<B.length){let e=s+1;while(e<B.length&&hOf(B.slice(s,e+1))<=LIM())e++;let end=e;while(end-1>s&&['h2','h3','title'].includes(B[end-1].t))end--;pages.push(B.slice(s,end));s=end}return pages}
const pageHtml=(pb,pi)=>{const fol=String(pi+1).padStart(3,'0');const W=A5?148:210,H=A5?210:297,M=A5?15.5:22,T=A5?17:24,ht=A5?7.5:11,fb=A5?7:10;
return post(`<div lang="${LANG}" data-page="${O.id}${pi+1}" data-screen-label="${O.id} ${fol}" style="position:relative;flex:none;width:${W}mm;height:${H}mm;background:${PAPER};color:${K0};font-family:${SANS};font-weight:400;font-size:${A5?9.5:10.5}pt;line-height:${INDIC?(A5?16:18):(A5?13.5:15)}pt;overflow:hidden">
<div style="position:absolute;left:${M}mm;top:${ht}mm;white-space:nowrap;font-size:${A5?8:9}pt;line-height:${A5?11:12}pt;color:${K3}">${fm.locator||O.locator}</div>
<div data-body="1" style="position:absolute;left:${M}mm;right:${M}mm;top:${T}mm;bottom:${M}mm;display:flex;flex-direction:column">
`,false)+pageBody(pb)+post(`
</div>
<div style="position:absolute;left:${M}mm;right:${M}mm;bottom:${fb}mm;display:flex;justify-content:space-between;align-items:baseline">
<div style="font-size:${A5?7:8}pt;line-height:12pt;color:${K3}">${fm.series||O.series}</div>
<div style="display:flex;align-items:baseline;gap:3.5mm"><div style="font-size:${A5?6.5:7.5}pt;line-height:12pt;font-weight:500;letter-spacing:0.1em;color:${K3}">ELLIS MARR · RV 2</div><div style="font-family:${SERIF};font-style:italic;font-size:${A5?10.5:12}pt;line-height:12pt;color:${ACT}">${fol}</div></div>
</div>
</div>`,false)};
let body='',report=[];
O.variants.forEach((v,vi)=>{setV(v);O.id=O.ids[vi];const pages=O.breaks&&O.breaks[vi]?(st=>st.map((a,k)=>B.slice(a,st[k+1]??B.length)))([0,...O.breaks[vi]]):paginate();const starts=[];let acc=0;pages.forEach(p=>{starts.push(acc);acc+=p.length});(O.out_breaks=O.out_breaks||[]).push(starts.slice(1));report.push(O.ids[vi]+': '+pages.map(p=>((LIM()-hOf(p))*25.4/96).toFixed(1)).join(' / '));
 const flags=[`--type ${TYPE}`,v.paper?`--paper-bg ${PAP}`:'',v.accent?`--accent ${ACCN}`:'',v.cueSide&&TYPE==='lesson'?`--cue-side ${v.cueSide}`:'',NUM?'--section-numbers':'',v.font?`--font ${FONT}`:'',v.size?`--page-size ${v.size}`:''].filter(Boolean).join(' ');
 body+=`${vi?'<div style="height:60px"></div>':''}<div style="display:flex;flex-direction:column;gap:6px"><div style="font-size:12px;letter-spacing:0.08em;font-weight:500;color:#4A4D57">${O.label}</div><div style="font-size:22px;font-weight:400;color:#11131A">${O.md.replace(/^.*\//,'')} · <span style="font-family:'Google Sans Code',monospace;font-size:18px">mdpdf ${flags}</span></div><div style="font-size:13px;color:#4A4D57">${PAP} · ${ACCN} · ${FONT} · ${v.size||'A4'}${TYPE==='lesson'?' · cue '+(LEFT?'left':'right'):''}</div></div>
<div style="display:flex;gap:40px;align-items:flex-start">
${pages.slice(0,v.maxPages||99).map(pageHtml).join('\n\n')}
</div>`});
box.remove();
const s0=wrap.indexOf('<div style="display:flex;flex-direction:column;gap:6px">');const ps=wrap.lastIndexOf('<div style="display:flex;gap:40px;align-items:flex-start">');
const re=/<div\b|<\/div>/g;re.lastIndex=ps;let mm,d=0,e=-1;while((mm=re.exec(wrap))){d+=mm[0]==='</div>'?-1:1;if(d===0){e=re.lastIndex;break}}
if(O.save!==false)await saveFile(O.out,(wrap.slice(0,s0)+body+wrap.slice(e)).replace(/href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]*"/,'href="https://fonts.googleapis.com/css2?'+FONTS.replace(/&/g,'&amp;')+'"'));
O.html=body;
log('BREAKS',JSON.stringify(O.out_breaks),'katex',!!window.katex,'| free mm per page:',report.join(' || '));
