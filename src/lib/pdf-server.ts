import "server-only";
import { createCanvas } from "@napi-rs/canvas";
import path from "node:path";
import { MAX_PDF_PAGES, validPdfHeader } from "./reader-rules";

const renderedPages = new Map<string, Promise<Awaited<ReturnType<typeof renderPdfPage>>>>();

export function cachedPdfPage(key: string, page: number, loadData: () => Promise<Buffer>) {
  const cached = renderedPages.get(key);
  if (cached) return cached;
  const render = loadData().then(data => renderPdfPage(data, page));
  renderedPages.set(key, render);
  if (renderedPages.size > 16) {
    const oldest = renderedPages.keys().next();
    if (!oldest.done) renderedPages.delete(oldest.value);
  }
  void render.catch(() => { if (renderedPages.get(key) === render) renderedPages.delete(key); });
  return render;
}

async function openPdf(data:Buffer) {
  if (!validPdfHeader(data)) throw new Error("Invalid PDF header");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const assetDirectory=(name:string)=>path.join(process.cwd(),"node_modules", "pdfjs-dist",name).split(path.sep).join("/")+"/";
  const task = pdfjs.getDocument({ data: new Uint8Array(data), disableFontFace: true, useSystemFonts: false, standardFontDataUrl:assetDirectory("standard_fonts"), cMapUrl:assetDirectory("cmaps"), cMapPacked:true, wasmUrl:assetDirectory("wasm"), stopAtErrors: true, maxImageSize: 20_000_000 });
  try { return { pdf: await task.promise, task }; } catch (error) { await task.destroy(); throw error; }
}
export async function countPdfPages(data:Buffer) {
  const {pdf,task}=await openPdf(data);
  try { if(pdf.numPages<1 || pdf.numPages>MAX_PDF_PAGES) throw new Error("Invalid page count"); return pdf.numPages; }
  finally {await task.destroy();}
}
export async function renderPdfPage(data:Buffer, pageNumber:number) {
  const {pdf,task}=await openPdf(data);
  try {
    const page=await pdf.getPage(pageNumber), original=page.getViewport({scale:1});
    if (!Number.isFinite(original.width) || !Number.isFinite(original.height) || original.width<=0 || original.height<=0) throw new Error("Invalid page dimensions");
    const scale=Math.min(2,1200/original.width,1800/original.height);
    const viewport=page.getViewport({scale});
    const canvas=createCanvas(Math.max(1,Math.ceil(viewport.width)),Math.max(1,Math.ceil(viewport.height)));
    const context=canvas.getContext("2d");
    await page.render({canvasContext:context as unknown as CanvasRenderingContext2D,canvas:canvas as unknown as HTMLCanvasElement,viewport,background:"#ffffff"}).promise;
    return await canvas.encode("webp", 85);
  } finally {await task.destroy();}
}
