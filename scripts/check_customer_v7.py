"""Check the V7 personal UI on an isolated build with Playwright for Python.

Start the app on localhost with mock and provider access disabled. Supply
V7_TEST_EMAIL and V7_TEST_PASSWORD for a synthetic verified test account.
Use V7_PORT to override port 3000 and V7_CHROMIUM for a local binary.
"""
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
audit = (root / "docs/RAVIION_V7_SCREEN_AUDIT.md").read_text()
routes = re.findall(r"^\| [^|]+ \| `(/[^\x60]+)` \|", audit.split("## Route checks")[1].split("| Business overview |")[0], re.M)
base = "http://localhost:" + str(int(os.getenv("V7_PORT", "3000")))
assert len(routes) == 71, "Update the route inventory alongside screen changes"
labels = ["Home", "Services", "Wallets", "My cards", "Profile"]
no_dock = {"/login", "/signup", "/recover", "/recover/help", "/pay-invoice", "/referrals"}
expected = {
    "/home": ["Available balance", "Quick actions", "Favourites", "Spending plan", "Recent activity"],
    "/connect": ["Travel eSIMs", "Everyday bills", "More top-ups", "Travel & learning", "Money & mobile"],
    "/wallet": ["Withdraw", "Convert", "Activity", "Goals", "Your accounts", "Wallet tools"],
    "/profile": ["Personal account", "My account", "Identity verification", "Invite friends", "My eSIMs"],
    "/settings": ["Account & security", "Transaction PIN", "Payout account", "Sessions", "Preferences"],
    "/transactions": ["All", "Money", "Mobile", "Bills", "Find a missing payment"],
    "/wallet/fund": ["Destination wallet", "Amount to add", "Coming soon"],
    "/buy/airtime": ["Top up a phone", "Recipient phone", "Review purchase"],
    "/cards/new": ["Global cards · Coming soon"],
    "/education": ["Coming soon"],
    "/pay-invoice": ["Pay invoice · Preview", "Coming soon"],
}
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("V7_CHROMIUM"))
    page = browser.new_page(viewport={"width": 390, "height": 844}, service_workers="block", reduced_motion="reduce")
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base+"/") else route.abort())
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    response = page.request.post(base+"/api/auth/login", headers={"Origin":base}, max_redirects=0,
                                 data={"email":os.environ["V7_TEST_EMAIL"],"password":os.environ["V7_TEST_PASSWORD"]})
    assert response.ok, "Local test sign-in failed"
    failures = []
    for route in routes:
        try:
            path = route.replace("[currency]", "GBP")
            path = re.sub(r"\[(txnId|id)\]", "00000000-0000-4000-8000-000000000000", path)
            result = page.goto(base+path)
            allowed = {200,404} if route in {"/wallet/receipt/[id]", "/esim/[txnId]"} else {200}
            if route == "/wallet/fund/mock-checkout":
                allowed = {404}
            assert result and result.status in allowed, route
            assert urlsplit(page.url).path == path, (path, page.url)
            content = page.locator("body" if route == "/pay-invoice" else ".rv-content")
            for label in expected.get(route, []):
                content.get_by_text(label, exact=False).filter(visible=True).first.wait_for(state="visible")
            if route == "/buy/airtime":
                page.locator("#network").select_option("MTN")
                page.locator("#subscriber").fill("08000000000")
                page.get_by_label("Custom amount in naira").fill("1234")
                page.get_by_role("button", name="Review purchase", exact=True).click()
                page.get_by_text("No PIN needed", exact=False).first.wait_for()
            dock = page.locator(".rv-dock")
            for width in (390, 1440):
                page.set_viewport_size({"width":width,"height":844})
                page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))")
                if width < 768 and route not in no_dock:
                    assert dock.locator("a").all_inner_texts() == labels, route
                    assert dock.is_visible(), route
                else:
                    assert not dock.is_visible(), route
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (route,width)
            assert not errors, (route,errors)
            print(route, result.status, flush=True)
        except Exception as exc:
            failures.append(route)
            print("FAIL",route,str(exc)[:220],flush=True)
            errors.clear()
    browser.close()
    assert not failures, failures
