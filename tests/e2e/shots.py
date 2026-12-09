"""Regenerate the screenshots used on the installer page (web/img/*.png).   python tests/e2e/shots.py"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
import run
from playwright.sync_api import sync_playwright

OUT = run.ROOT / "web" / "img"; OUT.mkdir(parents=True, exist_ok=True)
TAB = "(i)=>document.querySelector('#formpilot-host').shadowRoot.querySelectorAll('.tab')[i].click()"
RECT = "()=>{const r=document.querySelector('#formpilot-host').shadowRoot.querySelector('.panel, #panel, div').getBoundingClientRect();return [r.x,r.y,r.width,r.height]}"

def snap(pg, name):
    pg.wait_for_timeout(250)
    box = pg.evaluate("""()=>{const sr=document.querySelector('#formpilot-host').shadowRoot;let best=null;for(const e of sr.querySelectorAll('*')){const r=e.getBoundingClientRect();if(r.width>300&&r.height>300&&r.top>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1&&(!best||r.width*r.height>best.w*best.h))best={x:r.x,y:r.y,w:r.width,h:r.height}}return best}""")
    pg.screenshot(path=str(OUT / name), clip={"x": max(box["x"] - 6, 0), "y": max(box["y"] - 6, 0), "width": box["w"] + 12, "height": box["h"] + 12})

def main():
    srv = run.serve()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("FP_CHROME"), args=["--no-sandbox"]) if os.environ.get("FP_CHROME") else p.chromium.launch(args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1)
        pg = ctx.new_page(); pg.goto(run.URL); pg.add_script_tag(path=str(run.BUNDLE)); pg.wait_for_timeout(300)
        snap(pg, "panel-1-data.png")
        run.A(pg, "A.FP.profile.settings.autoAdvance=false")
        pg.evaluate("async(csv)=>{const A=__FORMPILOT__;const r=await A.parseAny(csv,'people.csv');A.useTable(A.buildTable(r.sheets[0].rows),'people.csv');A.autoMap()}", run.DEMO)
        pg.wait_for_timeout(2500)  # let the toasts go away
        pg.evaluate(TAB, 1); snap(pg, "panel-2-map.png")
        pg.evaluate(TAB, 2); snap(pg, "panel-3-fill.png")
        run.A(pg, "return A.doFill()"); pg.wait_for_timeout(2600)
        pg.evaluate("document.querySelector('#formpilot-host').style.display='none'")
        pg.screenshot(path=str(OUT / "form-filled.png"), clip={"x": 260, "y": 20, "width": 760, "height": 760})
        pg.evaluate("document.querySelector('#formpilot-host').style.display=''")
        pg.evaluate(TAB, 3); snap(pg, "panel-4-more.png")
        b.close()
    srv.shutdown()

if __name__ == "__main__": main()
