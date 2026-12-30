// Draws three made-up Marathi papers as PNG images, using the installed browser.
// Every name, number and village is invented, and each paper says it is a demo.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const browser = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find(existsSync);
if (!browser) throw new Error("Chrome or Edge is needed to draw the papers.");

const css = `
  * { box-sizing: border-box }
  body { margin: 0; background: #fff; color: #111; font-family: "Nirmala UI", sans-serif; font-size: 22px }
  main { padding: 36px 48px }
  .demo { background: #b00020; color: #fff; text-align: center; font-weight: 700; padding: 10px; font-size: 20px }
  h1 { text-align: center; font-size: 30px; margin: 8px 0 24px }
  table { width: 100%; border-collapse: collapse; margin-top: 16px }
  td, th { border: 1px solid #333; padding: 10px 14px; text-align: left }
  .num { text-align: right }
`;
const demo = `<div class="demo">डेमो नमुना – खरे कागदपत्र नाही</div>`;

const landRecord = (r, areaClass = "") => `
  <h1>गाव नमुना सात-बारा (नमुना)</h1>
  <table>
    <tr><td>गाव</td><td>${r.village}</td><td>तालुका</td><td>${r.taluka}</td></tr>
    <tr><td>गट क्रमांक</td><td>${r.survey}</td><td>खाते क्रमांक</td><td>${r.account}</td></tr>
  </table>
  <table>
    <tr><td>भोगवटादाराचे नाव</td><td>${r.name}</td></tr>
    <tr><td>एकूण क्षेत्र (हेक्टर)</td><td><span class="${areaClass}">${r.area}</span></td></tr>
    <tr><td>पीक</td><td>${r.crop}</td></tr>
    <tr><td>सिंचनाचे साधन</td><td>${r.water}</td></tr>
  </table>`;

const papers = {
  "1-land-record-clean": landRecord({
    village: "नमुनेवाडी", taluka: "उदाहरणपूर", survey: "१४२/२", account: "३१८",
    name: "रमेश विठ्ठल पाटील", area: "०.८०", crop: "डाळिंब", water: "विहीर",
  }),
  // Whole page is a tilted, slightly blurred photo. The area is smudged beyond reading.
  "2-land-record-blurred": `
    <style>
      body { background: #8d8577 }
      main { background: #efe9da; margin: 40px 50px; transform: rotate(-2.2deg); filter: blur(1.3px) contrast(.8) }
      .smudge { filter: blur(13px); display: inline-block; padding: 0 30px }
    </style>` +
    landRecord({
      village: "कल्पितगाव", taluka: "उदाहरणपूर", survey: "८७/१", account: "५६",
      name: "सुनीता गणपत जाधव", area: "१.३६", crop: "कापूस", water: "बोअरवेल",
    }, "smudge"),
  // The farmer's name is deliberately misspelled: विठल / पाटिल instead of विठ्ठल / पाटील.
  "3-quotation-name-mismatch": `
    <h1>कोटेशन – ठिबक सिंचन संच</h1>
    <p>विक्रेता: कल्पित इरिगेशन (काल्पनिक) &nbsp; | &nbsp; दिनांक: १५/१२/२०२६</p>
    <p>शेतकऱ्याचे नाव: रमेश विठल पाटिल<br>गाव: नमुनेवाडी &nbsp; | &nbsp; गट क्रमांक: १४२/२ &nbsp; | &nbsp; क्षेत्र: ०.८० हेक्टर</p>
    <table>
      <tr><th>साहित्य</th><th>परिमाण</th><th class="num">रक्कम (रु.)</th></tr>
      <tr><td>लॅटरल पाईप १६ मिमी</td><td>५०० मीटर</td><td class="num">९,०००</td></tr>
      <tr><td>स्क्रीन फिल्टर</td><td>१ नग</td><td class="num">४,५००</td></tr>
      <tr><td>व्हेंचुरी संच</td><td>१ नग</td><td class="num">२,५००</td></tr>
      <tr><th colspan="2">एकूण</th><th class="num">१६,०००</th></tr>
    </table>`,
};

const work = mkdtempSync(path.join(tmpdir(), "papers-"));
try {
  for (const [name, body] of Object.entries(papers)) {
    const html = path.join(work, `${name}.html`);
    const png = path.join(here, "papers", `${name}.png`);
    writeFileSync(html, `<!doctype html><html lang="mr"><meta charset="utf-8"><style>${css}</style>${demo}<main>${body}</main></html>`);
    execFileSync(browser, [
      "--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1000,760",
      `--user-data-dir=${path.join(work, "profile")}`, `--screenshot=${png}`, pathToFileURL(html).href,
    ], { stdio: "ignore", timeout: 60_000 });
    if (!existsSync(png)) throw new Error(`Could not draw ${name}`);
    console.log("made", path.relative(here, png));
  }
} finally {
  try { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* temp files only */ }
}
