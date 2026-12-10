import { useEffect } from 'react';
const assets = import.meta.glob('./assets/*.png', { eager: true, query: '?url', import: 'default' });
const load = name => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = assets[`./assets/${name}.png`]; });
let spritesPromise;
function sprites() {
  return spritesPromise ??= Promise.all([8,6].map((n,k) => Promise.all(Array.from({length:n},(_,i)=>load(`${k?'jump':'walk'}_${String(i+1).padStart(2,'0')}`)))).concat(load('star'))).catch(e=>{spritesPromise=undefined;throw e;});
}
export default function useCatAnimation(ref, {speed=100,fps=9,enableJump=true,showStars=true}) {
  useEffect(()=>{
    const canvas=ref.current, ctx=canvas?.getContext('2d'); if(!ctx)return;
    let stopped=false, raf=0, last=0, elapsed=0, x=0, direction=1, jump=-1, nextJump=0.9;
    const W=360,H=140,S=76,F=120, stars=[90,180,270].map(x=>({x,hit:false}));
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const velocity=Number.isFinite(speed)?Math.max(10,Math.min(500,speed)):100;
    const rate=Number.isFinite(fps)?Math.max(1,Math.min(60,fps)):9;
    function background(){const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#94dafe');sky.addColorStop(1,'#e5f9ff');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff';for(const a of [55,225]){ctx.beginPath();ctx.ellipse(a,25,28,9,0,0,Math.PI*2);ctx.ellipse(a-7,19,13,13,0,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#785847';ctx.fillRect(0,F,W,H-F);ctx.fillStyle='#65be68';ctx.fillRect(0,F,W,7);}
    background();
    sprites().then(([walk,jumps,star])=>{
      if(stopped)return;
      function tick(t){if(stopped)return;const dt=last?Math.min((t-last)/1000,0.033):0;last=t;elapsed+=dt;
        if(!reduced){x+=direction*velocity*dt;if(x>=W-S||x<=0){x=Math.max(0,Math.min(W-S,x));direction=x===0?1:-1;stars.forEach(s=>s.hit=false);}if(enableJump&&jump<0&&elapsed>=nextJump)jump=0;if(jump>=0){jump+=dt;if(jump>=0.85){jump=-1;nextJump=elapsed+0.7;}}}
        const lift=jump<0?0:Math.sin(Math.PI*jump/0.85)*45;
        background();if(showStars)for(const s of stars){const sy=F-(enableJump?65:30);if(!reduced&&Math.abs(x+S/2-s.x)<28&&Math.abs(F-S/2-lift-sy)<30)s.hit=true;if(!s.hit)ctx.drawImage(star,s.x-10,sy-10,20,20);}
        const img=jump<0?walk[Math.floor(elapsed*rate)%walk.length]:jumps[Math.min(5,Math.floor(jump/0.85*6))];ctx.save();ctx.translate(x+S/2,F-S/2-lift);ctx.scale(direction,1);ctx.drawImage(img,-S/2,-S/2,S,S);ctx.restore();if(!reduced)raf=requestAnimationFrame(tick);
      }raf=requestAnimationFrame(tick);
    }).catch(()=>{if(!stopped){background();ctx.fillStyle='#203b56';ctx.font='14px sans-serif';ctx.textAlign='center';ctx.fillText('読み込み中…',W/2,70);}});
    return ()=>{stopped=true;cancelAnimationFrame(raf);};
  },[ref,speed,fps,enableJump,showStars]);
}
