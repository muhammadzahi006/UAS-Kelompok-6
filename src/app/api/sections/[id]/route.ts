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

    const section = await prisma.section.findUnique({
      where: { id: params.id },
      include: { course: true },
    });

    if (!section) {
      return NextResponse.json({ error: "Modul tidak ditemukan" }, { status: 404 });
    }

    if (section.course.instructorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { title, order } = await req.json();
    if (!title || !String(title).trim()) {
      return NextResponse.json({ error: "Judul modul wajib diisi" }, { status: 400 });
    }

    const updated = await prisma.section.update({
      where: { id: params.id },
      data: {
        title: String(title).trim(),
        ...(order !== undefined ? { order: Number(order) } : {}),
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Update section error:", error);
    return NextResponse.json({ error: "Gagal memperbarui modul" }, { status: 500 });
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

    const section = await prisma.section.findUnique({
      where: { id: params.id },
      include: { course: true },
    });

    if (!section) {
      return NextResponse.json({ error: "Modul tidak ditemukan" }, { status: 404 });
    }

    if (section.course.instructorId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.section.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ message: "Modul berhasil dihapus" });
  } catch (error) {
    console.error("Delete section error:", error);
    return NextResponse.json({ error: "Gagal menghapus modul" }, { status: 500 });
  }
}

