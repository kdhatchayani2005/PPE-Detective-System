# PPE Shield — Recommended Deployment Strategy & Setup Guide

Based on an architectural analysis of the PPE Detection System (Next.js 14 frontend + FastAPI / PyTorch / YOLOv8 object detection backend), we recommend two optimal deployment strategies depending on your operational needs.

---

## 🏆 Recommended Architecture Decision

| Deployment Target | Frontend Setup | Backend / ML Engine Setup | Ideal Use Case |
|---|---|---|---|
| **Option A: Hybrid Cloud (Recommended for Web Users)** | **Vercel** (Global Edge CDN, auto-scaling, SSL) | **Render / GCP Cloud Run / AWS App Runner** (Docker Container with 1–2 GB RAM) | Cloud-hosted dashboard with remote users uploading images or streaming webcam video |
| **Option B: Production Docker + Nginx (Recommended for On-Premise / CCTV)** | **Docker Container** behind Nginx reverse proxy | **Docker Container** behind Nginx reverse proxy | Industrial/factory local network deployment with zero external internet dependencies |

---

## 🏭 Option B: Unified Production Setup (Docker + Nginx Reverse Proxy)

We have pre-configured a complete production stack using **Nginx** as a reverse proxy sitting in front of both Next.js and FastAPI.

### Features:
- Single exposed port (`80`).
- Unified domain/IP for both frontend and backend (no CORS issues).
- Disabled proxy buffering for live MJPEG camera streams.
- Full container isolation and restart policies.

### Launch Command:
```bash
# Launch production stack with Nginx reverse proxy
docker compose -f docker-compose.prod.yml up -d --build
```

### Routing Table:
- `http://localhost/` ➔ Next.js Frontend
- `http://localhost/api/` ➔ FastAPI Backend (`/api/detect/frame`, `/api/auth/`, etc.)
- `http://localhost/health` ➔ FastAPI Health Endpoint
- `http://localhost/docs` ➔ Interactive API Documentation

---

## ☁️ Option A: Hybrid Cloud Deployment (Vercel + Render/Cloud Run)

### Step 1: Deploy Backend Container to Render or GCP Cloud Run
1. Push your backend code to GitHub/GitLab.
2. In **Render** or **GCP Cloud Run**, create a new Web Service pointing to `backend/Dockerfile`.
3. Set environment variable: `ALLOWED_ORIGINS=["https://your-frontend.vercel.app"]`.
4. Allocate at least **1.5 GB RAM** (required for PyTorch + YOLOv8 model).

### Step 2: Deploy Frontend to Vercel
1. Import the repository into **Vercel**.
2. Set Root Directory to `frontend`.
3. Set Environment Variable:
   `NEXT_PUBLIC_API_BASE_URL=https://your-backend-app.onrender.com`
4. Click **Deploy**.

---

## 📋 Verification & Testing Checklist
- [x] Backend Dockerfile created & configured with OpenCV dependencies (`libgl1`, `libglib2.0-0`).
- [x] Frontend Dockerfile created with multi-stage Node build.
- [x] Nginx reverse proxy configured in [`nginx/nginx.conf`](file:///e:/Projects/PPE%20Dtetection%20System/nginx/nginx.conf).
- [x] Production Compose stack ready in [`docker-compose.prod.yml`](file:///e:/Projects/PPE%20Dtetection%20System/docker-compose.prod.yml).
