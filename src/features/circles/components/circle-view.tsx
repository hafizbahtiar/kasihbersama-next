"use client"

import type { ReactNode } from "react"

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/components/ui/tabs"

import { managedRoles } from "../lib/permissions"
import type { CircleDetails } from "../types/circle"
import { CircleHeader } from "./circle-header"
import { HistoryTable } from "./history-table"
import { InvitationsTable } from "./invitations-table"
import { MembersTable } from "./members-table"

export function CircleView({
  details: { circle, members, invitations, events },
  userId,
  persons,
  tasks,
  hasPersons,
}: {
  details: CircleDetails
  userId: string
  /** The table of people being cared for, from its own feature. */
  persons: ReactNode
  tasks: ReactNode
  /** Without anyone to care for, that is where to start. */
  hasPersons: boolean
}) {
  const isManager = managedRoles(circle.role).length > 0

  return (
    <>
      <CircleHeader circle={circle} />
      <Tabs
        className="gap-5"
        defaultSelectedKey={hasPersons ? "tasks" : "persons"}
      >
        <TabsList aria-label="Bahagian circle">
          <TabsTrigger id="tasks">Tugasan</TabsTrigger>
          <TabsTrigger id="persons">Orang dijaga</TabsTrigger>
          <TabsTrigger id="members">Ahli</TabsTrigger>
          {isManager ? (
            <TabsTrigger id="invitations">
              Jemputan{invitations.length ? ` (${invitations.length})` : ""}
            </TabsTrigger>
          ) : null}
          {isManager ? <TabsTrigger id="history">Sejarah</TabsTrigger> : null}
        </TabsList>
        <TabsContent id="tasks">{tasks}</TabsContent>
        <TabsContent id="persons">{persons}</TabsContent>
        <TabsContent id="members">
          <MembersTable circle={circle} members={members} userId={userId} />
        </TabsContent>
        {isManager ? (
          <TabsContent id="invitations">
            <InvitationsTable circle={circle} invitations={invitations} />
          </TabsContent>
        ) : null}
        {isManager ? (
          <TabsContent id="history">
            <HistoryTable events={events} />
          </TabsContent>
        ) : null}
      </Tabs>
    </>
  )
}
