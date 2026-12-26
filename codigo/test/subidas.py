# Escala de todos os lados: empurra contra pedras, muros e a beira do mapa em centenas de pontos e confere que ninguém fica grudado nem preso.
import sys; from base import *
JS="""([n,seg])=>{const T=__teste,M=T.mundo(),P=T.passeio,S=M.solido,H=M.terreno,az=i=>{let h=Math.imul(i+7,374761393);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};const out={provas:0,subiu:0,caiu:0,grudado:[],preso:[],alto:0,voltas:0};P.gente.delete('eu');
 for(let k=0,c=0;c<n&&k<n*30;k++){const a=az(k*3)*6.283,r=25+az(k*3+1)*45,x=Math.sin(a)*r,z=Math.cos(a)*r,y=H.altura(x,z);if(S.chao(x,y+30,z).pedra||M.agua!==null&&y<M.agua)continue;const d=az(k*3+2)*6.283,dx=Math.sin(d),dz=Math.cos(d),f=S.face(x,y+1,z,dx,dz,3.5);if(!f||Math.abs(f.nx*dx+f.nz*dz)<.5||f.ny>.7)continue;c++;
  const w=P.novo('eu',x,y,z,d);w.modo=0;let mp=y,gr=0,maxg=0,last=y,lx=x,lz=z,par=0,onde=null,usou=0,vi=false;const N=Math.round(seg*60);
  for(let i=0;i<N;i++){const antes=w.modo;P.anda(1/60,{mx:dx,mz:dz,jump:false,dash:false});mp=Math.max(mp,w.y);if(w.sobe&&w.sobe.via&&!vi){vi=true;usou++}if(!w.sobe)vi=false;if(w.modo===5){if(Math.abs(w.y-last)<.15&&Math.hypot(w.x-lx,w.z-lz)<.3)gr+=1/60;else{gr=0;last=w.y;lx=w.x;lz=w.z}if(gr>maxg){maxg=gr;onde=[w.x,w.y,w.z].map(v=>+v.toFixed(1))}}else{gr=0;last=w.y;lx=w.x;lz=w.z}
   if(!isFinite(w.x+w.y+w.z)){onde='nan';maxg=99;break}}
  out.provas++;out.voltas+=usou;if(mp>y+1)out.subiu++;else out.caiu++;out.alto=Math.max(out.alto,mp-y);if(maxg>2.2)out.grudado.push([onde,+maxg.toFixed(1),+d.toFixed(2)]);P.gente.delete('eu')}
 return out}"""
with sync_playwright() as p:
    ruim=0
    for E in (sys.argv[1:2] or ['selva','ruinas']):
        t=Tela(navegador(p),dict(estilo=E,viu=1,nome='Kuro',gfx='baixo',learned=9),tam=(320,160),escala=1); r=t.e(JS,[int(sys.argv[2]) if len(sys.argv)>2 else 300,14]); g=r.pop('grudado'); print(E,r,'grudados',len(g),g[:12],t.err[:2]); ruim+=len(g); t.c.close()
    print('TUDO CERTO' if not ruim else 'TEM LUGAR QUE PRENDE')
