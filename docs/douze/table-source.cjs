// Picture of the "Douze" table. node page.cjs → ../table.png. card()/back() are the only card drawing: swap with Sept's.
const {chromium}=require('playwright'),fs=require('fs');const F='/home/user/board-game/fonts/';
const font=(n,f,w)=>`@font-face{font-family:${n};font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(F+f).toString('base64')})}`;
const S=__dirname+'/../../sept/art/';fs.copyFileSync(S+'card.js','/tmp/card.mjs');
(async()=>{const K=await import('/tmp/card.mjs');
const star='<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3 6.600 7.200.8-5.300 4.900 1.500 7.100L12 17.800l-6.400 3.600 1.500-7.100L1.800 9.400 9 8.600z"/></svg>';
const card=(n,w,k='')=>n==='J'?K.special(star,'#5a4630',{w,k:k+' joker'},'Joker'):K.number(n,{w,k});
const back=(w,k='')=>K.back('douze',{w,k});
const P=[['Jay','#e4483d',14,5,[[11,8],[2],[12,12,7],[6]]],['Marie','#3f83de',17,1,[[9],[4,3],[10],[]]],['Alex','#2bb28b',11,11,[[6,1],[8],[],[3]]]];
const seat=([n,col,left,top,d],on)=>`<div class="seat ${on?'on':''}" style="--p:${col}"><div class="who"><span>${n}</span><strong>${left}</strong><small>cartes à vider</small></div><div class="stock">${back(90,'u2')}${back(90,'u1')}${card(top,90)}</div><div class="sep"></div>${d.map(p=>`<div class="dis">${p.map((x,i)=>`<div style="position:absolute;top:${i*25}px">${card(x,90)}</div>`).join('')}</div>`).join('')}</div>`;
const phone=([n,col],hand,on,sel)=>`<div class="phone"><div class="scr ${on?'on':''}" style="--p:${col}"><div class="inf"><span>${n}</span><p>${on?'Touchez une carte, puis une pile sur&nbsp;l’iPad.':'Au tour de Jay.'}</p></div><div class="hand">${hand.map((x,i)=>card(x,118,i===sel?'sel':'')).join('')}</div></div></div>`;
const tall=([n,col],hand,sel)=>`<div class="phone v"><div class="scr on" style="--p:${col}"><div class="inf"><span>${n}</span><p>Touchez une carte, puis une pile sur&nbsp;l’iPad.</p></div><div class="hand">${hand.map((x,i)=>card(x,112,i===sel?'sel':'')).join('')}</div></div></div>`;
const ic=p=>`<svg viewBox="0 0 24 24" width="28" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round">${p}</svg>`;
const html=`<style>${fs.readFileSync(S+'card.css','utf8')}</style><style>@font-face{font-family:"Alegreya Sans";font-weight:800;src:url(data:font/woff2;base64,${fs.readFileSync(F+'alegreya-sans-800.woff2').toString('base64')})}${font('AS','alegreya-sans-700.woff2',700)}${font('AS','alegreya-sans-800.woff2',800)}${font('Cz','cinzel.woff2','400 900')}
*{box-sizing:border-box}body{margin:0;width:2120px;height:1750px;position:relative;overflow:hidden;background:radial-gradient(#bd9268,#9a724e);font:700 19px/1.15 AS;color:#f2f6fa;font-variant-numeric:lining-nums}
.joker .field{background:var(--grain),linear-gradient(135deg,#3a4fb8,#0c7f86 27%,#3c8226 45%,#b17f00 63%,#c52c20 82%,#9a1745)!important;box-shadow:inset 0 0 0 max(2px,.034em) #f8f2e4b0!important}
.ipad{position:absolute;left:440px;top:50px;width:1240px;height:880px;border-radius:52px;background:#0b0e12;box-shadow:0 18px 40px #0008}.t{position:absolute;left:30px;top:30px;width:1180px;height:820px;border-radius:26px;overflow:hidden;background:#1b232c}
.mid{position:absolute;left:190px;top:0;width:800px;height:630px;box-shadow:inset 0 4px 16px #0008}
.piles{position:absolute;left:28px;top:318px;display:flex;gap:28px}.slot{width:165px;height:231px;border-radius:12px;box-shadow:inset 0 0 0 3px #ffffff40;display:grid;place-items:center;font-size:90px;color:#ffffff60}
.deck{position:absolute;left:330px;top:44px}.deck>*{position:absolute}.lab{position:absolute;font-size:22px;width:100%;text-align:center}
.btn{position:absolute;top:16px;width:52px;height:52px;border-radius:12px;background:#0e171ecc;display:grid;place-items:center}
.seat{position:absolute;width:800px;height:190px;padding:0 20px;display:flex;gap:14px;align-items:center;background:#1b232c;border-top:5px solid #ffffff14}.seat.on{background:color-mix(in srgb,var(--p) 38%,#1b232c);border-color:var(--p)}
.who{width:150px;line-height:1}.who span,.inf span{display:inline-block;padding:7px 14px;border-radius:9px;background:var(--p);font-size:22px;font-weight:800}.who strong{display:block;font-size:50px;margin:10px 0 2px}.who small{font-size:17px}
.stock,.dis{position:relative;width:90px;height:126px;border-radius:9px}.stock{box-shadow:0 0 0 4px #f5c542;border-radius:8px}.card.u1,.card.u2{position:absolute}.u2{left:-7px;top:5px}.u1{left:-4px;top:3px}.sep{width:16px}.dis{box-shadow:inset 0 0 0 2px #ffffff30}.dis{align-self:flex-start;margin-top:3px}
.phone{position:absolute;width:876px;height:422px;border-radius:66px;background:#0b0e12;padding:16px;box-shadow:0 18px 40px #0008;zoom:1}.scr{width:844px;height:390px;border-radius:50px;background:#1b232c;display:flex;align-items:center;padding:0 24px 0 40px;gap:16px}.scr.on{box-shadow:inset 0 0 0 5px var(--p)}
.v{width:422px;height:876px}.v .scr{width:390px;height:844px;flex-direction:column;justify-content:center;padding:0 22px;gap:56px}.v .inf{width:auto;text-align:center}.v .hand{flex-wrap:wrap;justify-content:center;gap:16px 5px}.v p{font-size:25px}.v .sel{transform:translateY(-16px)}.inf{width:140px}.inf p{font-size:21px;line-height:1.2;margin:14px 0 0}.hand{display:flex;gap:9px}.scr:not(.on) .hand{filter:brightness(.62)}.sel{transform:translateY(-34px);outline:5px solid #fff}
</style><div class="ipad"><div class="t"><div class="mid felt"><div class="btn" style="left:16px">${ic('<path d="M4 6.500h16M4 12h16M4 17.500h16"/>')}</div><div class="deck">${[6,5,4,3,2,1,0].map(o=>`<div style="left:${-o}px;top:${o}px">${back(138)}</div>`).join('')}</div><div class="lab" style="top:264px">Pioche</div>
<div class="piles">${card(4,165)}${card(9,165)}${card(2,165)}<div class="slot">1</div></div><div class="lab" style="top:572px">De 1 à 12, pour tout le monde</div></div>
<div style="position:absolute;left:190px;top:630px">${seat(P[0],1)}</div>
<div style="position:absolute;left:190px;top:10px;transform-origin:0 0;transform:rotate(90deg)">${seat(P[1])}</div>
<div style="position:absolute;left:990px;top:810px;transform-origin:0 0;transform:rotate(-90deg)">${seat(P[2])}</div></div></div>
<div style="position:absolute;left:885px;top:975px;transform:scale(.83);transform-origin:0 0">${tall(P[0],[3,10,'J',12,8],1)}</div>
<div style="position:absolute;left:395px;top:126px;transform-origin:0 0;transform:rotate(90deg) scale(.83)">${phone(P[1],[2,7,7,11,5])}</div>
<div style="position:absolute;left:1725px;top:854px;transform-origin:0 0;transform:rotate(-90deg) scale(.83)">${phone(P[2],[4,'J',9,12,1])}</div>`;
const b=await chromium.launch(),p=await b.newPage({viewport:{width:2120,height:1750},deviceScaleFactor:+process.argv[2]||1});await p.setContent(html);await p.waitForTimeout(300);await p.screenshot({path:process.argv[3]||'/tmp/t.png'});await b.close()})();
