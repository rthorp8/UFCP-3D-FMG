import json
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.lines import Line2D
from matplotlib.colors import LogNorm
root=Path(__file__).resolve().parent
r=json.loads((root/'pilot-registry.json').read_text()); wet=json.loads((root/'pilot-wet-registry.json').read_text())
stats=json.loads((root/'pilot-summary.json').read_text())['layers']
colors={'rock':'#535761','dry':'#d8ba85','stream':'#56b8cc','lake':'#397dc6','reservoir':'#c89dea','flooded':'#6966d7','river':'#267bd3','waterfall':'#a3e9f7','sump':'#e888ad','habitat':'#6bd7ab'}
fig,axs=plt.subplots(4,4,figsize=(18,13.6));fig.patch.set_facecolor('#f6f4ee');fig.subplots_adjust(left=.035,right=.98,top=.80,bottom=.12,hspace=.39,wspace=.14)
fig.text(.035,.968,'UFCP / REV01.B.5  •  FMG 1.164.0',fontsize=11,color='#59646b',weight='bold')
fig.text(.035,.937,'Subterranean hydrology atlas',fontsize=28,weight='bold',color='#22313c')
fig.text(.035,.908,f"{sum(s['sites'] for s in stats)} terrain sites  /  {sum(s['aquifers'] for s in stats)} aquifer candidates  /  {sum(s['lakes'] for s in stats)} lake chambers  /  {sum(s['waterways'] for s in stats)} flowing links",fontsize=13,color='#43505a')
fig.text(.035,.884,'Default model compared with a higher-recharge, shorter-retention scenario on the same terrain.',fontsize=10.5,color='#52616b')
maxwater=max(c['groundwaterStorage'] for l in r['hydrology']['layers'] for c in l['cells']); norm=LogNorm(vmin=1e4,vmax=maxwater,clip=True)
for row,(m,base,alt,st,ref) in enumerate(zip(r['terrain']['layers'],r['hydrology']['layers'],wet['hydrology']['layers'],stats,r['layers'])):
 p=np.array([c['point'] for c in m['cells']]);
 for col,ax in enumerate(axs[row]):
  ax.set_facecolor('#202b36');ax.set_xlim(0,240);ax.set_ylim(160,0);ax.set_aspect('equal');ax.set_xticks([]);ax.set_yticks([])
  for spine in ax.spines.values():spine.set_visible(False)
  if col==0:
   for i,c in enumerate(base['cells']):
    v=c['groundwaterStorage'];color=plt.cm.Blues(.25+.75*norm(max(v,1e4))) if v>0 else colors['rock'];size=23 if v>0 else 8
    ax.scatter(*p[i],s=size,c=[color],edgecolors='#d5eaf7' if v>0 else 'none',linewidths=.4,zorder=3)
   title=f"U{m['id']} · {ref['nominalDepth']:,} ft / {st['aquifers']} aquifers"
  else:
   l=alt if col==3 else base
   for kind in ['stream','river','waterfall','sump']:
    lines=[(p[w['from']],p[w['to']]) for w in l['waterways'] if w['kind']==kind];ax.add_collection(LineCollection(lines,colors=colors[kind],linewidths=2.2 if kind=='river' else 1.5,linestyles='dashed' if kind=='sump' else 'solid',alpha=.9,zorder=1))
   for i,c in enumerate(l['cells']):
    state=c['state'];color=colors[state];size=8 if state=='rock' else 24 if state=='stream' else 35
    if col==2:
     color=colors['habitat'] if c['habitatPotential'] else '#8c95a0' if state!='rock' else colors['rock'];size=34 if c['habitatPotential'] else 10
    ax.scatter(*p[i],s=size,c=[color],edgecolors='#d9e4f0' if size>20 else 'none',linewidths=.4,zorder=3)
   if col==1:title=f"{st['lakes']} lakes / {st['flooded']} flooded / {st['waterways']} links"
   elif col==2:title=f"{st['habitat']} water-aware habitat candidates"
   else:title=f"{sum(w['kind']=='river' for w in l['waterways'])} river-class / {sum(c['state']=='reservoir' for c in l['cells'])} reservoir"
  ax.set_title(title,loc='left',fontsize=10,weight='bold',color='#263844',pad=7)
  if row==0:ax.text(.02,1.20,['GROUNDWATER STORAGE','DEFAULT CAVERN WATER','DEFAULT HABITAT','WETTER VARIANT'][col],transform=ax.transAxes,fontsize=10,weight='bold',color='#526875')
legend=[Line2D([0],[0],marker='o',color=colors[k],lw=0,label=label,markersize=7) for k,label in [('rock','Solid / collapsed'),('lake','Lake'),('flooded','Full chamber'),('reservoir','Edited reservoir'),('habitat','Habitat candidate')]]
legend += [Line2D([0],[0],color=colors[k],lw=2,label=label,ls='--' if k=='sump' else '-') for k,label in [('stream','Stream'),('river','River-class'),('waterfall','Fall candidate'),('sump','Sump candidate')]]
fig.legend(handles=legend,loc='lower center',bbox_to_anchor=(.5,.055),ncol=5,frameon=False,fontsize=9.5)
fig.text(.035,.025,'Actual deterministic registry data. Groundwater symbol colors: positive storage, light to dark (log scale). Sites and edges are schematic; no surface withdrawal or vertical flow is modeled.',fontsize=9,color='#52616b')
fig.savefig(root/'pilot-atlas.png',dpi=150,bbox_inches='tight',pad_inches=.18);plt.close(fig)
