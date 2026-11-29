export type MenuItem = { id:string; label:string; href:string; parentId:string|null; position:number };
type Group = { root:MenuItem; children:MenuItem[] };
function groups(items:MenuItem[]):Group[] {
  const sorted=[...items].sort((a,b)=>a.position-b.position || a.label.localeCompare(b.label));
  return sorted.filter(i=>!i.parentId).map(root=>({root,children:sorted.filter(i=>i.parentId===root.id)}));
}
function flatten(gs:Group[]):MenuItem[] { return gs.flatMap(g=>[g.root,...g.children]).map((item,position)=>({...item,position})); }
export function flattenMenu(items:MenuItem[]) { return flatten(groups(items)); }
export function moveMenu(items:MenuItem[],id:string,overId:string):MenuItem[] {
  if(id===overId) return items;
  const ordered=flattenMenu(items), from=ordered.findIndex(i=>i.id===id), to=ordered.findIndex(i=>i.id===overId);
  if(from<0||to<0) return items;
  const gs=groups(items), source=gs.findIndex(g=>g.root.id===id || g.children.some(c=>c.id===id));
  const target=gs.findIndex(g=>g.root.id===overId || g.children.some(c=>c.id===overId));
  if(source<0||target<0) return items;
  const group=gs[source], isRoot=group.root.id===id, gsTarget=gs[target].root.id;
  if(isRoot && group.children.length) {
    if(source===target) return items;
    const [moved]=gs.splice(source,1); const targetIdx=gs.findIndex(g=>g.root.id===gsTarget);
    gs.splice(targetIdx+(from<to?1:0),0,moved);
    return flatten(gs);
  }
  const moved=isRoot ? gs.splice(source,1)[0].root : group.children.splice(group.children.findIndex(i=>i.id===id),1)[0];
  const targetIdx=gs.findIndex(g=>g.root.id===gsTarget);
  if(targetIdx<0) return items;
  const targetGroup=gs[targetIdx];
  if(targetGroup.root.id===overId) gs.splice(targetIdx+(from<to?1:0),0,{root:{...moved,parentId:null},children:[]});
  else {const childIdx=targetGroup.children.findIndex(i=>i.id===overId);targetGroup.children.splice(childIdx+(from<to?1:0),0,{...moved,parentId:targetGroup.root.id});}
  return flatten(gs);
}
export function indentMenu(items:MenuItem[],id:string):MenuItem[] {
  const gs=groups(items), idx=gs.findIndex(g=>g.root.id===id);
  if(idx<=0||gs[idx].children.length) return items;
  const [moved]=gs.splice(idx,1); gs[idx-1].children.push({...moved.root,parentId:gs[idx-1].root.id}); return flatten(gs);
}
export function outdentMenu(items:MenuItem[],id:string):MenuItem[] {
  const gs=groups(items), idx=gs.findIndex(g=>g.children.some(c=>c.id===id));
  if(idx<0) return items;
  const [moved]=gs[idx].children.splice(gs[idx].children.findIndex(c=>c.id===id),1); gs.splice(idx+1,0,{root:{...moved,parentId:null},children:[]});return flatten(gs);
}
