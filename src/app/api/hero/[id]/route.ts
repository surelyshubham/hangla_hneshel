import { and,eq } from "drizzle-orm";
import { heroSlides } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return new Response(null,{status:404});const admin=new URL(request.url).searchParams.get("admin")==="1";if(admin)await requireRole(["administrator"]);const [slide]=await getDatabase().select({imageData:heroSlides.imageData}).from(heroSlides).where(admin?eq(heroSlides.id,id):and(eq(heroSlides.id,id),eq(heroSlides.active,true))).limit(1);if(!slide)return new Response(null,{status:404});return new Response(new Uint8Array(slide.imageData),{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});}
