import sys; sys.path.insert(0,'/home/claude/arte'); from ver import *
B='/home/claude/arte/ext/quaternius-stage/models/'
def folha(nomes,out,cel=1.0,cols=8,rot=0,w=1700):
    reset()
    for i,f in enumerate(nomes):
        o=load(B+f+'.usda'); lo,hi=bounds(o); d=[hi[k]-lo[k] for k in range(3)]; s=.86/max(d); t=0
        for q in o:
            if q.type=='MESH': q.data.calc_loop_triangles(); t+=len(q.data.loop_triangles)
        print(f,[round(v,2) for v in d],'tris',t,[m.name for q in o if q.type=='MESH' for m in q.data.materials][:5])
        e=bpy.data.objects.new('e',None); bpy.context.scene.collection.objects.link(e)
        for q in o:
            if q.parent is None: q.parent=e
        e.scale=(s,)*3; c=[(hi[k]+lo[k])/2*s for k in range(3)]; e.rotation_euler=(0,0,rot); import math as m_
        cx=c[0]*m_.cos(rot)-c[1]*m_.sin(rot); e.location=((i%cols)*1.0-cx,0,-(i//cols)*1.0-c[2])
    r=(len(nomes)+cols-1)//cols; shot(out,((cols-1)/2,0,-(r-1)/2),max(cols,r*w/ (w*r/cols)),w,int(w*r/cols),el=.12)
if 'armas' in sys.argv: folha(['MedievalWeapons/S_Claymore','MedievalWeapons/S_Sword','MedievalWeapons/S_SwordBig','MedievalWeapons/S_SwordGolden','MedievalWeapons/S_Sword_2','KnightCharacter/S_Katana','KnightCharacter/S_Sword','FantasyPropsMegaKit/S_SwordBronze','UltimateGun/S_Revolver_1','UltimateGun/S_Revolver_2','UltimateGun/S_Revolver_3','UltimateGun/S_Revolver_4','UltimateGun/S_Shotgun_1','UltimateGun/S_ShotgunSawedOff','Survival/S_Revolver_1','Survival/S_Shotgun_2','UltimateGun/S_Pistol_1','UltimateGun/S_Pistol_4','Survival/S_FlareGun','KnightCharacter/S_Helmet1','KnightCharacter/S_Helmet2','KnightCharacter/S_Helmet3','KnightCharacter/S_ShoulderPads','MedievalWeapons/S_ShieldHeater'],'/tmp/a1.png')
if 'ruinas' in sys.argv: folha(['UltimateModularRuins/S_ArchGothic','UltimateModularRuins/S_ArchGothicRoundColumn','UltimateModularRuins/S_WallArchGothic','UltimateModularRuins/S_WallBroken','UltimateModularRuins/S_WallDoubleBroken','UltimateModularRuins/S_ColumnRound','UltimateModularRuins/S_ColumnSquare','UltimateModularRuins/S_StatueStag','UltimateModularRuins/S_Bricks','UltimateModularRuins/S_WindowBars','UltimateModularRuins/S_FloorDiamond','UltimateModularRuins/S_SupportTall','UltimateModularRuins/S_DeadTree_1','MedievalDungeon/S_ColumnBroken','MedievalDungeon/S_Column','ModularDungeon/S_StatueHorse','ModularDungeon/S_Column2','ModularDungeon/S_Arch','UltimateModularRuins/S_BridgeSection','UltimateModularRuins/S_WallArchRoundBroken','ModularDungeon/S_Pedestal','UltimateModularRuins/S_StatueFox','UltimateModularRuins/S_Wall','KnightCharacter/SK_KnightCharacter'],'/tmp/a2.png',rot=.45)
