import json
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from matplotlib.patches import FancyBboxPatch
from matplotlib.colors import to_rgba
root=Path(__file__).resolve().parent
r=json.loads((root/'pilot-registry.json').read_text()); edited=json.loads((root/'pilot-edited-registry.json').read_text())
v=r['vertical']; ve=edited['vertical']; stats=json.loads((root/'pilot-summary.json').read_text())
col={'entrance':'#f4ce80','sinkhole':'#ee9762','naturalShaft':'#be9ade','spring':'#65d6e3','constructedEntrance':'#69d6a7','stairway':'#69d6a7','constructedShaft':'#69d6a7','closed':'#ed7f81','foot':'#69d6a7','climb':'#f4ce80','isolated':'#858c9a','water':'#68d1ec'}
def point(e):return r['points'][e['cell']] if e['layer']==0 else r['terrain']['layers'][e['layer']-1]['cells'][e['cell']]['point']
def draw(ax,k,mode,z):
    ax.set_facecolor('#222e39');ax.set_aspect('equal');ax.set_xlim(0,240);ax.set_ylim(160,0);ax.set_xticks([]);ax.set_yticks([])
    for s in ax.spines.values():s.set_visible(False)
    layer=r['terrain']['layers'][k-1]; caves=r['caverns']['layers'][k-1]; water=z['layers'][k-1]['cells']
    for i,p in enumerate(r['points']):
        if not v['land'][i]:ax.scatter(*p,s=20,marker='s',color='#324f61',alpha=.55,zorder=0)
    for passage in caves['passages']:
        if passage['state']=='open':
            a,b=[layer['cells'][passage[j]]['point'] for j in ('a','b')];ax.plot([a[0],b[0]],[a[1],b[1]],color='#66727c',lw=.5,alpha=.6,zorder=1)
    for i,(c,w,ch) in enumerate(zip(layer['cells'],water,caves['chambers'])):
        p=c['point'];opened=ch['state']=='open'
        if not opened: color='#454e58'; size=7
        elif mode=='access':color=col['foot'] if w['footSurface'] else col['climb'] if w['climbSurface'] else col['isolated'];size=26
        elif mode=='water':color='#4e9dce' if w['waterDepth']>0 else '#c1b39b';size=24
        else:color='#b9b4a6';size=20
        ax.scatter(*p,s=size,color=color,edgecolors='none',zorder=2)
    for l in z['links']:
        if k not in [l['a']['layer'],l['b']['layer']]:continue
        if mode=='water' and not (l['annualTransfer']>0 or l['infiltration']>0):continue
        if mode=='access' and not l['access'] in ['foot','climb']:continue
        a,b=point(l['a']),point(l['b']);p=a if l['a']['layer']==k else b
        color=col['closed'] if not l['open'] else col['water'] if mode=='water' else col[l['access']] if mode=='access' else col[l['kind']]
        marker='x' if not l['open'] else '^' if l['a']['layer']==0 else 'D'
        ax.plot([a[0],b[0]],[a[1],b[1]],color=color,lw=1.25,alpha=.9,zorder=3)
        ax.scatter(*p,s=48,marker=marker,facecolors='none' if marker!='x' else color,edgecolors=color,linewidths=1.15,zorder=4)
        if l['annualTransfer']>0 and mode=='water':
            src,dst=point(l['source']),point(l['target']);ax.annotate('',xy=dst,xytext=src,arrowprops={'arrowstyle':'->','color':'#effbff','lw':1.5},zorder=5);ax.scatter(*p,s=80,facecolors='none',edgecolors='#effbff',linewidths=1.2,zorder=6)
fig,axes=plt.subplots(4,4,figsize=(16,12.4));fig.patch.set_facecolor('#f3f0e9');fig.subplots_adjust(left=.065,right=.98,top=.84,bottom=.115,hspace=.29,wspace=.1)
fig.text(.065,.965,'UFCP / REV01.B.6  •  FMG 1.164.0',fontsize=11,weight='bold',color='#56616c')
fig.text(.065,.933,'Surface connections & vertical geography',fontsize=26,weight='bold',color='#253544')
fig.text(.065,.901,f"{len(v['links'])} modeled links   /   {sum(l['annualTransfer']>0 for l in v['links'])} active overflow links   /   {sum(s['climb'] for s in stats['default']['layers'])} surface-reachable chambers (climbing included)",fontsize=12,color='#455767')
fig.text(.065,.877,'Natural generation compared with three manual construction/sealing edits on identical geography.',fontsize=10.5,color='#56616c')
for k in range(1,5):
    for j,(mode,z) in enumerate([('connections',v),('water',v),('access',v),('access',ve)]):draw(axes[k-1,j],k,mode,z)
    a=axes[k-1,0];a.set_ylabel(f"U{k}\n{r['layers'][k-1]['nominalDepth']:,} ft",rotation=0,labelpad=24,va='center',ha='right',fontsize=10,color='#324656',weight='bold')
    for j,sc in [(2,'default'),(3,'edited')]:
        st=stats[sc]['layers'][k-1];axes[k-1,j].text(.02,.03,f"Foot {st['foot']} / climb-inclusive {st['climb']}",transform=axes[k-1,j].transAxes,fontsize=8,color='#f4f0e4',bbox={'facecolor':'#222e39','alpha':.85,'edgecolor':'none','pad':2})
for j,t in enumerate(['Natural connections','Recharge & active transfers','Natural surface access','Edited surface access']):axes[0,j].set_title(t,fontsize=11,weight='bold',color='#324656',pad=8)
handles=[Line2D([0],[0],marker='^',color='none',markerfacecolor='none',markeredgecolor=col['entrance'],label='Entrance'),Line2D([0],[0],marker='^',color='none',markerfacecolor='none',markeredgecolor=col['sinkhole'],label='Sinkhole'),Line2D([0],[0],marker='D',color='none',markerfacecolor='none',markeredgecolor=col['naturalShaft'],label='Shaft'),Line2D([0],[0],marker='^',color='none',markerfacecolor='none',markeredgecolor=col['spring'],label='Spring'),Line2D([0],[0],marker='o',color=col['water'],label='Water link'),Line2D([0],[0],marker='o',color='none',markerfacecolor=col['foot'],markeredgecolor=col['foot'],label='Foot access'),Line2D([0],[0],marker='o',color='none',markerfacecolor=col['climb'],markeredgecolor=col['climb'],label='Climbing access'),Line2D([0],[0],marker='o',color='none',markerfacecolor=col['isolated'],markeredgecolor=col['isolated'],label='No surface access')]
fig.legend(handles=handles,loc='lower center',bbox_to_anchor=(.52,.065),ncol=4,frameon=False,fontsize=10)
fig.text(.065,.038,'Data-derived plan views. Lines connect modeled endpoints; no detailed passage geometry or native surface river changes are implied.',fontsize=9.5,color='#56616c')
fig.savefig(root/'pilot-atlas.png',dpi=160,facecolor=fig.get_facecolor());plt.close(fig)
