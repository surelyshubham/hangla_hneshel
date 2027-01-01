"use client";

import { useId } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type Row = { id: string; label: string };

function SortableRow({ row, index, length, disabled, move, remove }: {
  row: Row; index: number; length: number; disabled: boolean; move: (index: number) => void; remove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: row.id, disabled });
  return (
    <li ref={setNodeRef} className={`menu-builder-item home-editorial-row${isDragging ? " is-dragging" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button ref={setActivatorNodeRef} type="button" className="menu-grab" {...attributes} {...listeners}
        aria-label={`${row.label} সরাতে ধরুন`} disabled={disabled}>⠿</button>
      <strong>{row.label}</strong>
      <div className="home-editorial-moves">
        <button type="button" className="btn light" aria-label={`${row.label} উপরে সরান`} disabled={disabled || index === 0} onClick={() => move(index - 1)}>↑</button>
        <button type="button" className="btn light" aria-label={`${row.label} নিচে সরান`} disabled={disabled || index === length - 1} onClick={() => move(index + 1)}>↓</button>
        <button type="button" className="btn light" aria-label={`${row.label} সরান`} disabled={disabled} onClick={remove}>সরান</button>
      </div>
    </li>
  );
}

export default function SortableList({ ids, labels, disabled, change }: {
  ids: string[]; labels: Map<string, string>; disabled: boolean; change: (ids: string[]) => void;
}) {
  const contextId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  function drag({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from >= 0 && to >= 0) change(arrayMove(ids, from, to));
  }
  return (
    <DndContext id={contextId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={drag}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className="menu-builder-list">{ids.map((id, index) => (
          <SortableRow key={id} row={{ id, label: labels.get(id) ?? "লেখা বা বিভাগ" }} index={index} length={ids.length} disabled={disabled}
            move={to => change(arrayMove(ids, index, to))} remove={() => change(ids.filter(item => item !== id))} />
        ))}</ol>
      </SortableContext>
    </DndContext>
  );
}
