import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  const { id } = await params

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const isSuperadmin = session.user.role === "superadmin"
  const tenantId = session.user.tenantId

  // Check if extension belongs to user's tenant (unless superadmin)
  const existingExt = await prisma.extension.findUnique({ where: { id } })
  if (!existingExt) {
    return NextResponse.json({ error: "Extension not found" }, { status: 404 })
  }

  if (!isSuperadmin && existingExt.tenantId !== tenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await req.json()
  const { 
    extensionNumber,
    name,
    password, 
    callerIdName, 
    callerIdNumber, 
    enabled,
    voicemailEnabled,
    voicemailPin,
    voicemailEmail,
    voicemailAttach,
    voicemailDelete,
    voicemailGreeting,
    recordingEnabled,
    recordingMaskingAllowed,
    // Call forwarding fields
    dndEnabled,
    forwardBusyEnabled,
    forwardBusyNumber,
    forwardNoAnswerEnabled,
    forwardNoAnswerNumber,
    forwardNoAnswerTimeout,
    forwardNotRegisteredEnabled,
    forwardNotRegisteredNumber,
    forwardCallerIdMode,
  } = body

  const extension = await prisma.extension.update({
    where: { id },
    data: {
      ...(extensionNumber !== undefined && { extensionNumber }),
      ...(name !== undefined && { name: name || null }),
      ...(password !== undefined && { password }),
      ...(callerIdName !== undefined && { callerIdName }),
      ...(callerIdNumber !== undefined && { callerIdNumber }),
      ...(enabled !== undefined && { enabled }),
      ...(voicemailEnabled !== undefined && { voicemailEnabled }),
      ...(voicemailPin !== undefined && { voicemailPin: voicemailPin || null }),
      ...(voicemailEmail !== undefined && { voicemailEmail: voicemailEmail || null }),
      ...(voicemailAttach !== undefined && { voicemailAttach }),
      ...(voicemailDelete !== undefined && { voicemailDelete }),
      ...(voicemailGreeting !== undefined && { voicemailGreeting: voicemailGreeting || null }),
      ...(recordingEnabled !== undefined && { recordingEnabled }),
      ...(recordingMaskingAllowed !== undefined && { recordingMaskingAllowed }),
      // Call forwarding fields
      ...(dndEnabled !== undefined && { dndEnabled }),
      ...(forwardBusyEnabled !== undefined && { forwardBusyEnabled }),
      ...(forwardBusyNumber !== undefined && { forwardBusyNumber: forwardBusyNumber || null }),
      ...(forwardNoAnswerEnabled !== undefined && { forwardNoAnswerEnabled }),
      ...(forwardNoAnswerNumber !== undefined && { forwardNoAnswerNumber: forwardNoAnswerNumber || null }),
      ...(forwardNoAnswerTimeout !== undefined && { forwardNoAnswerTimeout }),
      ...(forwardNotRegisteredEnabled !== undefined && { forwardNotRegisteredEnabled }),
      ...(forwardNotRegisteredNumber !== undefined && { forwardNotRegisteredNumber: forwardNotRegisteredNumber || null }),
      ...(forwardCallerIdMode !== undefined && { forwardCallerIdMode }),
    },
    include: {
      tenant: {
        select: { id: true, name: true, domain: true },
      },
    },
  })

  return NextResponse.json(extension)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  const { id } = await params

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const isSuperadmin = session.user.role === "superadmin"
  const tenantId = session.user.tenantId

  // Check if extension belongs to user's tenant (unless superadmin)
  const existingExt = await prisma.extension.findUnique({ where: { id } })
  if (!existingExt) {
    return NextResponse.json({ error: "Extension not found" }, { status: 404 })
  }

  if (!isSuperadmin && existingExt.tenantId !== tenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  await prisma.extension.delete({ where: { id } })

  return NextResponse.json({ success: true })
}
