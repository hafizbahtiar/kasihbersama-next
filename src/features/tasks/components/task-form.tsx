"use client"

import { useState } from "react"

import { canDoTasks } from "@/features/circles/lib/permissions"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { unwrap } from "@/shared/lib/action-result"

import {
  addPersonalTaskAction,
  editPersonalTaskAction,
} from "../actions/personal-task-actions"
import { addTaskAction, editTaskAction } from "../actions/task-actions"
import type { MyTask } from "../lib/my-tasks"
import type { Business, TaskPlace } from "../types/task"
import { readTaskFields, TaskFields } from "./task-fields"

const ME = "me"

/** Adds a task, or changes `editing`. Where it is kept cannot change later. */
export function TaskForm({
  editing,
  places,
  businesses,
  billFor,
  canBeOwn,
  userId,
  onClose,
  onSaved,
}: {
  editing?: MyTask
  /** Where it may go. */
  places: TaskPlace[]
  businesses: Business[]
  /** See `TaskFields`. */
  billFor?: string
  /** Offers one that only its owner sees, and starts with it. */
  canBeOwn: boolean
  userId: string
  onClose: () => void
  onSaved: () => void
}) {
  const allowed = places.filter(({ circle }) => canDoTasks(circle.role))
  const [placeId, setPlaceId] = useState(
    editing ? (editing.circle?.id ?? ME) : canBeOwn ? ME : allowed[0]?.circle.id
  )
  const place = allowed.find(({ circle }) => circle.id === placeId)

  return (
    <FormDialog
      title={`${editing ? "Sunting" : "Tambah"} ${billFor ? "bil" : "tugasan"}`}
      description={
        place
          ? "Semua ahli circle boleh melihatnya."
          : "Hanya anda boleh melihatnya."
      }
      submitLabel={editing ? "Simpan" : "Tambah"}
      errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
      sheet={{ id: "task", width: 460, min: 380, max: 720 }}
      onClose={onClose}
      onSubmit={async (form) => {
        const input = readTaskFields(form)
        if (place && editing) {
          await unwrap(
            editTaskAction(place.circle.id, editing.id, input, {
              title: editing.title,
              personId: editing.personId,
              dueOn: editing.dueOn,
              dueAt: editing.dueAt,
              repeat: editing.repeat,
              weekdays: editing.weekdays,
              assigneeId: editing.assigneeId,
              isBill: editing.isBill,
              amountSen: editing.amountSen,
              category: editing.category,
            })
          )
        } else if (place) {
          await unwrap(
            addTaskAction(place.circle.id, input, crypto.randomUUID())
          )
        } else if (editing) {
          await unwrap(editPersonalTaskAction(editing.id, input, editing.dueOn))
        } else {
          await unwrap(addPersonalTaskAction(input, crypto.randomUUID()))
        }
        onSaved()
      }}
    >
      {canBeOwn && !editing && allowed.length ? (
        <ChoiceField
          label="Siapa boleh melihatnya"
          name="place"
          defaultValue={ME}
          onChange={setPlaceId}
          options={[
            { value: ME, label: "Saya sahaja" },
            ...allowed.map(({ circle }) => ({
              value: circle.id,
              label: circle.name,
            })),
          ]}
        />
      ) : null}
      <TaskFields
        task={editing}
        place={place}
        businesses={businesses}
        billFor={billFor}
        // From a list of their own tasks, it is most likely theirs.
        defaultAssigneeId={canBeOwn ? userId : null}
        userId={userId}
      />
    </FormDialog>
  )
}
