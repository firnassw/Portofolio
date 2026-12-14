---
title: "Sigap"
year: 2026
featured: true
maintained: false
sort_order: 1
published_order: 1
tools:
  - "TypeScript"
  - "tailwind css"
  - "react"
  - "leaflet"
  - "threejs"
services:
  - "UI design"
  - "Full-Stack build"
bg: "linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)"
image: "/storage/projects/sigap/thumb-ILbOEb.webp"
hero: "/storage/projects/sigap/thumb-ILbOEb.webp"
icon: "/storage/projects/sigap/icon-7sU7um.webp"
mockup_tablet: "/storage/projects/sigap/mockup-tablet-scjvjR.webp"
mockup_phone: "/storage/projects/sigap/mockup-phone-NGAQ29.webp"
gallery:
  - "/storage/projects/sigap/view-1796015231-1-qOksKQ.webp"
  - "/storage/projects/sigap/view-1796015231-2-5HoRrS.webp"
  - "/storage/projects/sigap/view-1796015231-3-QYiCNc.webp"
  - "/storage/projects/sigap/view-1796015231-4-Hu2WTC.webp"
  - "/storage/projects/sigap/view-1796015231-5-dWESz8.webp"
  - "/storage/projects/sigap/view-1796015231-6-bIjw9g.webp"
url: "https://sigap-gempa.vercel.app/"
intro: "SIGAP is a full-stack disaster information platform built with Next.js 16, React 19, and PostgreSQL, delivering real-time BMKG earthquake monitoring, persistent historical data filtering, and an interactive seismic impact physics simulator. Powered by a context-aware Google Gemini AI assistant (Lightweight RAG) with a 4-tier fallback system and HMAC-SHA256 privacy hashing, it ensures zero-crash uptime through graceful degradation and automated Docker/Bash scripts for scheduled syncing and daily compressed database backups."
story:
  - title: "Starting point"
    text: "Raw BMKG earthquake data (magnitude, depth, coordinates) is often hard for citizens and students to interpret, and existing feeds rarely combine durable history with practical mitigation guidance."
  - title: "Idea"
    text: "SIGAP Gempa is an open-access, no-login web platform that turns live BMKG feeds into an interactive experience—combining a historical archive, a 2D/3D shaking simulator, a context-aware AI chatbot, and BMKG/BNPB preparedness guides."
  - title: "Solution"
    text: "Built with Next.js (App Router), TypeScript, Tailwind CSS v4, and PostgreSQL (Prisma), it caches live BMKG feeds and syncs history so /riwayat remains accessible during outages. Client-side MMI intensity, P/S-wave timings, Leaflet maps, and a Three.js 3D vibration scene run alongside a Gemini chatbot with database and static FAQ fallbacks."
  - title: "Result"
    text: "Deployed on Vercel and Neon PostgreSQL with a responsive, accessible UI and clear educational disclaimers, allowing visitors to inspect live events, filter historical frequency charts, test custom 2D/3D scenarios, and ask contextual preparedness questions in seconds."
---
