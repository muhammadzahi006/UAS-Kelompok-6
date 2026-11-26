import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const lesson = await prisma.lesson.findUnique({
      where: { id: params.id },
      include: { section: { include: { course: true } } },
    });

    if (!lesson) {
      return NextResponse.json({ error: "Pelajaran tidak ditemukan" }, { status: 404 });
    }

    if (lesson.section.course.instructorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { title, description, videoUrl, duration, isPreview, attachments } =
      await req.json();

    if (!title || !String(title).trim()) {
      return NextResponse.json({ error: "Judul pelajaran wajib diisi" }, { status: 400 });
    }

    const updated = await prisma.lesson.update({
      where: { id: params.id },
      data: {
        title: String(title).trim(),
        description: description !== undefined ? (description || null) : lesson.description,
        videoUrl: videoUrl !== undefined ? (videoUrl || null) : lesson.videoUrl,
        duration: duration !== undefined ? (parseInt(duration) || 300) : lesson.duration,
        isPreview: isPreview !== undefined ? Boolean(isPreview) : lesson.isPreview,
        attachments: attachments !== undefined ? (attachments || null) : lesson.attachments,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Update lesson error:", error);
    return NextResponse.json({ error: "Gagal memperbarui pelajaran" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const lesson = await prisma.lesson.findUnique({
      where: { id: params.id },
      include: { section: { include: { course: true } } },
    });

    if (!lesson) {
      return NextResponse.json({ error: "Pelajaran tidak ditemukan" }, { status: 404 });
    }

    if (lesson.section.course.instructorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.lesson.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ message: "Pelajaran berhasil dihapus" });
  } catch (error) {
    console.error("Delete lesson error:", error);
    return NextResponse.json({ error: "Gagal menghapus pelajaran" }, { status: 500 });
  }
}

