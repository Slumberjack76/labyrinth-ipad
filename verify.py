
import json, time
from playwright.sync_api import sync_playwright
URL = "http://127.0.0.1:4180/"
console_errors, page_errors, failed = [], [], []
log = []
def st(page): return page.evaluate("window.__labyrinth.getState()")
def brief(s): return {"phase": s["phase"], "cur": s["currentPlayer"], "pos": [p["pos"] for p in s["players"]], "last": s["lastSlide"], "reach": len(s["reachable"])}
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True,
        args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    ctx = browser.new_context(viewport={"width":1180,"height":820}, device_scale_factor=2, has_touch=True)
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("response", lambda r: failed.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.goto(URL, wait_until="networkidle")
    page.wait_for_function("window.__labyrinth !== undefined")
    time.sleep(2)
    page.screenshot(path="/workspace/labyrinth-ipad/verify-menu.png")
    page.click('[data-testid=slot-1-type]')
    log.append(("slot1", page.locator('[data-testid=slot-1-type]').inner_text()))
    page.click('[data-testid=start-game]')
    time.sleep(1.5)
    s = st(page); log.append(("start", brief(s), [x["type"] for x in s["players"]]))
    r0 = s["spare"]["rotation"]
    page.click('[data-testid=rotate-right]'); time.sleep(0.5)
    s = st(page); log.append(("rotate", r0, s["spare"]["rotation"]))
    pt = page.evaluate("window.__labyrinth.screenToArrow('left', 1)")
    page.mouse.click(pt["x"], pt["y"]); time.sleep(1.2)
    s = st(page); log.append(("slide left 1", brief(s), "reachable", s["reachable"]))
    page.screenshot(path="/workspace/labyrinth-ipad/verify-slide.png")
    cur = s["currentPlayer"]; before = s["players"][cur]["pos"]
    reach = [t for t in s["reachable"] if not (t["r"]==before["r"] and t["c"]==before["c"])]
    target = reach[-1]
    tp = page.evaluate(f"window.__labyrinth.screenToTile({target['r']}, {target['c']})")
    log.append(("click tile", target, tp))
    page.mouse.click(tp["x"], tp["y"]); time.sleep(0.6)
    page.screenshot(path="/workspace/labyrinth-ipad/verify-move.png")
    time.sleep(2)
    s = st(page); log.append(("after move", before, "target", target, brief(s)))
    for _ in range(30):
        s = st(page)
        if s["currentPlayer"] == cur and s["phase"] == "slide": break
        time.sleep(0.5)
    log.append(("after AI", brief(s)))
    if page.locator('#pass-overlay').is_visible():
        page.click('#btn-ready'); time.sleep(1)
        log.append(("dismissed pass overlay", page.locator('#pass-overlay').is_visible()))
    time.sleep(1)
    page.screenshot(path="/workspace/labyrinth-ipad/verify-board.png")
    shield = page.locator('[data-testid=peek-shield]')
    log.append(("shield visible", shield.is_visible(), "card class", page.locator('[data-testid=target-card]').get_attribute("class")))
    b = shield.bounding_box(); log.append(("shield box", b))
    page.mouse.move(b["x"]+b["width"]/2, b["y"]+b["height"]/2)
    page.mouse.down(); time.sleep(0.5)
    log.append(("holding class", page.locator('[data-testid=target-card]').get_attribute("class")))
    page.screenshot(path="/workspace/labyrinth-ipad/verify-peek.png")
    page.mouse.up(); time.sleep(0.6)
    log.append(("released class", page.locator('[data-testid=target-card]').get_attribute("class")))
    # tap peek
    page.mouse.click(b["x"]+b["width"]/2, b["y"]+b["height"]/2); time.sleep(0.5)
    log.append(("after tap class", page.locator('[data-testid=target-card]').get_attribute("class")))
    time.sleep(3.5)
    log.append(("3.5s later class", page.locator('[data-testid=target-card]').get_attribute("class")))
    page.set_viewport_size({"width":820,"height":1180}); time.sleep(1.5)
    page.screenshot(path="/workspace/labyrinth-ipad/verify-portrait.png")
    browser.close()
print(json.dumps({"log": log, "console_errors": console_errors, "page_errors": page_errors, "failed": failed}, indent=1, default=str))
