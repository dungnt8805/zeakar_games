// Inks and shared path helpers. Stream 4. Code: design/ASSET_LIST.md section 2. Private to art/.
export const K='#16233F'; // mực chàm
export const P={ink:K,lam:'#1F4E9C',ngoc:'#9FD0C6',vo:'#F6FAF4',son:'#D8402A',den:'#F6B23C',sen:'#EE9CA7',la:'#3F8F63',que:'#A8623A',coi:'#E8CB7A',may:'#6E7299',bien:'#3E8E9B',da1:'#E0A578',da2:'#C2814F',dong:'#DE8E52'};
export const C=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0z`;
export const E=(x,y,a,b)=>`M${x-a} ${y}a${a} ${b} 0 1 0 ${2*a} 0a${a} ${b} 0 1 0 ${-2*a} 0z`;
export const R=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h${-w}z`;
export const D=(x,y,n,dx,dy,f)=>Array.from({length:n},(_,i)=>f(x+i*dx,y+i*dy)).join('');
// một mảnh: [d,màu] = màu + nét | [d,màu,0] = chỉ màu | [d,0] = nét trong (mảnh hơn) | [d,1] = mực đặc
export const ink=(parts,w,o)=>parts.map(([d,f,m])=>f===1?`<path d="${d}" fill="${K}"/>`:
 (f?`<path d="${d}" fill="${f}" transform="translate(${o} ${o})"/>`:'')+
 (m===0?'':`<path d="${d}" fill="none" stroke="${K}" stroke-width="${f===0?+(w*.64).toFixed(2):w}"/>`)).join('');
// viền vỏ sò quanh vật, dùng khi nền tối (phase_storm)
export const halo=(parts,w)=>`<path d="${parts.filter(p=>p[1]&&p[1]!==1&&p[2]!==0).map(p=>p[0]).join('')}" fill="none" stroke="${P.vo}" stroke-width="${w}"/>`;
// hình chưa có hoặc ID lạ: khối tạm ghi ID, không ném lỗi
export const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export const placeholder=(id,w,h=w)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path d="M2 2h${w-4}v${h-4}h${4-w}z" fill="${P.coi}" stroke="${K}" stroke-width="2"/><text x="${w/2}" y="${h/2}" font-size="${Math.min(12,w/6)}" text-anchor="middle" fill="${K}">${String(id).replace(/[&<>]/g,'')}</text></svg>`;
export const safe=(o,w,h,fn)=>(id,...x)=>has(o,id)?fn(id,...x):placeholder(id,w,h);
export const svg=(vb,body,attr='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb}" ${attr}><g stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
// vết đục: n vệt nhọn đầu, cách nhau (dx,dy), dài l, dày h; l âm = đục từ mép phải vào
export const G=(x,y,n,dx,dy,l,h=2)=>D(x,y,n,dx,dy,(a,b)=>`M${+a.toFixed(1)} ${+b.toFixed(1)}l${l} ${h*.6}l${-l} ${h*.4}z`);
// phóng to và dời path chỉ gồm lệnh tuyệt đối M L Q C Z
export const tx=(d,s,x,y)=>{let i=0;return d.replace(/-?\d*\.?\d+/g,n=>+(n*s+(i++%2?y:x)).toFixed(1))};
