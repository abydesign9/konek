"""Run once against a disposable local build with one verified test workspace."""
import os
from playwright.sync_api import sync_playwright

import utils.transport
import utils.session
base = "http://localhost:" + str(int(os.getenv("V7_PORT", "3000")))
email = os.environ["V7_TEST_EMAIL"]
if not email.endswith("@example.invalid"):
    raise ValueError("Use a synthetic account")

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("V7_CHROMIUM"))
    page = browser.new_page(viewport={"width": 390, "height": 844}, service_workers="block")
    page.set_default_timeout(6000)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base + "/") else r.abort())
    page.on("dialog", lambda d: d.accept())
    assert page.request.post(base + "/api/auth/login", headers={"Origin": base},
                             data={"email": email, "password": os.environ["V7_TEST_PASSWORD"]}).ok
    page.goto(base + "/business/books")
    books = page.locator(".books")
    def click(name):
        books.get_by_role("button", name=name, exact=True).first.click()
    def fill(label, value):
        books.get_by_label(label, exact=True).first.fill(value)
    def save(name="Save"):
        with page.expect_response(lambda r: r.url.endswith("/api/business/books") and r.request.method=="POST") as response:
            click(name)
        assert response.value.ok, response.value.text()
        books.get_by_role("navigation").wait_for()
    def layout():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    try:
        click("Contacts")
        click("New customer")
        fill("Name or company","Example buyer")
        save()
        click("Edit contact")
        fill("Phone","08011111111")
        save()
        books.get_by_text("08011111111",exact=False).first.wait_for()
        click("Inventory")
        click("New product or service")
        fill("Item name","Installation")
        fill("SKU or code","FIT")
        fill("Unit price","1000000")
        save()
        click("Sales")
        click("New quotation")
        books.locator("select[name=contact]").select_option(index=1)
        books.locator(".line select").select_option(index=1)
        fill("Deposit (%)","70")
        layout()
        click("Review details")
        save("Confirm and save")
        click("Revise quotation")
        assert books.get_by_label("Unit price",exact=True).input_value()=="1000000.00"
        click("Review details")
        save("Confirm and save")
        save("Mark as sent")
        save("Create private link")
        url=books.get_by_label("Private quotation link").input_value()
        assert url.startswith(base+"/review-quote#")
        buyer=browser.new_page(service_workers="block")
        buyer.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base + "/") else r.abort())
        buyer.on("dialog", lambda d: d.accept())
        buyer.goto(url)
        buyer.get_by_role("button",name="Accept quotation").click(timeout=6000)
        buyer.get_by_text("Quotation accepted.",exact=False).wait_for(timeout=6000)
        buyer.close()
        page.reload()
        click("Sales")
        click("QUO-000002")
        save("Convert to invoice")
        fill("Amount · NGN","700000")
        fill("Payment reference","LOCAL-ONE")
        save("Record payment")
        books.get_by_text("Payment receipt",exact=True).wait_for()
        layout()
        assert "300,000.00" in books.inner_text() and "Ref. R-" in books.inner_text()
        click("View INV-000003")
        assert "300,000.00" in books.inner_text()
        page.set_viewport_size({"width":1440,"height":960})
        layout()
        page.emulate_media(media="print")
        assert books.locator(".printable").is_visible()
        assert len(page.pdf(format="A4")) > 5000
        page.emulate_media(media="screen")
        page.reload()
        click("Contacts")
        click("Example buyer")
        books.get_by_text("Print statement",exact=True).wait_for()
        assert "300,000.00" in books.inner_text()
        click("Contacts")
        books.get_by_text("Import customers and suppliers").click()
        books.get_by_label("Import contacts",exact=True).set_input_files({"name":"clients.csv","mimeType":"text/csv","buffer":b"type,name,email,phone,address\nsupplier,Sample store,,,\n"})
        save("Save 1 contacts")
        books.get_by_text("Sample store",exact=True).first.wait_for()
        print("PASS mobile creation, conversion, deposit, receipt, desktop print and persisted statement")
    except Exception:
        print(page.locator("body").inner_text()[-600:])
        raise
    finally:
        browser.close()
