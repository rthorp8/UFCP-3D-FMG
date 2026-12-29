import json, numpy as np, matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from matplotlib.patches import Patch
from matplotlib.collections import LineCollection
from pathlib import Path
root=Path(__file__).resolve().parent
r=json.loads((root/'pilot-registry.json').read_text());g=r['geology'];p=np.array(r['points']);colors={m['id']:m['color'] for m in g['catalog']};names={m['id']:m['name'] for m in g['catalog']}
fig,axs=plt.subplots(2,2,figsize=(12,9.6));fig.patch.set_facecolor('#f9f7f3');fig.subplots_adjust(left=.065,right=.95,top=.82,bottom=.23,hspace=.29,wspace=.13)
fig.text(.065,.955,'UFCP  /  REV01.B.2',fontsize=11,color='#5d645e',weight='bold');fig.text(.065,.915,'Subterranean geological atlas',fontsize=25,weight='bold',color='#252c29');fig.text(.065,.877,f"Deterministic {len(p)}-cell reference grid  •  {len(p)*len(g['layers'])} layer cells  •  {len(g['faults'])} fault candidates",fontsize=11,color='#505a54')
for ax,l,geom in zip(axs.flat,g['layers'],r['layers']):
 ax.set_facecolor('#ede9e0');ax.scatter(p[:,0],p[:,1],c=[colors[m] for m in l['material']],marker='s',s=200,edgecolors='#f9f7f3',linewidth=.6,zorder=2)
 ax.add_collection(LineCollection([(p[f['a']],p[f['b']]) for f in g['faults']],colors='#b62824',linewidths=.95,alpha=.85,zorder=3));ax.set_title(f"U{l['id']}  |  {geom['nominalDepth']:,} ft nominal depth",loc='left',fontsize=12,weight='bold',color='#28302b');ax.set_aspect('equal');ax.set_xlim(0,240);ax.set_ylim(160,0);ax.set_xticks([]);ax.set_yticks([]);[s.set_visible(False) for s in ax.spines.values()]
legend=[Patch(facecolor=colors[i],edgecolor='#aaa39b',label=names[i]) for i in colors]+[Line2D([0],[0],color='#b62824',lw=1.6,label='Fault candidate')];fig.legend(handles=legend,loc='lower center',bbox_to_anchor=(.5,.073),ncol=5,frameon=False,fontsize=9,columnspacing=1.6)
fig.text(.065,.038,'Rock color = sampled column interval at layer midpoint. Red links = procedural fault-edge candidates. Synthetic grid; not a surveyed or native playable map.',fontsize=9,color='#505a54')
fig.savefig(root/'pilot-atlas.png',dpi=180,bbox_inches='tight',pad_inches=.18);plt.close(fig)
