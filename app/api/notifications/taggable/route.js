import { NextResponse } from 'next/server'
import { withAuth } from '../../../../lib/withAuth.js'
import { getTaggableUsers } from '../../../../lib/notifications.js'

export const GET = withAuth(async (req, ctx, actor) => {
  const users = await getTaggableUsers(actor.sub)
  return NextResponse.json({ users })
})
