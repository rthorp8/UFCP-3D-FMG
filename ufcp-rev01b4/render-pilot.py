import json
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.lines import Line2D
from matplotlib.colors import hsv_to_rgb
root=Path(__file__).resolve().parent
r=json.loads((root/'pilot-registry.json').read_text());stats=json.loads((root/'pilot-summary.json').read_text())['layers']; cave=r['caverns']; terrain=r['terrain']
fig,axs=plt.subplots(len(stats),3,figsize=(14,14));fig.patch.set_facecolor('#f5f1e9');fig.subplots_adjust(left=.06,right=.965,top=.82,bottom=.095,hspace=.40,wspace=.13)
fig.text(.06,.969,'UFCP / REV01.B.4  •  FMG 1.164.0',fontsize=11,color='#68635b',weight='bold');fig.text(.06,.938,'Natural cavern atlas',fontsize=27,weight='bold',color='#282c2c');fig.text(.06,.908,f"{sum(s['sites'] for s in stats)} terrain sites  /  {sum(s['open'] for s in stats)} open chambers  /  {sum(s['passages'] for s in stats)} open passages  /  {sum(s['networks'] for s in stats)} separate networks",fontsize=12,color='#4f5553')
for row,(l,m,st,ref) in enumerate(zip(cave['layers'],terrain['layers'],stats,r['layers'])):
 p=np.array([c['point'] for c in m['cells']]);ch=l['chambers'];
 for col,ax in enumerate(axs[row]):
  ax.set_facecolor('#292b30');ax.set_xlim(0,240);ax.set_ylim(160,0);ax.set_aspect('equal');ax.set_xticks([]);ax.set_yticks([]);[s.set_visible(False) for s in ax.spines.values()]
  for state,color,width in [('obstructed','#bc5b59',.9),('open','#e0b97b',1.45)]:
   lines=[(p[e['a']],p[e['b']]) for e in l['passages'] if e['state']==state];ax.add_collection(LineCollection(lines,colors=color,linewidths=width,linestyles='dashed' if state=='obstructed' else 'solid',alpha=.85,zorder=1))
  for i,c in enumerate(ch):
   if c['state']=='solid':color='#63656a';size=9;marker='.'
   elif c['state']=='collapsed':color='#dd7069';size=25;marker='x'
   else:
    color='#e8c68b' if col!=1 else hsv_to_rgb(((c['network']*.381966)%1,.48,.92));size=45 if c['great'] else 21;marker='o'
    if col==2:color='#71c1a1' if c['habitatPotential'] else '#978a76'
   ax.scatter(*p[i],s=size,c=[color],marker=marker,linewidths=.65,edgecolors='#efe1bb' if c['state']=='open' else None,zorder=3)
  if col==0:title=f"U{l['id']}  ·  {ref['nominalDepth']:,} ft  /  {st['open']} open"
  elif col==1:title=f"{st['networks']} networks  /  {st['isolated']} isolated"
  else:title=f"{st['habitat']} physical habitat candidates"
  ax.set_title(title,loc='left',fontsize=10.5,weight='bold',color='#343a39',pad=7)
  if row==0:ax.text(.02,1.22,['CHAMBER STATES','CONNECTED COMPONENTS','HABITAT POTENTIAL'][col],transform=ax.transAxes,fontsize=10,weight='bold',color='#636e69')
legend=[Line2D([0],[0],marker='.',color='#63656a',lw=0,label='Solid rock',markersize=10),Line2D([0],[0],marker='o',color='#e8c68b',lw=0,label='Open chamber',markersize=6),Line2D([0],[0],marker='o',color='#e8c68b',lw=0,label='Great chamber (larger marker)',markersize=10),Line2D([0],[0],marker='x',color='#dd7069',lw=0,label='Collapsed',markersize=7),Line2D([0],[0],color='#d0a468',lw=2,label='Open passage'),Line2D([0],[0],color='#bc5b59',lw=1.5,ls='--',label='Obstruction'),Line2D([0],[0],marker='o',color='#71c1a1',lw=0,label='Physical habitat candidate',markersize=7)]
fig.legend(handles=legend,loc='lower center',bbox_to_anchor=(.5,.045),ncol=4,frameon=False,fontsize=9)
fig.text(.06,.019,'Actual deterministic pilot data. Site markers and links are schematic; widths and chamber volumes are modeled proxies. Hydrology, atmosphere and vertical passages are not generated.',fontsize=8.5,color='#555b58')
fig.savefig(root/'pilot-atlas.png',dpi=155,bbox_inches='tight',pad_inches=.18);plt.close(fig)
