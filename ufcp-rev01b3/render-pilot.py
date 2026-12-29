import json
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.lines import Line2D
from matplotlib.patches import Patch
from matplotlib.colors import LinearSegmentedColormap, Normalize
root=Path(__file__).resolve().parent
r=json.loads((root/'pilot-registry.json').read_text());t=r['terrain'];ref=np.array(r['referenceElevation']);n=sum(len(l['cells']) for l in t['layers']);edges=sum(len(l['edges']) for l in t['layers']);barriers=sum(e['barrier'] for l in t['layers'] for e in l['edges'])
colors={'competent':'#8c959b','weak':'#ad8057','soluble':'#d6cda2','fractured':'#b55e65'}
cmap=LinearSegmentedColormap.from_list('relief',['#f1e5bb','#d8af70','#bd784c','#8b4a62','#4b315b'])
fig,axs=plt.subplots(4,3,figsize=(14,15.5));fig.patch.set_facecolor('#faf8f3');fig.subplots_adjust(left=.055,right=.95,top=.88,bottom=.085,hspace=.45,wspace=.24)
fig.text(.055,.966,'UFCP / REV01.B.3',fontsize=11,color='#606c68',weight='bold');fig.text(.055,.936,'Independent subterranean terrain atlas',fontsize=25,weight='bold',color='#24302d');fig.text(.055,.910,f'{len(ref)} original references  •  {n} independent terrain sites  •  {edges} edges  •  {barriers} structural barriers',fontsize=11,color='#53605a')
for row,(layer,source) in enumerate(zip(t['layers'],r['layers'])):
 cells=layer['cells'];p=np.array([c['point'] for c in cells]);el=ref[[c['reference'] for c in cells]]
 for col,ax in enumerate(axs[row]):
  ax.set_facecolor('#eeebe4');ax.set_xlim(0,240);ax.set_ylim(160,0);ax.set_aspect('equal');ax.set_xticks([]);ax.set_yticks([]);[s.set_visible(False) for s in ax.spines.values()]
  if col==0:
   for typ,color,width in [('normal','#aaa69d',.7),('boundary','#ba9351',1.0),('barrier','#d6534a',1.5)]:
    selected=[(p[e['a']],p[e['b']]) for e in layer['edges'] if ('barrier' if e['barrier'] else 'boundary' if e['boundary'] else 'normal')==typ]
    ax.add_collection(LineCollection(selected,colors=color,linewidths=width,alpha=.9,zorder=1))
   ax.scatter(p[:,0],p[:,1],s=20,c=[colors[c['terrain']] for c in cells],edgecolors='#4f504c',linewidths=.25,zorder=2)
   v=[c['fromCell'] if c['fromLayer']==layer['id'] else c['toCell'] for c in t['connections'] if layer['id'] in (c['fromLayer'],c['toLayer'])]
   if v:ax.scatter(p[v,0],p[v,1],marker='+',c='#0097b5',s=45,linewidths=1.4,zorder=3)
   ax.set_title(f"U{layer['id']}  ·  {source['nominalDepth']:,} ft | {len(cells)} sites",loc='left',fontsize=11,weight='bold',color='#29342f')
  else:
   key='floorDepth' if col==1 else 'ceilingDepth';v=el-np.array([c[key] for c in cells]);norm=Normalize(vmin=v.min(),vmax=v.max());sc=ax.scatter(p[:,0],p[:,1],c=v,cmap=cmap,norm=norm,s=29,edgecolors='none')
   ax.set_title('Floor elevation' if col==1 else 'Ceiling elevation',loc='left',fontsize=11,weight='bold',color='#29342f');cb=fig.colorbar(sc,ax=ax,orientation='horizontal',fraction=.052,pad=.045,aspect=32);cb.set_ticks([v.min(),v.max()]);cb.set_ticklabels([f'{v.min():,.0f} ft',f'{v.max():,.0f} ft']);cb.ax.tick_params(labelsize=8,length=0);cb.outline.set_visible(False)
legend=[Patch(facecolor=c,edgecolor='#444',label=k.capitalize()) for k,c in colors.items()]+[Line2D([0],[0],color='#ba9351',lw=1.4,label='Formation boundary'),Line2D([0],[0],color='#d6534a',lw=1.7,label='Structural barrier'),Line2D([0],[0],color='#0097b5',marker='+',lw=0,label='Vertical candidate')];fig.legend(handles=legend,loc='lower center',bbox_to_anchor=(.5,.038),ncol=4,frameon=False,fontsize=9)
fig.text(.055,.017,'Actual generated pilot data. Elevations are relative to sea level; terrain envelopes and structural links do not establish voids or navigable passages.',fontsize=9,color='#53605a')
fig.savefig(root/'pilot-atlas.png',dpi=150,bbox_inches='tight',pad_inches=.18);plt.close(fig)
