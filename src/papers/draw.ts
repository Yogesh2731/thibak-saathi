/** Draws a made-up paper as a picture, the way a farmer's scan would arrive. */
import { Resvg } from "@resvg/resvg-js";
import { paperTotal } from "@/domain/subsidy";
import type { Application, ScannedPaper } from "@/domain/types";
import { formatDate, formatMoney, formatNumber } from "@/i18n";
import { mr } from "@/i18n/mr";
import { drawText } from "./letters";

const WIDTH = 640;
const LEFT = 44;
const RIGHT = WIDTH - LEFT;

interface Line {
  label: string;
  value: string;
  smudged?: boolean;
}

const drawLines = (lines: Line[]) =>
  lines
    .map(({ label, value, smudged }, i) => {
      const y = 170 + i * 56;
      return (
        drawText(label, LEFT, y, 23, { fill: "#5a5444" }) +
        drawText(value, 236, y, 30, { attributes: smudged ? 'filter="url(#smudge)"' : "" }) +
        `<path d="M${LEFT} ${y + 14}H${RIGHT}" stroke="#b9b096"/>`
      );
    })
    .join("");

const page = (title: string, body: string, height: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}">
    <defs><filter id="smudge" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="380"/></filter></defs>
    <rect width="${WIDTH}" height="${height}" fill="#d9d3c2"/>
    <g transform="rotate(-0.7 ${WIDTH / 2} ${height / 2})">
      <rect x="14" y="14" width="${WIDTH - 28}" height="${height - 28}" fill="#f8f3e4" stroke="#b9b096"/>
      ${drawText("डेमो नमुना – खरे कागदपत्र नाही", WIDTH / 2, 54, 20, { bold: true, anchor: "middle", fill: "#a3261b" })}
      ${drawText(title, WIDTH / 2, 104, 34, { bold: true, anchor: "middle" })}
      ${body}
    </g></svg>`;

function landRecord({ landRecord: p }: Application): string {
  return page(
    "गाव नमुना ७/१२",
    drawLines([
      { label: "गाव", value: p.village },
      { label: "गट क्रमांक", value: p.surveyNumber },
      { label: "खातेदाराचे नाव", value: p.farmerName },
      { label: "एकूण क्षेत्र", value: `${formatNumber("mr", p.areaHa, 2)} हेक्टर`, smudged: p.areaSmudged },
      { label: "खातेदार", value: p.jointHolders ? "सामाईक" : "एकच" },
    ]),
    460,
  );
}

function quotation({ quotation: p }: Application): string {
  const lines = drawLines([
    { label: "दिनांक", value: formatDate("mr", p.date) },
    { label: "ग्राहकाचे नाव", value: p.farmerName },
    { label: "गट क्रमांक", value: p.surveyNumber },
    { label: "जीएसटी क्रमांक", value: p.gstNumber ?? "" },
  ]);
  const items = p.items
    .map((item, i) => {
      const y = 425 + i * 38;
      const { name, unit } = mr.items[item.id];
      return (
        drawText(name, LEFT, y, 22) +
        drawText(`${formatNumber("mr", item.quantity)} ${unit}`, 440, y, 22, { anchor: "end" }) +
        drawText(formatMoney("mr", item.quantity * item.rate), RIGHT, y, 22, { anchor: "end" })
      );
    })
    .join("");
  const total =
    `<path d="M${LEFT} 556H${RIGHT}" stroke="#26231c"/>` +
    drawText("एकूण", LEFT, 592, 26, { bold: true }) +
    drawText(formatMoney("mr", paperTotal(p)), RIGHT, 592, 26, { bold: true, anchor: "end" });
  return page(p.dealerName, lines + items + total, 640);
}

export function drawPaper(app: Application, paper: ScannedPaper): Buffer {
  const svg = paper === "land_record" ? landRecord(app) : quotation(app);
  // Twice the size, so small letters stay clear when the officer zooms in.
  return new Resvg(svg, { fitTo: { mode: "zoom", value: 2 }, font: { loadSystemFonts: false } }).render().asPng();
}
