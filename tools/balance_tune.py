from balance_sim import run, OLD
NEW=dict(OLD, eg=1.10, ecj=1.5, edg=1.09, edj=1.5, ig=1.08, icj=1.0, gg=1.10, xg=1.10, xn0=30, xng=1.25, drop=0.03, tc0=15, tcg=1.6, spawn=1.3)
print('\n'.join(run(NEW, minutes=180, report=(5,10,20,30,60,120,180))))
