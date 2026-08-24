# Step-by-Step Hybrid Cloud Deployment Guide

This guide details how to deploy **PPE Shield** for free/low-cost using:
- **Backend API**: [Render](https://render.com/) or [Google Cloud Run](https://cloud.google.com/run) (Docker Web Service)
- **Frontend App**: [Vercel](https://vercel.com/) (Next.js Edge Platform)

---

##  PART 1: Deploy Backend to Render (1-Click Blueprint or Manual)

### Option A: Using Render Blueprint (`render.yaml`)
1. Push your repository to **GitHub** or **GitLab**.
2. Log into [Render Dashboard](https://dashboard.render.com/).
3. Click **New +** ➔ **Blueprint**.
4. Connect your repository. Render will automatically detect [`render.yaml`](file:///e:/Projects/PPE%20Dtetection%20System/render.yaml) and create the **ppe-shield-backend** Docker service.
5. Click **Apply**.

### Option B: Manual Web Service Setup on Render
1. Click **New +** ➔ **Web Service**.
2. Select your repository.
3. Settings:
   - **Name**: `ppe-shield-backend`
   - **Language / Runtime**: `Docker`
   - **Docker Context**: `./backend`
   - **Dockerfile Path**: `./backend/Dockerfile`
   - **Health Check Path**: `/health`
4. Add Environment Variables:
   - `ALLOWED_ORIGINS`: `["*"]`
   - `YOLO_WEIGHTS_PATH`: `../ml/weights/ppe_yolov8n.pt`
5. Click **Create Web Service**.
6. Copy your live backend URL (e.g., `https://ppe-shield-backend.onrender.com`).

---

## ⚡ PART 2: Deploy Frontend to Vercel

1. Log into your [Vercel Dashboard](https://vercel.com/dashboard).
2. Click **Add New...** ➔ **Project**.
3. Import your GitHub repository.
4. Configure Project Settings:
   - **Framework Preset**: `Next.js`
   - **Root Directory**: Select `frontend`
5. Environment Variables:
   - **Key**: `NEXT_PUBLIC_API_BASE_URL`
   - **Value**: Your Render Backend URL (e.g., `https://ppe-shield-backend.onrender.com`)
6. Click **Deploy**.

---

## 🔗 PART 3: Post-Deployment Verification

1. Test Backend Health:
   Open `https://ppe-shield-backend.onrender.com/health` in your browser.
   Expected response: `{"status": "ok", "model_loaded": true, ...}`

2. Open your Vercel URL (e.g., `https://ppe-shield.vercel.app`):
   - Sign in using **⚡ Instant Demo Access**.
   - Click **🖼️ Load Sample Test Image** or upload a photo to verify live YOLOv8 PPE detection!
