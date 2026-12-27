"""Exercise a fresh local account on an isolated database with all providers off.

Use the same environment variables as check_customer_v7.py. This writes example
activity, user preferences and one support ticket. Run only with a disposable
example.invalid user and no outbound mail or support integrations configured.
"""
import os
from playwright.sync_api import sync_playwright

base = "http://localhost:" + str(int(os.getenv("V7_PORT", "3000")))
email = os.environ["V7_TEST_EMAIL"]
if not email.endswith("@example.invalid"):
    raise ValueError("Use a synthetic local account")

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("V7_CHROMIUM"))
    pg = browser.new_page(viewport={"width":390,"height":844}, reduced_motion="reduce", service_workers="block")
    pg.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base+"/") else r.abort())
    errors = []
    pg.on("pageerror",lambda err:errors.append(str(err)))
    login = pg.request.post(base+"/api/auth/login",headers={"Origin":base},
        data={"email":email,"password":os.environ["V7_TEST_PASSWORD"]})
    assert login.ok
    def go(path):
        pg.goto(base+path)
        pg.wait_for_timeout(1600 if path in ("/cards","/pay-invoice") else 650)
        if pg.get_by_text('Skip Tour',exact=True).count():pg.get_by_text('Skip Tour',exact=True).first.click()
    def click(label):
        pg.get_by_role('button',name=label,exact=True).first.click()
    pg.set_default_timeout(9500)
    go('/wallet/money')
    click("Try a demo")
    pg.get_by_label("Demo amount (₦)").fill("2531.15")
    click("Review demo")
    click("Confirm demo")
    pg.get_by_text("Demo complete · Send money",exact=True).wait_for()
    click("View demo activity")
    assert "−₦2,531.15" in pg.locator('dialog:visible').inner_text()
    click('Close')
    go('/cards')
    click("Try a demo")
    click("Review demo")
    click("Confirm demo")
    pg.get_by_text("Demo complete · Create virtual card",exact=True).wait_for()
    go('/transactions')
    click("Demo activity")
    pg.get_by_text("Recent demo activity").wait_for()
    assert "−₦2,531.15" in pg.locator('dialog:visible').inner_text()
    print("PASS separate history",flush=True)
    go('/home')
    click('Set budget')
    pg.get_by_label("Monthly budget in naira").fill("22000")
    click("Save")
    pg.get_by_role("button",name="Edit",exact=True).first.wait_for()
    pg.reload()
    pg.get_by_text("22,000",exact=False).first.wait_for()
    click('Edit home')
    click('Save layout')
    pg.get_by_role("button",name="Edit home",exact=True).first.wait_for()
    go('/wallet')
    click('Set a goal')
    pg.locator('input[name=name]').fill('Summer trip')
    pg.locator('input[name=target]').fill('44000')
    click('Save goal')
    pg.get_by_text("Summer trip",exact=True).wait_for()
    pg.evaluate('localStorage.clear()')
    go('/wallet')
    pg.get_by_text("Summer trip",exact=True).wait_for()
    print("PASS settings",flush=True)
    go('/settings/preferences')
    with pg.expect_response(lambda r:'/api/settings/personal' in r.url) as response:
        click("GBP")
    assert response.value.status==200
    pg.evaluate('localStorage.clear()')
    go('/home')
    assert pg.get_by_label("Currency",exact=True).input_value()=="GBP"
    go('/buy/airtime')
    pg.locator('#network').select_option('MTN')
    pg.locator('#subscriber').fill('08000000000')
    pg.get_by_label('Custom amount in naira').fill('1234')
    click('Review purchase')
    click('Try this amount in demo')
    pg.locator('dialog:visible input').wait_for()
    assert pg.get_by_label("Demo amount (₦)").input_value()=="1234.00"
    click("Review demo")
    click("Confirm demo")
    pg.get_by_text("Demo complete · Airtime",exact=True).wait_for()
    print("PASS currency and inline airtime",flush=True)
    go('/support')
    pg.get_by_label('Your question').fill('My account has been blocked')
    click('Get help')
    pg.get_by_text('View conversation →',exact=True).click()
    pg.get_by_text('My account has been blocked',exact=True).first.wait_for()
    print("PASS support",flush=True)
    for path in ['wallet/fund','purchases','withdrawals','money','cards/service','virtual-account/naira']:
        r=pg.request.post(base+'/api/'+path,headers={'Origin':base},data={})
        assert r.status==503 and r.json()['code']=='programme_unavailable'
    print('PASS blocked real orders',flush=True)
    assert not errors,errors
    browser.close()
