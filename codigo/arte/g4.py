import sys; sys.path.insert(0,'/home/claude/arte'); from ver import *
Q='/home/claude/arte/ext/quaternius-stage/models/ModularCharacterOutfitsFantasy/'; reset(); x=0
for f in('SK_MaleRanger','SK_FemaleRanger'):
    for az in(0,3.14159):
        o=load(Q+f+'.usda'); r=[q for q in o if q.parent is None]
        for q in r: q.rotation_euler.z+=az; q.location.x+=x
        x+=1.9
    for q in o:
        if q.type=='MESH': lo,hi=bounds([q]); print(f,q.name,len(q.data.polygons),[round(v,2) for v in lo+hi],[m.name for m in q.data.materials])
shot('/tmp/a3.png',(2.85,0,.95),7.7,1700,460)
