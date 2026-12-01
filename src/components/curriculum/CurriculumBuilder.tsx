"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  PlusCircle,
  PlayCircle,
  Clock,
  CheckCircle2,
  Eye,
  Loader2,
  Pencil,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { formatDuration } from "@/lib/utils";
import LoadingOverlay from "@/components/ui/LoadingOverlay";

interface Lesson {
  id: string;
  title: string;
  description?: string | null;
  videoUrl?: string | null;
  duration: number;
  order: number;
  isPreview: boolean;
  attachments?: string | null;
}

interface Section {
  id: string;
  title: string;
  order: number;
  lessons: Lesson[];
}

interface CurriculumBuilderProps {
  course: {
    id: string;
    title: string;
    slug: string;
    isPublished: boolean;
    sections: Section[];
  };
}

export default function CurriculumBuilder({ course }: CurriculumBuilderProps) {
  const router = useRouter();

  const [sections, setSections] = useState<Section[]>(course.sections);
  const [isPublished, setIsPublished] = useState(course.isPublished);
  const [isPublishing, setIsPublishing] = useState(false);

  // New/Edit section state
  const [isAddingSection, setIsAddingSection] = useState(false);
  const [sectionTitle, setSectionTitle] = useState("");
  const [isSubmittingSection, setIsSubmittingSection] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingSectionTitle, setEditingSectionTitle] = useState("");
  const [isUpdatingSection, setIsUpdatingSection] = useState(false);

  // New/Edit lesson modal state
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [editingLesson, setEditingLesson] = useState<{ sectionId: string; lessonId: string } | null>(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonDesc, setLessonDesc] = useState("");
  const [lessonVideoUrl, setLessonVideoUrl] = useState("");
  const [lessonDuration, setLessonDuration] = useState(300);
  const [lessonIsPreview, setLessonIsPreview] = useState(false);
  const [lessonAttachments, setLessonAttachments] = useState("");
  const [isSubmittingLesson, setIsSubmittingLesson] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "section" | "lesson";
    id: string;
    sectionId?: string;
    title: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toggle publish
  const handleTogglePublish = async () => {
    setIsPublishing(true);
    try {
      const res = await fetch(`/api/courses/${course.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !isPublished }),
      });

      if (res.ok) {
        setIsPublished(!isPublished);
        router.refresh();
      }
    } catch (err) {
      alert("Gagal mengubah status publikasi.");
    } finally {
      setIsPublishing(false);
    }
  };

  // Add Section
  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionTitle.trim()) return;

    setIsSubmittingSection(true);
    try {
      const res = await fetch(`/api/courses/${course.id}/sections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: sectionTitle.trim() }),
      });

      if (res.ok) {
        const newSec = await res.json();
        setSections([...sections, { ...newSec, lessons: [] }]);
        setSectionTitle("");
        setIsAddingSection(false);
        router.refresh();
      }
    } catch (err) {
      alert("Gagal menambah modul.");
    } finally {
      setIsSubmittingSection(false);
    }
  };

  // Edit Section
  const handleStartEditSection = (section: Section) => {
    setEditingSectionId(section.id);
    setEditingSectionTitle(section.title);
  };

  const handleUpdateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSectionId || !editingSectionTitle.trim()) return;

    setIsUpdatingSection(true);
    try {
      const res = await fetch(`/api/sections/${editingSectionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editingSectionTitle.trim() }),
      });

      if (res.ok) {
        const updated = await res.json();
        setSections((prev) =>
          prev.map((sec) =>
            sec.id === editingSectionId ? { ...sec, title: updated.title } : sec
          )
        );
        setEditingSectionId(null);
        setEditingSectionTitle("");
        router.refresh();
      } else {
        const data = await res.json();
        alert(data.error || "Gagal memperbarui modul.");
      }
    } catch {
      alert("Gagal memperbarui modul.");
    } finally {
      setIsUpdatingSection(false);
    }
  };

  const resetLessonModal = () => {
    setLessonTitle("");
    setLessonDesc("");
    setLessonVideoUrl("");
    setLessonDuration(300);
    setLessonIsPreview(false);
    setLessonAttachments("");
    setActiveSectionId(null);
    setEditingLesson(null);
  };

  const openAddLessonModal = (sectionId: string) => {
    resetLessonModal();
    setActiveSectionId(sectionId);
  };

  const openEditLessonModal = (sectionId: string, lesson: Lesson) => {
    setEditingLesson({ sectionId, lessonId: lesson.id });
    setActiveSectionId(sectionId);
    setLessonTitle(lesson.title);
    setLessonDesc(lesson.description || "");
    setLessonVideoUrl(lesson.videoUrl || "");
    setLessonDuration(lesson.duration || 300);
    setLessonIsPreview(Boolean(lesson.isPreview));
    setLessonAttachments(lesson.attachments || "");
  };

  // Add or Update Lesson
  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSectionId || !lessonTitle.trim()) return;

    setIsSubmittingLesson(true);
    try {
      const isEditing = Boolean(editingLesson);
      const url = isEditing
        ? `/api/lessons/${editingLesson!.lessonId}`
        : `/api/sections/${activeSectionId}/lessons`;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: lessonTitle.trim(),
          description: lessonDesc.trim(),
          videoUrl: lessonVideoUrl.trim(),
          duration: lessonDuration,
          isPreview: lessonIsPreview,
          attachments: lessonAttachments.trim(),
        }),
      });

      if (res.ok) {
        const savedLesson = await res.json();
        setSections((prev) =>
          prev.map((sec) => {
            if (sec.id !== activeSectionId) return sec;
            if (isEditing) {
              return {
                ...sec,
                lessons: sec.lessons.map((l) =>
                  l.id === savedLesson.id ? savedLesson : l
                ),
              };
            }
            return { ...sec, lessons: [...sec.lessons, savedLesson] };
          })
        );
        resetLessonModal();
        router.refresh();
      } else {
        const data = await res.json();
        alert(data.error || "Gagal menyimpan pelajaran.");
      }
    } catch {
      alert("Gagal menyimpan pelajaran.");
    } finally {
      setIsSubmittingLesson(false);
    }
  };

  // Confirm Delete Section or Lesson
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setIsDeleting(true);
    try {
      const endpoint =
        deleteTarget.type === "section"
          ? `/api/sections/${deleteTarget.id}`
          : `/api/lessons/${deleteTarget.id}`;

      const res = await fetch(endpoint, { method: "DELETE" });

      if (res.ok) {
        if (deleteTarget.type === "section") {
          setSections((prev) => prev.filter((s) => s.id !== deleteTarget.id));
        } else {
          setSections((prev) =>
            prev.map((s) =>
              s.id === deleteTarget.sectionId
                ? { ...s, lessons: s.lessons.filter((l) => l.id !== deleteTarget.id) }
                : s
            )
          );
        }
        setDeleteTarget(null);
        router.refresh();
      } else {
        const data = await res.json();
        alert(data.error || "Gagal menghapus item.");
      }
    } catch {
      alert("Gagal menghapus item.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      <LoadingOverlay
        show={
          isPublishing ||
          isSubmittingSection ||
          isUpdatingSection ||
          isSubmittingLesson ||
          isDeleting
        }
        title={
          isPublishing
            ? "Memperbarui status kursus..."
            : isDeleting
            ? "Menghapus item..."
            : isSubmittingLesson
            ? "Menyimpan pelajaran..."
            : "Menyimpan modul..."
        }
        subtitle="Mohon tunggu sebentar, sedang memperbarui kurikulum."
      />
      {/* Top Header Card */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase ${
                isPublished
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {isPublished ? "Status: Terbit (Aktif)" : "Status: Draf (Belum Terbit)"}
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 mt-2">
            Kurikulum Kursus: {course.title}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Susun modul materi dan upload video pembelajaran Anda ke Cloudflare R2 storage.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/courses/${course.slug}`}
            target="_blank"
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-1.5"
          >
            <Eye className="w-4 h-4" />
            <span>Lihat Publik</span>
          </Link>

          <button
            onClick={handleTogglePublish}
            disabled={isPublishing}
            className={`px-5 py-2 text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 ${
              isPublished
                ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                : "bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            {isPublishing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>{isPublished ? "Tarik Jadi Draf" : "Terbitkan Kursus"}</span>
          </button>
        </div>
      </div>

      {/* Sections List */}
      <div className="space-y-6">
        {sections.map((section, idx) => (
          <div
            key={section.id}
            className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
          >
            {/* Section Header */}
            <div className="p-5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              {editingSectionId === section.id ? (
                <form
                  onSubmit={handleUpdateSection}
                  className="flex items-center gap-2 flex-1 min-w-[240px]"
                >
                  <span className="w-7 h-7 rounded-lg bg-brand-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={editingSectionTitle}
                    onChange={(e) => setEditingSectionTitle(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-sm bg-white border border-brand-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                  <button
                    type="submit"
                    disabled={isUpdatingSection}
                    className="px-3 py-1.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-lg transition-colors"
                  >
                    {isUpdatingSection ? "Menyimpan..." : "Simpan"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSectionId(null)}
                    className="px-3 py-1.5 text-slate-600 hover:bg-slate-200 font-bold text-xs rounded-lg transition-colors"
                  >
                    Batal
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-brand-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <h3 className="font-bold text-slate-900 text-base truncate">
                    {section.title}
                  </h3>
                  <span className="text-xs text-slate-500 shrink-0">
                    ({section.lessons.length} Pelajaran)
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStartEditSection(section)}
                  className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                  title="Edit Nama Modul"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      type: "section",
                      id: section.id,
                      title: section.title,
                    })
                  }
                  className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                  title="Hapus Modul"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openAddLessonModal(section.id)}
                  className="px-3 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-600 font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Tambah Pelajaran</span>
                </button>
              </div>
            </div>

            {/* Lessons List inside Section */}
            <div className="p-5 divide-y divide-slate-100">
              {section.lessons.length > 0 ? (
                section.lessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayCircle className="w-5 h-5 text-brand-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">
                          {lesson.title}
                        </p>
                        {lesson.description && (
                          <p className="text-xs text-slate-400 line-clamp-1">
                            {lesson.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {lesson.isPreview && (
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded">
                          Pratinjau Gratis
                        </span>
                      )}
                      <span className="text-xs text-slate-500 font-mono flex items-center gap-1 mr-1">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDuration(lesson.duration)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditLessonModal(section.id, lesson)}
                        className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                        title="Edit Materi Pelajaran"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            type: "lesson",
                            id: lesson.id,
                            sectionId: section.id,
                            title: lesson.title,
                          })
                        }
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Hapus Materi Pelajaran"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 py-3 italic">
                  Belum ada pelajaran di modul ini. Klik tombol Tambah Pelajaran di atas.
                </p>
              )}
            </div>
          </div>
        ))}

        {/* Add Section Box */}
        {isAddingSection ? (
          <form
            onSubmit={handleAddSection}
            className="bg-white p-6 rounded-3xl border border-brand-300 shadow-sm space-y-4"
          >
            <h4 className="font-bold text-sm text-slate-900">
              Tambah Modul / Bagian Baru
            </h4>
            <input
              type="text"
              required
              autoFocus
              value={sectionTitle}
              onChange={(e) => setSectionTitle(e.target.value)}
              placeholder="cth: Modul 2: Autentikasi & Database Prisma"
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isSubmittingSection}
                className="px-4 py-2 bg-brand-500 text-white font-bold text-xs rounded-xl hover:bg-brand-600 transition-colors"
              >
                {isSubmittingSection ? "Menyimpan..." : "Simpan Modul"}
              </button>
              <button
                type="button"
                onClick={() => setIsAddingSection(false)}
                className="px-4 py-2 text-slate-600 font-bold text-xs rounded-xl hover:bg-slate-100 transition-colors"
              >
                Batal
              </button>
            </div>
          </form>
        ) : (
          <button
            onClick={() => setIsAddingSection(true)}
            className="w-full py-4 border-2 border-dashed border-slate-300 hover:border-brand-500 hover:bg-brand-50/50 rounded-3xl text-sm font-bold text-slate-600 hover:text-brand-600 transition-all flex items-center justify-center gap-2"
          >
            <PlusCircle className="w-5 h-5" />
            <span>Tambah Modul / Bagian Baru</span>
          </button>
        )}
      </div>

      {/* Add/Edit Lesson Modal */}
      {activeSectionId && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white max-w-xl w-full rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 my-8 animate-in fade-in zoom-in-95">
            <div>
              <h3 className="text-xl font-bold text-slate-900">
                {editingLesson
                  ? "Edit Materi Pelajaran"
                  : "Tambah Pelajaran Video Baru"}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Upload video pembelajaran ke YouTube terlebih dahulu (Public/Unlisted), lalu tempelkan link-nya di bawah ini.
              </p>
            </div>

            <form onSubmit={handleSaveLesson} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Judul Pelajaran *
                </label>
                <input
                  type="text"
                  required
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  placeholder="cth: Pengenalan Server Actions di Next.js"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Deskripsi / Catatan Singkat
                </label>
                <textarea
                  rows={2}
                  value={lessonDesc}
                  onChange={(e) => setLessonDesc(e.target.value)}
                  placeholder="Ringkasan poin yang dibahas pada video ini..."
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white"
                />
              </div>

              {/* Link Video YouTube */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Link Video YouTube (Opsional)
                </label>
                <input
                  type="url"
                  value={lessonVideoUrl}
                  onChange={(e) => setLessonVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... atau https://youtu.be/..."
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Mendukung link YouTube biasa, youtu.be, atau YouTube Shorts.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Durasi (Detik)
                  </label>
                  <input
                    type="number"
                    min={10}
                    value={lessonDuration}
                    onChange={(e) => setLessonDuration(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    ≈ {formatDuration(lessonDuration)}
                  </span>
                </div>

                <div className="flex items-center pt-6">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={lessonIsPreview}
                      onChange={(e) => setLessonIsPreview(e.target.checked)}
                      className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300"
                    />
                    <span>Gratis Pratinjau (Preview)</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Tautan Lampiran Materi / Source Code (Opsional)
                </label>
                <input
                  type="text"
                  value={lessonAttachments}
                  onChange={(e) => setLessonAttachments(e.target.value)}
                  placeholder="https://github.com/... atau tautan materi R2"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={resetLessonModal}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingLesson}
                  className="px-5 py-2 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
                >
                  {isSubmittingLesson
                    ? "Menyimpan..."
                    : editingLesson
                    ? "Simpan Perubahan"
                    : "Simpan Pelajaran"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Section/Lesson Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Hapus {deleteTarget.type === "section" ? "Modul" : "Pelajaran"}?
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Anda yakin ingin menghapus{" "}
                  <strong className="text-slate-800">&ldquo;{deleteTarget.title}&rdquo;</strong>?
                  {deleteTarget.type === "section" &&
                    " Semua pelajaran di dalam modul ini juga akan ikut terhapus."}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ya, Hapus</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

