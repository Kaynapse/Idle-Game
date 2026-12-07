import random, math, sys
def run(P, minutes=60, seed=1, report=(5,10,20,30,60)):
    random.seed(seed)
    L=1; xp=0; gold=0; st={'str':0,'vit':0}
    best=-1; idx=0
    w_ilvl=0; w_r=1.0; s_ilvl=0; s_r=1.0
    t=0; out=[]
    def chap(i): return i//10
    def eHP(i): return P['ehp0']*P['eg']**i*P['ecj']**chap(i)
    def eD(i): return P['ed0']*P['edg']**i*P['edj']**chap(i)
    def W(il,r): return P['w0']*P['ig']**il*P['icj']**chap(il)*r
    def SH(il,r): return P['s0']*P['ig']**il*P['icj']**chap(il)*r
    def stats():
        dmg=W(w_ilvl,w_r)*0.85*(1+0.05*(L-1))*(1+0.1*st['str'])
        hp=(100+SH(s_ilvl,s_r))*(1+0.03*(L-1))*(1+0.1*st['vit'])
        return dmg, dmg*1.2*1.05, hp
    def rar():
        r=random.random()*100
        return 1.0 if r<70 else 1.3 if r<92 else 1.7 if r<99 else 2.3
    def can_clear(i):
        dmg,dps,hp=stats()
        boss=(i%10==9)
        kr=min(dps/eHP(i)*0.7, 1/P['spawn'])
        if boss:
            T=eHP(i)*14/(dps*0.7)
            inc=(eD(i)*3+2*eD(i))/1.2*0.9
        else:
            T=10/kr; inc=min(4,3+chap(i))*eD(i)/1.2*0.9
        net=inc-hp*0.02
        return net<=0 or net*T<hp, kr
    target=set(report)
    for sec in range(minutes*60):
        ok,kr=can_clear(idx)
        # progress stage
        if not hasattr(run,'acc'): pass
        kills=kr
        g=P['gold0']*P['gg']**idx*kills; gold+=g
        xp+=P['xp0']*P['xg']**idx*kills
        while xp>=P['xn0']*P['xng']**(L-1): xp-=P['xn0']*P['xng']**(L-1); L+=1
        # drops
        if random.random()<kills*P['drop']:
            k=random.randrange(3); r=rar()
            if k<2:
                if W(idx,r)>W(w_ilvl,w_r): w_ilvl,w_r=idx,r
            else:
                if SH(idx,r)>SH(s_ilvl,s_r): s_ilvl,s_r=idx,r
        # training
        for k in ('str','vit'):
            c=P['tc0']*P['tcg']**st[k]
            if gold>=c: gold-=c; st[k]+=1
        # advance: stage takes 10/kr seconds
        run.prog=getattr(run,'prog',0)+ (kr/10 if idx%10!=9 else 0)
        if idx%10==9:
            dmg,dps,hp=stats(); run.prog+= dps*0.7/(eHP(idx)*14)
        if run.prog>=1:
            run.prog=0
            if ok: best=max(best,idx); idx+=1
            else: idx=max(idx-(idx%10),0) if idx%10==9 else idx  # stuck: farm (stay)
        if (sec+1)%60==0 and (sec+1)//60 in target:
            dmg,dps,hp=stats()
            out.append(f"{(sec+1)//60:>3}m stage {idx//10+1}-{idx%10+1:<2} lvl {L:<3} dmg {dmg:>10.0f} hp {hp:>9.0f} str {st['str']} vit {st['vit']} wIlvl {w_ilvl}")
    run.prog=0
    return out
OLD=dict(ehp0=12,eg=1.15,ecj=1,ed0=1.6,edg=1.14,edj=1,w0=10,s0=30,ig=1.15,icj=1,gold0=1,gg=1.12,xp0=1,xg=1.13,xn0=20,xng=1.18,drop=0.08,tc0=10,tcg=1.5,spawn=0.9)
if __name__=='__main__':
    print('\n'.join(run(OLD)))
