import json, pathlib, numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import BoundaryNorm, ListedColormap
from matplotlib.lines import Line2D
p=pathlib.Path(__file__).parent
q=json.loads((p/'pilot-registry.json').read_text()); managed=json.loads((p/'pilot-managed-registry.json').read_text()); s=json.loads((p/'pilot-summary.json').read_text())
fig,axs=plt.subplots(4,5,figsize=(19,12),layout='constrained',facecolor='#f5f3ed')
fig.suptitle('UFCP 3D / REV01.B.7 — SUBTERRANEAN ENVIRONMENTAL ATLAS',fontsize=22,weight='bold',color='#253641')
cols=['Annual temperature (°C)','Air quality index','Relative humidity (%)','Illumination index','Habitat screening']
for k,(row,mesh,cave,env,edited,stat) in enumerate(zip(axs,q['terrain']['layers'],q['caverns']['layers'],q['environment']['layers'],managed['environment']['layers'],s['natural']['layers'])):
    pts=np.array([x['point'] for x in mesh['cells']]); cs=env['cells']; air=np.array([x['atmosphere']>=0 for x in cs]); flooded=np.array([x['climate']=='flooded' for x in cs]); solid=~(air|flooded)
    for j,ax in enumerate(row):
        ax.set_facecolor('#e8e5dd');ax.set_aspect('equal');ax.set_xlim(0,240);ax.set_ylim(160,0);ax.set_xticks([]);ax.set_yticks([])
        for sp in ax.spines.values():sp.set_color('#b5b1a7')
        if k==0:ax.set_title(cols[j],fontsize=12,weight='bold',pad=9)
        if j==0:ax.set_ylabel(f'U{k+1}  /  {q["layers"][k]["nominalDepth"]:,.0f} ft\n{stat["airChambers"]} air-containing chambers',fontsize=11,weight='bold')
        for e in cave['passages']:
            if e['state']=='open':ax.plot(pts[[e['a'],e['b']],0],pts[[e['a'],e['b']],1],color='#a7a299',lw=.55,zorder=1)
        ax.scatter(*pts[solid].T,s=9,c='#9a9790',alpha=.6,zorder=2)
        ax.scatter(*pts[flooded].T,s=24,c='#344886',marker='s',edgecolors='white',linewidths=.35,zorder=3)
        if j<4:
            field=['temperature','airQuality','humidity','light'][j];vals=np.array([c[field] for c in cs]);
            if j==0:
                cmap=ListedColormap(['#344d98','#6aabcc','#c8d4a0','#d6a060','#b84948']);norm=BoundaryNorm([-200,0,10,24,35.00001,1000],5)
            else:
                cmap=['','viridis','Blues','magma'][j];norm=plt.Normalize(0,100)
            m=ax.scatter(*pts[air].T,c=vals[air],s=39,cmap=cmap,norm=norm,edgecolors='#343a3b',linewidths=.3,zorder=4)
            if k==3:
                bar=fig.colorbar(m,ax=ax,orientation='horizontal',fraction=.065,pad=.025,aspect=24)
                if j==0:bar.set_ticks([ -100,5,17,29,500],labels=['<0','0–10','10–24','24–35','>35'])
                bar.ax.tick_params(labelsize=8)
        else:
            ok=np.array([c['habitatPotential'] for c in cs]); phys=np.array([c['habitatPotential'] for c in q['vertical']['layers'][k]['cells']]); newly=np.array([c['habitatPotential'] for c in edited['cells']])&~ok
            ax.scatter(*pts[air&~phys].T,s=19,c='#a98a87',edgecolors='none');ax.scatter(*pts[phys&~ok].T,s=34,c='#d6a05e',edgecolors='#65574a',linewidths=.4);ax.scatter(*pts[ok].T,s=62,c='#258a6b',edgecolors='white',linewidths=.7);ax.scatter(*pts[newly].T,s=112,c='#65d7ca',edgecolors='#1d625a',linewidths=1.2,marker='*',zorder=5)
            ax.text(.98,.02,f'{sum(ok)} natural / {sum(ok|newly)} managed',ha='right',va='bottom',fontsize=9,transform=ax.transAxes,bbox=dict(facecolor='#f5f3ed',edgecolor='none',alpha=.9,pad=3))
fig.legend(handles=[Line2D([],[],marker='o',linestyle='',color='#9a9790',label='Solid / collapsed'),Line2D([],[],marker='s',linestyle='',color='#344886',label='No modeled air'),Line2D([],[],marker='o',linestyle='',color='#d6a05e',label='B.6 habitat, fails B.7'),Line2D([],[],marker='o',linestyle='',color='#258a6b',label='Natural B.7 habitat'),Line2D([],[],marker='*',linestyle='',color='#65d7ca',label='Additional managed candidate')],loc='outside lower center',ncol=5,frameon=False,fontsize=10)
fig.savefig(p/'pilot-atlas.png',dpi=155,bbox_inches='tight');plt.close(fig)
