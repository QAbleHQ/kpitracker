import { NextResponse } from 'next/server'
import { withAuth } from '../../../../lib/withAuth.js'
import { getTaggableUsers } from '../../../../lib/notifications.js'

export const GET = withAuth(async (req, ctx, actor) => {
  const rawSubjectUserId = req.nextUrl.searchParams.get('subjectUserId')
  const subjectUserId = rawSubjectUserId ? Number(rawSubjectUserId) : undefined
  const users = await getTaggableUsers(actor.sub, Number.isInteger(subjectUserId) ? subjectUserId : undefined)
  return NextResponse.json({ users })
})
