"use client";
import { useActionState } from "react";
import { saveCategory, deleteCategory } from "./actions";
import { PendingLabel } from "@/app/components/loading-indicator";
import type { Category } from "@/lib/categories";

function Result({ message, success }: { message: string; success?: boolean }) {
  return message ? <p role="status" className={success ? "form-success" : "form-error"}>{message}</p> : null;
}

export function CategoryForm({ item, parents, hasChildren = false }: {
  item?: Category;
  parents: Pick<Category, "id" | "name">[];
  hasChildren?: boolean;
}) {
  const [state, action, pending] = useActionState(saveCategory, { message: "" });
  const [deleted, remove, removing] = useActionState(deleteCategory, { message: "" });
  return (
    <div className="nav-manager-card">
      <form action={action} className="content-form" aria-label={item ? `বিভাগ সম্পাদনা ${item.name}` : "নতুন বিভাগ"}>
        {item && <input type="hidden" name="id" value={item.id} />}
        <label>বিভাগের নাম<input name="name" required maxLength={120} defaultValue={item?.name} /></label>
        <label>ইংরেজি URL স্লাগ<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={200} defaultValue={item?.slug} placeholder="recipes" /></label>
        {hasChildren ? <small>উপবিভাগগুলো সরিয়ে তারপর মূল বিভাগ বদলাতে বা মুছতে পারবেন।</small> : (
          <label>মূল বিভাগ
            <select name="parentId" defaultValue={item?.parentId ?? ""}>
              <option value="">মূল বিভাগ হিসেবে রাখুন</option>
              {parents.filter(parent => parent.id !== item?.id).map(parent => (
                <option key={parent.id} value={parent.id}>{parent.name}</option>
              ))}
            </select>
          </label>
        )}
        <button className="btn dark" disabled={pending}>
          <PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">বিভাগ সংরক্ষণ</PendingLabel>
        </button>
        <Result {...state} />
      </form>
      {item && !hasChildren && (
        <form action={remove} onSubmit={event => {
          if (!window.confirm("বিভাগ মুছবেন? লেখাগুলো থাকবে, তবে এই বিভাগ থেকে সরবে।")) event.preventDefault();
        }}>
          <input type="hidden" name="id" value={item.id} />
          <button className="btn light" disabled={removing}>
            <PendingLabel pending={removing} label="মুছে ফেলা হচ্ছে…">বিভাগ মুছুন</PendingLabel>
          </button>
          <Result {...deleted} />
        </form>
      )}
    </div>
  );
}
