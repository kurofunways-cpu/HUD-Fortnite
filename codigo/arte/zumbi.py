# Movimentos de quem saiu da rodada: sair da cova, virar, andar e correr de zumbi, escalar e nadar. Entram no fim de gente.bin dos dois temas.
# O ajuste do esqueleto é tirado dos movimentos que já estão no jogo, então não precisa montar os corpos de novo.
import sys,json; sys.path.insert(0,'/home/claude/arte'); from ver import *; import numpy as np
L='/home/claude/arte/ext/tilakverse-assets/quaternius/'; src=open('anima.py').read(); exec(src[src.index('OS=['):src.index('DEDOS=')]); NOVOS=dict(cova='Zombie_Spawn',vira='MonsterTransformation',zparado='Zombie_Idle_Loop',zcorre='Zombie_Run_Fwd_Loop',zanda='Zombie_Walk_Fwd_Loop',sobe1='ClimbUp_1m',sobe2='ClimbUp_2m',nada='Swim_Fwd_Loop',boia='Swim_Idle_Loop',parede='Climb_Up_Loop',pendura='Climb_Idle_Loop',ergue='LiftAir',flutua='LiftAir_Idle_Loop',tomba2='LiftAir_Fall_Impact',levanta='LayToIdle',arranha='Zombie_Scratch',empurra='Spell_Double_Shoot_Loop',voa='Hit_Knockback',soco1='Punch_Jab',soco2='Punch_Cross',gancho='Melee_Hook',mortal='BackFlip',parado='Idle_Loop',f='Jog_Fwd_Loop')
UAL=np.array([[1,0,0],[0,0,1],[0,-1,0]],float); G=json.load(open('dados/selva/gente.json')); B=open('dados/selva/gente.bin','rb').read(); PAI=G['pai']; assert G['ossos']==OS
raw={}
for f in('universal-animation-library/Unreal-Godot/UAL1.glb','universal-animation-library-2/Unreal-Godot/UAL2.glb'):
    reset(); o=load(L+f); A=[q for q in o if q.type=='ARMATURE'][0]; s=bpy.context.scene; s.render.fps=30; rest={b:np.array(A.data.bones[b].matrix_local)[:3,:3] for b in OS}; ph=np.array(A.data.bones['pelvis'].head_local)
    if A.animation_data is None: A.animation_data_create()
    for k,n in NOVOS.items():
        a=bpy.data.actions.get(n)
        if not a: continue
        A.animation_data.use_nla=False; A.animation_data.action=a
        if a.slots: A.animation_data.action_slot=a.slots[0]
        n0,n1=int(round(a.frame_range[0])),int(round(a.frame_range[1])); R=[];P=[]
        for fr in range(n0,n1+1): s.frame_set(fr); R.append([np.array(A.pose.bones[b].matrix)[:3,:3]@np.linalg.inv(rest[b]) for b in OS]); P.append(np.array(A.pose.bones['pelvis'].head)-ph)
        raw[k]=(np.array(R),np.array(P))
src=open('gente.py').read(); a=src.index('def quat(M):'); exec(src[a:src.index('for k in an.files:')])
def deq(q): x,y,z,w=np.moveaxis(q,-1,0); return np.moveaxis(np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]),(0,1),(-2,-1))
def velho(k): e=G['clipes'][k]; q=np.frombuffer(B,'<i2',e['n']*88,e['q']).reshape(-1,22,4)/32767.; M=deq(q/np.linalg.norm(q,axis=-1,keepdims=True)); W=np.empty_like(M); [W.__setitem__((slice(None),j),M[:,j] if PAI[j]<0 else W[:,PAI[j]]@M[:,j]) for j in range(22)]; return W,q
W,q0=velho('parado'); passo=1 if len(raw['parado'][0])<34 else 2; X=(UAL@raw['parado'][0]@UAL.T)[::passo]; AJ=np.transpose(X,(0,1,3,2))@W; AJ=AJ.mean(0); U_,_,Vt=np.linalg.svd(AJ); AJ=U_@Vt
def conv(k):
    R,P=raw[k]; R=UAL@R@UAL.T@AJ; U_,_,Vt=np.linalg.svd(R); R=U_@Vt; loc=np.empty_like(R)
    for j in range(22): loc[:,j]=R[:,j] if PAI[j]<0 else np.transpose(R[:,PAI[j]],(0,2,1))@R[:,j]
    q=quat(loc)
    for f in range(1,len(q)): s=np.sign((q[f]*q[f-1]).sum(-1)); s[s==0]=1; q[f]*=s[...,None]
    p=1 if len(q)<34 else 2; return q[::p],(P@UAL.T)[::p],30/p
qf,_,_=conv('f'); qv=velho('f')[1]; print('confere com o que já estava no jogo: maior diferença',np.minimum(np.abs(qf-qv),np.abs(qf+qv)).max().round(4))
for t in('selva','ruinas'):
    D=f'dados/{t}/'; G=json.load(open(D+'gente.json')); B=open(D+'gente.bin','rb').read(); G['clipes']={k:v for k,v in G['clipes'].items() if k not in NOVOS or k in('parado','f')}; fim=G.get('fim') or len(B); B=B[:fim]; G['fim']=fim; blobs=[B]; off=len(B); 
    def push(a):
        global off
        b=a.tobytes(); b+=b'\0'*(-len(b)%4); blobs.append(b); o=off; off+=len(b); return o
    assert fim%4==0
    for k in NOVOS:
        if k in('parado','f'): continue
        q,P,fps=conv(k); G['clipes'][k]=dict(n=len(q),fps=fps,laco=k in('zparado','zcorre','zanda','nada','boia','parede','pendura','flutua'),q=push(np.round(q*32767).astype('<i2')),d=push(P.astype('<f4')))
        if t=='selva': print(k,len(q),fps,'bacia y',P[:,1].min().round(2),P[:,1].max().round(2),'z',P[:,2].min().round(2),P[:,2].max().round(2),'fim',P[-1].round(2))
    open(D+'gente.bin','wb').write(b''.join(blobs)); json.dump(G,open(D+'gente.json','w'))
