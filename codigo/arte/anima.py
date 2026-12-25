# Tira os movimentos da biblioteca (CC0) e guarda só a rotação de cada osso em relação ao corpo parado.
import sys; sys.path.insert(0,'/home/claude/arte'); from ver import *
import numpy as np
L='/home/claude/arte/ext/tilakverse-assets/quaternius/'
OS=['pelvis','spine_01','spine_02','spine_03','neck_01','Head','clavicle_l','upperarm_l','lowerarm_l','hand_l','clavicle_r','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','ball_l','thigh_r','calf_r','foot_r','ball_r']
DEDOS=[f'{d}_0{i}_{s}' for s in 'lr' for d in('thumb','index','middle','ring','pinky') for i in(1,2,3)]
CL=dict(parado='Idle_Loop',olha='Idle_LookAround_Loop',guarda='Idle_Shield_Loop',bracos='Idle_FoldArms_Loop',f='Jog_Fwd_Loop',fl='Jog_Fwd_L_Loop',fr='Jog_Fwd_R_Loop',l='Jog_Left_Loop',r='Jog_Right_Loop',b='Jog_Bwd_Loop',bl='Jog_Bwd_L_Loop',br='Jog_Bwd_R_Loop',corre='Sprint_Loop',pula='Jump_Start',ar='Jump_Loop',cai='Jump_Land',bate='Shield_OneShot',impulso='Shield_Dash',tomba='Hit_Knockback',morre='Death01',festa='Celebration',dor='Hit_Chest',eparado='Sword_Idle',eguarda='Sword_Block',ea='Sword_Regular_A',eb='Sword_Regular_B',ec='Sword_Regular_C',tparado='Pistol_Idle_Loop',tmira='Pistol_Aim_Neutral',tiro='Pistol_Shoot',reza='Sword_Exit')
out={}; 
for f in('universal-animation-library/Unreal-Godot/UAL1.glb','universal-animation-library-2/Unreal-Godot/UAL2.glb'):
    reset(); o=load(L+f); A=[q for q in o if q.type=='ARMATURE'][0]; s=bpy.context.scene; s.render.fps=30; W=np.array(A.matrix_world)[:3,:3]
    rest={b:np.array(A.data.bones[b].matrix_local)[:3,:3] for b in OS+DEDOS}; ph=np.array(A.data.bones['pelvis'].head_local)
    if A.animation_data is None: A.animation_data_create()
    for k,n in CL.items():
        a=bpy.data.actions.get(n)
        if not a: continue
        A.animation_data.use_nla=False; A.animation_data.action=a
        if hasattr(A.animation_data,'action_slot') and a.slots: A.animation_data.action_slot=a.slots[0]
        n0,n1=int(round(a.frame_range[0])),int(round(a.frame_range[1])); R=[];P=[]
        for fr in range(n0,n1+1):
            s.frame_set(fr); R.append([np.array(A.pose.bones[b].matrix)[:3,:3]@np.linalg.inv(rest[b]) for b in OS+DEDOS]); P.append(np.array(A.pose.bones['pelvis'].head)-ph)
        out[k+'_R']=np.array(R,'f4'); out[k+'_P']=np.array(P,'f4'); d=out[k+'_P']; print(k,n,'quadros',n1-n0,'desloca',np.abs(d).max(0).round(2),'giro bacia',round(float(np.degrees(np.arccos(np.clip((np.trace(out[k+'_R'][0,0])-1)/2,-1,1)))),1))
    print('altura bacia',ph.round(3), 'mundo',W.round(2).tolist())
    out['ph']=ph; out['cab']=np.array([A.data.bones[b].head_local[:] for b in OS+DEDOS])
np.savez('/tmp/anima.npz',**out)
