import json,sys
sys.path.insert(0,'tools'); import plan2_data as d
F=json.load(open('data/formats.json')); A=json.load(open('data/assignments.json')); B=json.load(open('data/briefs.json'))
bands=F['lengthBands']
mods={'g-conv':('Study guide: Convolution','GUIDE CONV','teal'),'g-autodiff':('Study guide: Autodiff','GUIDE AUTODIFF','coral'),
'g-cnn':('Study guide: Architectures','GUIDE ARCH','violet'),'g-optim':('Study guide: Losses & optimizers','GUIDE OPTIM','amber'),
'g-attn':('Study guide: Attention & ViT','GUIDE ATTN','rose'),'g-geom':('Study guide: Geometry','GUIDE GEOM','emerald'),
'g-stereo':('Study guide: Stereo','GUIDE STEREO','blue'),'g-3d':('Study guide: Foundation & 3D models','GUIDE 3D','indigo')}
for k,(l,s,a) in mods.items(): B['modules'][k]={'label':l,'short':s,'accent':a,'set':'guide'}
have={f['slug'] for f in F['formats']}
for (i,slug,name,grp,mod,ln,mood,topic,facts,prem,vis) in d.P:
    assert slug not in have; have.add(slug)
    F['formats'].append({'slug':slug,'name':name,'group':grp,'seconds':bands[ln],'premise':prem,'structure':[],'cast':{},'visual':vis,'mood':mood,'captions':'karaoke'})
    A['videos'][str(i)]={'format':slug,'group':grp,'length':ln}
    B['videos'].append({'id':i,'module':mod,'title':topic,'gist':topic,'visual':vis,'facts':facts})
# interleave new ids into order, no neighbouring same group
old=A['order'][:50]; new=list(range(51,101)); grp=lambda i:A['videos'][str(i)]['group']
order=[];o=list(old);n=list(new)
while o or n:
    for src in (o,n):
        if src: order.append(src.pop(0))
# fix adjacent same-group by swapping forward
for i in range(1,len(order)):
    if grp(order[i])==grp(order[i-1]):
        for j in range(i+1,len(order)):
            if grp(order[j])!=grp(order[i-1]) and (i+1>=len(order) or True):
                order[i],order[j]=order[j],order[i];break
A['order']=order
json.dump(F,open('data/formats.json','w'),indent=2,ensure_ascii=False);json.dump(A,open('data/assignments.json','w'),indent=2);json.dump(B,open('data/briefs.json','w'),indent=2,ensure_ascii=False)
print(len(F['formats']),len(order),sum(grp(order[i])==grp(order[i-1]) for i in range(1,len(order))))
