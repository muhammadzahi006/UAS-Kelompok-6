import crypto from "node:crypto";
import prisma from "@/lib/prisma";

export type MidtransItemType = "COURSE" | "QUIZ";

export function getMidtransConfig() {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim() || "";
  const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim() || "";
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";

  const snapBaseUrl = isProduction
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";

  const apiBaseUrl = isProduction
    ? "https://api.midtrans.com/v2"
    : "https://api.sandbox.midtrans.com/v2";

  return { serverKey, clientKey, isProduction, snapBaseUrl, apiBaseUrl };
}

function getAuthHeader(serverKey: string) {
  return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}

export async function createMidtransSnapTransaction(params: {
  orderId: string;
  grossAmount: number;
  itemName: string;
  itemType: MidtransItemType;
  itemId: string;
  userId: string;
  customerName: string;
  customerEmail: string;
}) {
  const { serverKey, clientKey, isProduction, snapBaseUrl } = getMidtransConfig();
  if (!serverKey || !clientKey) {
    throw new Error(
      "MIDTRANS_SERVER_KEY dan NEXT_PUBLIC_MIDTRANS_CLIENT_KEY belum dikonfigurasi di environment."
    );
  }

  const grossAmountInt = Math.max(1, Math.round(params.grossAmount));
  const payload = {
    transaction_details: {
      order_id: params.orderId,
      gross_amount: grossAmountInt,
    },
    item_details: [
      {
        id: params.itemId.slice(0, 50),
        price: grossAmountInt,
        quantity: 1,
        name: params.itemName.slice(0, 50),
      },
    ],
    customer_details: {
      first_name: params.customerName.slice(0, 50),
      email: params.customerEmail,
    },
    custom_field1: params.itemType,
    custom_field2: params.itemId,
    custom_field3: params.userId,
  };

  const res = await fetch(snapBaseUrl, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: getAuthHeader(serverKey),
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    const detail = Array.isArray(data.error_messages)
      ? data.error_messages.join(", ")
      : data.status_message || "Gagal membuat transaksi Midtrans";
    throw new Error(detail);
  }

  return {
    token: data.token as string,
    redirectUrl: data.redirect_url as string,
    orderId: params.orderId,
    clientKey,
    isProduction,
  };
}

export async function getMidtransTransactionStatus(orderId: string) {
  const { serverKey, apiBaseUrl } = getMidtransConfig();
  if (!serverKey) {
    throw new Error("MIDTRANS_SERVER_KEY belum dikonfigurasi.");
  }

  const res = await fetch(`${apiBaseUrl}/${encodeURIComponent(orderId)}/status`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: getAuthHeader(serverKey),
    },
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.status_message || "Gagal mengecek status transaksi Midtrans.");
  }

  return data as {
    order_id: string;
    status_code: string;
    gross_amount: string;
    transaction_status: string;
    fraud_status?: string;
    payment_type?: string;
    custom_field1?: string;
    custom_field2?: string;
    custom_field3?: string;
  };
}

export async function cancelMidtransTransaction(orderId: string) {
  const { serverKey, apiBaseUrl } = getMidtransConfig();
  if (!serverKey) {
    throw new Error("MIDTRANS_SERVER_KEY belum dikonfigurasi.");
  }

  const res = await fetch(`${apiBaseUrl}/${encodeURIComponent(orderId)}/cancel`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: getAuthHeader(serverKey),
    },
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  // 404 / 412 terjadi jika user menutup Snap sebelum memilih metode bayar — tetap boleh dibatalkan di lokal
  if (!res.ok && res.status !== 404 && res.status !== 412) {
    throw new Error(data.status_message || "Gagal membatalkan transaksi Midtrans.");
  }

  return data;
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}) {
  const { serverKey } = getMidtransConfig();
  if (!serverKey || !params.signatureKey) return false;
  const raw = `${params.orderId}${params.statusCode}${params.grossAmount}${serverKey}`;
  const expected = crypto.createHash("sha512").update(raw).digest("hex");
  return expected === params.signatureKey;
}

export function isMidtransSuccessStatus(
  transactionStatus?: string,
  fraudStatus?: string
) {
  if (transactionStatus === "settlement") return true;
  if (transactionStatus === "capture") {
    return fraudStatus !== "deny" && fraudStatus !== "challenge";
  }
  return false;
}

export async function fulfillMidtransOrder(params: {
  itemType: MidtransItemType;
  itemId: string;
  userId: string;
  orderId: string;
  grossAmount: number;
  paymentType?: string;
}) {
  const paymentLabel = params.paymentType
    ? `MIDTRANS_${params.paymentType.toUpperCase()}`
    : "MIDTRANS";

  if (params.itemType === "COURSE") {
    await prisma.$transaction([
      prisma.enrollment.upsert({
        where: {
          userId_courseId: {
            userId: params.userId,
            courseId: params.itemId,
          },
        },
        create: {
          userId: params.userId,
          courseId: params.itemId,
          progress: 0,
          isCompleted: false,
        },
        update: {},
      }),
      prisma.coursePurchase.upsert({
        where: {
          userId_courseId: {
            userId: params.userId,
            courseId: params.itemId,
          },
        },
        create: {
          userId: params.userId,
          courseId: params.itemId,
          orderId: params.orderId,
          amount: params.grossAmount,
          status: "PAID",
          paymentMethod: paymentLabel.slice(0, 50),
          paymentNote: `Midtrans Order: ${params.orderId}`,
          paidAt: new Date(),
        },
        update: {
          orderId: params.orderId,
          status: "PAID",
          paymentMethod: paymentLabel.slice(0, 50),
          paymentNote: `Midtrans Order: ${params.orderId}`,
          paidAt: new Date(),
        },
      }),
    ]);
    return;
  }

  if (params.itemType === "QUIZ") {
    await prisma.quizPurchase.upsert({
      where: {
        userId_quizId: {
          userId: params.userId,
          quizId: params.itemId,
        },
      },
      create: {
        userId: params.userId,
        quizId: params.itemId,
        amount: params.grossAmount,
        status: "PAID",
        paymentMethod: paymentLabel.slice(0, 50),
        paymentNote: `Midtrans Order: ${params.orderId}`,
        paidAt: new Date(),
      },
      update: {
        status: "PAID",
        paymentMethod: paymentLabel.slice(0, 50),
        paymentNote: `Midtrans Order: ${params.orderId}`,
        paidAt: new Date(),
      },
    });
  }
}
