declare global {
  interface Window {
    snap?: {
      pay: (
        snapToken: string,
        callbacks?: {
          onSuccess?: (result: any) => void;
          onPending?: (result: any) => void;
          onError?: (result: any) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

let snapScriptPromise: Promise<NonNullable<Window["snap"]>> | null = null;

export function loadMidtransSnap(clientKey: string, isProduction: boolean) {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Midtrans Snap hanya tersedia di browser."));
  }

  if (window.snap) {
    return Promise.resolve(window.snap);
  }

  if (snapScriptPromise) {
    return snapScriptPromise;
  }

  snapScriptPromise = new Promise((resolve, reject) => {
    const scriptUrl = isProduction
      ? "https://app.midtrans.com/snap/snap.js"
      : "https://app.sandbox.midtrans.com/snap/snap.js";

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${scriptUrl}"]`
    );
    if (existing && window.snap) {
      resolve(window.snap);
      return;
    }

    const script = document.createElement("script");
    script.src = scriptUrl;
    script.setAttribute("data-client-key", clientKey);
    script.async = true;
    script.onload = () => {
      if (window.snap) {
        resolve(window.snap);
      } else {
        snapScriptPromise = null;
        reject(new Error("Midtrans Snap gagal dimuat."));
      }
    };
    script.onerror = () => {
      snapScriptPromise = null;
      reject(new Error("Gagal memuat script pembayaran Midtrans."));
    };
    document.body.appendChild(script);
  });

  return snapScriptPromise;
}
