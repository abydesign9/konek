"""Exercise CAC handoff and a pending application against an isolated local build.

Requires a new synthetic verified user, an empty disposable database, a test
PII_MASTER_KEY and all providers disabled. Does not send anything to CAC.
"""
import os
from playwright.sync_api import sync_playwright

base = "http://localhost:" + str(int(os.getenv("V7_PORT", "3000")))
email = os.environ["V7_TEST_EMAIL"]
if not email.endswith("@example.invalid"):
    raise ValueError("Use a synthetic account")

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("V7_CHROMIUM"))
    pg = browser.new_page(viewport={"width":390,"height":844}, reduced_motion="reduce", service_workers="block")
    pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base+"/") else r.abort())
    errors = []
    pg.on("pageerror",lambda err:errors.append(str(err)))
    def go(path):
        pg.goto(base+path)
        pg.wait_for_timeout(650)
        if pg.get_by_text('Skip Tour',exact=True).count():pg.get_by_text('Skip Tour',exact=True).first.click()
    def click(label):
        pg.get_by_role('button',name=label,exact=True).first.click()
    pg.set_default_timeout(8500)
    def check(name):
        for width in [360,1440]:
            pg.set_viewport_size({'width':width,'height':900})
            pg.wait_for_timeout(270)
            assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(name,width)
        pg.set_viewport_size({'width':390,'height':844})
    go('/business-solutions')
    check('marketing')
    pg.get_by_role('link',name='Start your application',exact=True).first.click()
    pg.locator('input[type=email]').fill(email)
    assert 'next=/business' in pg.url.replace('%2F','/')
    assert 'next=/business' in pg.get_by_role('link',name='Create account').first.get_attribute('href')
    pg.locator('input[type=password]').fill(os.environ['V7_TEST_PASSWORD'])
    click('Sign in')
    pg.wait_for_url(base+'/business')
    pg.wait_for_timeout(1200)
    if pg.get_by_text('Skip Tour',exact=True).count():click('Skip Tour')
    pg.get_by_text('Start CAC registration',exact=True).wait_for()
    check('start')
    click('Start CAC registration')
    pg.get_by_label('Proposed business name').fill('Example Shoes')
    pg.get_by_label('Brand name (optional)').fill('Example')
    pg.get_by_label('Main business activity').fill('Footwear')
    check('prepare')
    click('Save preparation')
    pg.get_by_text('Continue CAC preparation',exact=True).wait_for()
    pg.reload()
    click('I have a CAC certificate')
    assert pg.get_by_label('Official name on certificate').input_value()=='Example Shoes'
    pg.get_by_label('CAC registration number').fill('BN 12345678')
    click('Continue to application')
    assert pg.locator('[name=legalName]').input_value()=='Example Shoes'
    assert pg.locator('[name=regNumber]').input_value()=='BN12345678'
    click('Continue')
    pg.locator('[name=directors]').fill('Sample Owner')
    pg.locator('[name=owners]').fill('Sample Owner')
    pg.locator('[name=authorityRef]').fill('REFERENCE-TEST')
    click('Continue')
    pg.locator('[name=monthlyNgn]').fill('50000')
    pg.locator('[value=collections]').check()
    pg.locator('[name=consent]').check()
    click('Submit for review')
    pg.get_by_text('Application under review',exact=True).wait_for()
    check('pending')
    assert not errors, errors
    browser.close()
    print("Business application is pending review.")
