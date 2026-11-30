import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { countPdfPages, renderPdfPage } from "../src/lib/pdf-server";

function samplePdf() {
  const text="BT /F1 30 Tf 40 700 Td (Visible test text) Tj ET";
  const objects=["", "<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> /Contents 4 0 R >>", `<< /Length ${text.length} >>\nstream\n${text}\nendstream`];
  let output="%PDF-1.4\n"; const offsets=[0];
  for(let i=1;i<objects.length;i++){offsets[i]=Buffer.byteLength(output);output+=`${i} 0 obj\n${objects[i]}\nendobj\n`;}
  const xref=Buffer.byteLength(output);output+=`xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for(let i=1;i<objects.length;i++)output+=`${String(offsets[i]).padStart(10,"0")} 00000 n \n`;
  output+=`trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(output);
}

test("standard PDF text renders as visible pixels",async()=>{
  const data=samplePdf();assert.equal(await countPdfPages(data),1);
  const image=await renderPdfPage(data,1), stats=await sharp(image).stats();
  assert.ok(stats.channels.some(channel=>channel.min<100),"rendered page should contain dark text rather than a blank image");
});
