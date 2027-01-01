"use client";
import { startTransition, useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { createBlogPost, deleteBlogPost } from "../actions";
import type { FormState } from "../actions";
import { uploadContentImage } from "./image-actions";
import { LoadingIndicator, PendingLabel } from "@/app/components/loading-indicator";
import { groupCategories, type Category } from "@/lib/categories";
import { editorialTimeInput } from "@/lib/editorial-dates";
import { storyPath, validSlug } from "@/lib/story-paths";

type Post = { id: string; title: string; excerpt: string; body: string; bodyFormat: string; slug: string; categoryId: string | null; plannedPublishOn: string | null; scheduledPublishAt: Date | null; status: string };
export default function BlogEditor({ post, categories, canPublish }: { post?: Post; categories: Category[]; canPublish: boolean }) {
  const [state, action, pending] = useActionState(createBlogPost, { message: "" } as FormState);
  const [deleted, remove, removing] = useActionState(deleteBlogPost, { message: "" } as FormState);
  const router = useRouter();
  useEffect(()=>{ if(state.success && state.id && !post) router.replace(`/admin/blog?edit=${state.id}`); },[state,post,router]);
  const [imageMessage, setImageMessage] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [status, setStatus] = useState(post?.scheduledPublishAt ? "scheduled" : post?.status === "published" ? "published" : "draft");
  const [slug, setSlug] = useState(post?.slug.startsWith("draft-") ? "" : post?.slug ?? "");
  const [categoryId, setCategoryId] = useState(post?.categoryId ?? "");
  const category = categories.find(item => item.id === categoryId);
  const scheduling = status === "scheduled";
  const initial = post?.bodyFormat === "html" ? post.body : post?.body ? `<p>${post.body.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>` : "";
  const [body, setBody] = useState(initial);
  const editor = useEditor({ extensions: [StarterKit, Image], content: initial, immediatelyRender: false, onUpdate: ({ editor }) => setBody(editor.getHTML()), editorProps: { attributes: { class: "rich-area", role: "textbox", "aria-label": "সম্পূর্ণ লেখা", "aria-multiline": "true" } } });
  async function addImage(file: File | undefined) {
    if (!file || !editor) return;
    setImageMessage(""); setImageUploading(true);
    try { const data = new FormData(); data.set("image", file);
      const result = await uploadContentImage(data);
      if (result.url) { editor.chain().focus().setImage({ src: result.url, alt: file.name }).run(); setBody(editor.getHTML()); setImageMessage("ছবি যুক্ত হয়েছে।"); }
      else setImageMessage(result.error ?? "ছবি যুক্ত করা যায়নি।");
    } catch { setImageMessage("ছবি যুক্ত করা যায়নি। আবার চেষ্টা করুন।"); } finally { setImageUploading(false); }
  }
  return <><form action={action} className="content-form" onSubmit={event=>{ event.preventDefault(); const data = new FormData(event.currentTarget); startTransition(()=>action(data)); }}>
    {post && <input type="hidden" name="id" value={post.id} />}
    <label>শিরোনাম<input name="title" required maxLength={220} defaultValue={post?.title} /></label>
    <label>সারাংশ<textarea name="excerpt" required maxLength={500} rows={2} defaultValue={post?.excerpt} /></label>
    <label>URL স্লাগ (প্রকাশের জন্য আবশ্যক)<input name="slug" value={slug} onChange={event => setSlug(event.target.value)} maxLength={200} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="bengali-food-story" autoCapitalize="none" spellCheck={false} aria-describedby="slug-help" /></label>
    <small id="slug-help">ইংরেজি ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন ব্যবহার করুন। বিভাগের স্লাগ URL-এ আগে থাকবে।
      {category && <> <code>{storyPath(validSlug(slug) ? slug : "article-slug", category.slug)}</code></>}
    </small>
    <label>বিভাগ বা উপবিভাগ
      <select name="categoryId" value={categoryId} onChange={event => setCategoryId(event.target.value)}>
        <option value="">বিভাগ নির্বাচন করুন</option>
        {groupCategories(categories).map(({ category, children }) => children.length ? (
          <optgroup key={category.id} label={category.name}>
            <option value={category.id}>{category.name} (মূল বিভাগ)</option>
            {children.map(child => <option key={child.id} value={child.id}>{child.name}</option>)}
          </optgroup>
        ) : <option key={category.id} value={category.id}>{category.name}</option>)}
      </select>
    </label>
    <span>সম্পূর্ণ লেখা</span><div className="rich-editor"><div className="rich-toolbar" aria-label="লেখার সাজসজ্জা">
      <button type="button" onClick={()=>editor?.chain().focus().toggleBold().run()} aria-label="বোল্ড">B</button><button type="button" onClick={()=>editor?.chain().focus().toggleItalic().run()} aria-label="ইটালিক"><i>I</i></button><button type="button" onClick={()=>editor?.chain().focus().toggleHeading({level:2}).run()}>শিরোনাম</button><button type="button" onClick={()=>editor?.chain().focus().toggleBulletList().run()}>তালিকা</button><button type="button" onClick={()=>editor?.chain().focus().toggleOrderedList().run()}>ক্রমিক তালিকা</button><button type="button" onClick={()=>{ const url=window.prompt("লিংক দিন (https://)"); if(url && /^https?:\/\//i.test(url)) editor?.chain().focus().setLink({href:url}).run(); }}>লিংক</button>
    </div><EditorContent editor={editor} /></div>
    <input type="hidden" name="body" value={body} />
    <label>ছবি যোগ করুন (JPEG, PNG, WebP; সর্বোচ্চ ৭০০ KB)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={imageUploading} onChange={e=>{void addImage(e.target.files?.[0]); e.target.value="";}} /></label>{imageUploading && <LoadingIndicator compact label="ছবি আপলোড হচ্ছে…" />}<small role="status">{imageMessage}</small>
    <label>অবস্থা<select name="status" value={status} onChange={event => setStatus(event.target.value)}>
      <option value="draft">খসড়া</option>
      {canPublish && <>
        <option value="published">এখন প্রকাশ করুন</option>
        <option value="scheduled">সময় নির্ধারণ করুন</option>
      </>}
    </select></label>
    {scheduling && <>
      <label>প্রকাশের তারিখ ও সময় (ভারতীয় সময়)<input name="scheduledPublishAt" type="datetime-local" required
        defaultValue={post?.scheduledPublishAt ? editorialTimeInput(post.scheduledPublishAt) : ""} /></label>
      <small>নির্ধারিত সময়ে লেখা নিজে থেকে প্রকাশিত হবে। সময়সূচি বাতিল করতে খসড়া বেছে নিয়ে সংরক্ষণ করুন।</small>
    </>}
    {status === "draft" && <>
      <label>পরিকল্পিত প্রকাশের তারিখ<input type="date" name="plannedPublishOn" defaultValue={post?.plannedPublishOn ?? ""} /></label>
      <small>পরিকল্পিত তারিখটি লেখার তালিকায় দেখা যাবে।</small>
    </>}
    <button className="btn dark" disabled={pending || imageUploading || removing}>
      <PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">{scheduling ? "সময় নির্ধারণ করুন" : "লেখা সংরক্ষণ করুন"}</PendingLabel>
    </button>
    {state.message && <p role="status" className={state.success ? "form-success" : "form-error"}>{state.message}</p>}
  </form>
    {post && canPublish && <form className="content-form" action={remove} onSubmit={event => {
      if (!window.confirm("লেখাটি স্থায়ীভাবে মুছবেন? পরে এটি ফেরানো যাবে না।")) event.preventDefault();
    }}>
      <input type="hidden" name="id" value={post.id} />
      <button className="btn light" disabled={pending || imageUploading || removing}>
        <PendingLabel pending={removing} label="মুছে ফেলা হচ্ছে…">লেখা মুছুন</PendingLabel>
      </button>
      {deleted.message && <p role="status" className="form-error">{deleted.message}</p>}
    </form>}
  </>;
}
