"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { heroSlides } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { prepareAdminImage } from "@/lib/admin-image";

type State={message:string;success?:boolean};
const validId=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
function refresh(){revalidatePath("/");revalidatePath("/admin/hero");}
export async function saveSlide(_state:State,data:FormData):Promise<State>{
  await requireRole(["administrator"]);
  const id=String(data.get("id")??""),title=String(data.get("title")??"").trim(),description=String(data.get("description")??"").trim(),linkText=String(data.get("linkText")??"").trim(),href=String(data.get("href")??"").trim(),position=Number(data.get("position")),active=data.get("active")==="on",file=data.get("image");
  if((id&&!validId(id))||!title||title.length>160||description.length>500||linkText.length>80||!Number.isInteger(position)||position<0||position>9999||Boolean(linkText)!==Boolean(href)||href.length>1000|| (href && (!href.startsWith("/")||href.startsWith("//")||href.includes("\\")||/[\u0000-\u001f\u007f]/.test(href)))) return {message:"সঠিক নাম, ক্রম এবং সাইটের ভেতরের লিংক লিখুন।"};
  try {
    const fields={title,description,linkText,href,position,active}, hasFile=file instanceof File && file.size>0;
    if(!id&&!hasFile) return {message:"একটি স্লাইডের ছবি দিন।"};
    const imageData=hasFile?await prepareAdminImage(file):undefined;
    if(id){const updated=await getDatabase().update(heroSlides).set({...fields,...(imageData?{imageData}:{})}).where(eq(heroSlides.id,id)).returning({id:heroSlides.id});if(!updated.length)return {message:"স্লাইড পাওয়া যায়নি।"};}
    else await getDatabase().insert(heroSlides).values({...fields,imageData:imageData!});
    refresh();return {message:"স্লাইড সংরক্ষিত হয়েছে।",success:true};
  } catch(error){return {message:error instanceof Error && (error.message.includes("JPEG")||error.message.includes("WebP"))?error.message:"স্লাইড সংরক্ষণ করা যায়নি। ছবি যাচাই করুন।"};}
}
export async function removeSlide(_state:State,data:FormData):Promise<State>{await requireRole(["administrator"]);const id=String(data.get("id")??"");if(!validId(id))return {message:"স্লাইড পাওয়া যায়নি।"};try{await getDatabase().delete(heroSlides).where(eq(heroSlides.id,id));refresh();return {message:"স্লাইড মুছে ফেলা হয়েছে।",success:true};}catch{return {message:"স্লাইড মুছে ফেলা যায়নি।"};}}
