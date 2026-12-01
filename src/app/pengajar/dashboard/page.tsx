import { redirect } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import PushNotificationButton from "@/components/notifications/PushNotificationButton";
import { formatRupiah } from "@/lib/utils";
import {
  BookOpen,
  Users,
  DollarSign,
  PlusCircle,
  Layers,
  Eye,
  ClipboardList,
  Pencil,
  CheckCircle,
  XCircle,
  BarChart3,
} from "lucide-react";
import DeleteCourseButton from "@/components/courses/DeleteCourseButton";

export const dynamic = "force-dynamic";

export default async function PengajarDashboardPage({
  searchParams,
}: {
  searchParams?: { tab?: string };
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?callbackUrl=/pengajar/dashboard");
  }

  if (user.role !== "PENGAJAR" && user.role !== "ADMIN") {
    redirect("/");
  }

  const activeTab = searchParams?.tab || "overview";

  // Fetch data sesuai tab aktif agar query database lebih ringan dan cepat
  const [courses, enrollments, quizAttempts, coursePurchases, quizPurchases] =
    await Promise.all([
      prisma.course.findMany({
        where: { instructorId: user.id },
        include: {
          category: { select: { name: true } },
          sections: {
            select: {
              _count: { select: { lessons: true } },
            },
          },
          _count: {
            select: { enrollments: true, reviews: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      activeTab === "students"
        ? prisma.enrollment.findMany({
            where: { course: { instructorId: user.id } },
            include: {
              user: { select: { id: true, name: true, email: true, avatar: true } },
              course: { select: { id: true, title: true } },
            },
            orderBy: { enrolledAt: "desc" },
          })
        : Promise.resolve([]),
      activeTab === "results"
        ? prisma.quizAttempt.findMany({
            where: { quiz: { course: { instructorId: user.id } } },
            include: {
              user: { select: { id: true, name: true, email: true, avatar: true } },
              quiz: {
                select: {
                  id: true,
                  title: true,
                  passingScore: true,
                  course: { select: { id: true, title: true } },
                },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      prisma.coursePurchase.findMany({
        where: { course: { instructorId: user.id } },
        include: {
          user: { select: { id: true, name: true, email: true } },
          course: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.quizPurchase.findMany({
        where: { quiz: { course: { instructorId: user.id } } },
        include: {
          user: { select: { id: true, name: true, email: true } },
          quiz: {
            select: {
              id: true,
              title: true,
              course: { select: { id: true, title: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  const paidCourseRevenue = coursePurchases
    .filter((p) => p.status === "PAID")
    .reduce((acc, p) => acc + p.amount, 0);
  const paidQuizRevenue = quizPurchases
    .filter((p) => p.status === "PAID")
    .reduce((acc, p) => acc + p.amount, 0);
  const revenueTransactions = [
    ...coursePurchases.map((p) => ({
      id: `course-${p.id}`,
      type: "Kursus" as const,
      title: p.course.title,
      studentName: p.user.name,
      studentEmail: p.user.email,
      amount: p.amount,
      paymentMethod: p.paymentMethod,
      orderId: p.orderId || p.paymentNote || "-",
      status: p.status,
      date: p.paidAt || p.createdAt,
    })),
    ...quizPurchases.map((p) => ({
      id: `quiz-${p.id}`,
      type: "Kuis" as const,
      title: `${p.quiz.title} (${p.quiz.course.title})`,
      studentName: p.user.name,
      studentEmail: p.user.email,
      amount: p.amount,
      paymentMethod: p.paymentMethod,
      orderId: p.paymentNote || "-",
      status: p.status,
      date: p.paidAt || p.createdAt,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const totalCourses = courses.length;
  const totalStudents = courses.reduce(
    (acc, cur) => acc + (cur._count?.enrollments || 0),
    0
  );
  const totalRevenue = paidCourseRevenue + paidQuizRevenue;

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={
                user.avatar ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.name}`
              }
              alt={user.name || "Pengajar"}
              className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shadow-sm"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-slate-900">
                  Studio Pengajar: {user.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold uppercase">
                  Pengajar
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                Kelola kurikulum kursus Anda, susun materi pembelajaran matematika, dan pantau perkembangan murid.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-3">
            <PushNotificationButton />
            <Link
              href="/pengajar/courses/create"
              className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-sm rounded-xl shadow-sm transition-all flex items-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Buat Kursus Baru</span>
            </Link>
          </div>
        </div>

        {/* Analytics Summary (tampil di overview) */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-brand-600 flex items-center justify-center">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-semibold uppercase">Total Kursus Dibuat</p>
                <p className="text-2xl font-black text-slate-900">{totalCourses}</p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-semibold uppercase">Total Murid Terdaftar</p>
                <p className="text-2xl font-black text-slate-900">{totalStudents}</p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <DollarSign className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-semibold uppercase">Estimasi Akumulasi Pendapatan</p>
                <p className="text-2xl font-black text-slate-900">{formatRupiah(totalRevenue)}</p>
              </div>
            </div>
          </div>
        )}

        {/* TAB: Peserta & Progres */}
        {activeTab === "students" && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-600" />
                  <span>Peserta & Progres Belajar</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Daftar siswa yang terdaftar di kursus Anda beserta progres materi mereka.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
                {enrollments.length} Pendaftaran
              </span>
            </div>

            {enrollments.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Belum ada peserta yang mendaftar pada kursus Anda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="text-left px-6 py-3 text-xs font-bold text-slate-500 uppercase">Siswa</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase">Kursus</th>
                      <th className="text-center px-4 py-3 text-xs font-bold text-slate-500 uppercase">Progres</th>
                      <th className="text-center px-4 py-3 text-xs font-bold text-slate-500 uppercase">Status</th>
                      <th className="text-right px-6 py-3 text-xs font-bold text-slate-500 uppercase">Tgl Daftar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enrollments.map((enr) => {
                      const pct = Math.round(enr.progress);
                      const done = enr.isCompleted || pct >= 100;
                      return (
                        <tr key={enr.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={
                                  enr.user.avatar ||
                                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${enr.user.name}`
                                }
                                alt={enr.user.name}
                                className="w-8 h-8 rounded-full object-cover border border-slate-200"
                              />
                              <div>
                                <p className="font-bold text-slate-900 text-xs">{enr.user.name}</p>
                                <p className="text-[11px] text-slate-400">{enr.user.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <p className="text-xs font-semibold text-slate-700 max-w-xs truncate">
                              {enr.course.title}
                            </p>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center justify-center gap-2">
                              <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${done ? "bg-emerald-500" : "bg-brand-500"}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold text-slate-700 font-mono">{pct}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-center">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                done ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"
                              }`}
                            >
                              {done ? "Selesai" : "Aktif"}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right text-xs text-slate-400">
                            {new Date(enr.enrolledAt).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB: Rekap Nilai Kuis */}
        {activeTab === "results" && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-purple-600" />
                  <span>Rekap Hasil & Nilai Kuis Siswa</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Pantau nilai evaluasi kuis seluruh peserta pada kursus yang Anda ajar.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
                {quizAttempts.length} Percobaan
              </span>
            </div>

            {quizAttempts.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Belum ada siswa yang mengerjakan kuis pada kursus Anda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="text-left px-6 py-3 text-xs font-bold text-slate-500 uppercase">Siswa</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase">Kuis & Kursus</th>
                      <th className="text-center px-4 py-3 text-xs font-bold text-slate-500 uppercase">Nilai</th>
                      <th className="text-center px-4 py-3 text-xs font-bold text-slate-500 uppercase">Status</th>
                      <th className="text-right px-6 py-3 text-xs font-bold text-slate-500 uppercase">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quizAttempts.map((attempt) => (
                      <tr key={attempt.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={
                                attempt.user.avatar ||
                                `https://api.dicebear.com/7.x/avataaars/svg?seed=${attempt.user.name}`
                              }
                              alt={attempt.user.name}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200"
                            />
                            <div>
                              <p className="font-bold text-slate-900 text-xs">{attempt.user.name}</p>
                              <p className="text-[11px] text-slate-400">{attempt.user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-xs font-bold text-slate-800">{attempt.quiz.title}</p>
                          <p className="text-[11px] text-slate-500 truncate max-w-xs">
                            {attempt.quiz.course.title}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span className="font-black text-base text-slate-900">
                            {Math.round(attempt.score)}%
                          </span>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              attempt.isPassed
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-red-100 text-red-600"
                            }`}
                          >
                            {attempt.isPassed ? (
                              <>
                                <CheckCircle className="w-3.5 h-3.5" /> Lulus
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" /> Belum Lulus
                              </>
                            )}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right text-xs text-slate-400">
                          {new Date(attempt.createdAt).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB: Pendapatan & Transaksi Masuk */}
        {activeTab === "revenue" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500 font-semibold uppercase">
                  Total Pendapatan Lunas
                </p>
                <p className="text-2xl font-black text-emerald-600 mt-1">
                  {formatRupiah(totalRevenue)}
                </p>
              </div>
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500 font-semibold uppercase">
                  Pendapatan Kursus
                </p>
                <p className="text-2xl font-black text-slate-900 mt-1">
                  {formatRupiah(paidCourseRevenue)}
                </p>
              </div>
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500 font-semibold uppercase">
                  Pendapatan Kuis
                </p>
                <p className="text-2xl font-black text-slate-900 mt-1">
                  {formatRupiah(paidQuizRevenue)}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-emerald-600" />
                    <span>Rincian Transaksi Masuk</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Riwayat pembelian kursus dan kuis berbayar oleh murid Anda.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                  {revenueTransactions.length} Transaksi
                </span>
              </div>

              {revenueTransactions.length === 0 ? (
                <div className="p-12 text-center text-slate-500 text-sm">
                  Belum ada transaksi pembayaran pada kursus atau kuis Anda.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                        <th className="py-3.5 px-6">Murid</th>
                        <th className="py-3.5 px-6">Item</th>
                        <th className="py-3.5 px-6">Jenis</th>
                        <th className="py-3.5 px-6">Metode</th>
                        <th className="py-3.5 px-6">Nominal</th>
                        <th className="py-3.5 px-6">Status</th>
                        <th className="py-3.5 px-6 text-right">Tanggal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {revenueTransactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50/70">
                          <td className="py-4 px-6">
                            <div className="font-bold text-slate-900">{tx.studentName}</div>
                            <div className="text-xs text-slate-500">{tx.studentEmail}</div>
                          </td>
                          <td className="py-4 px-6">
                            <div className="font-semibold text-slate-900">{tx.title}</div>
                            <div className="text-xs text-slate-400 font-mono">{tx.orderId}</div>
                          </td>
                          <td className="py-4 px-6">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                              {tx.type}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-xs font-mono text-slate-600">
                            {tx.paymentMethod}
                          </td>
                          <td className="py-4 px-6 font-bold text-slate-900">
                            {formatRupiah(tx.amount)}
                          </td>
                          <td className="py-4 px-6">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                tx.status === "PAID"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : tx.status === "REJECTED"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {tx.status === "PAID"
                                ? "Lunas"
                                : tx.status === "REJECTED"
                                ? "Batal / Ditolak"
                                : "Pending"}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right text-xs text-slate-500">
                            {new Date(tx.date).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Courses Table / Cards (tampil di overview dan ?tab=courses) */}
        {(activeTab === "overview" || activeTab === "courses") && (
          <div id="daftar-kursus" className="space-y-6 scroll-mt-24">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">
              Daftar Kursus Anda
            </h2>
          </div>

          {courses.length > 0 ? (
            <div className="space-y-4">
              {courses.map((course) => {
                const totalLessons = course.sections.reduce(
                  (sum, s) => sum + s._count.lessons,
                  0
                );

                return (
                  <div
                    key={course.id}
                    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6 hover:border-brand-200 transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          course.thumbnail ||
                          "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=300&auto=format&fit=crop&q=80"
                        }
                        alt={course.title}
                        className="w-24 h-16 rounded-xl object-cover shrink-0 border border-slate-200"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${course.isPublished
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                              }`}
                          >
                            {course.isPublished ? "Terbit (Aktif)" : "Draf (Belum Terbit)"}
                          </span>
                          <span className="text-xs text-slate-500 font-medium">
                            {course.category?.name || "Kategori"}
                          </span>
                        </div>
                        <h3 className="font-bold text-slate-900 text-base truncate mt-1">
                          {course.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {course.sections.length} Modul • {totalLessons} Pelajaran •{" "}
                          <strong className="text-slate-700">
                            {course._count.enrollments} murid
                          </strong>{" "}
                          • {formatRupiah(course.price)}
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 self-end md:self-center shrink-0">
                      <Link
                        href={`/courses/${course.slug}`}
                        target="_blank"
                        className="p-2 text-slate-600 hover:text-brand-600 hover:bg-slate-100 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                        title="Pratinjau Halaman Kursus"
                      >
                        <Eye className="w-4 h-4" />
                        <span className="hidden sm:inline">Pratinjau</span>
                      </Link>

                      <Link
                        href={`/pengajar/courses/${course.id}/curriculum`}
                        className="px-4 py-2 bg-brand-50 text-brand-600 hover:bg-brand-100 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
                      >
                        <Layers className="w-4 h-4" />
                        <span>Kurikulum</span>
                      </Link>

                      <Link
                        href={`/pengajar/courses/${course.id}/quizzes`}
                        className="px-4 py-2 bg-purple-50 text-purple-600 hover:bg-purple-100 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
                      >
                        <ClipboardList className="w-4 h-4" />
                        <span>Kuis</span>
                      </Link>

                      <Link
                        href={`/pengajar/courses/${course.id}/edit`}
                        className="px-3 py-2 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
                        title="Edit Data Kursus"
                      >
                        <Pencil className="w-4 h-4" />
                        <span className="hidden sm:inline">Edit</span>
                      </Link>

                      <DeleteCourseButton
                        courseId={course.id}
                        courseTitle={course.title}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center max-w-md mx-auto">
              <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 mx-auto flex items-center justify-center mb-4">
                <BookOpen className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Belum Ada Kursus Dibuat
              </h3>
              <p className="text-sm text-slate-500 mt-1 mb-6">
                Bagikan keahlian Anda ke ribuan siswa dengan membuat kursus pertama Anda.
              </p>
              <Link
                href="/pengajar/courses/create"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-500 text-white font-bold text-xs rounded-xl hover:bg-brand-600 shadow-sm transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Buat Kursus Sekarang</span>
              </Link>
            </div>
          )}
          </div>
        )}
      </div>
    </div>
  );
}

