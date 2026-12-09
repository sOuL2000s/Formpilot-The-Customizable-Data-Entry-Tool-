"""End-to-end tests in a real browser (Playwright).   python tests/e2e/run.py
Needs:  pip install playwright && playwright install chromium     (or set FP_CHROME=/path/to/chrome)
Serves web/ and dist/ on localhost and drives the practice form with the real bundle."""
import base64, http.server, io, json, os, socketserver, sys, threading, traceback, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BUNDLE = ROOT / "dist" / "formpilot.js"
PORT = 8765


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, path):
        p = urllib.parse.urlparse(path).path
        return str(ROOT / "web" / p.lstrip("/"))


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), Quiet)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


URL = f"http://127.0.0.1:{PORT}/playground.html"
CLICK = "(re)=>{const t=document.querySelector('#formpilot-host').shadowRoot;const b=[...t.querySelectorAll('button')].find(b=>new RegExp(re).test(b.textContent));if(!b)throw new Error('no button '+re);b.click()}"
FORM_VALUES = """()=>{const f=document.getElementById('f');const o={};for(const e of f.elements){if(!e.name)continue;if(e.type==='radio'||e.type==='checkbox'){if(e.checked)(o[e.name]=o[e.name]||[]).push(e.value)}else if(e.value)o[e.name]=e.value}
o.bio=document.getElementById('bio').textContent;const s=document.getElementById('shadow-host').shadowRoot.querySelector('input').value;if(s)o.company=s;
try{const r=document.getElementById('fr').contentDocument.querySelector('input').value;if(r)o.ref=r}catch(e){}return o}"""
DEMO = "First Name,Last Name,Email,Phone,Date of Birth,Gender,Country,Department,Experience,Newsletter,Skills,Notes\nAsha,Rao,asha.rao@example.com,98765 43210,14/03/1995,Female,India,Engineering,5,Yes,JavaScript; Python,Prefers morning calls\nBrian,O'Neil,brian.oneil@example.com,+1 415 555 0134,02/11/1988,Male,United States,Sales,9,No,Negotiation,\nChitra,Banerjee,chitra.b@example.com,98300 11122,21/07/1992,Female,India,Design,3,Yes,Figma; Illustration,Remote only\n"

results = []
def test(fn):
    results.append(fn); return fn


def fresh(ctx, load_demo=True, mapped=True):
    pg = ctx.new_page(); pg.errors = []
    pg.on("pageerror", lambda e: pg.errors.append(str(e)))
    pg.goto(URL); pg.add_script_tag(path=str(BUNDLE)); pg.wait_for_timeout(150)
    if load_demo:
        pg.evaluate("""async(csv)=>{const A=__FORMPILOT__;const r=await A.parseAny(csv,'demo.csv');A.useTable(A.buildTable(r.sheets[0].rows),'demo.csv')}""", DEMO)
        if mapped: pg.evaluate("__FORMPILOT__.autoMap()")
    return pg


def vals(pg): return pg.evaluate(FORM_VALUES)
def A(pg, js, arg=None): return pg.evaluate("(a)=>{const A=__FORMPILOT__;" + js + "}", arg)
def check(cond, msg):
    if not cond: raise AssertionError(msg)


@test
def demo_fill_and_undo(ctx):
    pg = fresh(ctx); A(pg, "A.FP.profile.settings.autoAdvance=false")
    pg.evaluate(CLICK, "Fill this record") if False else A(pg, "return A.doFill()")
    v = vals(pg)
    check(v["fname"] == "Asha" and v["lname"] == "Rao" and v["dob"] == "1995-03-14", v)
    check(v["gender"] == ["F"] and v["country"] == "IN" and v["skill"] == ["js", "py"] and v["newsletter"] == ["on"], v)
    A(pg, "A.undoFill()"); v = vals(pg)
    check(not v.get("fname") and not v.get("gender") and not v.get("skill"), "undo should clear: %s" % v)
    check(not pg.errors, pg.errors)


@test
def preview_changes_nothing(ctx):
    pg = fresh(ctx); A(pg, "A.doFill({dry:true})"); pg.wait_for_timeout(200)
    check(not vals(pg).get("fname"), "preview must not fill")
    check(pg.evaluate("!!document.querySelector('#formpilot-host').shadowRoot.querySelector('.sheet')"), "preview sheet should be open")


@test
def auto_advance_and_status(ctx):
    pg = fresh(ctx); A(pg, "return A.doFill()")
    check(A(pg, "return A.FP.cursor") == 1 and A(pg, "return A.stats().done") == 1, "should mark done and advance")
    A(pg, "A.undoFill()"); check(A(pg, "return A.FP.cursor") == 0 and A(pg, "return A.stats().done") == 0, "undo restores cursor+status")


@test
def click_to_map(ctx):
    pg = fresh(ctx, mapped=False)
    A(pg, "A.startPickMap()"); pg.click("[name=notes]")          # intercepted, not focused
    check(pg.evaluate("document.activeElement.name!=='notes'"), "pick mode must not focus the field")
    pg.evaluate("""()=>{const t=document.querySelector('#formpilot-host').shadowRoot;[...t.querySelectorAll('.sheet .rec')].find(r=>/^Notes/.test(r.textContent.trim())).click()}""")
    m = A(pg, "return A.currentPage().mappings.map(m=>[m.to.label,m.from])")
    check(m == [["Notes", "{Notes}"]], m)
    A(pg, "A.UI.pick&&0"); pg.keyboard.press("Escape")


@test
def templates_shadow_iframe_richtext_strict(ctx):
    pg = fresh(ctx, mapped=False)
    A(pg, """const p=A.ensurePage();const f=A.scanPage();const by=l=>f.find(x=>x.label.toLowerCase().includes(l));
      A.upsertMapping(p,A.describe(by('short bio')),'{First Name} {Last Name|upper} from {Country}');
      A.upsertMapping(p,A.describe(by('company')),'{Department|upper}-{#|pad:3}');
      A.upsertMapping(p,A.describe(by('referral')),'REF-{Last Name|slice:0,3|upper}');
      A.upsertMapping(p,A.describe(by('strict')),'{Email|lower}');
      A.upsertMapping(p,A.describe(by('years')),'{Experience|pad:2}',{fmt:'num'});
      A.FP.profile.settings.autoAdvance=false; return A.doFill()""")
    v = vals(pg)
    check(v["bio"] == "Asha RAO from India", v); check(v["company"] == "ENGINEERING-001", v); check(v["ref"] == "REF-RAO", v); check(v["strict"] == "asha.rao@example.com", v); check(v["exp"] == "05", v)
    check("strict model = asha.rao@example.com" in pg.inner_text("#log"), "strict input must receive input events")


@test
def marks_tables_by_section(ctx):
    pg = fresh(ctx, mapped=False)
    A(pg, """A.useTable(A.buildTable([['M10','M12'],['88','91']]),'t');const p=A.ensurePage();
      const rule=(ctx,nth,from)=>A.upsertMapping(p,{label:'mathematics|maths',ctx,nth,kind:'text'},from);
      rule('class 10',0,'100');rule('class 10',-1,'{M10}');rule('class 12',0,'100');rule('class 12',-1,'{M12}');
      A.FP.profile.settings.autoAdvance=false; return A.doFill()""")
    v = vals(pg); check((v["m10f1"], v["m10o1"], v["m12f1"], v["m12o1"]) == ("100", "88", "100", "91"), v)
    check("m10o2" not in v and "m12o2" not in v, "other subjects stay empty")


@test
def grid_fill_repeated_rows(ctx):
    pg = fresh(ctx, load_demo=False)
    A(pg, """A.useTable(A.buildTable([['Item','Qty','Price'],['Pen','10','1.50'],['Book','2','12'],['Bag','1','30']]),'t');A.autoMap();return A.gridFill(3)""")
    pg.wait_for_timeout(300); v = vals(pg)
    check((v["i1"], v["q1"], v["p1"], v["i3"], v["p3"]) == ("Pen", "10", "1.50", "Bag", "30"), v)


@test
def learn_from_filled_form_and_detect(ctx):
    pg = fresh(ctx, mapped=False)
    pg.fill("[name=fname]", "Chitra"); pg.fill("[name=lname]", "Banerjee"); pg.fill("[name=email]", "chitra.b@example.com")
    found = A(pg, "return A.learnFromPage(A.FP.table,2,A.scanPage()).map(r=>r.col)")
    check({"First Name", "Last Name", "Email"} <= set(found), found)
    A(pg, "A.autoMap()")
    check(A(pg, "return A.FP.cursor") == 0, "cursor starts at 0")
    pg.evaluate(CLICK, "Detect") if False else A(pg, "const r=A.detectRecord(A.FP.table,A.currentPage().mappings,A.scanPage());A.goto(r.row)")
    check(A(pg, "return A.FP.cursor") == 2, "detect should find record #3")


@test
def search_and_navigation(ctx):
    pg = fresh(ctx); A(pg, "A.UI.tab='fill';A.render&&0")
    pg.evaluate("document.querySelector('#formpilot-host').shadowRoot.querySelectorAll('.tab')[2].click()")
    pg.fill_shadow = None
    pg.evaluate("""()=>{const s=document.querySelector('#formpilot-host').shadowRoot.querySelector('input[type=search]');s.value='chitra';s.dispatchEvent(new Event('input'))}""")
    pg.wait_for_timeout(100)
    n = pg.evaluate("document.querySelector('#formpilot-host').shadowRoot.querySelectorAll('.rec').length"); check(n == 1, n)
    pg.keyboard.press("Alt+Shift+ArrowRight"); check(A(pg, "return A.FP.cursor") == 1, "hotkey next")
    pg.keyboard.press("Alt+Shift+Enter"); pg.wait_for_timeout(500); check(vals(pg).get("fname") == "Brian", vals(pg))


@test
def persistence_across_reload(ctx):
    pg = fresh(ctx); A(pg, "A.goto(1)")
    pg.reload(); pg.add_script_tag(path=str(BUNDLE)); pg.wait_for_timeout(200)
    check(A(pg, "return A.FP.table&&A.FP.table.rows.length") == 3 and A(pg, "return A.FP.cursor") == 1, "data + position survive reload")
    check(A(pg, "return A.currentPage().mappings.length") >= 10, "mappings survive reload")
    A(pg, "A.doFill()"); check(vals(pg).get("fname") == "Brian", "fills straight after reload")


@test
def import_xlsx_with_dates(ctx):
    import openpyxl, datetime
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = "People"
    ws.append(["Name", "Joined", "Score", "Note"]); ws.append(["Ana", datetime.date(2024, 3, 5), 91.5, "x"]); ws.append(["Bo", datetime.date(2023, 12, 31), 7, None])
    ws2 = wb.create_sheet("Other"); ws2.append(["a"]); ws2.append([1])
    buf = io.BytesIO(); wb.save(buf); b64 = base64.b64encode(buf.getvalue()).decode()
    pg = fresh(ctx, load_demo=False)
    r = pg.evaluate("""async(b)=>{const A=__FORMPILOT__;const u=Uint8Array.from(atob(b),c=>c.charCodeAt(0));const res=await A.parseAny(u.buffer,'x.xlsx');return {names:res.sheets.map(s=>s.name),t:A.buildTable(res.sheets[0].rows)}}""", b64)
    check(r["names"] == ["People", "Other"], r); check(r["t"]["columns"] == ["Name", "Joined", "Score", "Note"], r)
    check(r["t"]["rows"][0] == ["Ana", "2024-03-05", "91.5", "x"] and r["t"]["rows"][1][3] == "", r["t"]["rows"])


@test
def personalised_bookmark_in_fresh_browser(ctx, browser=None):
    pg = fresh(ctx)
    url = A(pg, "return A.personalBookmarklet(true)")
    check(url.startswith("javascript:"), "javascript: url")
    check(len(url) < 65536, "Firefox limit: %d" % len(url))
    code = urllib.parse.unquote(url[len("javascript:"):])
    ctx2 = ctx.browser.new_context(); pg2 = ctx2.new_page(); pg2.goto(URL)
    pg2.evaluate(code); pg2.wait_for_timeout(600)
    check(A(pg2, "return A.FP.table.rows.length") == 3 and A(pg2, "return A.currentPage().mappings.length") >= 10, "profile + data come with the bookmark")
    A(pg2, "A.doFill()"); check(vals(pg2).get("lname") == "Rao", vals(pg2)); ctx2.close()


@test
def auto_run_queue(ctx):
    pg = fresh(ctx)
    A(pg, """const p=A.currentPage();p.after=A.describeButton(document.getElementById('save'));A.FP.profile.settings.queueDelay=200;A.FP.profile.settings.autoAdvance=true""")
    pg.on("dialog", lambda d: d.accept("2"))
    A(pg, "return A.runQueue(false)"); pg.wait_for_timeout(300)
    check(pg.inner_text("#count") == "Saved: 2", pg.inner_text("#count"))
    check(A(pg, "return A.stats().done") == 2, "two records done")


@test
def profile_share_roundtrip(ctx):
    pg = fresh(ctx); o = A(pg, "return A.exportProfileObject(false)")
    check("data" not in o and len(o["pages"][0]["mappings"]) >= 10, "profile export has mappings but no data")
    pg2 = fresh(ctx, load_demo=False); pg2.evaluate("(o)=>__FORMPILOT__.importProfileObject(o,'shared')", o)
    pg2.evaluate("async(csv)=>{const A=__FORMPILOT__;const r=await A.parseAny(csv,'d.csv');A.useTable(A.buildTable(r.sheets[0].rows),'d')}", DEMO)
    A(pg2, "A.doFill()"); check(vals(pg2).get("fname") == "Asha", vals(pg2))


@test
def marksheet_recipe_profile(ctx):
    import subprocess, tempfile, csv
    out = tempfile.mkdtemp(); R = ROOT / "recipes" / "marksheets"
    subprocess.run([sys.executable, "-m", "marksheet_toolkit", "export-formpilot", "--xlsx", str(R / "examples/demo_responses.xlsx"), "--records", str(R / "examples/demo_records.txt"), "--swaps", str(R / "examples/demo_swaps.json"), "--out", out], cwd=R, env={**os.environ, "PYTHONPATH": str(R / "src")}, check=True, capture_output=True)
    prof = json.load(open(out + "/marksheets.fpprofile.json")); text = open(out + "/marks_wide.csv", encoding="utf-8-sig").read()
    pg = fresh(ctx, load_demo=False)
    pg.evaluate("(o)=>__FORMPILOT__.importProfileObject(o,'marks')", prof)
    pg.evaluate("async(csv)=>{const A=__FORMPILOT__;const r=await A.parseAny(csv,'m.csv');A.useTable(A.buildTable(r.sheets[0].rows),'m')}", text)
    A(pg, "A.FP.profile.settings.autoAdvance=false; return A.doFill()")
    exp = next(r for r in csv.DictReader(open(out + "/marks_wide.csv", encoding="utf-8-sig")))
    v = vals(pg)
    for k, col in (("m10", "10th Mathematics"), ("m12", "12th Mathematics")):
        has = exp[col] != ""
        check(v.get(k + "o1", "") == exp[col] and v.get(k + "f1", "") == ("100" if has else ""), (k, v, exp[col]))


@test
def installer_page_and_bookmark(ctx):
    pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
    pg.goto(f"http://127.0.0.1:{PORT}/../site/index.html") if False else pg.goto((ROOT / "site" / "index.html").as_uri())
    check(not errs, errs)
    check(pg.evaluate("document.querySelectorAll('textarea').length") == 2, "two textareas")
    check(pg.evaluate("document.body.innerText.length") < 12000, "no code leaking into the page text: %d chars" % pg.evaluate("document.body.innerText.length"))
    check(pg.evaluate("[...document.images].every(i=>i.complete&&i.naturalWidth>0)"), "all screenshots load")
    check(pg.evaluate("document.getElementById('code').value.startsWith('javascript:')"), "manual-copy box is filled")
    pg.click("#bm"); check(pg.is_visible("#msg"), "clicking the button explains that it must be dragged")
    href = pg.get_attribute("#bm", "href"); check(href.startswith("javascript:"), "bookmark link")
    check(len(href) < 65536, "bookmark must be under Firefox's 65,536-character limit: %d" % len(href))
    pf = ctx.new_page(); pf.goto(URL); pf.evaluate(urllib.parse.unquote(href[len("javascript:"):])); pf.wait_for_timeout(600)
    check(pf.evaluate("!!document.querySelector('#formpilot-host')"), "the dragged bookmark opens the panel")


@test
def ui_screens(ctx):
    pg = fresh(ctx); pg.set_viewport_size({"width": 1280, "height": 900})
    for i, name in enumerate(["data", "map", "fill", "more"]):
        pg.evaluate(f"document.querySelector('#formpilot-host').shadowRoot.querySelectorAll('.tab')[{i}].click()"); pg.wait_for_timeout(150)
        if os.environ.get("FP_SHOTS"): pg.screenshot(path=os.path.join(os.environ["FP_SHOTS"], f"{name}.png"))
    A(pg, "A.setMin(true)"); check(pg.evaluate("!!document.querySelector('#formpilot-host').shadowRoot.querySelector('.pill:not(.hide)')"), "pill visible when minimised")
    A(pg, "A.setMin(false)"); check(not pg.errors, pg.errors)


def main():
    srv = serve(); failed = 0
    with sync_playwright() as p:
        launch = dict(args=["--no-sandbox"]);
        if os.environ.get("FP_CHROME"): launch["executable_path"] = os.environ["FP_CHROME"]
        b = p.chromium.launch(**launch)
        only = sys.argv[1:] 
        for fn in results:
            if only and fn.__name__ not in only: continue
            ctx = b.new_context(viewport={"width": 1280, "height": 900})
            try: fn(ctx); print("  ok  ", fn.__name__)
            except Exception as e:
                failed += 1; print("  FAIL", fn.__name__, "->", str(e)[:400]);
                if os.environ.get("FP_TRACE"): traceback.print_exc()
            ctx.close()
        b.close()
    srv.shutdown(); print("\n%d/%d passed" % (len(results) - failed if not only else len(only) - failed, len(results) if not only else len(only))); return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
