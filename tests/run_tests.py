"""Browser tests for the game. Run before every commit:

    python tests/run_tests.py

Needs Python 3 and Playwright, once:  pip install playwright  &&  python -m playwright install chromium
Exits with code 1 if any test fails. Takes about a minute.
"""
import asyncio, json, sys, time
from pathlib import Path
from playwright.async_api import async_playwright

GAME = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()
KEY = 'idleRpg_v0'
NOW = int(time.time() * 1000)
results = []


def check(name, ok, detail=''):
    results.append(ok)
    print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else f'  ({detail})'))


async def open_game(browser, init_script=''):
    """Open the game in a fresh browser context; returns (page, list of page errors)."""
    ctx = await browser.new_context(viewport={'width': 400, 'height': 900})
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    if init_script:
        await page.add_init_script(init_script)
    await page.goto(GAME)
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
    await page.wait_for_timeout(12000)
    kills_or_cleared = await page.evaluate('R.kills>0||S.best>=0')
    check('boots and the hero kills enemies', kills_or_cleared and not errors, errors or 'no kills after 12s')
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
    await page.wait_for_timeout(1500)
    st = await page.evaluate('({v:S.v,level:S.level,best:S.best,gold:S.gold,haste:S.training.haste,'
                             'gsHp:S.equip.weapon.hp,affs:S.inv.every(i=>i.aff&&Object.keys(i.aff).length===i.rar)})')
    ok = (st['v'] >= 5 and st['level'] == 5 and st['best'] == 8 and st['gold'] >= 5000
          and st['haste'] == 0 and st['gsHp'] > 0 and st['affs'])
    check('old save (v2) migrates and keeps progress', ok and not errors, errors or st)
    await page.click('[data-tab=gear]')
    await page.click('[data-a=equip] >> nth=0')
    await page.wait_for_timeout(3000)
    check('equipping from the bag works', not errors, errors)
    await page.context.close()


async def test_offline(browser):
    page, errors = await open_game(browser, seed(save_v5(4, 3, NOW - 3 * 3600 * 1000)))
    await page.wait_for_timeout(1500)
    modal = await page.inner_text('#mcard') if await page.is_visible('#modal.show') else ''
    gold = await page.evaluate('S.gold')
    check('offline progress after 3h away', 'While you were away' in modal and gold > 0 and not errors,
          errors or f'modal={modal[:40]!r} gold={gold}')
    await page.context.close()


CLOUD_MOCK = ("window.__sets=[];window.claude={use:async n=>n==='user'?{id:async()=>'u1'}:n==='db'?"
              "{doc:p=>({get:async()=>({exists:true,data:()=>window.__cloud}),set:async d=>{window.__sets.push(d)}})}:null};")


async def cloud_case(browser, local, cloud, click):
    """Returns (prompt shown?, best stage of the save uploaded to the cloud, page errors)."""
    init = CLOUD_MOCK + f"window.__cloud={{json:{json.dumps(json.dumps(cloud))},lastSave:{cloud['lastSave']}}};"
    if local:
        init += f"localStorage.setItem('{KEY}',JSON.stringify({json.dumps(local)}));"
    page, errors = await open_game(browser, init)
    await page.wait_for_timeout(1500)
    shown = await page.is_visible('[data-a=pickSave]')
    if shown and click:
        await page.click(f'[data-a=pickSave][data-k={click}]')
        await page.wait_for_timeout(800)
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


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for test in (test_boot_and_fight, test_old_save_migrates, test_offline, test_cloud_save):
            try:
                await test(browser)
            except Exception as e:
                check(test.__name__, False, repr(e))
        await browser.close()
    print(f'\n{sum(results)}/{len(results)} passed')
    sys.exit(0 if all(results) else 1)

asyncio.run(main())
