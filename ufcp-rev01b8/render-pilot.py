import json, pathlib, math
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from matplotlib.patches import Patch
from matplotlib.colors import LogNorm
import numpy as np
P=pathlib.Path(__file__).parent
nat=json.loads((P/'pilot-registry.json').read_text()); managed=json.loads((P/'pilot-managed-registry.json').read_text()); fan=json.loads((P/'pilot-fantasy-registry.json').read_text())
colors={'rock':'#585961','barren':'#b7a58f','entrance':'#b7df88','detrital':'#ad8559','fungal':'#c89bc8','chemosynthetic':'#eab963','stream':'#69c9d4','lake':'#5898cd','submerged':'#394e93','fantasy':'#a484e7'}
fig,axes=plt.subplots(4,5,figsize=(19,12),facecolor='#17212a')
fig.subplots_adjust(left=.055,right=.985,bottom=.13,top=.855,wspace=.09,hspace=.23)
fig.text(.055,.965,'UFCP  /  REV01.B.8',color='#9dc7bd',fontsize=14,weight='bold');fig.text(.055,.928,'Subterranean Ecology & Resources — Generated Pilot Atlas',color='#f3eee5',fontsize=23,weight='bold');fig.text(.055,.901,'Natural and managed scenarios share terrain; fantasy scenario regenerates geology with fantasy materials enabled.',color='#bac8d0',fontsize=11)
heads=['Natural biomes','Residual productivity','Mineral prospects','Managed capacity','Fantasy biomes']
for i in range(4):
 for j in range(5):
  a=axes[i,j];q=fan if j==4 else managed if j==3 else nat;mesh=q['terrain']['layers'][i];ec=q['ecology']['layers'][i]['cells'];ch=q['caverns']['layers'][i];pts=np.array([s['point'] for s in mesh['cells']]);a.set_facecolor('#26323e');a.set_xlim(0,240);a.set_ylim(160,0);a.set_aspect('equal');a.set_xticks([]);a.set_yticks([])
  for spine in a.spines.values():spine.set_color('#50606d')
  for edge in ch['passages']:
   if edge['state']=='open':a.plot(pts[[edge['a'],edge['b']],0],pts[[edge['a'],edge['b']],1],color='#b0b9bd',alpha=.28,lw=.65,zorder=1)
  if j in (0,4):cols=[colors[c['biome']] for c in ec];sizes=[18 if c['biome']=='rock' else 44 for c in ec]
  elif j==1:
   def prod(c):
    x=c['energy']['residual'];return '#4e9f79' if x>1000 else '#9acb77' if x>100 else '#d7bd80' if x>0 else '#ad9885' if c['biome']!='rock' else '#585961'
   cols=[prod(c) for c in ec];sizes=[18 if c['biome']=='rock' else 42 for c in ec]
  elif j==2:cols=['#f1bd60' if c['deposit'] else '#585961' for c in ec];sizes=[52 if c['deposit'] else 18 for c in ec]
  else:
   def cap(c):return '#58c394' if c['suitability'][0]['supportedCapacity']>0 else '#d7bd80' if c['suitability'][0]['suitable'] else '#b86d69' if c['biome']!='rock' else '#585961'
   cols=[cap(c) for c in ec];sizes=[115 if c['suitability'][0]['supportedCapacity']>0 else 20 if c['biome']=='rock' else 36 for c in ec]
  a.scatter(pts[:,0],pts[:,1],c=cols,s=sizes,edgecolors='#17212a',linewidths=.45,zorder=2)
  if i==0:a.set_title(heads[j],fontsize=12,color='#e8eee9',pad=8,weight='bold')
  if j==0:a.set_ylabel(f'U{i+1}\n{q["layers"][i]["nominalDepth"]:,} ft',rotation=0,labelpad=31,fontsize=11,color='#c9d5d8',va='center')
  if j==3:
   for k,c in enumerate(ec):
    n=c['suitability'][0]['supportedCapacity']
    if n:a.annotate(f'{n}',pts[k],xytext=(6,-9),textcoords='offset points',color='#f3fff5',weight='bold',fontsize=10)
legend=[Patch(facecolor=colors[k],label=k.capitalize()) for k in colors]
fig.legend(handles=legend,loc='lower center',bbox_to_anchor=(.52,.075),ncol=10,frameon=False,fontsize=9,labelcolor='#dfe9e9',handlelength=1.2,columnspacing=1.2)
fig.text(.055,.057,'Productivity: 0 / 0–100 / 100–1,000 / >1,000 MJ/yr (tan → green)   •   Mineral: gold = linked prospect   •   Capacity: green = supported, gold = compatible, red = incompatible, gray = rock.',color='#bdcbd2',fontsize=10)
fig.text(.055,.033,'Model estimates only. Mineral prospects are shared column/stratum records; plotted markers are associations, not independent deposits. Capacity shown for the surface-baseline example profile.',color='#a4b5bf',fontsize=9)
fig.savefig(P/'pilot-atlas.png',dpi=155,facecolor=fig.get_facecolor());plt.close(fig)
