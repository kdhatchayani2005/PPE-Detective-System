// PPE Shield — Axios API Client
// All backend calls go through this module for consistent auth + error handling.

import axios, { AxiosError, type AxiosInstance } from "axios";
import { auth } from "./firebase";
import type { DetectionResult } from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

// ─── Axios instance ───────────────────────────────────────────────────────────

const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000, // 30s — generous for inference on low-end hardware
});

// Attach Firebase ID token to every request automatically
apiClient.interceptors.request.use(async (config) => {
  const user = auth?.currentUser;
  if (user) {
    const token = await user.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Normalise errors into readable messages
apiClient.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ detail?: string }>) => {
    const msg =
      error.response?.data?.detail ??
      error.message ??
      "An unknown error occurred.";
    return Promise.reject(new Error(msg));
  }
);

// ─── API functions ────────────────────────────────────────────────────────────

/**
 * POST a single image frame (Blob | File) for PPE detection.
 * Returns structured JSON + optional base64 annotated image.
 */
export async function detectFrame(
  imageBlob: Blob,
  returnAnnotated = true
): Promise<DetectionResult> {
  const form = new FormData();
  form.append("file", imageBlob, "frame.jpg");

  const { data } = await apiClient.post<DetectionResult>(
    `/api/detect/frame?return_annotated=${returnAnnotated}`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return data;
}

/**
 * Verify Firebase ID token with the backend and retrieve user role.
 */
export async function verifyToken(idToken: string) {
  const { data } = await apiClient.post("/api/auth/verify", { id_token: idToken });
  return data as { uid: string; email: string; role: string; display_name: string };
}

/**
 * GET /health — quick connectivity check.
 */
export async function getHealth() {
  const { data } = await apiClient.get("/health");
  return data as {
    status: string;
    model_loaded: boolean;
    model_path: string;
    version: string;
    message: string;
  };
}

/**
 * Build the full URL for the MJPEG stream (server-side camera).
 * Appends auth token as query param because <img> src cannot set headers.
 */
export async function buildStreamUrl(cameraIndex = 0): Promise<string> {
  const user = auth?.currentUser;
  const token = user ? await user.getIdToken() : "";
  return `${BASE_URL}/api/detect/stream?camera_index=${cameraIndex}&token=${token}`;
}

export default apiClient;
