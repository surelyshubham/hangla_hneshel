export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const PDF_CHUNK_BYTES = 512 * 1024;
export const MAX_PDF_PAGES = 200;
export function validPdfHeader(bytes: Uint8Array) { return bytes.length >= 5 && String.fromCharCode(...bytes.slice(0,5)) === "%PDF-"; }
export function validPageNumber(value: string, total: number) { return /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value)<=total; }
export function canReadPage(issue:{status:string; magazineStatus:string; isPremium:boolean; previewPageCount:number; pageCount:number}, page:number, hasVerifiedAccess=false) {
  return issue.status === "published" && issue.magazineStatus === "published" && Number.isInteger(page) && page >= 1 && page <= issue.pageCount && (!issue.isPremium || page <= issue.previewPageCount || hasVerifiedAccess);
}
export function issueCanBePurchased(issue: { isPremium: boolean; priceInPaisa: number; pageCount: number; previewPageCount: number }) {
  return issue.isPremium && issue.priceInPaisa > 0 && issue.pageCount > issue.previewPageCount;
}
