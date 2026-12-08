"""Browser tests for the game. Run before every commit:

    python tests/run_tests.py              all tests
    python tests/run_tests.py sheet boss   only tests whose name contains "sheet" or "boss"

Needs Python 3 and Playwright, once:  pip install playwright  &&  python -m playwright install chromium
Tests run side by side, each in its own browser context; output is printed in a fixed order.
Exits with code 1 if any test fails. Takes about 15 seconds.
"""
import asyncio, contextvars, json, os, re, sys, time
sys.stdout.reconfigure(errors='backslashreplace')  # Windows consoles can't print every symbol
from pathlib import Path
from playwright.async_api import async_playwright

GAME = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()
KEY = 'idleRpg_v0'
NOW = int(time.time() * 1000)
results = []
_out = contextvars.ContextVar('out', default=None)  # each running test collects its own lines, printed in order


def check(name, ok, detail=''):
    results.append(ok)
    line = ('PASS ' if ok else 'FAIL ') + name + ('' if ok else f'  ({detail})')
    buf = _out.get()
    buf.append(line) if buf is not None else print(line)


async def booted(page):
    """Wait until the game has booted and drawn its HUD once (replaces fixed sleeps after loading)."""
    await page.wait_for_function("typeof R==='object'&&document.getElementById('hptxt').textContent!=='HP'")


async def open_game(browser, init_script=''):
    """Open the game in a fresh browser context; returns (page, list of page errors)."""
    ctx = await browser.new_context(viewport={'width': 400, 'height': 900})
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    if init_script:
        await page.add_init_script(init_script)
    await page.goto(GAME)
    await booted(page)
    return page, errors


def seed(save):
    """Init script that puts a save on the device once (not again on reload)."""
    return ("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');"
            f"localStorage.setItem('{KEY}',JSON.stringify({json.dumps(save)}));}}")


def save_v5(best, level, last_save, gold=0):
    item = lambda i, kind, extra: {'id': i, 'kind': kind, 'ilvl': 0, 'rar': 0, 'aff': {}, **extra}
    return {'v': 5, 'gold': gold, 'level': level, 'xp': 0, 'chapter': 1, 'stage': 1, 'best': best, 'autoPush': True,
            'training': {'str': 0, 'vit': 0, 'haste': 0, 'prec': 0, 'fer': 0}, 'autoSalv': 0,
            'mastery': {p: {'lvl': 0, 'xp': 0} for p in ('greatsword', 'shield', 'blunt')},
            'picks': {'greatsword': {}, 'shield': {}, 'blunt': {}}, 'bossDay': {'d': '', 'c': {}},
            'equip': {'weapon': item('a', 'greatsword', {'val': 10, 'hp': 18}),
                      'shield': item('b', 'shield', {'val': 30, 'block': 0.1})},
            'inv': [], 'lastSave': last_save}


async def test_boot_and_fight(browser):
    page, errors = await open_game(browser)
    try:
        await page.wait_for_function('R.kills>0||S.best>=0', timeout=20000)
        kills_or_cleared = True
    except Exception:
        kills_or_cleared = False
    check('boots and the hero kills enemies', kills_or_cleared and not errors, errors or 'no kills after 20s')
    for tab in ('hero', 'mastery', 'gear'):
        await page.click(f'[data-tab={tab}]')
        await page.wait_for_timeout(200)
        text = await page.inner_text('#panel')
        check(f'{tab} tab renders', len(text) > 20 and not errors, errors or 'empty panel')
    await page.click('[data-a=help]')
    shown = await page.is_visible('#modal.show')
    await page.click('[data-a=closeModal]')
    check('help opens and closes', shown and not await page.is_visible('#modal.show') and not errors, errors)
    await page.context.close()


async def test_old_save_migrates(browser):
    # A v2 save: no extra stats, greatsword without HP, missing training stats.
    it = lambda i, k, il, r: {'id': i, 'kind': k, 'ilvl': il, 'rar': r,
                              'val': (30 if k == 'shield' else 10) * 1.08 ** il * [1, 1.3, 1.7, 2.3][r],
                              **({'block': 0.1 + 0.02 * r} if k == 'shield' else {})}
    old = {'v': 2, 'gold': 5000, 'level': 5, 'xp': 0, 'chapter': 1, 'stage': 5, 'best': 8, 'autoPush': True,
           'training': {'str': 2, 'vit': 1},
           'mastery': {'greatsword': {'lvl': 3, 'xp': 0}, 'shield': {'lvl': 1, 'xp': 0}, 'blunt': {'lvl': 0, 'xp': 0}},
           'picks': {'greatsword': {}, 'shield': {}, 'blunt': {}},
           'equip': {'weapon': it('w', 'greatsword', 3, 0), 'shield': it('s', 'shield', 3, 1)},
           'inv': [it('i1', 'blunt', 8, 2), it('i2', 'greatsword', 9, 1)], 'lastSave': NOW}
    page, errors = await open_game(browser, seed(old))
    st = await page.evaluate('({v:S.v,level:S.level,best:S.best,gold:S.gold,haste:S.training.haste,'
                             'gsHp:S.equip.weapon.hp,affs:S.inv.every(i=>i.aff&&Object.keys(i.aff).length===i.rar)})')
    ok = (st['v'] >= 5 and st['level'] == 5 and st['best'] == 8 and st['gold'] >= 5000
          and st['haste'] == 0 and st['gsHp'] > 0 and st['affs'])
    check('old save (v2) migrates and keeps progress', ok and not errors, errors or st)
    await page.click('[data-tab=gear]')
    await page.click('[data-a=equip] >> nth=0')
    await page.wait_for_timeout(1000)
    check('equipping from the bag works', not errors, errors)
    await page.context.close()


async def test_offline(browser):
    page, errors = await open_game(browser, seed(save_v5(4, 3, NOW - 3 * 3600 * 1000)))
    modal = await page.inner_text('#mcard') if await page.is_visible('#modal.show') else ''
    gold = await page.evaluate('S.gold')
    check('offline progress after 3h away', 'While you were away' in modal and gold > 0 and not errors,
          errors or f'modal={modal[:40]!r} gold={gold}')
    await page.context.close()


async def test_offline_cap(browser):
    # 30h away: only 24h counts. The hero easily out-kills stage 1-5, so kills sit at the kill-rate cap: 0.15/s * 24h.
    page, errors = await open_game(browser, seed(save_v5(4, 3, NOW - 30 * 3600 * 1000)))
    modal = await page.inner_text('#mcard') if await page.is_visible('#modal.show') else ''
    kills24, kills30, cap = await page.evaluate(
        '[fmt(Math.floor(OFFLINE_MAX_KPS*24*3600)),fmt(Math.floor(OFFLINE_MAX_KPS*30*3600)),OFFLINE_CAP_S]')
    ok = (cap == 24 * 3600 and '24h 0m away' in modal and '24h cap reached' in modal
          and kills24 in modal and kills30 not in modal)
    check('offline: 30h away gives exactly 24h of progress, modal shows the 24h cap', ok and not errors,
          errors or f'modal={modal[:120]!r} expected kills {kills24}')
    await page.click('[data-a=closeModal]')
    await page.click('[data-tab=hero]')
    await page.click('.seg [data-k=stats]')
    await page.wait_for_timeout(200)
    hero = await page.inner_text('#panel')
    check('offline: Hero tab shows the 24h cap', '24h cap' in hero, hero[-200:])
    await page.context.close()


# Weak, unkillable hero: the boss can never die and neither can he, so only the timer can end the fight.
BOSS_SETUP = 'S.equip.weapon.val=1e-6;R.hero.immune=1e9;'
STEP = '(s)=>{for(let k=0;k<s*20;k++)update(0.05);}'


async def boss_case(browser, best):
    save = save_v5(best, 3, NOW)
    save.update(stage=10, autoPush=True)
    page, errors = await open_game(browser, seed(save))
    r = await page.evaluate(f'''()=>{{const step={STEP};{BOSS_SETUP}resetStage();R.hero.immune=1e9;
      step(59);const at59={{stage:S.stage,t:R.bossT}};
      step(2);const boss=R.enemies.find(e=>e.boss);
      return {{at59,stage:S.chapter+'-'+S.stage,push:S.autoPush,t:R.bossT,
        bossFull:!boss||boss.hp>boss.max*0.999,toast:document.getElementById('toasts').innerText}};}}''')
    await page.context.close()
    return r, errors


async def test_boss_timer(browser):
    r, err = await boss_case(browser, 8)  # boss 1-10 never cleared
    ok = (r['at59']['stage'] == 10 and r['stage'] == '1-9' and r['push'] is False
          and "Time's up! The chapter 1 boss survived." in r['toast'])
    check('boss timer: never-cleared boss sends you back one stage in Farming', ok and not err, err or r)
    r, err = await boss_case(browser, 9)  # boss 1-10 already cleared
    ok = (r['at59']['stage'] == 10 and r['stage'] == '1-10' and r['push'] is True and r['t'] > 55
          and r['bossFull'] and "Time's up!" in r['toast'])
    check('boss timer: already-cleared boss restarts the stage', ok and not err, err or r)


async def test_boss_banner(browser):
    save = save_v5(68, 30, NOW)
    save.update(chapter=7, stage=10, autoPush=False)
    page, errors = await open_game(browser, seed(save))
    # Freeze the fight with the boss on the field, so the weak hero can't fall back to 7-9.
    await page.evaluate('update=()=>{};setIdx(69);spawnEnemy(true);')
    await page.wait_for_timeout(300)
    vis = lambda s: page.is_visible(s)
    shown = await vis('#bossui') and not await vis('#stwrap')
    name, t, hp = [await page.inner_text(s) for s in ('#bossname', '#bosstime', '#bosshp')]
    label, loot = await page.inner_text('#stagelbl'), await page.inner_text('#sttxt')
    purple = await page.evaluate("getComputedStyle(document.getElementById('bossbar')).backgroundImage")
    urgent = await page.evaluate("R.bossT=8;updateHud();document.getElementById('bosstime').classList.contains('urgent')")
    ok = (shown and name == 'Warlord of Chapter 7' and re.fullmatch(r'\d:\d\d', t) and ' / ' in hp
          and label == 'Stage 7-10 · Boss' and 'loot' in loot and '142, 90, 214' in purple and urgent)
    check('boss banner: name, purple HP bar and timer (red under 10s) on a boss stage; loot left, no stage bar',
          ok and not errors, errors or dict(shown=shown, name=name, t=t, hp=hp, label=label, loot=loot, purple=purple, urgent=urgent))
    await page.evaluate('setIdx(0)')
    await page.wait_for_timeout(300)
    hidden = not await vis('#bossui') and await vis('#stwrap') and await vis('#sttxt')
    check('boss banner: hidden on a normal stage, stage bar back', hidden and not errors, errors or hidden)
    await page.context.close()


async def test_hud(browser):
    page, errors = await open_game(browser)
    r = await page.evaluate("""()=>({skills:[...document.querySelectorAll('.slot.skill')].map(e=>e.textContent),
      locked:[...document.querySelectorAll('.tab.locked')].map(e=>e.textContent.trim()),
      slotH:Math.min(...[...document.querySelectorAll('.slot,#prev,#next')].map(e=>e.getBoundingClientRect().height)),
      tabH:Math.min(...[...document.querySelectorAll('.tab')].map(e=>e.getBoundingClientRect().height)),
      push:document.getElementById('push').classList.contains('on')})""")
    closed = not await page.is_visible('#panel')
    await page.click('[data-tab=gear]')
    await page.wait_for_timeout(400)
    opened = await page.is_visible('#panel') and await page.evaluate("document.querySelector('[data-tab=gear]').classList.contains('act')")
    await page.click('[data-tab=gear]')
    await page.wait_for_timeout(400)
    shut = not await page.is_visible('#panel')
    # damage numbers: never more than FX_TEXT_MAX at once, each gone after FX_TEXT_LIFE
    fx = await page.evaluate("""()=>{update=()=>{};R.fx=[];for(let k=0;k<20;k++)fxText(100,100,String(k),'#fff');
      const T=R.fx.filter(f=>f.k==='t');return {n:T.length,last:T[T.length-1].t,life:T[0].life,max:FX_TEXT_MAX,cfg:FX_TEXT_LIFE};}""")
    ok = (r['skills'] == ['Skill'] * 3 and r['locked'] == ['Soon', 'Soon'] and r['slotH'] >= 52 and r['tabH'] >= 44
          and r['push'] and closed and opened and shut and fx['n'] == fx['max'] == 6 and fx['last'] == '19' and fx['life'] == fx['cfg'] == 0.6)
    check('HUD: 3 skill slots, Auto-push slot, 2 locked nav slots; tabs open and close the panel; max 6 damage numbers',
          ok and not errors, errors or dict(r=r, closed=closed, opened=opened, shut=shut, fx=fx))
    await page.context.close()


SWIPE = """([dy,sel='#sheethead'])=>{const el=document.querySelector(sel),y=300,
  t=v=>new Touch({identifier:1,target:el,clientX:100,clientY:v}),
  ev=(type,v)=>el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,
    touches:v==null?[]:[t(v)],changedTouches:[t(v??y+dy)]}));
  ev('touchstart',y);for(let k=1;k<=6;k++)ev('touchmove',y+dy*k/6);ev('touchend',null);}"""


async def test_sheet(browser):
    ctx = await browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.goto(GAME)
    await booted(page)
    open_ = lambda: page.evaluate("document.getElementById('app').classList.contains('sheeton')")
    res = {}
    for tab, close in (('hero', 'tab'), ('mastery', 'x'), ('gear', 'strip'), ('hero', 'swipe'), ('gear', 'short')):
        await page.click(f'[data-tab={tab}]')
        await page.wait_for_timeout(350)
        title = await page.inner_text('#sheettitle')
        shown = await open_() and await page.is_visible('#panel') and title.lower() == tab
        if close == 'tab':
            await page.click(f'[data-tab={tab}]')
        elif close == 'x':
            await page.click('[data-a=closeSheet]')
        elif close == 'strip':
            await page.click('#cstrip')
        else:
            await page.evaluate(SWIPE, [120 if close == 'swipe' else 30])
        await page.wait_for_timeout(350)
        res[f'{tab}/{close}'] = (shown, await open_())
    # Swiping down inside a list that is scrolled down scrolls it; it never closes the sheet.
    await page.evaluate("for(let k=0;k<30;k++)S.inv.push(makeItem('blunt',k,0));dirty();")
    await page.wait_for_timeout(200)
    await page.evaluate("document.querySelector('#panel .scroll').scrollTop=300")
    await page.evaluate(SWIPE, [150, '#panel .item'])
    await page.wait_for_timeout(350)
    res['gear/scrolled-list'] = (True, not await open_())
    ok_close = all(sh and not still for k, (sh, still) in res.items() if not k.endswith('short'))
    short_stays = res['gear/short'] == (True, True)
    check('sheet: each tab opens its sheet; same tab, ✕, strip tap and swipe down close it; a short drag snaps back',
          ok_close and short_stays and not errors, errors or res)
    # Covers the arena, not the top strip or the nav; the game keeps running underneath; strip shows HP and progress.
    rects = {k: await page.evaluate(RECT, k) for k in ('#sheet', '#toprow', '#tabs', '#frame')}
    sh, fr = rects['#sheet'], rects['#frame']
    covers = (sh['t'] >= rects['#toprow']['b'] - 0.5 and sh['b'] <= rects['#tabs']['t'] + 0.5
              and sh['t'] <= fr['t'] and sh['b'] >= fr['b'] and sh['l'] <= fr['l'] and sh['r'] >= fr['r'])
    normal = await page.evaluate("""()=>({hp:document.getElementById('chptxt').textContent,prog:!document.getElementById('cprog').hidden,
      boss:!document.getElementById('cboss').hidden,time:!document.getElementById('ctime').hidden})""")
    await page.evaluate('S.best=69;setIdx(69);R.hero.immune=1e9;')
    await page.wait_for_timeout(1500)
    a = await page.evaluate('({t:R.bossT,pos:R.enemies.map(e=>[e.x,e.y])})')
    await page.wait_for_timeout(1200)
    b = await page.evaluate('({t:R.bossT,pos:R.enemies.map(e=>[e.x,e.y])})')
    running = b['t'] < a['t'] - 0.8 and a['pos'] and a['pos'] != b['pos']
    boss = await page.evaluate("""()=>({prog:!document.getElementById('cprog').hidden,boss:!document.getElementById('cboss').hidden,
      time:document.getElementById('ctime').hidden?'':document.getElementById('ctime').textContent,
      bar:getComputedStyle(document.querySelector('#cboss>i')).backgroundImage})""")
    strip = (' / ' in normal['hp'] and normal['prog'] and not normal['boss'] and not normal['time']
             and not boss['prog'] and boss['boss'] and re.fullmatch(r'\d:\d\d', boss['time']) and '142, 90, 214' in boss['bar'])
    check('sheet: covers the arena between top strip and nav; the fight keeps running; strip shows HP/progress, then boss HP + timer',
          covers and running and strip and not errors, errors or dict(rects=rects, a=a, b=b, normal=normal, boss=boss))
    # A fall flashes the strip; modals still show above an open sheet.
    await page.evaluate('R.fails=(R.fails||0)+1;updateHud();')
    flash = await page.evaluate("document.getElementById('cstrip').classList.contains('flash')")
    await page.click('[data-a=help]')
    top = await page.evaluate("""()=>{const m=document.getElementById('mcard').getBoundingClientRect();
      return document.getElementById('modal').contains(document.elementFromPoint(m.left+m.width/2,m.top+20));}""")
    check('sheet: a fall flashes the combat strip; help modal shows above the sheet', flash and top and not errors,
          errors or dict(flash=flash, top=top))
    await ctx.close()


async def test_enemy_roles(browser):
    page, errors = await open_game(browser)
    # Which roles can roll at each stage index (400 rolls each); also spawn real packs and check each is one role.
    seen = await page.evaluate('''()=>{const out={};for(const i of [5,9,10,19,20,29,30,45]){setIdx(i);const s=new Set();
        for(let k=0;k<400;k++)s.add(pickRole());out[i]=[...s].sort().join(',');}
      setIdx(30);let mixed=0;for(let k=0;k<100;k++){if(new Set(rollPack().map(s=>s.role)).size!==1)mixed++;}
      out.mixed=mixed;return out;}''')
    exp = {'5': 'grunt', '9': 'grunt', '10': 'grunt,rusher', '19': 'grunt,rusher', '20': 'brute,grunt,rusher',
           '29': 'brute,grunt,rusher', '30': 'brute,grunt,rusher,swarmer', '45': 'brute,grunt,rusher,swarmer'}
    check('roles: none spawn before their first stage, one role per pack',
          all(seen[k] == v for k, v in exp.items()) and seen['mixed'] == 0 and not errors, errors or seen)
    prog = await page.evaluate('''()=>{setIdx(30);R.enemies=[];spawnEnemy(false,100,100,'brute');kill(R.enemies[0],{});const a=R.kills;
        spawnEnemy(false,100,100,'swarmer');kill(R.enemies[1],{});const b=R.kills;updateHud();
        return [a,b,document.getElementById('sttxt').textContent];}''')
    check('roles: brute kill adds 2 progress, swarmer 0.5, counter rounds down',
          prog == [2, 2.5, '2/20'] and not errors, errors or prog)
    kb = await page.evaluate('''()=>{setIdx(30);S.equip.weapon=makeItem('blunt',0,0);S.picks.blunt={5:'knock'};R.enemies=[];
        spawnEnemy(false,150,180,'grunt');spawnEnemy(false,150,180,'brute');const [g,b]=R.enemies;
        for(const e of R.enemies){e.hp=e.max=1e9;}R.hero.x=180;R.hero.y=180;const st=stats();attack(g,st);attack(b,st);
        stunEnemy(b,1);stunEnemy(g,1);return {g:Math.hypot(g.vx,g.vy),b:Math.hypot(b.vx,b.vy),bs:b.stun,gs:g.stun};}''')
    check('roles: Knockback moves a grunt but not a brute; brute stuns last half as long',
          kb['g'] > 100 and kb['b'] == 0 and kb['bs'] == 0.5 and kb['gs'] == 1 and not errors, errors or kb)
    # Balance guard: HP and gold/XP per stage-progress point, averaged over packs by spawn weight, within ±10% of grunts only.
    avg = await page.evaluate('''()=>{const out={};for(const i of [0,10,20,30]){const open=Object.values(ENEMY_ROLES).filter(r=>r.from<=i);
        let p=0,hp=0,loot=0;for(const r of open){const n=(r.pack[0]+r.pack[1])/2*r.w;p+=n*r.prog;hp+=n*r.hp;loot+=n*r.loot;}
        out[i]=[+(hp/p).toFixed(3),+(loot/p).toFixed(3)];}return out;}''')
    print('     HP / gold per progress point by first stage index:', avg)
    check('roles: HP and gold per progress point stay within +/-10% of grunts',
          all(0.9 <= v <= 1.1 for pair in avg.values() for v in pair), avg)
    await page.context.close()


async def test_spawn_patterns(browser):
    page, errors = await open_game(browser)
    seen = await page.evaluate('''()=>{const out={};for(const i of [3,4,8,10,18,20,45]){setIdx(i);const s=new Set();
        for(let k=0;k<400;k++)s.add(pickWeighted(SPAWN_PATTERNS));out[i]=[...s].sort().join(',');}return out;}''')
    exp = {'3': 'pack', '4': 'pack,pincer', '8': 'pack,pincer', '10': 'pack,pincer,ring', '18': 'pack,pincer,ring',
           '20': 'burst,pack,pincer,ring', '45': 'burst,pack,pincer,ring'}
    check('patterns: none appear before their first stage', all(seen[k] == v for k, v in exp.items()) and not errors,
          errors or seen)
    ring = await page.evaluate('''()=>{setIdx(10);R.hero.x=ARENA_W/2;R.hero.y=ARENA_H/2;const sp=rollWave('ring'),n=sp.length,P=SPAWN_PATTERNS.ring;
        const d=sp.map(s=>Math.hypot(s.x-R.hero.x,s.y-R.hero.y)),gaps=sp.map((s,k)=>((sp[(k+1)%n].a-s.a)%(2*Math.PI)+2*Math.PI)%(2*Math.PI));
        const even=n>=6&&n<=8&&d.every(x=>Math.abs(x-P.radius)<0.01)&&gaps.every(g=>Math.abs(g-2*Math.PI/n)<1e-6)
          &&new Set(sp.map(s=>s.role)).size===1&&['grunt','rusher'].includes(sp[0].role);
        let inside=true;for(const [x,y] of [[15,15],[ARENA_W-15,20],[ARENA_W/2,ARENA_H-15],[12,200]]){R.hero.x=x;R.hero.y=y;
          for(const key of ['ring','burst','pincer','pack'])for(const s of rollWave(key)){const r=ENEMY_ROLES[s.role].r;
            if(s.x<r||s.y<r||s.x>ARENA_W-r||s.y>ARENA_H-r)if(key==='ring'||key==='burst')inside=false;}}
        return {even,inside};}''')
    check('patterns: ring spawns evenly around the hero, ring/burst always inside the arena',
          ring['even'] and ring['inside'] and not errors, errors or ring)
    # 10 min of game time on 4-5 with a hero that can't kill or die: the arena fills up, so the cap is really tested.
    cap = await page.evaluate('''()=>{S.autoPush=false;setIdx(34);S.equip.weapon.val=1e-9;const lim=5+Math.min(S.chapter,5);
        let worst=0;const used={};for(let k=0;k<12000;k++){R.hero.immune=1e9;update(0.05);
          const s=R.enemies.reduce((a,e)=>a+(e.boss?1:roleOf(e).slot),0)+(R.pending?slotsOf(R.pending.spots):0);
          worst=Math.max(worst,s);if(R.lastWave)used[R.lastWave]=(used[R.lastWave]||0)+1;R.lastWave=null;}
        // and with an instant-kill hero, so the big patterns fire often
        for(let k=0;k<12000;k++){update(0.05);const s=R.enemies.reduce((a,e)=>a+roleOf(e).slot,0);worst=Math.max(worst,s);
          if(R.lastWave)used[R.lastWave]=(used[R.lastWave]||0)+1;R.lastWave=null;for(const e of R.enemies)e.dead=true;R.enemies=[];}
        return {worst,lim,used};}''')
    check('patterns: the arena cap is never exceeded', cap['worst'] <= cap['lim'] and len(cap['used']) == 4 and not errors,
          errors or cap)
    boss = await page.evaluate('''()=>{S.autoPush=false;setIdx(29);S.equip.weapon.val=1e-9;const used=new Set();
        for(let k=0;k<6000;k++){R.hero.immune=1e9;R.bossT=1e9;update(0.05);if(R.lastWave)used.add(R.lastWave);R.lastWave=null;
          for(const e of R.enemies)if(!e.boss)e.dead=true;R.enemies=R.enemies.filter(e=>!e.dead);}
        return {stage:S.stage,used:[...used]};}''')
    check('patterns: boss stages only use packs', boss['stage'] == 10 and boss['used'] == ['pack'] and not errors,
          errors or boss)
    warn = await page.evaluate('''()=>{const out={};const W=Object.fromEntries(Object.entries(SPAWN_PATTERNS).map(([k,p])=>[k,p.w]));
        for(const key of ['ring','burst']){for(const k in SPAWN_PATTERNS)SPAWN_PATTERNS[k].w=k===key?1:0;
          setIdx(34);R.enemies=[];R.spawnT=0;update(0.05);const marked=!!R.pending&&R.pending.key===key&&R.enemies.length===0;draw();
          let t=0;while(!R.enemies.length&&t<3){update(0.05);t+=0.05;}out[key]={marked,t:+t.toFixed(2),n:R.enemies.length};}
        for(const k in W)SPAWN_PATTERNS[k].w=W[k];return out;}''')
    ok = all(w['marked'] and 0.5 <= w['t'] <= 0.7 and w['n'] > 0 for w in warn.values())
    check('patterns: ring/burst show markers first, enemies appear ~0.6s later', ok and not errors, errors or warn)
    await page.context.close()


async def test_boss_balance(browser):
    page, errors = await open_game(browser)
    b = await page.evaluate('''()=>{S.autoPush=false;setIdx(39);update(0.05);const b=R.enemies.find(e=>e.boss),i=stageIdx();
        const r={hpOk:b.max>=enemyHp(i)*BOSS.hp*0.9&&b.max<=enemyHp(i)*BOSS.hp*1.1,dmgOk:b.dmg===enemyDmg(i)*BOSS.dmg,
          spd:b.spd===BOSS.spd,r:b.r===BOSS.r};
        R.hero.immune=1e9;b.x=R.hero.x+5;b.y=R.hero.y;b.atkCd=0;b.stun=0;update(0.05);r.atk=Math.abs(b.atkCd-BOSS.atk)<0.06;
        const old=BOSS.hp;BOSS.hp=2;setIdx(39);update(0.05);const b2=R.enemies.find(e=>e.boss);r.edit=b2.max<=enemyHp(i)*2.2;BOSS.hp=old;
        return r;}''')
    check('boss: stats come from the BOSS table', all(b.values()) and not errors, errors or b)
    adds = await page.evaluate('''()=>{S.autoPush=false;setIdx(39);S.equip.weapon.val=1e-9;let most=0,seen=0;
        for(let k=0;k<6000;k++){R.hero.immune=1e9;R.bossT=1e9;update(0.05);const n=R.enemies.filter(e=>!e.boss).length;
          most=Math.max(most,n);seen+=n;}return {most,seen,stage:S.stage};}''')
    check('boss: never more than 3 adds on a boss stage', adds['most'] <= 3 and adds['seen'] > 0 and adds['stage'] == 10
          and not errors, errors or adds)
    # Overlapping waves: with 2 enemies left the next wave comes within ~EMPTY_WAVE_S; with 3 left it waits.
    wave = await page.evaluate('''()=>{const out={};for(const left of [2,3]){S.autoPush=false;setIdx(5);S.equip.weapon.val=1e-9;
        R.enemies=[];R.pending=null;R.waveWait=1;for(let k=0;k<left;k++){spawnEnemy(false,20+k*20,20,'grunt');R.enemies.at(-1).stun=1e9;}
        R.spawnT=PACK_EVERY;let t=0;while(R.enemies.length<=left&&!R.pending&&t<2){R.hero.immune=1e9;update(0.05);t+=0.05;}
        out[left]=+t.toFixed(2);}return out;}''')
    check('waves: a new wave arrives while 2 enemies are still alive', wave['2'] <= 0.9 and wave['3'] >= 2 and not errors,
          errors or wave)
    await page.context.close()


LAYOUT_FILL = '''()=>{S.level=24;S.gold=5e4;S.best=33;setIdx(33);S.mastery.greatsword.lvl=12;S.mastery.shield.lvl=6;
  for(let k=0;k<30;k++)S.inv.push(makeItem(['greatsword','blunt','shield'][k%3],20+k%10,k%4));S.inv.length=30;dirty();}'''
RECT = '''sel=>{const b=document.querySelector(sel).getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom,w:b.width,h:b.height};}'''


async def test_layout(browser):
    for w, h in ((390, 844), (360, 640), (1280, 800)):
        phone = w < 820
        ctx = await browser.new_context(viewport={'width': w, 'height': h})
        page = await ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto(GAME)
        await booted(page)
        await page.evaluate(LAYOUT_FILL)
        await page.wait_for_timeout(150)
        full = await page.evaluate(RECT, '#cv')  # phone: no panel open yet, the arena gets the space
        scrolls, sideways = [], []
        for tab, subs in (('hero', ('stats', 'training')), ('mastery', ('greatsword', 'shield', 'blunt')), ('gear', (None,))):
            await page.click(f'[data-tab={tab}]')
            for sub in subs:
                if sub:
                    await page.click(f'.seg [data-k={sub}]')
                await page.wait_for_timeout(150)
                if await page.evaluate('document.documentElement.scrollHeight>innerHeight||document.body.scrollHeight>innerHeight'):
                    scrolls.append(f'{tab}/{sub}')
                # Nothing may scroll sideways: not the page, and no element inside it.
                side = await page.evaluate('''()=>{const bad=[];if(document.documentElement.scrollWidth>innerWidth)bad.push('page');
                    for(const el of document.querySelectorAll('#app *')){const o=getComputedStyle(el).overflowX;
                      if((o==='auto'||o==='scroll')&&el.scrollWidth>el.clientWidth+1)bad.push(el.className||el.tagName);}return bad;}''')
                if side:
                    sideways.append(f'{tab}/{sub}: {side}')
        arena = await page.evaluate(RECT, '#cv')
        panel = await page.evaluate(RECT, '#panel')
        nav = await page.evaluate(RECT, '#tabs')
        inside = lambda b: b['l'] >= 0 and b['t'] >= 0 and b['r'] <= w + 0.5 and b['b'] <= h + 0.5
        check(f'layout {w}x{h}: the page never scrolls, on every tab and sub-tab', not scrolls and not errors, errors or scrolls)
        check(f'layout {w}x{h}: nothing scrolls sideways', not sideways, sideways)
        if phone:
            sheet = await page.evaluate(RECT, '#sheet')
            ok = (inside(full) and full['w'] >= w - 20 and full['h'] >= h * 0.45 and inside(sheet) and panel['h'] >= 150
                  and inside(nav) and nav['b'] >= h - 1 and sheet['b'] <= nav['t'] + 0.5)
            check(f'layout {w}x{h}: arena fills the screen; the menu sheet fits above the nav',
                  ok, dict(full=full, sheet=sheet, panel=panel, nav=nav))
        else:
            side = arena['r'] <= panel['l'] and arena['t'] < panel['b'] and panel['t'] < arena['b']
            check(f'layout {w}x{h}: arena fully visible, arena and panel side by side', inside(arena) and side and arena['h'] >= 500,
                  (arena, panel))
        await ctx.close()


async def test_settings(browser):
    page, errors = await open_game(browser, seed(save_v5(12, 6, NOW)))
    await page.click('[data-a=settings]')
    shown = await page.is_visible('#settings.show')
    text = await page.inner_text('#settings')
    await page.click('#settings [data-a=save]')
    await page.wait_for_timeout(300)
    saved = 'Saved' in await page.inner_text('#toasts')
    await page.click('#settings [data-a=wipe]')
    await page.click('#settings [data-a=wipe]')
    await page.wait_for_timeout(300)
    st = await page.evaluate('({best:S.best,level:S.level,toast:document.getElementById("toasts").innerText})')
    await page.click('[data-a=closeSettings]')
    closed = not await page.is_visible('#settings.show')
    ok = (shown and 'Prototype v' in text and saved and st['best'] == -1 and st['level'] == 1
          and 'Save reset' in st['toast'] and closed)
    check('settings: opens from the gear button; Save now and Reset save work', ok and not errors,
          errors or (shown, text[:60], saved, st, closed))
    await page.context.close()


async def test_v5_migrates_to_v6(browser):
    save = save_v5(15, 7, NOW, gold=1234)
    it = lambda i, kind, rar: {'id': i, 'kind': kind, 'ilvl': 5, 'rar': rar, 'aff': {}, 'val': 20,
                               **({'block': 0.1} if kind == 'shield' else {})}
    save['inv'] = [it('c', 'blunt', 0), it('r', 'shield', 2), it('e', 'blunt', 3), it('e2', 'shield', 3)]
    page, errors = await open_game(browser, seed(save))
    st = await page.evaluate('({v:S.v,best:S.best,level:S.level,equip:S.equip,inv:S.inv,training:S.training,picks:S.picks})')
    locks = {i['id']: i.get('locked') for i in st['inv']}
    strip = lambda items: [{k: v for k, v in i.items() if k != 'locked'} for i in items]
    ok = (st['v'] == 6 and locks == {'c': False, 'r': False, 'e': True, 'e2': True}
          and st['equip']['weapon'].get('locked') is False and st['equip']['shield'].get('locked') is False
          and strip(st['inv']) == save['inv'] and strip(st['equip'].values()) == list(save['equip'].values())
          and st['best'] == 15 and st['level'] == 7 and st['training'] == save['training'] and st['picks'] == save['picks'])
    check('v5 save migrates to v6: Epics locked, others unlocked, nothing else changed', ok and not errors, errors or st)
    await page.context.close()


async def test_training_marker(browser):
    page, errors = await open_game(browser)
    # Freeze the fight so gold only changes when the test sets it.
    await page.evaluate('update=()=>{};S.gold=0;R.trainSeen=new Set();')
    await page.click('[data-tab=hero]')
    await page.wait_for_timeout(100)
    on = await page.evaluate("document.querySelector('.seg button.on').dataset.k")
    badge = lambda: page.is_visible('#hbadge')

    async def gold(g):
        await page.evaluate(f'S.gold={g}')
        await page.wait_for_timeout(250)
    await page.click('.seg [data-k=stats]')
    await gold(0)
    none = not await badge()
    await gold(16)  # Strength and Vitality (15 g) become affordable
    shown = await badge() and await page.is_visible('#tdot')
    await page.click('.seg [data-k=training]')
    await page.wait_for_timeout(250)
    gold_btns = await page.evaluate("document.querySelectorAll('.buy.afford').length")
    cleared = not await badge()
    await page.click('.seg [data-k=stats]')
    await gold(25)  # more gold, nothing new affordable (next costs are 30 and 40)
    still = not await badge()
    await gold(45)  # Precision, Ferocity (30 g) and Haste (40 g) are newly affordable
    back = await badge()
    maxed = await page.evaluate("S.training.haste=TRAIN.haste.max;S.training.prec=TRAIN.prec.max;S.gold=1e15;"
                                "!affordableTrain().includes('haste')&&!affordableTrain().includes('prec')")
    ok = on == 'training' and none and shown and gold_btns == 2 and cleared and still and back and maxed
    check('training marker: opens on Training, marker on new affordable training only, maxed never counts',
          ok and not errors, errors or dict(on=on, none=none, shown=shown, gold_btns=gold_btns, cleared=cleared,
                                            still=still, back=back, maxed=maxed))
    await page.context.close()


LOCK_SETUP = """()=>{S.inv=[makeItem('blunt',5,1)];const epicDrop=makeItem('shield',5,3);giveItem(epicDrop);
  const full=[];for(let k=0;k<INV_CAP;k++)full.push(makeItem('blunt',1,0));const keep=S.inv;S.inv=full;
  const e2=makeItem('blunt',1,3);giveItem(e2);const overCap=S.inv.length===INV_CAP+1&&S.inv.includes(e2);
  S.inv=keep;dirty();return {epicLocked:epicDrop.locked===true,commonLocked:S.inv[0].locked,overCap};}"""


async def test_item_lock(browser):
    page, errors = await open_game(browser)
    r = await page.evaluate(LOCK_SETUP)
    await page.click('[data-tab=gear]')
    first = await page.evaluate('S.inv[0].id')
    await page.click(f'[data-a=lock][data-id="{first}"]')
    await page.wait_for_timeout(200)
    disabled = await page.is_disabled(f'[data-a=salv][data-id="{first}"]')
    await page.evaluate('saveGame()')
    await page.reload()
    await booted(page)
    after = await page.evaluate(f'(S.inv.find(i=>i.id==="{first}")||{{}}).locked')
    await page.click('[data-tab=gear]')
    disabled2 = await page.is_disabled(f'[data-a=salv][data-id="{first}"]')
    # equip, then equip the old weapon back: the lock stays with the item
    await page.click(f'[data-a=equip][data-id="{first}"]')
    eq = await page.evaluate('S.equip.weapon.locked')
    back = await page.evaluate(f'S.inv.find(i=>i.kind!=="shield"&&i.id!=="{first}").id')
    await page.click(f'[data-a=equip][data-id="{back}"]')
    kept = await page.evaluate(f'S.inv.find(i=>i.id==="{first}").locked')
    ok = (r['epicLocked'] and r['commonLocked'] is False and r['overCap'] and disabled and after is True
          and disabled2 and eq is True and kept is True)
    check('item lock: toggles, survives reload, blocks salvage, kept through equip; Epics drop locked and fit a full bag',
          ok and not errors, errors or dict(r=r, disabled=disabled, after=after, disabled2=disabled2, eq=eq, kept=kept))
    await page.context.close()


BULK_SETUP = """update=()=>{};S.equip.weapon=makeItem('greatsword',40,2);S.equip.shield=makeItem('shield',40,2);
  const lk=makeItem('blunt',0,0);lk.locked=true;lk.id='LOCK';const up=makeItem('greatsword',90,2);up.id='UP';
  S.inv=[lk,up];for(let k=0;k<6;k++)S.inv.push(makeItem(['blunt','shield','greatsword'][k%3],k,0));S.gold=0;dirty();"""


async def test_bulk_salvage(browser):
    page, errors = await open_game(browser)
    await page.evaluate(BULK_SETUP)
    await page.click('[data-tab=gear]')
    await page.click('[data-a=bulkAsk]')
    text = await page.inner_text('#mcard')
    want = await page.evaluate('({n:R.bulk.ids.length,g:R.bulk.gold,txt:fmt(R.bulk.gold)})')
    await page.click('#mcard [data-a=closeModal]')
    cancel = await page.evaluate('({n:S.inv.length,g:S.gold})')
    await page.click('[data-a=bulkAsk]')
    await page.click('#mcard [data-a=bulkDo]')
    await page.wait_for_timeout(100)
    after = await page.evaluate('({ids:S.inv.map(i=>i.id).sort(),g:S.gold})')
    ok = (f"Salvage {want['n']} items for {want['txt']} gold?" in text and want['n'] == 6 and cancel == {'n': 8, 'g': 0}
          and after['ids'] == ['LOCK', 'UP'] and abs(after['g'] - want['g']) < 1e-9)
    await page.click('[data-a=bulkAsk]')
    nothing = 'Nothing to salvage' in await page.inner_text('#mcard')
    check('bulk salvage: keeps locked items and upgrades, exact gold, Cancel changes nothing',
          ok and nothing and not errors, errors or dict(text=text, want=want, cancel=cancel, after=after, nothing=nothing))
    await page.context.close()


CLOUD_MOCK = ("window.__sets=[];window.claude={use:async n=>n==='user'?{id:async()=>'u1'}:n==='db'?"
              "{doc:p=>({get:async()=>({exists:true,data:()=>window.__cloud}),set:async d=>{window.__sets.push(d)}})}:null};")


async def cloud_case(browser, local, cloud, click):
    """Returns (prompt shown?, best stage of the save uploaded to the cloud, page errors)."""
    init = CLOUD_MOCK + f"window.__cloud={{json:{json.dumps(json.dumps(cloud))},lastSave:{cloud['lastSave']}}};"
    if local:
        init += f"localStorage.setItem('{KEY}',JSON.stringify({json.dumps(local)}));"
    page, errors = await open_game(browser, init)
    await page.wait_for_function("window.__sets.length||document.querySelector('[data-a=pickSave]')", timeout=5000)
    await page.wait_for_timeout(300)  # let any follow-up save land
    shown = await page.is_visible('[data-a=pickSave]')
    if shown and click:
        await page.click(f'[data-a=pickSave][data-k={click}]')
        await page.wait_for_function('window.__sets.length', timeout=5000)
        await page.wait_for_timeout(300)
    # Only best stage is compared: offline progress on load can add levels.
    up = await page.evaluate("()=>{const s=window.__sets.at(-1);if(!s)return 'none';return String(JSON.parse(s.json).best)}")
    await page.context.close()
    return shown, up, errors


async def test_cloud_save(browser):
    shown, up, err = await cloud_case(browser, save_v5(25, 18, NOW - 3600e3), save_v5(-1, 1, NOW - 60e3), 'local')
    check('cloud: newer but empty cloud save asks, and keeping this device uploads it', shown and up == '25' and not err, (shown, up, err))
    shown, up, err = await cloud_case(browser, None, save_v5(25, 18, NOW - 60e3), None)
    check('cloud: fresh device loads the cloud save without asking', not shown and up == '25' and not err, (shown, up, err))
    shown, up, err = await cloud_case(browser, save_v5(-1, 1, NOW - 30e3), save_v5(25, 18, NOW - 600e3), None)
    check('cloud: newer fresh-device save never overwrites cloud progress', not shown and up == '25' and not err, (shown, up, err))


TESTS = (test_boot_and_fight, test_old_save_migrates, test_offline, test_offline_cap, test_boss_timer, test_boss_banner,
         test_hud, test_sheet, test_enemy_roles, test_spawn_patterns, test_boss_balance, test_layout, test_settings,
         test_v5_migrates_to_v6, test_training_marker, test_item_lock, test_bulk_salvage, test_cloud_save)
PARALLEL = max(2, min(6, (os.cpu_count() or 4) // 2))  # more at once makes the timing-based fight tests flaky


async def main():
    names = sys.argv[1:]
    tests = [t for t in TESTS if not names or any(n in t.__name__ for n in names)]
    if not tests:
        sys.exit(f'No test matches {names}. Tests: ' + ', '.join(t.__name__[5:] for t in TESTS))
    t0 = time.time()
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        gate = asyncio.Semaphore(PARALLEL)

        async def run(test):
            buf = []
            _out.set(buf)  # each task has its own context, so its check() lines land in its own list
            async with gate:
                try:
                    await test(browser)
                except Exception as e:
                    check(test.__name__, False, repr(e))
            return buf

        for task in [asyncio.create_task(run(t)) for t in tests]:
            for line in await task:
                print(line)
        await browser.close()
    print()
    print(f'{sum(results)}/{len(results)} passed in {time.time() - t0:.0f}s')
    sys.exit(0 if all(results) else 1)

asyncio.run(main())
