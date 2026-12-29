import { asc } from "drizzle-orm";
import { categories } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { groupCategories } from "@/lib/categories";
import { CategoryForm } from "../navigation/forms";
export const dynamic="force-dynamic";
export default async function CategoriesPage() {
  await requireRole(["administrator"]);
  const items = await getDatabase().select().from(categories).orderBy(asc(categories.name));
  const groups = groupCategories(items);
  const parents = groups.map(({ category }) => ({ id: category.id, name: category.name }));
  return (
    <>
      <div className="panel-head"><h2>বিভাগ ব্যবস্থাপনা</h2></div>
      <section className="panel">
        <h2>নতুন বিভাগ</h2>
        <CategoryForm parents={parents} />
      </section>
      <section className="panel">
        <h2>সকল বিভাগ</h2>
        {!groups.length && <p>এখনো বিভাগ যোগ করা হয়নি।</p>}
        {groups.map(({ category, children }) => (
          <details className="nav-manager-card" key={category.id}>
            <summary>{category.name}</summary>
            <CategoryForm item={category} parents={parents} hasChildren={children.length > 0} />
            {children.length > 0 && (
              <details className="nav-manager-card">
                <summary>উপবিভাগ</summary>
                {children.map(child => <CategoryForm key={child.id} item={child} parents={parents} />)}
              </details>
            )}
          </details>
        ))}
      </section>
    </>
  );
}
